from datetime import datetime, timedelta, timezone
from pathlib import Path

from app.core.config import get_settings
from app.core.rbac import ALL_ROLES, Role
from app.services.ai_detector import normalize_bbox, reset_detector, run_pothole_detection
from app.services.priority import compute_priority_score, get_priority_band
from app.services.recurrence import haversine_meters
from app.services.state_machine import (
    INSPECTION_STATUSES,
    VERIFICATION_OUTCOMES,
    TransitionContext,
    is_inspection_overdue,
    validate_transition,
)


def test_priority_scoring_and_ai_severity_override():
    now = datetime(2026, 12, 6, 12, 0, tzinfo=timezone.utc)
    res = compute_priority_score(
        severity="High",
        road_importance="High",
        sensitive_places=["school"],
        has_confirmed_recurrence=True,
        submitted_at=now - timedelta(days=14),
        now=now,
    )
    assert res["score"] == 100
    assert res["band"] == "Critical"
    assert res["factors"] == {
        "severity": 35,
        "road_importance": 25,
        "sensitive_places": 15,
        "recurrence": 15,
        "waiting_time": 10,
    }

    # AI suggestion feeds severity factor when human severity is None
    ai_only = compute_priority_score(
        severity=None,
        ai_suggested_severity="medium",
        road_importance="Low",
        sensitive_places=[],
        has_confirmed_recurrence=False,
        submitted_at=now,
        now=now,
    )
    assert ai_only["factors"]["severity"] == 22
    assert ai_only["score"] == 30  # 22 + 8

    # Human override takes precedence over AI suggestion
    overridden = compute_priority_score(
        severity="High",
        ai_suggested_severity="low",
        road_importance="Low",
        sensitive_places=[],
        has_confirmed_recurrence=False,
        submitted_at=now,
        now=now,
    )
    assert overridden["factors"]["severity"] == 35

    # "none" AI severity contributes 0
    none_sev = compute_priority_score(
        severity=None,
        ai_suggested_severity="none",
        road_importance="Low",
        sensitive_places=[],
        has_confirmed_recurrence=False,
        submitted_at=now,
        now=now,
    )
    assert none_sev["factors"]["severity"] == 0
    assert none_sev["score"] == 8
    assert none_sev["band"] == "Low"
    assert get_priority_band(79) == "High"
    assert get_priority_band(59) == "Medium"


def test_exact_statuses_and_verification_outcomes():
    assert INSPECTION_STATUSES == (
        "New",
        "Under Review",
        "Assigned",
        "In Progress",
        "Awaiting Verification",
        "Verified",
        "Needs Rework",
        "Reopened",
    )
    assert "Closed" not in INSPECTION_STATUSES
    assert VERIFICATION_OUTCOMES == ("Verified", "Needs Rework", "Unable to Confirm")


def test_haversine_distance():
    d = haversine_meters(12.9279, 77.6762, 12.92805, 77.67625)
    assert 15.0 < d < 25.0


def test_state_machine_enforces_rules():
    # External road blocked
    res_ext = validate_transition(
        "Under Review",
        "Assigned",
        TransitionContext(
            role=Role.OPERATIONS_MANAGER.value,
            confirmed_detections_count=1,
            road_responsibility="external",
            crew_id="crew-1",
            due_date="2026-12-20",
        ),
    )
    assert not res_ext.allowed
    assert "only client-owned or under-contract" in (res_ext.error or "")

    # Requires confirmed detection
    res_no_det = validate_transition(
        "Under Review",
        "Assigned",
        TransitionContext(
            role=Role.OPERATIONS_MANAGER.value,
            confirmed_detections_count=0,
            road_responsibility="contract",
            crew_id="crew-1",
            due_date="2026-12-20",
        ),
    )
    assert not res_no_det.allowed

    # After photo required before awaiting verification
    res_no_photo = validate_transition(
        "In Progress",
        "Awaiting Verification",
        TransitionContext(role=Role.FIELD_INSPECTOR.value, after_photo_count=0),
    )
    assert not res_no_photo.allowed

    # Verification restricted to management roles (field_inspector blocked, operations_manager allowed)
    res_wrong_role = validate_transition(
        "Awaiting Verification",
        "Verified",
        TransitionContext(role=Role.FIELD_INSPECTOR.value, reason="Looks good"),
    )
    assert not res_wrong_role.allowed
    assert validate_transition(
        "Awaiting Verification",
        "Verified",
        TransitionContext(role=Role.OPERATIONS_MANAGER.value, reason="Looks good"),
    ).allowed
    assert tuple(r.value for r in ALL_ROLES) == (
        "owner",
        "admin",
        "operations_manager",
        "field_inspector",
    )

    # "Closed" is not a permitted transition
    res_closed = validate_transition(
        "Under Review",
        "Closed",
        TransitionContext(role=Role.OWNER.value, reason="No damage"),
    )
    assert not res_closed.allowed


def test_overdue_calculation():
    now = datetime(2026, 12, 10, 12, 0, tzinfo=timezone.utc)
    assert is_inspection_overdue("Assigned", "2026-12-09", now=now) is True
    assert is_inspection_overdue("Assigned", "2026-12-10", now=now) is False
    assert is_inspection_overdue("Verified", "2026-12-01", now=now) is False


def test_normalize_bbox_and_roadwise_detector_contract(tmp_path: Path, monkeypatch):
    b = normalize_bbox([100, 200, 300, 400], image_width=1000, image_height=800, fmt="xyxy")
    assert b.x == 0.1
    assert b.y == 0.25
    assert b.w == 0.2
    assert b.h == 0.25

    script = tmp_path / "ai_detector.py"
    weights = tmp_path / "best.pt"
    img_file = tmp_path / "sample.jpg"
    weights.write_bytes(b"weights")
    img_file.write_bytes(b"img")

    script.write_text(
        "class RoadwiseDetector:\n"
        "    def __init__(self, model_path, conf_threshold=0.25):\n"
        "        self.model_name = 'best.pt'\n"
        "        self.conf_threshold = conf_threshold\n"
        "    def detect_image(self, image_path, output_dir=None, conf_threshold=None):\n"
        "        return {\n"
        "            'model': 'best.pt',\n"
        "            'has_pothole': True,\n"
        "            'detection_count': 1,\n"
        "            'overall_severity': 'medium',\n"
        "            'detections': [{\n"
        "                'label': 'pothole',\n"
        "                'confidence': 0.91,\n"
        "                'area_percent': 4.0,\n"
        "                'severity': 'medium',\n"
        "                'bbox': {'x1': 100, 'y1': 100, 'x2': 300, 'y2': 200},\n"
        "            }],\n"
        "        }\n",
        encoding="utf-8",
    )

    reset_detector()
    monkeypatch.setenv("AI_DETECTOR_SCRIPT_PATH", str(script))
    monkeypatch.setenv("AI_MODEL_WEIGHTS_PATH", str(weights))
    monkeypatch.setenv("ALLOW_MOCK_DETECTOR", "false")
    get_settings.cache_clear()

    outcome = run_pothole_detection(
        image_path=img_file,
        image_identifier=str(img_file),
        image_width=1000,
        image_height=500,
    )
    assert outcome.provider == "ml"
    assert outcome.mock is False
    assert outcome.has_pothole is True
    assert outcome.detection_count == 1
    assert outcome.overall_severity == "medium"
    assert outcome.detections[0].area_percent == 4.0
    assert outcome.detections[0].severity == "medium"
    assert outcome.detections[0].bbox.to_dict() == {"x": 0.1, "y": 0.2, "w": 0.2, "h": 0.2}
    reset_detector()
    get_settings.cache_clear()
