from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.api.deps import get_org_record_or_404, require_permission
from app.api.routes.inspections import build_inspection_detail
from app.core.database import get_db
from app.core.rbac import Permission, Role, has_permission
from app.models.domain import (
    Crew,
    CrewMember,
    Detection,
    Inspection,
    RepairEvidence,
    RepairTask,
    Road,
    User,
)
from app.schemas.inspections import InspectionDetailOut
from app.schemas.repairs import (
    RepairAssignRequest,
    RepairEvidenceOut,
    RepairProgressRequest,
    RepairReassignRequest,
    RepairReopenRequest,
    RepairTaskOut,
)
from app.services.audit import create_notification, log_activity
from app.services.signed_urls import sign_image_url, sign_image_urls, strip_upload_signature
from app.services.state_machine import (
    TransitionContext,
    is_inspection_overdue,
    validate_transition,
)


router = APIRouter(tags=["repairs"])


def _serialize_repair(task: RepairTask) -> RepairTaskOut:
    out = RepairTaskOut.model_validate(task)
    out.is_overdue = is_inspection_overdue(task.status, task.due_date)
    return out


def _user_crew_ids(db: Session, user: User) -> list[str]:
    return [
        cm.crew_id
        for cm in db.query(CrewMember)
        .filter(CrewMember.org_id == user.org_id, CrewMember.user_id == user.id)
        .all()
    ]


def _inspector_repair_conditions(db: Session, user: User) -> list:
    crew_ids = _user_crew_ids(db, user)
    submitted_ids = [
        row[0]
        for row in db.query(Inspection.id)
        .filter(Inspection.org_id == user.org_id, Inspection.submitted_by == user.id)
        .all()
    ]
    conditions = []
    if crew_ids:
        conditions.append(RepairTask.crew_id.in_(crew_ids))
    if submitted_ids:
        conditions.append(RepairTask.inspection_id.in_(submitted_ids))
    return conditions


def _can_inspector_access_task(
    db: Session, user: User, task: RepairTask, inspection: Inspection | None = None
) -> bool:
    if task.crew_id in _user_crew_ids(db, user):
        return True
    if inspection is None:
        inspection = (
            db.query(Inspection)
            .filter(Inspection.org_id == user.org_id, Inspection.id == task.inspection_id)
            .first()
        )
    return inspection is not None and inspection.submitted_by == user.id


@router.get("/repairs", response_model=list[RepairTaskOut])
def list_repairs(
    current_user: User = Depends(require_permission(Permission.REPAIR_VIEW_ALL, Permission.REPAIR_VIEW_ASSIGNED)),
    db: Session = Depends(get_db),
):
    query = db.query(RepairTask).filter(RepairTask.org_id == current_user.org_id)
    if not has_permission(current_user.role, Permission.REPAIR_VIEW_ALL):
        conditions = _inspector_repair_conditions(db, current_user)
        if not conditions:
            return []
        query = query.filter(or_(*conditions))
    tasks = query.order_by(RepairTask.assignment_date.desc()).all()
    return [_serialize_repair(t) for t in tasks]


@router.get("/repairs/workspace", response_model=list[InspectionDetailOut])
def list_repairs_workspace(
    current_user: User = Depends(require_permission(Permission.REPAIR_VIEW_ALL, Permission.REPAIR_VIEW_ASSIGNED)),
    db: Session = Depends(get_db),
):
    """
    Return enriched repair-board inspections (assignable Under Review/Reopened items for managers,
    plus repairs linked to submitted inspections or assigned crews for field_inspector).
    """
    if has_permission(current_user.role, Permission.REPAIR_VIEW_ALL):
        inspections = (
            db.query(Inspection)
            .filter(
                Inspection.org_id == current_user.org_id,
                Inspection.status.in_(
                    (
                        "Under Review",
                        "Reopened",
                        "Assigned",
                        "In Progress",
                        "Awaiting Verification",
                        "Verified",
                        "Needs Rework",
                    )
                ),
            )
            .order_by(Inspection.submitted_at.desc())
            .all()
        )
        return [build_inspection_detail(db, insp) for insp in inspections]

    conditions = _inspector_repair_conditions(db, current_user)
    if not conditions:
        return []
    tasks = (
        db.query(RepairTask)
        .filter(RepairTask.org_id == current_user.org_id, or_(*conditions))
        .order_by(RepairTask.assignment_date.desc())
        .all()
    )
    insp_ids = [t.inspection_id for t in tasks]
    if not insp_ids:
        return []
    inspections = (
        db.query(Inspection)
        .filter(Inspection.org_id == current_user.org_id, Inspection.id.in_(insp_ids))
        .order_by(Inspection.submitted_at.desc())
        .all()
    )
    return [build_inspection_detail(db, insp) for insp in inspections]


