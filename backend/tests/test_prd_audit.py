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

    # Signed URLs also work WITHOUT Authorization header (for <img src>)
    assert "?exp=" in image_url and "&sig=" in image_url
    assert "?exp=" in annotated_url and "&sig=" in annotated_url
    assert client.get(image_url).status_code == 200
    assert client.get(annotated_url).status_code == 200
    assert client.get(f"/api/v1{annotated_url}").status_code == 200

    # Unsigned URL without Authorization blocked (401), cross-org blocked (404)
    unsigned_image = image_url.split("?")[0]
    unsigned_annotated = annotated_url.split("?")[0]
    assert client.get(unsigned_image).status_code == 401
    assert client.get(unsigned_annotated).status_code == 401
    assert client.get(unsigned_image, headers=auth_headers(tok_b)).status_code == 404
    assert client.get(unsigned_annotated, headers=auth_headers(tok_b)).status_code == 404

    # Signed URL with Org B Authorization header or swapped Org B path or tampered sig is rejected
    assert client.get(image_url, headers=auth_headers(tok_b)).status_code == 404
    swapped_org_url = image_url.replace(org_a["organisation"]["id"], org_b["organisation"]["id"])
    assert client.get(swapped_org_url).status_code == 403
    tampered_sig_url = image_url[:-4] + "0000"
    assert client.get(tampered_sig_url).status_code == 403

    # Expired signed URL is rejected with 403
    from app.services.signed_urls import sign_image_url

    expired_url = sign_image_url(unsigned_image, org_a["organisation"]["id"], ttl_seconds=-10)
    assert client.get(expired_url).status_code == 403


