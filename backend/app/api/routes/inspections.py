import io
import uuid
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from PIL import Image, UnidentifiedImageError
from sqlalchemy.orm import Session

from app.api.deps import get_org_record_or_404, require_permission
from app.core.config import get_settings
from app.core.database import get_db
from app.core.rbac import Permission, Role, has_permission
from app.models.domain import (
    CrewMember,
    Detection,
    DetectionRun,
    Inspection,
    InspectionAssignment,
    PrioritySnapshot,
    RepairTask,
    Road,
    User,
    VerificationDecision,
)
from app.schemas.inspections import (
    DetectionOut,
    DetectionRunOut,
    InspectionAssignmentCreate,
    InspectionAssignmentOut,
    InspectionCreate,
    InspectionDetailOut,
    InspectionOut,
    InspectionReviewInputsUpdate,
    PrioritySnapshotOut,
    UploadImageResponse,
)
from app.services.ai_detector import run_pothole_detection
from app.services.audit import create_notification, log_activity
from app.services.priority import recompute_priority_snapshot
from app.services.recurrence import detect_recurrence_for_inspection
from app.services.state_machine import (
    TransitionContext,
    is_inspection_overdue,
    validate_transition,
)


router = APIRouter(prefix="/inspections", tags=["inspections"])

ALLOWED_IMAGE_TYPES = {
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}
ALLOWED_EXTENSIONS = (".jpg", ".jpeg", ".png", ".webp")


def resolve_local_upload_path(image_url: str, org_id: str) -> Optional[Path]:
    """Resolve an uploaded `/uploads/{org_id}/...` URL to a local file inside the org directory."""
    prefix = f"/uploads/{org_id}/"
    if not image_url.startswith(prefix):
        return None
    rel_name = Path(image_url[len(prefix) :]).name
    candidate = get_settings().upload_path / org_id / rel_name
    return candidate if candidate.is_file() else None


def can_view_inspection(db: Session, user: User, inspection: Inspection) -> bool:
    if inspection.org_id != user.org_id:
        return False
    if has_permission(user.role, Permission.INSPECTION_VIEW_ALL):
        return True
    if user.role == Role.FIELD_INSPECTOR.value:
        if inspection.submitted_by == user.id:
            return True
        assigned = (
            db.query(InspectionAssignment)
            .filter(
                InspectionAssignment.org_id == user.org_id,
                InspectionAssignment.assignee_id == user.id,
                InspectionAssignment.road_id == inspection.road_id,
            )
            .first()
        )
        return assigned is not None
    if user.role == Role.MAINTENANCE_CREW.value:
        crew_ids = [
            cm.crew_id
            for cm in db.query(CrewMember)
            .filter(CrewMember.org_id == user.org_id, CrewMember.user_id == user.id)
            .all()
        ]
        if not crew_ids:
            return False
        task = (
            db.query(RepairTask)
            .filter(
                RepairTask.org_id == user.org_id,
                RepairTask.inspection_id == inspection.id,
                RepairTask.crew_id.in_(crew_ids),
            )
            .first()
        )
        return task is not None
    if user.role == Role.VERIFICATION_OFFICER.value:
        if inspection.status in ("Awaiting Verification", "Verified", "Needs Rework"):
            return True
        decision = (
            db.query(VerificationDecision)
            .filter(
                VerificationDecision.org_id == user.org_id,
                VerificationDecision.inspection_id == inspection.id,
            )
            .first()
        )
        return decision is not None
    return False


def build_inspection_detail(db: Session, inspection: Inspection) -> InspectionDetailOut:
    priority = (
        db.query(PrioritySnapshot)
        .filter(PrioritySnapshot.org_id == inspection.org_id, PrioritySnapshot.inspection_id == inspection.id)
        .first()
    )
    latest_run = (
        db.query(DetectionRun)
        .filter(DetectionRun.org_id == inspection.org_id, DetectionRun.inspection_id == inspection.id)
        .order_by(DetectionRun.created_at.desc())
        .first()
    )
    detections = (
        db.query(Detection)
        .filter(Detection.org_id == inspection.org_id, Detection.inspection_id == inspection.id)
        .order_by(Detection.created_at.asc())
        .all()
    )
    repair_task = (
        db.query(RepairTask)
        .filter(RepairTask.org_id == inspection.org_id, RepairTask.inspection_id == inspection.id)
        .first()
    )
    overdue = is_inspection_overdue(inspection.status, repair_task.due_date if repair_task else None)

    return InspectionDetailOut(
        inspection=InspectionOut.model_validate(inspection),
        priority=PrioritySnapshotOut.model_validate(priority) if priority else None,
        latest_run=DetectionRunOut.model_validate(latest_run) if latest_run else None,
        detections=[DetectionOut.model_validate(d) for d in detections],
        is_overdue=overdue,
    )