@router.get("/repairs/{repair_task_id}", response_model=RepairTaskOut)
def get_repair(
    repair_task_id: str,
    current_user: User = Depends(require_permission(Permission.REPAIR_VIEW_ALL, Permission.REPAIR_VIEW_ASSIGNED)),
    db: Session = Depends(get_db),
):
    task = get_org_record_or_404(db, RepairTask, repair_task_id, current_user.org_id, label="Repair task")
    if not has_permission(current_user.role, Permission.REPAIR_VIEW_ALL):
        if not _can_inspector_access_task(db, current_user, task):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only view repair tasks linked to your inspections or assigned to your crew.",
            )
    return _serialize_repair(task)


@router.get("/repairs/{repair_task_id}/evidence", response_model=RepairEvidenceOut | None)
def get_repair_evidence(
    repair_task_id: str,
    current_user: User = Depends(require_permission(Permission.REPAIR_VIEW_ALL, Permission.REPAIR_VIEW_ASSIGNED)),
    db: Session = Depends(get_db),
):
    task = get_org_record_or_404(db, RepairTask, repair_task_id, current_user.org_id, label="Repair task")
    if not has_permission(current_user.role, Permission.REPAIR_VIEW_ALL):
        if not _can_inspector_access_task(db, current_user, task):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
    ev = (
        db.query(RepairEvidence)
        .filter(RepairEvidence.org_id == current_user.org_id, RepairEvidence.repair_task_id == task.id)
        .first()
    )
    if ev is None:
        return None
    out = RepairEvidenceOut.model_validate(ev)
    out.before_image_url = sign_image_url(out.before_image_url, current_user.org_id) or out.before_image_url
    out.after_image_urls = sign_image_urls(list(out.after_image_urls or []), current_user.org_id)
    return out


@router.post("/inspections/{inspection_id}/assign-repair", response_model=InspectionDetailOut)
def assign_repair(
    inspection_id: str,
    payload: RepairAssignRequest,
    current_user: User = Depends(require_permission(Permission.REPAIR_ASSIGN)),
    db: Session = Depends(get_db),
):
    inspection = get_org_record_or_404(db, Inspection, inspection_id, current_user.org_id, label="Inspection")
    road = get_org_record_or_404(db, Road, inspection.road_id, current_user.org_id, label="Road")
    crew = get_org_record_or_404(db, Crew, payload.crew_id, current_user.org_id, label="Crew")

    confirmed_count = (
        db.query(Detection)
        .filter(
            Detection.org_id == current_user.org_id,
            Detection.inspection_id == inspection.id,
            Detection.review_status == "confirmed",
        )
        .count()
    )

    check = validate_transition(
        inspection.status,
        "Assigned",
        TransitionContext(
            role=current_user.role,
            confirmed_detections_count=confirmed_count,
            road_responsibility=road.responsibility_type,
            crew_id=crew.id,
            due_date=payload.due_date,
        ),
    )
    if not check.allowed:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=check.error)

    old_status = inspection.status
    now = datetime.now(timezone.utc)
    existing_task = (
        db.query(RepairTask)
        .filter(RepairTask.org_id == current_user.org_id, RepairTask.inspection_id == inspection.id)
        .first()
    )
    if existing_task is None:
        task = RepairTask(
            org_id=current_user.org_id,
            inspection_id=inspection.id,
            crew_id=crew.id,
            assigned_by=current_user.id,
            assignment_date=now,
            due_date=payload.due_date,
            contract_override_note=payload.contract_override_note,
            status="Assigned",
            notes=payload.notes,
            is_sample=False,
        )
        db.add(task)
    else:
        existing_task.crew_id = crew.id
        existing_task.assigned_by = current_user.id
        existing_task.assignment_date = now
        existing_task.due_date = payload.due_date
        existing_task.contract_override_note = payload.contract_override_note
        existing_task.status = "Assigned"
        existing_task.notes = payload.notes

    inspection.status = "Assigned"
    log_activity(
        db=db,
        org_id=current_user.org_id,
        entity_type="repair",
        entity_id=inspection.id,
        actor=current_user,
        action="repair.assigned",
        from_status=old_status,
        to_status="Assigned",
        summary=f"Assigned repair for {inspection.code} on {road.code} to crew {crew.name} (due {payload.due_date})",
    )

    crew_members = (
        db.query(CrewMember)
        .filter(CrewMember.org_id == current_user.org_id, CrewMember.crew_id == crew.id)
        .all()
    )
    for cm in crew_members:
        create_notification(
            db=db,
            org_id=current_user.org_id,
            recipient_user_id=cm.user_id,
            title="New repair job assigned",
            body=f"{inspection.code} on {road.code} assigned to {crew.name}. Due {payload.due_date}.",
            entity_url=f"/app/repairs/{inspection.id}",
        )

    db.commit()
    db.refresh(inspection)
    return build_inspection_detail(db, inspection)


