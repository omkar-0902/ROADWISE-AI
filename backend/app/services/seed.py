"""Idempotent development seed script for two isolated organisations and all 6 roles."""

from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import Session

from app.core.database import SessionLocal, init_db
from app.core.rbac import Role
from app.core.security import hash_password
from app.models.domain import (
    Crew,
    CrewMember,
    Detection,
    DetectionRun,
    Inspection,
    Organisation,
    RecurrenceFlag,
    RepairEvidence,
    RepairTask,
    Road,
    User,
    VerificationDecision,
)
from app.services.priority import recompute_priority_snapshot


DEMO_PASSWORD = "Password123!"


def seed_demo_data(db: Session) -> dict[str, str]:
    existing = db.query(Organisation).filter(Organisation.name == "ABC Infrastructure Pvt. Ltd.").first()
    if existing is not None:
        return {"status": "already_seeded", "org_abc_id": existing.id}

    now = datetime.now(timezone.utc)
    pw_hash = hash_password(DEMO_PASSWORD)

    org_abc = Organisation(
        name="ABC Infrastructure Pvt. Ltd.",
        region="Bengaluru Metro Corridor",
        is_sample=True,
    )
    org_metro = Organisation(
        name="MetroCivil Roadworks Ltd.",
        region="Pune Expressway Sector",
        is_sample=True,
    )
    db.add_all([org_abc, org_metro])
    db.flush()

    abc_users = {
        Role.OWNER: User(
            org_id=org_abc.id,
            name="Ananya Rao",
            email="owner@abcinfra.in",
            password_hash=pw_hash,
            role=Role.OWNER.value,
            avatar_initials="AR",
            is_sample=True,
        ),
        Role.ADMIN: User(
            org_id=org_abc.id,
            name="Vikram Desai",
            email="admin@abcinfra.in",
            password_hash=pw_hash,
            role=Role.ADMIN.value,
            avatar_initials="VD",
            is_sample=True,
        ),
        Role.OPERATIONS_MANAGER: User(
            org_id=org_abc.id,
            name="Priya Menon",
            email="ops@abcinfra.in",
            password_hash=pw_hash,
            role=Role.OPERATIONS_MANAGER.value,
            avatar_initials="PM",
            is_sample=True,
        ),
        Role.FIELD_INSPECTOR: User(
            org_id=org_abc.id,
            name="Rohan Kulkarni",
            email="inspector@abcinfra.in",
            password_hash=pw_hash,
            role=Role.FIELD_INSPECTOR.value,
            avatar_initials="RK",
            is_sample=True,
        ),
        Role.MAINTENANCE_CREW: User(
            org_id=org_abc.id,
            name="Karthik Shetty",
            email="crew@abcinfra.in",
            password_hash=pw_hash,
            role=Role.MAINTENANCE_CREW.value,
            avatar_initials="KS",
            is_sample=True,
        ),
        Role.VERIFICATION_OFFICER: User(
            org_id=org_abc.id,
            name="Meera Nair",
            email="verifier@abcinfra.in",
            password_hash=pw_hash,
            role=Role.VERIFICATION_OFFICER.value,
            avatar_initials="MN",
            is_sample=True,
        ),
    }
    metro_owner = User(
        org_id=org_metro.id,
        name="Suresh Patil",
        email="owner@metrocivil.in",
        password_hash=pw_hash,
        role=Role.OWNER.value,
        avatar_initials="SP",
        is_sample=True,
    )
    db.add_all(list(abc_users.values()) + [metro_owner])
    db.flush()

    crew_alpha = Crew(org_id=org_abc.id, name="Alpha Patch Crew", is_sample=True)
    db.add(crew_alpha)
    db.flush()
    db.add(
        CrewMember(
            org_id=org_abc.id,
            crew_id=crew_alpha.id,
            user_id=abc_users[Role.MAINTENANCE_CREW].id,
        )
    )

    road_contract = Road(
        org_id=org_abc.id,
        code="SEG-04",
        name="Outer Ring Road — Bellandur Stretch",
        responsibility_type="contract",
        contract_reference="BBMP-AMC-2026-04",
        coverage_start="2026-01-01",
        coverage_end="2027-12-31",
        road_importance="High",
        is_sample=True,
    )
    road_client = Road(
        org_id=org_abc.id,
        code="PRV-02",
        name="TechPark Internal Access Loop",
        responsibility_type="client_owned",
        road_importance="Medium",
        is_sample=True,
    )
    road_external = Road(
        org_id=org_abc.id,
        code="EXT-09",
        name="National Highway NH-44 Junction",
        responsibility_type="external",
        road_importance="High",
        notes="Maintained by NHAI — external authority required.",
        is_sample=True,
    )
    metro_road = Road(
        org_id=org_metro.id,
        code="MTR-01",
        name="Pune Expressway Km 14",
        responsibility_type="contract",
        contract_reference="MSRDC-2026-11",
        road_importance="High",
        is_sample=True,
    )
    db.add_all([road_contract, road_client, road_external, metro_road])
    db.flush()

    # Prior verified repair for recurrence demo
    prior_insp = Inspection(
        org_id=org_abc.id,
        code="INS-0001",
        image_url="/images/road/rw-05-repair-before-1280.jpg",
        image_width=1280,
        image_height=720,
        latitude=12.9279,
        longitude=77.6762,
        location_source="gps",
        road_id=road_contract.id,
        chainage="KM 4.2",
        inspection_date=(now - timedelta(days=15)).date().isoformat(),
        notes="Deep edge pothole near bus bay",
        submitted_by=abc_users[Role.FIELD_INSPECTOR].id,
        submitted_at=now - timedelta(days=15),
        status="Verified",
        severity="High",
        ai_suggested_severity=None,
        sensitive_places=["school"],
        is_sample=True,
    )
    new_insp = Inspection(
        org_id=org_abc.id,
        code="INS-0002",
        image_url="/images/road/rw-02-pothole-inspection-960.jpg",
        image_width=960,
        image_height=640,
        latitude=12.92805,
        longitude=77.67625,
        location_source="gps",
        road_id=road_contract.id,
        chainage="KM 4.22",
        inspection_date=now.date().isoformat(),
        notes="Surface cracking and new depression near previous patch",
        submitted_by=abc_users[Role.FIELD_INSPECTOR].id,
        submitted_at=now - timedelta(days=2),
        status="Under Review",
        severity="High",
        ai_suggested_severity="medium",
        sensitive_places=["school"],
        is_sample=True,
    )
    db.add_all([prior_insp, new_insp])
    db.flush()

    run = DetectionRun(
        org_id=org_abc.id,
        inspection_id=new_insp.id,
        provider="mock",
        model_name="mock",
        model_version="0.1-mock",
        status="completed",
        duration_ms=28,
        mock=True,
        is_sample=True,
    )
    db.add(run)
    db.flush()
    db.add(
        Detection(
            org_id=org_abc.id,
            inspection_id=new_insp.id,
            run_id=run.id,
            source="model",
            class_label="pothole",
            confidence=0.84,
            area_percent=3.96,
            severity="medium",
            bbox={"x": 0.25, "y": 0.42, "w": 0.22, "h": 0.18},
            review_status="pending",
            is_sample=True,
        )
    )

    prior_task = RepairTask(
        org_id=org_abc.id,
        inspection_id=prior_insp.id,
        crew_id=crew_alpha.id,
        assigned_by=abc_users[Role.OPERATIONS_MANAGER].id,
        assignment_date=now - timedelta(days=14),
        due_date=(now - timedelta(days=10)).date().isoformat(),
        status="Verified",
        notes="Cold-mix patch + compaction",
        is_sample=True,
    )
    db.add(prior_task)
    db.flush()

    db.add(
        RepairEvidence(
            org_id=org_abc.id,
            repair_task_id=prior_task.id,
            before_image_url=prior_insp.image_url,
            after_image_urls=["/images/road/rw-06-repair-after-1280.jpg"],
            notes="Compacted asphalt patch completed.",
            uploaded_by=abc_users[Role.MAINTENANCE_CREW].id,
            is_sample=True,
        )
    )
    db.add(
        VerificationDecision(
            org_id=org_abc.id,
            repair_task_id=prior_task.id,
            inspection_id=prior_insp.id,
            outcome="Verified",
            reason="Level surface verified on site.",
            reviewer_id=abc_users[Role.VERIFICATION_OFFICER].id,
            reviewer_name=abc_users[Role.VERIFICATION_OFFICER].name,
            is_sample=True,
        )
    )
    db.add(
        RecurrenceFlag(
            org_id=org_abc.id,
            new_inspection_id=new_insp.id,
            prior_inspection_id=prior_insp.id,
            prior_repair_task_id=prior_task.id,
            road_id=road_contract.id,
            distance_meters=17.6,
            status="pending",
            is_sample=True,
        )
    )

    recompute_priority_snapshot(db, prior_insp, road_contract, now=now)
    recompute_priority_snapshot(db, new_insp, road_contract, now=now)

    db.commit()
    return {
        "status": "seeded",
        "org_abc_id": org_abc.id,
        "org_metro_id": org_metro.id,
        "demo_password": DEMO_PASSWORD,
    }


if __name__ == "__main__":
    init_db()
    session = SessionLocal()
    try:
        result = seed_demo_data(session)
        print(result)
    finally:
        session.close()