def _next_inspection_code(db: Session, org_id: str) -> str:
    count = db.query(Inspection).filter(Inspection.org_id == org_id).count()
    candidate_num = count + 1
    while True:
        code = f"INS-{candidate_num:04d}"
        exists = (
            db.query(Inspection.id)
            .filter(Inspection.org_id == org_id, Inspection.code == code)
            .first()
        )
        if exists is None:
            return code
        candidate_num += 1


@router.post("/upload-image", response_model=UploadImageResponse, status_code=status.HTTP_201_CREATED)
async def upload_inspection_image(
    file: UploadFile = File(...),
    current_user: User = Depends(require_permission(Permission.INSPECTION_CREATE, Permission.REPAIR_UPDATE_PROGRESS)),
):
    settings = get_settings()
    filename_orig = (file.filename or "").lower()
    content_type = (file.content_type or "").lower()
    if content_type not in ALLOWED_IMAGE_TYPES and not filename_orig.endswith(ALLOWED_EXTENSIONS):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file type. Allowed formats: .jpg, .jpeg, .png, .webp.",
        )

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty.")
    if len(raw_bytes) > settings.max_upload_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File exceeds maximum allowed size of {settings.max_upload_bytes} bytes.",
        )

    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            img.verify()
        with Image.open(io.BytesIO(raw_bytes)) as img2:
            width, height = img2.size
            fmt_ext = f".{img2.format.lower()}" if img2.format else ".jpg"
            if fmt_ext == ".jpeg":
                fmt_ext = ".jpg"
    except (UnidentifiedImageError, OSError) as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or corrupted image file.",
        ) from exc

    ext = ALLOWED_IMAGE_TYPES.get(content_type, fmt_ext)
    filename = f"{uuid.uuid4().hex}{ext}"
    org_dir = settings.upload_path / current_user.org_id
    org_dir.mkdir(parents=True, exist_ok=True)
    dest = org_dir / filename
    dest.write_bytes(raw_bytes)

    return UploadImageResponse(
        image_url=f"/uploads/{current_user.org_id}/{filename}",
        filename=filename,
        content_type=content_type or f"image/{ext.lstrip('.')}",
        size_bytes=len(raw_bytes),
        image_width=width,
        image_height=height,
    )


@router.get("/assignments", response_model=list[InspectionAssignmentOut])
def list_inspection_assignments(
    current_user: User = Depends(
        require_permission(Permission.INSPECTION_VIEW_ALL, Permission.INSPECTION_VIEW_SCOPED)
    ),
    db: Session = Depends(get_db),
):
    query = db.query(InspectionAssignment).filter(InspectionAssignment.org_id == current_user.org_id)
    if not has_permission(current_user.role, Permission.INSPECTION_VIEW_ALL):
        query = query.filter(InspectionAssignment.assignee_id == current_user.id)
    return query.order_by(InspectionAssignment.created_at.desc()).all()


@router.post("/assignments", response_model=InspectionAssignmentOut, status_code=status.HTTP_201_CREATED)
def create_inspection_assignment(
    payload: InspectionAssignmentCreate,
    current_user: User = Depends(require_permission(Permission.INSPECTION_ASSIGN)),
    db: Session = Depends(get_db),
):
    road = get_org_record_or_404(db, Road, payload.road_id, current_user.org_id, label="Road")
    assignee = get_org_record_or_404(db, User, payload.assignee_id, current_user.org_id, label="Assignee")

    if assignee.role not in (
        Role.FIELD_INSPECTOR.value,
        Role.OPERATIONS_MANAGER.value,
        Role.ADMIN.value,
        Role.OWNER.value,
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Inspection assignments must target a field inspector or operations staff member.",
        )

    assignment = InspectionAssignment(
        org_id=current_user.org_id,
        road_id=road.id,
        assignee_id=assignee.id,
        assigned_by=current_user.id,
        due_date=payload.due_date,
        note=payload.note,
        status="pending",
        is_sample=False,
    )
    db.add(assignment)
    db.flush()

    log_activity(
        db=db,
        org_id=current_user.org_id,
        entity_type="inspection",
        entity_id=assignment.id,
        actor=current_user,
        action="inspection.assigned_to_inspector",
        summary=f"Assigned road {road.code} inspection to {assignee.name}",
    )
    create_notification(
        db=db,
        org_id=current_user.org_id,
        recipient_user_id=assignee.id,
        title="New inspection assignment",
        body=f"You have been assigned to inspect road {road.code} ({road.name}).",
        entity_url="/app/inspections/new",
    )
    db.commit()
    db.refresh(assignment)
    return assignment