@router.patch("/repairs/{repair_task_id}/reassign", response_model=RepairTaskOut)
def reassign_repair(
    repair_task_id: str,
    payload: RepairReassignRequest,
    current_user: User = Depends(require_permission(Permission.REPAIR_REASSIGN)),
    db: Session = Depends(get_db),
):
    task = get_org_record_or_404(db, RepairTask, repair_task_id, current_user.org_id, label="Repair task")
    if task.status == "Verified":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot reassign a repair task in '{task.status}' status.",
        )
    crew = get_org_record_or_404(db, Crew, payload.crew_id, current_user.org_id, label="Crew")
    task.crew_id = crew.id

    log_activity(
        db=db,
        org_id=current_user.org_id,
        entity_type="repair",
        entity_id=task.id,
        actor=current_user,
        action="repair.reassigned",
        summary=f"Reassigned repair task {task.id} to crew {crew.name}",
    )
    db.commit()
    db.refresh(task)
    return _serialize_repair(task)


@router.patch("/repairs/{repair_task_id}/progress", response_model=InspectionDetailOut)
def update_repair_progress(
    repair_task_id: str,
    payload: RepairProgressRequest,
    current_user: User = Depends(require_permission(Permission.REPAIR_UPDATE_PROGRESS)),
    db: Session = Depends(get_db),
):
    task = get_org_record_or_404(db, RepairTask, repair_task_id, current_user.org_id, label="Repair task")
    inspection = get_org_record_or_404(db, Inspection, task.inspection_id, current_user.org_id, label="Inspection")
    if not _can_inspector_access_task(db, current_user, task, inspection):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only update progress on repairs linked to your inspections or assigned to your crew.",
        )

    evidence = (
        db.query(RepairEvidence)
        .filter(RepairEvidence.org_id == current_user.org_id, RepairEvidence.repair_task_id == task.id)
        .first()
    )
    if payload.after_image_urls is not None or payload.notes is not None:
        cleaned_urls = [
            strip_upload_signature(u.strip())
            for u in (payload.after_image_urls or [])
            if u.strip()
        ]
        if evidence is None:
            evidence = RepairEvidence(
                org_id=current_user.org_id,
                repair_task_id=task.id,
                before_image_url=inspection.image_url,
                after_image_urls=cleaned_urls,
                notes=payload.notes or "",
                uploaded_by=current_user.id,
                is_sample=False,
            )
            db.add(evidence)
        else:
            if payload.after_image_urls is not None:
                merged = list(dict.fromkeys(list(evidence.after_image_urls or []) + cleaned_urls))
                evidence.after_image_urls = merged
            if payload.notes is not None:
                evidence.notes = payload.notes
            evidence.uploaded_by = current_user.id
            evidence.uploaded_at = datetime.now(timezone.utc)
        db.flush()

    after_count = len(evidence.after_image_urls or []) if evidence else 0
    check = validate_transition(
        inspection.status,
        payload.status,
        TransitionContext(role=current_user.role, after_photo_count=after_count),
    )
    if not check.allowed:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=check.error)

    old_status = inspection.status
    inspection.status = payload.status
    task.status = payload.status
    if payload.status == "Awaiting Verification":
        inspection.unable_to_confirm_flag = None

    log_activity(
        db=db,
        org_id=current_user.org_id,
        entity_type="repair",
        entity_id=task.id,
        actor=current_user,
        action="repair.progress_updated",
        from_status=old_status,
        to_status=payload.status,
        summary=f"Updated repair for {inspection.code} from {old_status} to {payload.status}",
    )

    if payload.status == "Awaiting Verification":
        create_notification(
            db=db,
            org_id=current_user.org_id,
            recipient_role=Role.OPERATIONS_MANAGER.value,
            title="Repair awaiting verification",
            body=f"{inspection.code} has after-repair evidence and is ready for verification.",
            entity_url=f"/app/verification/{inspection.id}",
        )

    db.commit()
    db.refresh(inspection)
    return build_inspection_detail(db, inspection)


@router.post("/inspections/{inspection_id}/reopen", response_model=InspectionDetailOut)
def reopen_repair(
    inspection_id: str,
    payload: RepairReopenRequest,
    current_user: User = Depends(require_permission(Permission.REPAIR_REOPEN)),
    db: Session = Depends(get_db),
):
    inspection = get_org_record_or_404(db, Inspection, inspection_id, current_user.org_id, label="Inspection")
    check = validate_transition(
        inspection.status,
        "Reopened",
        TransitionContext(role=current_user.role, reason=payload.reason),
    )
    if not check.allowed:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=check.error)

    old_status = inspection.status
    inspection.status = "Reopened"
    task = (
        db.query(RepairTask)
        .filter(RepairTask.org_id == current_user.org_id, RepairTask.inspection_id == inspection.id)
        .first()
    )
    if task is not None:
        task.status = "Reopened"

    log_activity(
        db=db,
        org_id=current_user.org_id,
        entity_type="repair",
        entity_id=inspection.id,
        actor=current_user,
        action="repair.reopened",
        from_status=old_status,
        to_status="Reopened",
        reason=payload.reason.strip(),
        summary=f"Reopened {inspection.code}: {payload.reason.strip()}",
    )
    db.commit()
    db.refresh(inspection)
    return build_inspection_detail(db, inspection)
