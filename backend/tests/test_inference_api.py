from pathlib import Path

from fastapi.testclient import TestClient

from app.core.config import BACKEND_ROOT, get_settings
from app.core.database import Base, build_engine, get_db
from app.main import create_app
from app.services.ai_detector import reset_detector
from tests.conftest import auth_headers, invite_and_accept, make_png_bytes, register_org


def _build_isolated_client(tmp_path: Path, monkeypatch, weights_path: str, allow_mock: str) -> TestClient:
    db_file = tmp_path / "inference_test.db"
    upload_dir = tmp_path / "uploads"
    upload_dir.mkdir(parents=True, exist_ok=True)

    reset_detector()
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_file.as_posix()}")
    monkeypatch.setenv("UPLOAD_DIR", str(upload_dir))
    monkeypatch.setenv("SECRET_KEY", "test-secret-key-for-pytest-only-32chars")
    monkeypatch.setenv("AI_DETECTOR_SCRIPT_PATH", "ml/ai_detector.py")
    monkeypatch.setenv("AI_MODEL_WEIGHTS_PATH", weights_path)
    monkeypatch.setenv("ALLOW_MOCK_DETECTOR", allow_mock)
    get_settings.cache_clear()

    engine = build_engine(f"sqlite:///{db_file.as_posix()}")
    import app.models.domain  # noqa: F401

    Base.metadata.create_all(bind=engine)
    from sqlalchemy.orm import sessionmaker

    TestingSessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False, expire_on_commit=False)
    app = create_app()

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    return TestClient(app)


def test_missing_weights_returns_503_when_mock_disabled(tmp_path: Path, monkeypatch):
    with _build_isolated_client(
        tmp_path,
        monkeypatch,
        weights_path=str(tmp_path / "does_not_exist.pt"),
        allow_mock="false",
    ) as c:
        health = c.get("/health")
        assert health.status_code == 503
        assert health.json() == {"detail": "model not loaded"}

        det = c.post(
            "/detect",
            files={"file": ("road.png", make_png_bytes(320, 240), "image/png")},
        )
        assert det.status_code == 503
        assert det.json() == {"detail": "model not loaded"}
    reset_detector()
    get_settings.cache_clear()


def test_mock_mode_marks_mock_true_when_explicitly_enabled(client):
    health = client.get("/health")
    assert health.status_code == 200
    assert health.json()["mock"] is True

    det = client.post(
        "/detect",
        files={"file": ("road.png", make_png_bytes(320, 240), "image/png")},
    )
    assert det.status_code == 200
    body = det.json()
    assert body["mock"] is True
    assert body["has_pothole"] is True
    assert body["detection_count"] == 1
    assert body["overall_severity"] in ("low", "medium", "high")


def test_detect_endpoint_rejects_invalid_and_unsupported_files(client):
    # Unsupported extension
    res_ext = client.post(
        "/detect",
        files={"file": ("notes.txt", b"hello world", "text/plain")},
    )
    assert res_ext.status_code == 400
    assert "detail" in res_ext.json()

    # Empty file with .jpg extension
    res_empty = client.post(
        "/detect",
        files={"file": ("empty.jpg", b"", "image/jpeg")},
    )
    assert res_empty.status_code == 400
    assert "detail" in res_empty.json()

    # Corrupted bytes disguised as .png
    res_corrupt = client.post(
        "/detect",
        files={"file": ("broken.png", b"not-a-real-png", "image/png")},
    )
    assert res_corrupt.status_code == 400
    assert "detail" in res_corrupt.json()