def test_signed_urls_in_evidence_and_recurrence_and_static_paths_untouched(client):
    reg = register_org(client, org_name="Signed Media Co", email="owner@media.test")
    owner_tok = reg["access_token"]
    ops_tok = invite_and_accept(client, owner_tok, "ops@media.test", "Ops", "operations_manager")["access_token"]
    insp_tok = invite_and_accept(client, owner_tok, "insp@media.test", "Insp", "field_inspector")["access_token"]

    crew = client.post(
        "/api/v1/team/crews",
        headers=auth_headers(ops_tok),
        json={"name": "Media Crew", "member_ids": []},
    ).json()
    road = client.post(
        "/api/v1/roads",
        headers=auth_headers(ops_tok),
        json={"code": "SM-1", "name": "Signed Road", "responsibility_type": "contract", "road_importance": "High"},
    ).json()

    before_up = client.post(
        "/api/v1/inspections/upload-image",
        headers=auth_headers(insp_tok),
        files={"file": ("before.png", make_png_bytes(400, 300), "image/png")},
    ).json()
    after_up = client.post(
        "/api/v1/inspections/upload-image",
        headers=auth_headers(insp_tok),
        files={"file": ("after.png", make_png_bytes(400, 300), "image/png")},
    ).json()

    # Inspection 1 with uploaded before image + thumbnail_url
    insp1 = client.post(
        "/api/v1/inspections",
        headers=auth_headers(insp_tok),
        json={
            "road_id": road["id"],
            "image_url": before_up["image_url"],
            "thumbnail_url": before_up["image_url"],
            "latitude": 12.91,
            "longitude": 77.61,
            "inspection_date": "2026-12-06",
            "notes": "Uploaded media",
            "run_ai_detection": True,
        },
    ).json()
    insp1_id = insp1["inspection"]["id"]
    assert "?exp=" in insp1["inspection"]["image_url"]
    assert "?exp=" in insp1["inspection"]["thumbnail_url"]
    assert "?exp=" in insp1["latest_run"]["annotated_image_url"]

    det_id = insp1["detections"][0]["id"]
    client.post(f"/api/v1/inspections/{insp1_id}/start-review", headers=auth_headers(ops_tok))
    client.patch(f"/api/v1/detections/{det_id}/review", headers=auth_headers(ops_tok), json={"action": "confirm"})
    client.post(
        f"/api/v1/inspections/{insp1_id}/assign-repair",
        headers=auth_headers(ops_tok),
        json={"crew_id": crew["id"], "due_date": "2026-12-20"},
    )
    task_id = client.get("/api/v1/repairs", headers=auth_headers(insp_tok)).json()[0]["id"]
    client.patch(f"/api/v1/repairs/{task_id}/progress", headers=auth_headers(insp_tok), json={"status": "In Progress"})
    prog = client.patch(
        f"/api/v1/repairs/{task_id}/progress",
        headers=auth_headers(insp_tok),
        json={"status": "Awaiting Verification", "after_image_urls": [after_up["image_url"]]},
    ).json()

    # Evidence URLs are signed and accessible without Authorization header
    assert "?exp=" in prog["evidence"]["before_image_url"]
    assert len(prog["evidence"]["after_image_urls"]) == 1
    assert "?exp=" in prog["evidence"]["after_image_urls"][0]
    assert client.get(prog["evidence"]["after_image_urls"][0]).status_code == 200

    ev_direct = client.get(f"/api/v1/repairs/{task_id}/evidence", headers=auth_headers(ops_tok)).json()
    assert "?exp=" in ev_direct["after_image_urls"][0]

    client.post(
        f"/api/v1/verification/{insp1_id}/decide",
        headers=auth_headers(ops_tok),
        json={"outcome": "Verified", "reason": "Verified repair"},
    )

    # Inspection 2 uses frontend-static seed path -> must remain untouched without ?exp=
    insp2 = client.post(
        "/api/v1/inspections",
        headers=auth_headers(insp_tok),
        json={
            "road_id": road["id"],
            "image_url": "/images/road/rw-02-pothole-inspection-960.jpg",
            "latitude": 12.9101,
            "longitude": 77.6101,
            "inspection_date": "2026-12-07",
            "notes": "Static seed path nearby",
            "run_ai_detection": False,
        },
    ).json()
    assert insp2["inspection"]["image_url"] == "/images/road/rw-02-pothole-inspection-960.jpg"

    # Recurrence flag returns signed prior_after_image_urls
    flags = client.get("/api/v1/recurrence/flags", headers=auth_headers(ops_tok)).json()
    assert len(flags) == 1
    assert "?exp=" in flags[0]["prior_after_image_urls"][0]
    assert client.get(flags[0]["prior_after_image_urls"][0]).status_code == 200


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
    abc_admin = login("admin@abcinfra.in")
    abc_insp = login("inspector@abcinfra.in")
    metro_owner = login("owner@metrocivil.in")

    # Seeded ABC org contains exactly the 4 platform roles
    abc_team = client.get("/api/v1/team/users", headers=auth_headers(abc_owner)).json()
    assert {u["role"] for u in abc_team} == {"owner", "admin", "operations_manager", "field_inspector"}
    assert len(abc_team) == 4
    assert client.get("/api/v1/team/crews", headers=auth_headers(abc_owner)).json()[0]["name"] == "Alpha Patch Crew"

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

    # Admin cannot change org settings
    assert client.patch("/api/v1/org", headers=auth_headers(abc_admin), json={"name": "Nope"}).status_code == 403

    # Field inspector hitting admin/ops-only endpoints gets 403
    assert client.patch("/api/v1/org", headers=auth_headers(abc_insp), json={"name": "Hack"}).status_code == 403
    assert client.get("/api/v1/team/users", headers=auth_headers(abc_insp)).status_code == 403
    assert (
        client.post(
            "/api/v1/team/invitations",
            headers=auth_headers(abc_insp),
            json={"email": "x@y.com", "name": "X", "role": "field_inspector"},
        ).status_code
        == 403
    )
    assert (
        client.post(
            "/api/v1/roads",
            headers=auth_headers(abc_insp),
            json={"code": "X-1", "name": "X", "responsibility_type": "client_owned"},
        ).status_code
        == 403
    )
    assert client.get("/api/v1/analytics/summary", headers=auth_headers(abc_insp)).status_code == 403
    assert client.get("/api/v1/analytics/export.csv", headers=auth_headers(abc_insp)).status_code == 403
    assert (
        client.post(
            f"/api/v1/recurrence/flags/{flag['id']}/review",
            headers=auth_headers(abc_insp),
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


def test_alembic_migration_converts_legacy_roles_and_keeps_history(tmp_path: Path, monkeypatch):
    legacy_db = tmp_path / "legacy_six_roles.db"
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{legacy_db.as_posix()}")
    from app.core.config import get_settings

    get_settings.cache_clear()
    cfg = Config(str(BACKEND_ROOT / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND_ROOT / "alembic"))
    command.upgrade(cfg, "89ad12f3c586")

    conn = sqlite3.connect(str(legacy_db))
    ts = "2026-12-06T00:00:00+00:00"
    conn.execute("INSERT INTO organisations (id, name, region, created_at, is_sample) VALUES (?, ?, ?, ?, ?)", ("o1", "Legacy Org", "South", ts, 0))
    conn.execute("INSERT INTO users (id, org_id, name, email, password_hash, role, status, last_active_at, avatar_initials, created_at, is_sample) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", ("u-own", "o1", "Own", "own@leg.test", "h", "owner", "active", ts, "OW", ts, 0))
    conn.execute("INSERT INTO users (id, org_id, name, email, password_hash, role, status, last_active_at, avatar_initials, created_at, is_sample) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", ("u-crew", "o1", "Crew", "crew@leg.test", "h", "maintenance_crew", "active", ts, "CR", ts, 0))
    conn.execute("INSERT INTO users (id, org_id, name, email, password_hash, role, status, last_active_at, avatar_initials, created_at, is_sample) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", ("u-ver", "o1", "Ver", "ver@leg.test", "h", "verification_officer", "active", ts, "VE", ts, 0))
    conn.execute("INSERT INTO roads (id, org_id, code, name, responsibility_type, road_importance, created_at, is_sample) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", ("r1", "o1", "RD-1", "Main Rd", "contract", "High", ts, 0))
    conn.execute("INSERT INTO crews (id, org_id, name, created_at, is_sample) VALUES (?, ?, ?, ?, ?)", ("c1", "o1", "Alpha Crew", ts, 0))
    conn.execute("INSERT INTO crew_members (id, org_id, crew_id, user_id, created_at) VALUES (?, ?, ?, ?, ?)", ("cm1", "o1", "c1", "u-crew", ts))
    conn.execute("INSERT INTO inspections (id, org_id, code, image_url, image_width, image_height, latitude, longitude, location_source, road_id, inspection_date, notes, submitted_by, submitted_at, status, sensitive_places, is_sample) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", ("i1", "o1", "INS-0001", "/images/a.jpg", 640, 480, 12.9, 77.6, "gps", "r1", "2026-12-01", "Pothole", "u-own", ts, "Verified", "[]", 0))
    conn.execute("INSERT INTO repair_tasks (id, org_id, inspection_id, crew_id, assigned_by, assignment_date, due_date, status, notes, created_at, is_sample) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", ("rt1", "o1", "i1", "c1", "u-own", ts, "2026-12-10", "Verified", "Fixed", ts, 0))
    conn.execute("INSERT INTO repair_evidences (id, org_id, repair_task_id, before_image_url, after_image_urls, notes, uploaded_by, uploaded_at, is_sample) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", ("re1", "o1", "rt1", "/images/a.jpg", '["/images/b.jpg"]', "Done", "u-crew", ts, 0))
    conn.execute("INSERT INTO verification_decisions (id, org_id, repair_task_id, inspection_id, outcome, reason, reviewer_id, reviewer_name, decided_at, is_sample) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", ("vd1", "o1", "rt1", "i1", "Verified", "Smooth", "u-ver", "Ver", ts, 0))
    conn.execute("INSERT INTO invitations (id, org_id, email, name, role, token, created_by, created_at, is_sample) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", ("inv1", "o1", "new@leg.test", "New", "maintenance_crew", "tok123456", "u-own", ts, 0))
    conn.execute("INSERT INTO notifications (id, org_id, recipient_role, title, body, entity_url, read, created_at, is_sample) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", ("n1", "o1", "verification_officer", "Ready", "Body", "/app/ver", 0, ts, 0))
    conn.commit()
    conn.close()

    command.upgrade(cfg, "head")

    conn = sqlite3.connect(str(legacy_db))
    roles = dict(conn.execute("SELECT id, role FROM users").fetchall())
    assert roles == {"u-own": "owner", "u-crew": "field_inspector", "u-ver": "operations_manager"}
    inv_role = conn.execute("SELECT role FROM invitations WHERE id='inv1'").fetchone()[0]
    assert inv_role == "field_inspector"
    notif_role = conn.execute("SELECT recipient_role FROM notifications WHERE id='n1'").fetchone()[0]
    assert notif_role == "operations_manager"
    # History kept intact
    assert conn.execute("SELECT COUNT(*) FROM repair_tasks").fetchone()[0] == 1
    assert conn.execute("SELECT uploaded_by FROM repair_evidences WHERE id='re1'").fetchone()[0] == "u-crew"
    assert conn.execute("SELECT reviewer_id FROM verification_decisions WHERE id='vd1'").fetchone()[0] == "u-ver"
    conn.close()
    get_settings.cache_clear()


def test_inspections_page_size_bounds(client):
    reg = register_org(client, org_name="PageBounds Org", email="bounds@test.com")
    tok = reg["access_token"]

    default_res = client.get("/api/v1/inspections", headers=auth_headers(tok))
    assert default_res.status_code == 200
    assert default_res.json()["page_size"] == 20

    max_res = client.get("/api/v1/inspections?page_size=200", headers=auth_headers(tok))
    assert max_res.status_code == 200
    assert max_res.json()["page_size"] == 200

    over_res = client.get("/api/v1/inspections?page_size=201", headers=auth_headers(tok))
    assert over_res.status_code == 422
