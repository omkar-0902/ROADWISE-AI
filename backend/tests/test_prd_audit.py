import sqlite3
from pathlib import Path

from alembic import command
from alembic.config import Config

from app.core.config import BACKEND_ROOT
from app.services.seed import DEMO_PASSWORD, seed_demo_data
from tests.conftest import auth_headers, invite_and_accept, make_png_bytes, register_org


def test_org_scoped_uploads_and_annotated_image_generation(client):
    org_a = register_org(client, org_name="Org A", email="a@test.com")
    org_b = register_org(client, org_name="Org B", email="b@test.com")
    tok_a = org_a["access_token"]
    tok_b = org_b["access_token"]

    road_a = client.post(
        "/api/v1/roads",
        headers=auth_headers(tok_a),
        json={"code": "RA-1", "name": "Road A", "responsibility_type": "client_owned", "road_importance": "High"},
    ).json()

    up = client.post(
        "/api/v1/inspections/upload-image",
        headers=auth_headers(tok_a),
        files={"file": ("pothole.png", make_png_bytes(640, 480), "image/png")},
    )
    assert up.status_code == 201
    image_url = up.json()["image_url"]

    created = client.post(
        "/api/v1/inspections",
        headers=auth_headers(tok_a),
        json={
            "road_id": road_a["id"],
            "image_url": image_url,
            "image_width": 640,
            "image_height": 480,
            "latitude": 12.91,
            "longitude": 77.61,
            "inspection_date": "2026-12-06",
            "notes": "Test annotation",
            "run_ai_detection": True,
        },
    )
    assert created.status_code == 201
    detail = created.json()
    annotated_url = detail["latest_run"]["annotated_image_url"]
    assert annotated_url is not None
    assert annotated_url.startswith(f"/uploads/{org_a['organisation']['id']}/annotated_")

    # Same org can fetch original & annotated image via both root and /api/v1 alias
    assert client.get(image_url, headers=auth_headers(tok_a)).status_code == 200
    assert client.get(annotated_url, headers=auth_headers(tok_a)).status_code == 200
    assert client.get(f"/api/v1{annotated_url}", headers=auth_headers(tok_a)).status_code == 200

    # Unauthenticated blocked (401), cross-org blocked (404)
    assert client.get(image_url).status_code == 401
    assert client.get(annotated_url).status_code == 401
    assert client.get(image_url, headers=auth_headers(tok_b)).status_code == 404
    assert client.get(annotated_url, headers=auth_headers(tok_b)).status_code == 404


def test_list_pagination_filters_map_and_enrichment(client):
    reg = register_org(client, org_name="Filter Org", email="owner@filter.test")
    tok = reg["access_token"]

    r_high = client.post(
        "/api/v1/roads",
        headers=auth_headers(tok),
        json={"code": "RD-H", "name": "Highway Ring", "responsibility_type": "contract", "road_importance": "High"},
    ).json()
    r_ext = client.post(
        "/api/v1/roads",
        headers=auth_headers(tok),
        json={"code": "RD-E", "name": "External Link", "responsibility_type": "external", "road_importance": "Low"},
    ).json()

    # Create 3 inspections
    i1 = client.post(
        "/api/v1/inspections",
        headers=auth_headers(tok),
        json={
            "road_id": r_high["id"],
            "image_url": "/images/a.jpg",
            "latitude": 12.91,
            "longitude": 77.61,
            "inspection_date": "2026-12-06",
            "notes": "School crossing crater",
            "severity": "High",
            "sensitive_places": ["school"],
            "run_ai_detection": False,
        },
    ).json()
    assert i1["road"]["code"] == "RD-H"
    assert i1["is_repair_eligible"] is True

    i2 = client.post(
        "/api/v1/inspections",
        headers=auth_headers(tok),
        json={
            "road_id": r_ext["id"],
            "image_url": "/images/empty_b.jpg",
            "latitude": 12.92,
            "longitude": 77.62,
            "inspection_date": "2026-12-06",
            "notes": "Minor edge crack",
            "severity": "Low",
            "run_ai_detection": True,
        },
    ).json()
    assert i2["road"]["responsibility_type"] == "external"
    assert i2["is_repair_eligible"] is False
    assert i2["latest_run"]["status"] == "completed_empty"
    assert "found no potholes" in i2["latest_run"]["no_detection_message"].lower()

    client.post(
        "/api/v1/inspections",
        headers=auth_headers(tok),
        json={
            "road_id": r_high["id"],
            "image_url": "/images/c.jpg",
            "latitude": 12.93,
            "longitude": 77.63,
            "inspection_date": "2026-12-06",
            "notes": "Mid-lane spalling",
            "severity": "Moderate",
            "run_ai_detection": False,
        },
    )

    # Pagination
    p1 = client.get("/api/v1/inspections?page=1&page_size=2", headers=auth_headers(tok)).json()
    assert p1["total"] == 3
    assert p1["page"] == 1
    assert p1["page_size"] == 2
    assert len(p1["items"]) == 2

    p2 = client.get("/api/v1/inspections?page=2&page_size=2", headers=auth_headers(tok)).json()
    assert p2["total"] == 3
    assert len(p2["items"]) == 1

    # Filters: severity, priority, road_id, search
    by_sev = client.get("/api/v1/inspections?severity=high", headers=auth_headers(tok)).json()
    assert by_sev["total"] == 1
    assert by_sev["items"][0]["inspection"]["id"] == i1["inspection"]["id"]

    by_search = client.get("/api/v1/inspections?search=crater", headers=auth_headers(tok)).json()
    assert by_search["total"] == 1

    # Map endpoint with filters (75 pts -> High; i3=47 Medium; i2=18 Low)
    markers = client.get("/api/v1/inspections/map?priority=High", headers=auth_headers(tok)).json()
    assert len(markers) == 1
    assert markers[0]["id"] == i1["inspection"]["id"]
    assert markers[0]["priority_band"] == "High"
    assert markers[0]["road_code"] == "RD-H"
    assert markers[0]["is_repair_eligible"] is True

    markers_by_road = client.get(f"/api/v1/inspections/map?road_id={r_ext['id']}", headers=auth_headers(tok)).json()
    assert len(markers_by_road) == 1
    assert markers_by_road[0]["id"] == i2["inspection"]["id"]


