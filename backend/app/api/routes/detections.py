from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_org_record_or_404, require_permission
from app.api.routes.inspections import (
    build_inspection_detail,
    can_view_inspection,
    resolve_local_upload_path,
)
from app.core.config import get_settings
from app.core.database import get_db
from app.core.rbac import Permission, Role
from app.models.domain import Detection, DetectionRun, Inspection, Road, User
from app.schemas.inspections import (
    BulkDetectionReviewRequest,
    DetectionOut,
    DetectionReviewRequest,
    InspectionDetailOut,
    ManualDetectionCreate,
)
from app.services.ai_detector import classify_area_severity, run_pothole_detection
from app.services.audit import log_activity
from app.services.priority import recompute_priority_snapshot


router = APIRouter(tags=["detections"])


def _check_detection_review_scope(user: User, inspection: Inspection) -> None:
    if user.role == Role.FIELD_INSPECTOR.value:
        if inspection.submitted_by != user.id or inspection.status not in ("New", "Under Review"):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Field inspectors can only review or add detections on their own New or Under Review inspections.",
            )


@router.post("/inspections/{inspection_id}/detect", response_model=InspectionDetailOut)
def trigger_detection_run(
    inspection_id: str,
    current_user: User = Depends(require_permission(Permission.DETECTION_RUN)),
    db: Session = Depends(get_db),
):
    inspection = get_org_record_or_404(db, Inspection, inspection_id, current_user.org_id, label="Inspection")
    if not can_view_inspection(db, current_user, inspection):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
    if current_user.role == Role.FIELD_INSPECTOR.value and inspection.submitted_by != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Field inspectors can only run AI detection on their own inspections.",
        )

    local_path = resolve_local_upload_path(inspection.image_url, current_user.org_id)
    org_upload_dir = get_settings().upload_path / current_user.org_id
    try:
        outcome = run_pothole_detection(
            image_path=local_path,
            image_identifier=inspection.image_url,
            image_width=inspection.image_width,
            image_height=inspection.image_height,
            annotated_output_dir=org_upload_dir,
            org_id=current_user.org_id,
        )
    except FileNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Inspection image file not found on disk.",
        ) from exc

    inspection.ai_suggested_severity = outcome.overall_severity
    run = DetectionRun(
        org_id=current_user.org_id,
        inspection_id=inspection.id,
        provider=outcome.provider,
        model_name=outcome.model_name,
        model_version=outcome.model_version,
        status=outcome.status,
        duration_ms=outcome.duration_ms,
        annotated_image_url=outcome.annotated_image_url,
        raw_response=outcome.raw_response,
        mock=outcome.mock,
        is_sample=False,
    )
    db.add(run)
    db.flush()

    for item in outcome.detections:
        db.add(
            Detection(
                org_id=current_user.org_id,
                inspection_id=inspection.id,
                run_id=run.id,
                source="model",
                class_label=item.class_label,
                confidence=item.confidence,
                area_percent=item.area_percent,
                severity=item.severity,
                bbox=item.bbox.to_dict(),
                review_status="pending",
                is_sample=False,
            )
        )

    road = get_org_record_or_404(db, Road, inspection.road_id, current_user.org_id, label="Road")
    recompute_priority_snapshot(db, inspection, road)

    log_activity(
        db=db,
        org_id=current_user.org_id,
        entity_type="inspection",
        entity_id=inspection.id,
        actor=current_user,
        action="detection.run_completed",
        summary=(
            f"Ran AI pothole detection on {inspection.code}: {run.status} "
            f"({len(outcome.detections)} suggestion(s), overall_severity={outcome.overall_severity}; awaiting human review)"
        ),
    )
    db.commit()
    db.refresh(inspection)
    return build_inspection_detail(db, inspection)


