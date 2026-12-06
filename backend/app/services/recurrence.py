import math
from typing import Optional

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.rbac import Role
from app.models.domain import (
    Inspection,
    RecurrenceFlag,
    RepairEvidence,
    RepairTask,
    Road,
    User,
)
from app.schemas.repairs import RecurrenceFlagOut
from app.services.audit import create_notification, log_activity
from app.services.signed_urls import sign_image_urls


def enrich_recurrence_flag(db: Session, flag: RecurrenceFlag) -> RecurrenceFlagOut:
    """Enrich a RecurrenceFlag with linked prior inspection, repair status, and signed after-evidence."""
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


EARTH_RADIUS_METERS = 6_371_000.0


def haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    d_lat = math.radians(lat2 - lat1)
    d_lon = math.radians(lon2 - lon1)
    r_lat1 = math.radians(lat1)
    r_lat2 = math.radians(lat2)

    sin_lat = math.sin(d_lat / 2.0)
    sin_lon = math.sin(d_lon / 2.0)
    h = sin_lat * sin_lat + math.cos(r_lat1) * math.cos(r_lat2) * sin_lon * sin_lon
    return 2.0 * EARTH_RADIUS_METERS * math.asin(min(1.0, math.sqrt(h)))


def detect_recurrence_for_inspection(
    db: Session,
    new_inspection: Inspection,
    actor: User,
    radius_meters: Optional[float] = None,
) -> list[RecurrenceFlag]:
    """
    Scan previously repaired inspections on the same road within `org_id` and `radius_meters`.
    Creates `pending` RecurrenceFlag records requiring human confirmation.
    Previously rejected pairs are preserved in DB and never re-flagged.
    """
    settings = get_settings()
    radius = radius_meters if radius_meters is not None else settings.recurrence_radius_meters

    prior_rows = (
        db.query(Inspection, RepairTask)
        .join(RepairTask, RepairTask.inspection_id == Inspection.id)
        .filter(
            Inspection.org_id == new_inspection.org_id,
            RepairTask.org_id == new_inspection.org_id,
            Inspection.road_id == new_inspection.road_id,
            Inspection.id != new_inspection.id,
            RepairTask.status.in_(("Awaiting Verification", "Verified")),
        )
        .all()
    )

    created_flags: list[RecurrenceFlag] = []
    for prior_insp, prior_task in prior_rows:
        existing = (
            db.query(RecurrenceFlag)
            .filter(
                RecurrenceFlag.org_id == new_inspection.org_id,
                RecurrenceFlag.new_inspection_id == new_inspection.id,
                RecurrenceFlag.prior_inspection_id == prior_insp.id,
            )
            .first()
        )
        if existing is not None:
            continue

        distance = round(
            haversine_meters(
                new_inspection.latitude,
                new_inspection.longitude,
                prior_insp.latitude,
                prior_insp.longitude,
            ),
            1,
        )
        if distance <= radius:
            flag = RecurrenceFlag(
                org_id=new_inspection.org_id,
                new_inspection_id=new_inspection.id,
                prior_inspection_id=prior_insp.id,
                prior_repair_task_id=prior_task.id,
                road_id=new_inspection.road_id,
                distance_meters=distance,
                status="pending",
                is_sample=new_inspection.is_sample,
            )
            db.add(flag)
            db.flush()
            created_flags.append(flag)

            log_activity(
                db=db,
                org_id=new_inspection.org_id,
                entity_type="recurrence",
                entity_id=flag.id,
                actor=actor,
                action="recurrence.flagged",
                summary=(
                    f"Possible recurrence flagged between {new_inspection.code} and "
                    f"{prior_insp.code} ({distance}m apart; awaiting human confirmation)"
                ),
            )
            for role in (Role.OWNER.value, Role.ADMIN.value, Role.OPERATIONS_MANAGER.value):
                create_notification(
                    db=db,
                    org_id=new_inspection.org_id,
                    recipient_role=role,
                    title="Possible recurrence detected",
                    body=(
                        f"{new_inspection.code} is {distance}m from previously repaired "
                        f"{prior_insp.code}. Human confirmation required."
                    ),
                    entity_url=f"/app/recurrence/{flag.id}",
                )

    return created_flags
