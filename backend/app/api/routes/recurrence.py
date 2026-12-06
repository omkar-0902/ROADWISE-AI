from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_org_record_or_404, require_permission
from app.core.database import get_db
from app.core.rbac import Permission
from app.models.domain import (
    Inspection,
    RecurrenceFlag,
    RepairEvidence,
    RepairTask,
    Road,
    User,
)
from app.schemas.repairs import RecurrenceFlagOut, RecurrenceReviewRequest
from app.services.audit import log_activity
from app.services.priority import recompute_priority_snapshot
from app.services.signed_urls import sign_image_urls


router = APIRouter(prefix="/recurrence", tags=["recurrence"])


def _enrich_recurrence_flag(db: Session, flag: RecurrenceFlag) -> RecurrenceFlagOut:
    out = RecurrenceFlagOut.model_validate(flag)
    new_insp = (
        db.query(Inspection)
        .filter(Inspection.org_id == flag.org_id, Inspection.id == flag.new_inspection_id)
        .first()
    )
    prior_insp = (
        db.query(Inspection)
        .filter(Inspection.org_id == flag.org_id, Inspection.id == flag.prior_inspection_id)
        .first()
    )
    prior_task = (
        db.query(RepairTask)
        .filter(RepairTask.org_id == flag.org_id, RepairTask.id == flag.prior_repair_task_id)
        .first()
    )
    prior_evidence = (
        db.query(RepairEvidence)
        .filter(
            RepairEvidence.org_id == flag.org_id,
            RepairEvidence.repair_task_id == flag.prior_repair_task_id,
        )
        .first()
    )
    road = db.query(Road).filter(Road.org_id == flag.org_id, Road.id == flag.road_id).first()

    out.new_inspection_code = new_insp.code if new_insp else None
    out.prior_inspection_code = prior_insp.code if prior_insp else None
    out.prior_inspection_date = prior_insp.inspection_date if prior_insp else None
    out.prior_repair_status = prior_task.status if prior_task else None
    out.prior_repair_due_date = prior_task.due_date if prior_task else None
    out.prior_after_image_urls = (
        sign_image_urls(list(prior_evidence.after_image_urls or []), flag.org_id)
        if prior_evidence
        else []
    )
    out.road_code = road.code if road else None
    out.road_name = road.name if road else None
    return out


@router.get("/flags", response_model=list[RecurrenceFlagOut])
def list_recurrence_flags(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    current_user: User = Depends(require_permission(Permission.RECURRENCE_VIEW)),
    db: Session = Depends(get_db),
):
    query = db.query(RecurrenceFlag).filter(RecurrenceFlag.org_id == current_user.org_id)
    if status_filter:
        query = query.filter(RecurrenceFlag.status == status_filter)
    flags = query.order_by(RecurrenceFlag.created_at.desc()).all()
    return [_enrich_recurrence_flag(db, f) for f in flags]


@router.get("/flags/{flag_id}", response_model=RecurrenceFlagOut)
def get_recurrence_flag(
    flag_id: str,
    current_user: User = Depends(require_permission(Permission.RECURRENCE_VIEW)),
    db: Session = Depends(get_db),
):
    flag = get_org_record_or_404(db, RecurrenceFlag, flag_id, current_user.org_id, label="Recurrence flag")
    return _enrich_recurrence_flag(db, flag)


@router.post("/flags/{flag_id}/review", response_model=RecurrenceFlagOut)
def review_recurrence_flag(
    flag_id: str,
    payload: RecurrenceReviewRequest,
    current_user: User = Depends(require_permission(Permission.RECURRENCE_REVIEW)),
    db: Session = Depends(get_db),
):
    flag = get_org_record_or_404(db, RecurrenceFlag, flag_id, current_user.org_id, label="Recurrence flag")
    if flag.status != "pending":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Recurrence flag has already been {flag.status}.",
        )

    reason = payload.reason.strip()
    flag.status = payload.decision
    flag.reviewed_by = current_user.id
    flag.reviewed_at = datetime.now(timezone.utc)
    flag.reason = reason
    db.flush()

    new_inspection = get_org_record_or_404(
        db, Inspection, flag.new_inspection_id, current_user.org_id, label="Inspection"
    )
    road = get_org_record_or_404(db, Road, new_inspection.road_id, current_user.org_id, label="Road")
    recompute_priority_snapshot(db, new_inspection, road)

    log_activity(
        db=db,
        org_id=current_user.org_id,
        entity_type="recurrence",
        entity_id=flag.id,
        actor=current_user,
        action=f"recurrence.{payload.decision}",
        reason=reason,
        summary=f"Human reviewer {payload.decision} recurrence flag for {new_inspection.code}: {reason}",
    )
    db.commit()
    db.refresh(flag)
    return _enrich_recurrence_flag(db, flag)