def test_detect_openapi_schema_hides_mock_field(client):
    spec = client.get("/openapi.json").json()
    props = spec["components"]["schemas"]["DetectEndpointResponse"]["properties"]
    assert set(props.keys()) == {"has_pothole", "detection_count", "overall_severity", "detections"}
    assert "mock" not in props


def test_demo_orgs_isolation_recurrence_enrichment_and_low_priv_rbac(test_env):
    client = test_env["client"]
    db = test_env["session_factory"]()
    try:
        seed_demo_data(db)
    finally:
        db.close()

    def login(email: str) -> str:
        res = client.post("/api/v1/auth/login", json={"email": email, "password": DEMO_PASSWORD})
        assert res.status_code == 200, res.text
        return res.json()["access_token"]

    abc_owner = login("owner@abcinfra.in")
    abc_insp = login("inspector@abcinfra.in")
    abc_crew = login("crew@abcinfra.in")
    abc_ver = login("verifier@abcinfra.in")
    metro_owner = login("owner@metrocivil.in")

    # MetroCivil sees only its 1 road and 0 ABC inspections/recurrence/analytics
    metro_roads = client.get("/api/v1/roads", headers=auth_headers(metro_owner)).json()
    assert len(metro_roads) == 1
    assert metro_roads[0]["code"] == "MTR-01"
    assert client.get("/api/v1/inspections", headers=auth_headers(metro_owner)).json()["total"] == 0
    assert client.get("/api/v1/recurrence/flags", headers=auth_headers(metro_owner)).json() == []

    # ABC recurrence flag includes enriched prior repair history
    abc_flags = client.get("/api/v1/recurrence/flags", headers=auth_headers(abc_owner)).json()
    assert len(abc_flags) == 1
    flag = abc_flags[0]
    assert flag["prior_inspection_code"] == "INS-0001"
    assert flag["prior_repair_status"] == "Verified"
    assert flag["road_code"] == "SEG-04"
    assert len(flag["prior_after_image_urls"]) >= 1

    flag_detail = client.get(f"/api/v1/recurrence/flags/{flag['id']}", headers=auth_headers(abc_owner))
    assert flag_detail.status_code == 200
    assert flag_detail.json()["new_inspection_code"] == "INS-0002"

    # Dashboard stats on ABC org
    summary = client.get("/api/v1/analytics/summary", headers=auth_headers(abc_owner)).json()
    assert summary["total_inspections"] == 2
    assert summary["verified_count"] == 1
    assert summary["pending_recurrence_flags"] == 1
    assert summary["possible_recurrence_cases"] == 1

    # Low-privilege roles hitting admin-only endpoints get 403
    for low_tok in (abc_insp, abc_crew, abc_ver):
        assert client.patch("/api/v1/org", headers=auth_headers(low_tok), json={"name": "Hack"}).status_code == 403
        assert client.get("/api/v1/team/users", headers=auth_headers(low_tok)).status_code == 403
        assert (
            client.post(
                "/api/v1/team/invitations",
                headers=auth_headers(low_tok),
                json={"email": "x@y.com", "name": "X", "role": "field_inspector"},
            ).status_code
            == 403
        )
        assert (
            client.post(
                "/api/v1/roads",
                headers=auth_headers(low_tok),
                json={"code": "X-1", "name": "X", "responsibility_type": "client_owned"},
            ).status_code
            == 403
        )
        assert client.get("/api/v1/analytics/summary", headers=auth_headers(low_tok)).status_code == 403
        assert client.get("/api/v1/analytics/export.csv", headers=auth_headers(low_tok)).status_code == 403
        assert (
            client.post(
                f"/api/v1/recurrence/flags/{flag['id']}/review",
                headers=auth_headers(low_tok),
                json={"decision": "confirmed", "reason": "Unauthorized"},
            ).status_code
            == 403
        )


def test_alembic_upgrade_head_creates_all_tables(tmp_path: Path, monkeypatch):
    alembic_db = tmp_path / "alembic_test.db"
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{alembic_db.as_posix()}")
    from app.core.config import get_settings

    get_settings.cache_clear()
    cfg = Config(str(BACKEND_ROOT / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND_ROOT / "alembic"))
    command.upgrade(cfg, "head")

    conn = sqlite3.connect(str(alembic_db))
    tables = {
        row[0]
        for row in conn.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()
    }
    conn.close()
    assert {"organisations", "users", "roads", "inspections", "detections", "repair_tasks", "verification_decisions", "recurrence_flags", "alembic_version"}.issubset(tables)
    get_settings.cache_clear()