@router.get("", response_model=list[InspectionDetailOut])
def list_inspections(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    priority_band: Optional[str] = Query(default=None),
    road_id: Optional[str] = Query(default=None),
    responsibility: Optional[str] = Query(default=None),
    overdue_only: bool = Query(default=False),
    search: Optional[str] = Query(default=None),
    current_user: User = Depends(
        require_permission(Permission.INSPECTION_VIEW_ALL, Permission.INSPECTION_VIEW_SCOPED)
    ),
    db: Session = Depends(get_db),
):
    query = db.query(Inspection).filter(Inspection.org_id == current_user.org_id)
    if status_filter:
        query = query.filter(Inspection.status == status_filter)
    if road_id:
        query = query.filter(Inspection.road_id == road_id)

    inspections = query.order_by(Inspection.submitted_at.desc()).all()

    road_map = {
        r.id: r
        for r in db.query(Road).filter(Road.org_id == current_user.org_id).all()
    }

    results: list[InspectionDetailOut] = []
    search_lower = search.strip().lower() if search else None
    for insp in inspections:
        if not can_view_inspection(db, current_user, insp):
            continue
        road = road_map.get(insp.road_id)
        if responsibility and (road is None or road.responsibility_type != responsibility):
            continue
        if search_lower:
            haystack = f"{insp.code} {insp.notes} {insp.chainage or ''} {road.code if road else ''} {road.name if road else ''}".lower()
            if search_lower not in haystack:
                continue
        detail = build_inspection_detail(db, insp)
        if priority_band and (detail.priority is None or detail.priority.band != priority_band):
            continue
        if overdue_only and not detail.is_overdue:
            continue
        results.append(detail)

    return results


@router.get("/{inspection_id}", response_model=InspectionDetailOut)
def get_inspection(
    inspection_id: str,
    current_user: User = Depends(
        require_permission(Permission.INSPECTION_VIEW_ALL, Permission.INSPECTION_VIEW_SCOPED)
    ),
    db: Session = Depends(get_db),
):
    inspection = get_org_record_or_404(db, Inspection, inspection_id, current_user.org_id, label="Inspection")
    if not can_view_inspection(db, current_user, inspection):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have access to this inspection.",
        )
    return build_inspection_detail(db, inspection)