@router.patch("/detections/{detection_id}/review", response_model=DetectionOut)
def review_detection(
    detection_id: str,
    payload: DetectionReviewRequest,
    current_user: User = Depends(require_permission(Permission.DETECTION_REVIEW)),
    db: Session = Depends(get_db),
):
    detection = get_org_record_or_404(db, Detection, detection_id, current_user.org_id, label="Detection")
    inspection = get_org_record_or_404(
        db, Inspection, detection.inspection_id, current_user.org_id, label="Inspection"
    )
    _check_detection_review_scope(current_user, inspection)

    now = datetime.now(timezone.utc)
    if payload.action == "confirm":
        detection.review_status = "confirmed"
    elif payload.action == "reject":
        detection.review_status = "rejected"
    elif payload.action == "adjust":
        if payload.bbox is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Bounding box coordinates are required for 'adjust' action.",
            )
        if detection.original_bbox is None:
            detection.original_bbox = dict(detection.bbox)
        detection.bbox = payload.bbox.model_dump()
        area_pct = round(payload.bbox.w * payload.bbox.h * 100.0, 2)
        detection.area_percent = area_pct
        detection.review_status = "confirmed"

    detection.reviewed_by = current_user.id
    detection.reviewed_at = now

    log_activity(
        db=db,
        org_id=current_user.org_id,
        entity_type="inspection",
        entity_id=inspection.id,
        actor=current_user,
        action=f"detection.{payload.action}",
        summary=f"Human reviewer {payload.action}ed detection on {inspection.code}",
    )
    db.commit()
    db.refresh(detection)
    return detection


@router.post("/inspections/{inspection_id}/detections/bulk-review", response_model=list[DetectionOut])
def bulk_review_detections(
    inspection_id: str,
    payload: BulkDetectionReviewRequest,
    current_user: User = Depends(require_permission(Permission.DETECTION_REVIEW)),
    db: Session = Depends(get_db),
):
    inspection = get_org_record_or_404(db, Inspection, inspection_id, current_user.org_id, label="Inspection")
    _check_detection_review_scope(current_user, inspection)

    detections = (
        db.query(Detection)
        .filter(
            Detection.org_id == current_user.org_id,
            Detection.inspection_id == inspection.id,
            Detection.id.in_(payload.detection_ids),
        )
        .all()
    )
    if len(detections) != len(set(payload.detection_ids)):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="One or more detection IDs were not found for this inspection.",
        )

    now = datetime.now(timezone.utc)
    target_status = "confirmed" if payload.action == "confirm" else "rejected"
    for det in detections:
        det.review_status = target_status
        det.reviewed_by = current_user.id
        det.reviewed_at = now

    log_activity(
        db=db,
        org_id=current_user.org_id,
        entity_type="inspection",
        entity_id=inspection.id,
        actor=current_user,
        action=f"detection.bulk_{payload.action}",
        summary=f"Bulk {payload.action}ed {len(detections)} detection(s) on {inspection.code}",
    )
    db.commit()
    for det in detections:
        db.refresh(det)
    return detections


@router.post(
    "/inspections/{inspection_id}/detections",
    response_model=DetectionOut,
    status_code=status.HTTP_201_CREATED,
)
def add_manual_detection(
    inspection_id: str,
    payload: ManualDetectionCreate,
    current_user: User = Depends(require_permission(Permission.DETECTION_REVIEW)),
    db: Session = Depends(get_db),
):
    """Allow staff to add a manual detection (including when the AI finds nothing)."""
    inspection = get_org_record_or_404(db, Inspection, inspection_id, current_user.org_id, label="Inspection")
    _check_detection_review_scope(current_user, inspection)

    area_pct = round(payload.bbox.w * payload.bbox.h * 100.0, 2)
    det_severity = payload.severity or classify_area_severity(area_pct)

    now = datetime.now(timezone.utc)
    detection = Detection(
        org_id=current_user.org_id,
        inspection_id=inspection.id,
        run_id=None,
        source="reviewer",
        class_label=payload.class_label.strip(),
        confidence=None,
        area_percent=area_pct,
        severity=det_severity,
        bbox=payload.bbox.model_dump(),
        review_status="confirmed",
        reviewed_by=current_user.id,
        reviewed_at=now,
        is_sample=False,
    )
    db.add(detection)
    db.flush()

    if inspection.severity is None and payload.severity is not None:
        severity_map = {"low": "Low", "medium": "Moderate", "high": "High"}
        inspection.severity = severity_map[payload.severity]
        road = get_org_record_or_404(db, Road, inspection.road_id, current_user.org_id, label="Road")
        recompute_priority_snapshot(db, inspection, road)

    log_activity(
        db=db,
        org_id=current_user.org_id,
        entity_type="inspection",
        entity_id=inspection.id,
        actor=current_user,
        action="detection.manual_added",
        summary=f"Added manual {detection.class_label} detection on {inspection.code}",
    )
    db.commit()
    db.refresh(detection)
    return detection
