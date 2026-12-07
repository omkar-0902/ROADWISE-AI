import csv
import io
from collections import Counter
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_org_record_or_404, require_permission
from app.api.routes.inspections import can_view_inspection
from app.core.database import get_db
from app.core.rbac import Permission, has_permission
from app.models.domain import (
    ActivityEvent,
    Detection,
    Inspection,
    Notification,
    PrioritySnapshot,
    RecurrenceFlag,
    RepairTask,
    Road,
    User,
    VerificationDecision,
)
from app.schemas.analytics import ActivityEventOut, AnalyticsSummaryOut, NotificationOut
from app.services.state_machine import is_inspection_overdue


router = APIRouter(tags=["analytics"])


@router.get("/analytics/summary", response_model=AnalyticsSummaryOut)
def get_analytics_summary(
    current_user: User = Depends(require_permission(Permission.ANALYTICS_VIEW)),
    db: Session = Depends(get_db),
):
    org_id = current_user.org_id
    inspections = db.query(Inspection).filter(Inspection.org_id == org_id).all()
    snapshots = {
        s.inspection_id: s
        for s in db.query(PrioritySnapshot).filter(PrioritySnapshot.org_id == org_id).all()
    }
    repairs = db.query(RepairTask).filter(RepairTask.org_id == org_id).all()
    flags = db.query(RecurrenceFlag).filter(RecurrenceFlag.org_id == org_id).all()
    decisions = db.query(VerificationDecision).filter(VerificationDecision.org_id == org_id).all()
    detections = db.query(Detection).filter(Detection.org_id == org_id).all()

    status_counts = Counter(i.status for i in inspections)
    band_counts = Counter(
        snapshots[i.id].band if i.id in snapshots else "Low" for i in inspections
    )
    outcome_counts = Counter(d.outcome for d in decisions)
    det_review_counts = Counter(d.review_status for d in detections)

    overdue_count = sum(1 for t in repairs if is_inspection_overdue(t.status, t.due_date))
    pending_repairs = sum(
        1 for t in repairs if t.status in ("Assigned", "In Progress", "Needs Rework", "Reopened")
    )

    pending_rec = sum(1 for f in flags if f.status == "pending")
    confirmed_rec = sum(1 for f in flags if f.status == "confirmed")

    return AnalyticsSummaryOut(
        org_id=org_id,
        total_inspections=len(inspections),
        by_status=dict(status_counts),
        by_priority_band=dict(band_counts),
        by_verification_outcome=dict(outcome_counts),
        by_detection_review_status=dict(det_review_counts),
        high_or_critical_count=band_counts.get("High", 0) + band_counts.get("Critical", 0),
        pending_repairs_count=pending_repairs,
        overdue_repairs_count=overdue_count,
        awaiting_verification_count=status_counts.get("Awaiting Verification", 0),
        verified_count=status_counts.get("Verified", 0),
        pending_recurrence_flags=pending_rec,
        confirmed_recurrence_flags=confirmed_rec,
        possible_recurrence_cases=pending_rec + confirmed_rec,
    )


@router.get("/analytics/export.csv")
def export_inspections_csv(
    current_user: User = Depends(require_permission(Permission.REPORTS_EXPORT)),
    db: Session = Depends(get_db),
):
    org_id = current_user.org_id
    inspections = (
        db.query(Inspection)
        .filter(Inspection.org_id == org_id)
        .order_by(Inspection.submitted_at.desc())
        .all()
    )
    roads = {r.id: r for r in db.query(Road).filter(Road.org_id == org_id).all()}
    snapshots = {
        s.inspection_id: s
        for s in db.query(PrioritySnapshot).filter(PrioritySnapshot.org_id == org_id).all()
    }
    repairs = {
        t.inspection_id: t
        for t in db.query(RepairTask).filter(RepairTask.org_id == org_id).all()
    }

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(
        [
            "Inspection Code",
            "Road Code",
            "Road Name",
            "Responsibility",
            "Status",
            "Severity (Human)",
            "Priority Score",
            "Priority Band",
            "Inspection Date",
            "Repair Due Date",
            "Overdue",
            "Latitude",
            "Longitude",
        ]
    )

    for insp in inspections:
        road = roads.get(insp.road_id)
        snap = snapshots.get(insp.id)
        task = repairs.get(insp.id)
        overdue = is_inspection_overdue(insp.status, task.due_date if task else None)
        writer.writerow(
            [
                insp.code,
                road.code if road else "",
                road.name if road else "",
                road.responsibility_type if road else "",
                insp.status,
                insp.severity or "",
                snap.score if snap else 0,
                snap.band if snap else "Low",
                insp.inspection_date,
                task.due_date if task else "",
                "Yes" if overdue else "No",
                insp.latitude,
                insp.longitude,
            ]
        )

    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="roadwise-inspections-export.csv"'},
    )


@router.get("/activity", response_model=list[ActivityEventOut])
def list_activity(
    entity_id: Optional[str] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not has_permission(current_user.role, Permission.ACTIVITY_VIEW_ORG):
        if not entity_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Organisation-wide activity feed requires manager, admin, or owner access.",
            )
        insp = (
            db.query(Inspection)
            .filter(Inspection.org_id == current_user.org_id, Inspection.id == entity_id)
            .first()
        )
        if insp is None or not can_view_inspection(db, current_user, insp):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")

    query = db.query(ActivityEvent).filter(ActivityEvent.org_id == current_user.org_id)
    if entity_id:
        query = query.filter(ActivityEvent.entity_id == entity_id)
    return query.order_by(ActivityEvent.created_at.desc()).limit(200).all()


@router.get("/notifications", response_model=list[NotificationOut])
def list_notifications(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(Notification)
        .filter(
            Notification.org_id == current_user.org_id,
            or_(
                Notification.recipient_user_id == current_user.id,
                Notification.recipient_role == current_user.role,
            ),
        )
        .order_by(Notification.created_at.desc())
        .limit(100)
        .all()
    )


@router.post("/notifications/{notification_id}/read", status_code=status.HTTP_204_NO_CONTENT)
def mark_notification_read(
    notification_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    notif = get_org_record_or_404(db, Notification, notification_id, current_user.org_id, label="Notification")
    if notif.recipient_user_id not in (None, current_user.id) or (
        notif.recipient_user_id is None and notif.recipient_role != current_user.role
    ):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Cannot modify another user's notification.")
    notif.read = True
    db.commit()


@router.post("/notifications/read-all", status_code=status.HTTP_204_NO_CONTENT)
def mark_all_notifications_read(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    items = (
        db.query(Notification)
        .filter(
            Notification.org_id == current_user.org_id,
            Notification.read.is_(False),
            or_(
                Notification.recipient_user_id == current_user.id,
                Notification.recipient_role == current_user.role,
            ),
        )
        .all()
    )
    for item in items:
        item.read = True
    db.commit()
