from datetime import datetime, timezone
from typing import Optional

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.domain import Inspection, PrioritySnapshot, RecurrenceFlag, Road


def get_priority_band(score: int) -> str:
    if score >= 80:
        return "Critical"
    if score >= 60:
        return "High"
    if score >= 35:
        return "Medium"
    return "Low"


def compute_priority_score(
    *,
    severity: Optional[str],
    road_importance: str,
    sensitive_places: list[str],
    has_confirmed_recurrence: bool,
    submitted_at: datetime,
    now: Optional[datetime] = None,
    ai_suggested_severity: Optional[str] = None,
) -> dict:
    settings = get_settings()

    # Human-set/overridden severity takes precedence; otherwise fall back to AI suggestion
    effective_severity = severity or ai_suggested_severity
    severity_pts = settings.priority_severity_points.get(effective_severity or "", 0)
    road_pts = settings.priority_road_importance_points.get(road_importance, 0)
    sensitive_pts = settings.priority_sensitive_place_points if len(sensitive_places) > 0 else 0
    recurrence_pts = settings.priority_recurrence_points if has_confirmed_recurrence else 0

    current = now or datetime.now(timezone.utc)
    sub_dt = submitted_at if submitted_at.tzinfo is not None else submitted_at.replace(tzinfo=timezone.utc)
    days_waiting = max(0.0, (current - sub_dt).total_seconds() / 86400.0)
    waiting_pts = min(
        settings.priority_waiting_time_max_points,
        round((days_waiting / settings.priority_waiting_time_max_days) * settings.priority_waiting_time_max_points),
    )

    total = min(100, max(0, severity_pts + road_pts + sensitive_pts + recurrence_pts + waiting_pts))
    return {
        "score": total,
        "band": get_priority_band(total),
        "factors": {
            "severity": severity_pts,
            "road_importance": road_pts,
            "sensitive_places": sensitive_pts,
            "recurrence": recurrence_pts,
            "waiting_time": waiting_pts,
        },
    }


def recompute_priority_snapshot(
    db: Session,
    inspection: Inspection,
    road: Road,
    now: Optional[datetime] = None,
) -> PrioritySnapshot:
    has_confirmed_recurrence = (
        db.query(RecurrenceFlag)
        .filter(
            RecurrenceFlag.org_id == inspection.org_id,
            RecurrenceFlag.new_inspection_id == inspection.id,
            RecurrenceFlag.status == "confirmed",
        )
        .first()
        is not None
    )

    computed = compute_priority_score(
        severity=inspection.severity,
        ai_suggested_severity=inspection.ai_suggested_severity,
        road_importance=road.road_importance,
        sensitive_places=list(inspection.sensitive_places or []),
        has_confirmed_recurrence=has_confirmed_recurrence,
        submitted_at=inspection.submitted_at,
        now=now,
    )

    snapshot = (
        db.query(PrioritySnapshot)
        .filter(
            PrioritySnapshot.org_id == inspection.org_id,
            PrioritySnapshot.inspection_id == inspection.id,
        )
        .first()
    )
    if snapshot is None:
        snapshot = PrioritySnapshot(
            org_id=inspection.org_id,
            inspection_id=inspection.id,
            score=computed["score"],
            band=computed["band"],
            factors=computed["factors"],
            computed_at=now or datetime.now(timezone.utc),
            is_sample=inspection.is_sample,
        )
        db.add(snapshot)
    else:
        snapshot.score = computed["score"]
        snapshot.band = computed["band"]
        snapshot.factors = computed["factors"]
        snapshot.computed_at = now or datetime.now(timezone.utc)

    db.flush()
    return snapshot
