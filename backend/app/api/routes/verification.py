from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.api.deps import get_org_record_or_404, require_permission
from app.api.routes.inspections import build_inspection_detail
from app.core.database import get_db
from app.core.rbac import Permission, Role
from app.models.domain import (
    CrewMember,
    Inspection,
    RepairEvidence,
    RepairTask,
    User,
    VerificationDecision,
)
from app.schemas.inspections import InspectionDetailOut
from app.schemas.repairs import VerificationDecisionCreate, VerificationDecisionOut
from app.services.audit import create_notification, log_activity
from app.services.state_machine import TransitionContext, validate_transition


router = APIRouter(prefix="/verification", tags=["verification"])


@router.get("/queue", response_model=list[InspectionDetailOut])
def list_verification_queue(
    current_user: User = Depends(require_permission(Permission.VERIFICATION_VIEW_QUEUE)),
    db: Session = Depends(get_db),
):
    evidence_inspection_ids = (
        db.query(RepairTask.inspection_id)
        .join(RepairEvidence, RepairEvidence.repair_task_id == RepairTask.id)
        .filter(RepairTask.org_id == current_user.org_id)
    )
    inspections = (
        db.query(Inspection)
        .filter(
            Inspection.org_id == current_user.org_id,
            or_(
                Inspection.status.in_(("Awaiting Verification", "Verified", "Needs Rework")),
                Inspection.id.in_(evidence_inspection_ids),
            ),
        )
        .order_by(Inspection.submitted_at.desc())
        .all()
    )
    return [build_inspection_detail(db, insp) for insp in inspections]


@router.get("/{inspection_id}/decisions", response_model=list[VerificationDecisionOut])
def list_verification_decisions(
    inspection_id: str,
    current_user: User = Depends(require_permission(Permission.VERIFICATION_VIEW_QUEUE)),
    db: Session = Depends(get_db),
):
    get_org_record_or_404(db, Inspection, inspection_id, current_user.org_id, label="Inspection")
    return (
        db.query(VerificationDecision)
        .filter(
            VerificationDecision.org_id == current_user.org_id,
            VerificationDecision.inspection_id == inspection_id,
        )
        .order_by(VerificationDecision.decided_at.desc())
        .all()
    )


@router.post("/{inspection_id}/decide", response_model=InspectionDetailOut)
def record_verification_decision(
    inspection_id: str,
    payload: VerificationDecisionCreate,
    current_user: User = Depends(require_permission(Permission.VERIFICATION_DECIDE)),
    db: Session = Depends(get_db),
):
    inspection = get_org_record_or_404(db, Inspection, inspection_id, current_user.org_id, label="Inspection")
    task = (
        db.query(RepairTask)
        .filter(RepairTask.org_id == current_user.org_id, RepairTask.inspection_id == inspection.id)
        .first()
    )
    if task is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No repair task exists for this inspection.",
        )

    if inspection.status != "Awaiting Verification":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Verification decisions can only be recorded when status is 'Awaiting Verification' (currently '{inspection.status}').",
        )

    reason = payload.reason.strip()
    if len(reason) < 3:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A human verification reason (at least 3 characters) is required.",
        )

    now = datetime.now(timezone.utc)
    if payload.outcome != "Unable to Confirm":
        check = validate_transition(
            inspection.status,
            payload.outcome,
            TransitionContext(role=current_user.role, reason=reason),
        )
        if not check.allowed:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=check.error)

    decision = VerificationDecision(
        org_id=current_user.org_id,
        repair_task_id=task.id,
        inspection_id=inspection.id,
        outcome=payload.outcome,
        reason=reason,
        reviewer_id=current_user.id,
        reviewer_name=current_user.name,
        decided_at=now,
        is_sample=False,
    )
    db.add(decision)

    old_status = inspection.status
    if payload.outcome == "Unable to Confirm":
        # Remains in Awaiting Verification, flagged for follow-up evidence
        inspection.unable_to_confirm_flag = {
            "reason": reason,
            "decided_by": current_user.name,
            "decided_at": now.isoformat(),
        }
    else:
        inspection.status = payload.outcome
        task.status = payload.outcome
        inspection.unable_to_confirm_flag = None

    log_activity(
        db=db,
        org_id=current_user.org_id,
        entity_type="verification",
        entity_id=inspection.id,
        actor=current_user,
        action="verification.decided",
        from_status=old_status,
        to_status=inspection.status,
        reason=reason,
        summary=f"Verification decision for {inspection.code}: {payload.outcome} ({reason})",
    )

    for role in (Role.OWNER.value, Role.ADMIN.value, Role.OPERATIONS_MANAGER.value):
        create_notification(
            db=db,
            org_id=current_user.org_id,
            recipient_role=role,
            title=f"Verification: {payload.outcome}",
            body=f"{inspection.code} marked '{payload.outcome}' by {current_user.name}.",
            entity_url=f"/app/verification/{inspection.id}",
        )

    if payload.outcome in ("Needs Rework", "Unable to Confirm"):
        crew_members = (
            db.query(CrewMember)
            .filter(CrewMember.org_id == current_user.org_id, CrewMember.crew_id == task.crew_id)
            .all()
        )
        for cm in crew_members:
            create_notification(
                db=db,
                org_id=current_user.org_id,
                recipient_user_id=cm.user_id,
                title=f"Verification follow-up: {payload.outcome}",
                body=f"{inspection.code}: {reason}",
                entity_url=f"/app/repairs/{inspection.id}",
            )

    db.commit()
    db.refresh(inspection)
    return build_inspection_detail(db, inspection)