@router.post("", response_model=InspectionDetailOut, status_code=status.HTTP_201_CREATED)
def create_inspection(
    payload: InspectionCreate,
    current_user: User = Depends(require_permission(Permission.INSPECTION_CREATE)),
    db: Session = Depends(get_db),
):
    road = get_org_record_or_404(db, Road, payload.road_id, current_user.org_id, label="Road")

    if payload.assignment_id:
        assignment = get_org_record_or_404(
            db, InspectionAssignment, payload.assignment_id, current_user.org_id, label="Inspection assignment"
        )
        assignment.status = "completed"

    code = _next_inspection_code(db, current_user.org_id)
    inspection = Inspection(
        org_id=current_user.org_id,
        code=code,
        image_url=payload.image_url,
        thumbnail_url=payload.thumbnail_url,
        image_width=payload.image_width,
        image_height=payload.image_height,
        latitude=payload.latitude,
        longitude=payload.longitude,
        location_source=payload.location_source,
        road_id=road.id,
        chainage=payload.chainage,
        inspection_date=payload.inspection_date,
        notes=payload.notes,
        submitted_by=current_user.id,
        status="New",
        severity=payload.severity,
        ai_suggested_severity=None,
        sensitive_places=list(payload.sensitive_places),
        sensitive_place_note=payload.sensitive_place_note,
        is_sample=False,
    )
    db.add(inspection)
    db.flush()

    log_activity(
        db=db,
        org_id=current_user.org_id,
        entity_type="inspection",
        entity_id=inspection.id,
        actor=current_user,
        action="inspection.submitted",
        to_status="New",
        summary=f"Submitted inspection {inspection.code} on {road.code}",
    )

    if payload.run_ai_detection:
        local_path = resolve_local_upload_path(inspection.image_url, current_user.org_id)
        try:
            outcome = run_pothole_detection(
                image_path=local_path,
                image_identifier=inspection.image_url,
                image_width=inspection.image_width,
                image_height=inspection.image_height,
            )
        except FileNotFoundError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Uploaded image file not found on disk. Upload via /api/v1/inspections/upload-image first.",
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

    recompute_priority_snapshot(db, inspection, road)
    detect_recurrence_for_inspection(db, inspection, current_user)

    for role in (Role.OWNER.value, Role.ADMIN.value, Role.OPERATIONS_MANAGER.value):
        create_notification(
            db=db,
            org_id=current_user.org_id,
            recipient_role=role,
            title="New inspection submitted",
            body=f"{inspection.code} submitted on {road.code} ({road.name}).",
            entity_url=f"/app/inspections/{inspection.id}",
        )

    db.commit()
    db.refresh(inspection)
    return build_inspection_detail(db, inspection)


@router.post("/{inspection_id}/start-review", response_model=InspectionDetailOut)
def start_review(
    inspection_id: str,
    current_user: User = Depends(require_permission(Permission.INSPECTION_START_REVIEW)),
    db: Session = Depends(get_db),
):
    inspection = get_org_record_or_404(db, Inspection, inspection_id, current_user.org_id, label="Inspection")
    check = validate_transition(
        inspection.status,
        "Under Review",
        TransitionContext(role=current_user.role),
    )
    if not check.allowed:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=check.error)

    old_status = inspection.status
    inspection.status = "Under Review"
    log_activity(
        db=db,
        org_id=current_user.org_id,
        entity_type="inspection",
        entity_id=inspection.id,
        actor=current_user,
        action="inspection.review_started",
        from_status=old_status,
        to_status="Under Review",
        summary=f"Started review for {inspection.code}",
    )
    db.commit()
    db.refresh(inspection)
    return build_inspection_detail(db, inspection)


@router.patch("/{inspection_id}/review-inputs", response_model=InspectionDetailOut)
def update_review_inputs(
    inspection_id: str,
    payload: InspectionReviewInputsUpdate,
    current_user: User = Depends(require_permission(Permission.SEVERITY_SET, Permission.PRIORITY_ADJUST_INPUTS)),
    db: Session = Depends(get_db),
):
    inspection = get_org_record_or_404(db, Inspection, inspection_id, current_user.org_id, label="Inspection")
    if not can_view_inspection(db, current_user, inspection):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")

    if current_user.role == Role.FIELD_INSPECTOR.value:
        if inspection.submitted_by != current_user.id or inspection.status not in ("New", "Under Review"):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Field inspectors can only update severity/notes on their own open inspections.",
            )
        if payload.sensitive_places is not None or payload.sensitive_place_note is not None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only operations managers, admins, or owners can adjust sensitive place priority inputs.",
            )

    if payload.severity is not None:
        inspection.severity = payload.severity
    if payload.sensitive_places is not None:
        inspection.sensitive_places = list(dict.fromkeys(payload.sensitive_places))
    if payload.sensitive_place_note is not None:
        inspection.sensitive_place_note = payload.sensitive_place_note
    if payload.notes is not None:
        inspection.notes = payload.notes

    road = get_org_record_or_404(db, Road, inspection.road_id, current_user.org_id, label="Road")
    recompute_priority_snapshot(db, inspection, road)

    log_activity(
        db=db,
        org_id=current_user.org_id,
        entity_type="inspection",
        entity_id=inspection.id,
        actor=current_user,
        action="inspection.review_inputs_updated",
        summary=f"Updated review/priority inputs for {inspection.code} (severity={inspection.severity})",
    )
    db.commit()
    db.refresh(inspection)
    return build_inspection_detail(db, inspection)