def test_real_yolo_model_health_and_detect(tmp_path: Path, monkeypatch):
    sample_img = BACKEND_ROOT.parent / "frontend" / "public" / "images" / "road" / "rw-02-pothole-inspection-960.jpg"
    assert sample_img.is_file(), f"Sample image not found at {sample_img}"

    with _build_isolated_client(
        tmp_path,
        monkeypatch,
        weights_path="ml/best.pt",
        allow_mock="false",
    ) as c:
        health = c.get("/health")
        assert health.status_code == 200
        assert health.json() == {"status": "ok", "model": "best.pt", "conf_threshold": 0.25}

        res = c.post(
            "/detect",
            files={"file": (sample_img.name, sample_img.read_bytes(), "image/jpeg")},
        )
        assert res.status_code == 200, res.text
        data = res.json()
        assert set(data.keys()) == {"has_pothole", "detection_count", "overall_severity", "detections"}
        assert isinstance(data["has_pothole"], bool)
        assert data["detection_count"] == len(data["detections"])
        assert data["overall_severity"] in ("none", "low", "medium", "high")
        for item in data["detections"]:
            assert set(item.keys()) == {"bbox", "confidence", "area_percent", "severity"}
            assert item["severity"] in ("low", "medium", "high")
    reset_detector()
    get_settings.cache_clear()


def test_manual_detection_when_ai_finds_nothing_and_severity_override(client):
    reg = register_org(client, org_name="Manual Det Co", email="owner@manual.test")
    owner_tok = reg["access_token"]
    ops_tok = invite_and_accept(client, owner_tok, "ops@manual.test", "Ops", "operations_manager")["access_token"]
    insp_tok = invite_and_accept(client, owner_tok, "insp@manual.test", "Insp", "field_inspector")["access_token"]
    crew_acc = invite_and_accept(client, owner_tok, "crew@manual.test", "Crew", "maintenance_crew")

    crew = client.post(
        "/api/v1/team/crews",
        headers=auth_headers(ops_tok),
        json={"name": "Crew Manual", "member_ids": [crew_acc["user"]["id"]]},
    ).json()
    road = client.post(
        "/api/v1/roads",
        headers=auth_headers(ops_tok),
        json={"code": "MAN-01", "name": "Manual Lane", "responsibility_type": "client_owned", "road_importance": "Medium"},
    ).json()

    # Filename containing "empty" triggers empty AI run in mock mode
    created = client.post(
        "/api/v1/inspections",
        headers=auth_headers(insp_tok),
        json={
            "road_id": road["id"],
            "image_url": "/uploads/empty_road_view.jpg",
            "latitude": 12.91,
            "longitude": 77.61,
            "inspection_date": "2026-12-06",
            "notes": "AI missed shadow pothole",
            "run_ai_detection": True,
        },
    )
    assert created.status_code == 201
    detail = created.json()
    insp_id = detail["inspection"]["id"]
    assert detail["latest_run"]["status"] == "completed_empty"
    assert detail["inspection"]["ai_suggested_severity"] == "none"
    assert detail["detections"] == []
    assert detail["priority"]["factors"]["severity"] == 0

    # Field inspector adds manual detection with severity="high" when AI found nothing
    manual = client.post(
        f"/api/v1/inspections/{insp_id}/detections",
        headers=auth_headers(insp_tok),
        json={"bbox": {"x": 0.2, "y": 0.4, "w": 0.3, "h": 0.3}, "class_label": "pothole", "severity": "high"},
    )
    assert manual.status_code == 201
    manual_data = manual.json()
    assert manual_data["source"] == "reviewer"
    assert manual_data["review_status"] == "confirmed"
    assert manual_data["area_percent"] == 9.0
    assert manual_data["severity"] == "high"

    # Priority updated from manual severity, and staff can override severity and assign repair
    client.post(f"/api/v1/inspections/{insp_id}/start-review", headers=auth_headers(ops_tok))
    override_res = client.patch(
        f"/api/v1/inspections/{insp_id}/review-inputs",
        headers=auth_headers(ops_tok),
        json={"severity": "Moderate"},
    )
    assert override_res.status_code == 200
    assert override_res.json()["inspection"]["severity"] == "Moderate"
    assert override_res.json()["priority"]["factors"]["severity"] == 22

    assign = client.post(
        f"/api/v1/inspections/{insp_id}/assign-repair",
        headers=auth_headers(ops_tok),
        json={"crew_id": crew["id"], "due_date": "2026-12-20"},
    )
    assert assign.status_code == 200
    assert assign.json()["inspection"]["status"] == "Assigned"
