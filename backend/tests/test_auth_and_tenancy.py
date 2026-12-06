from tests.conftest import auth_headers, invite_and_accept, register_org


def test_register_login_and_me(client):
    reg = register_org(client, org_name="Org Alpha", email="alpha@org.test")
    token = reg["access_token"]
    assert reg["user"]["role"] == "owner"
    assert reg["user"]["org_id"] == reg["organisation"]["id"]

    # Duplicate email rejected
    dup = client.post(
        "/api/v1/auth/register-org",
        json={
            "org_name": "Another",
            "region": "North",
            "owner_name": "Bob",
            "email": "alpha@org.test",
            "password": "Password123!",
        },
    )
    assert dup.status_code == 409

    # Login succeeds
    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "alpha@org.test", "password": "Password123!"},
    )
    assert login_res.status_code == 200
    assert login_res.json()["user"]["email"] == "alpha@org.test"

    # /auth/me works
    me_res = client.get("/api/v1/auth/me", headers=auth_headers(token))
    assert me_res.status_code == 200
    assert me_res.json()["organisation"]["name"] == "Org Alpha"


def test_deactivated_user_blocked(client):
    reg = register_org(client, org_name="Org Alpha", email="owner@alpha.test")
    owner_token = reg["access_token"]

    inspector = invite_and_accept(
        client, owner_token, "insp@alpha.test", "Ian Inspector", "field_inspector"
    )
    insp_id = inspector["user"]["id"]
    insp_token = inspector["access_token"]

    # Deactivate inspector
    deact = client.patch(
        f"/api/v1/team/users/{insp_id}/status",
        headers=auth_headers(owner_token),
        json={"status": "deactivated"},
    )
    assert deact.status_code == 200

    # Existing JWT and login both blocked
    me = client.get("/api/v1/auth/me", headers=auth_headers(insp_token))
    assert me.status_code == 403

    login = client.post(
        "/api/v1/auth/login",
        json={"email": "insp@alpha.test", "password": "Password123!"},
    )
    assert login.status_code == 403


def test_strict_cross_organisation_isolation(client):
    org_a = register_org(client, org_name="Org Alpha", email="owner@alpha.test")
    org_b = register_org(client, org_name="Org Beta", email="owner@beta.test")
    tok_a = org_a["access_token"]
    tok_b = org_b["access_token"]

    # Org A creates road, crew, and inspection
    road_res = client.post(
        "/api/v1/roads",
        headers=auth_headers(tok_a),
        json={
            "code": "SEG-A1",
            "name": "Alpha Corridor",
            "responsibility_type": "contract",
            "road_importance": "High",
        },
    )
    assert road_res.status_code == 201
    road_a_id = road_res.json()["id"]

    crew_res = client.post(
        "/api/v1/team/crews",
        headers=auth_headers(tok_a),
        json={"name": "Alpha Crew", "member_ids": []},
    )
    assert crew_res.status_code == 201
    crew_a_id = crew_res.json()["id"]

    insp_res = client.post(
        "/api/v1/inspections",
        headers=auth_headers(tok_a),
        json={
            "road_id": road_a_id,
            "image_url": "/images/pothole.jpg",
            "latitude": 12.92,
            "longitude": 77.67,
            "inspection_date": "2026-12-06",
            "notes": "Alpha secret pothole",
            "run_ai_detection": True,
        },
    )
    assert insp_res.status_code == 201
    insp_a_id = insp_res.json()["inspection"]["id"]
    det_a_id = insp_res.json()["detections"][0]["id"]

    # Org B lists must NEVER include Org A data
    assert client.get("/api/v1/roads", headers=auth_headers(tok_b)).json() == []
    assert client.get("/api/v1/team/crews", headers=auth_headers(tok_b)).json() == []
    insp_list_b = client.get("/api/v1/inspections", headers=auth_headers(tok_b)).json()
    assert insp_list_b["items"] == []
    assert insp_list_b["total"] == 0
    assert client.get("/api/v1/inspections/map", headers=auth_headers(tok_b)).json() == []
    assert len(client.get("/api/v1/team/users", headers=auth_headers(tok_b)).json()) == 1

    # Org B direct ID access must return 404 (not leaking existence)
    assert client.get(f"/api/v1/roads/{road_a_id}", headers=auth_headers(tok_b)).status_code == 404
    assert client.get(f"/api/v1/inspections/{insp_a_id}", headers=auth_headers(tok_b)).status_code == 404
    assert (
        client.patch(
            f"/api/v1/detections/{det_a_id}/review",
            headers=auth_headers(tok_b),
            json={"action": "confirm"},
        ).status_code
        == 404
    )
    assert (
        client.post(
            f"/api/v1/inspections/{insp_a_id}/start-review",
            headers=auth_headers(tok_b),
        ).status_code
        == 404
    )

    # Org B cannot assign Org A's road or crew
    assert (
        client.post(
            "/api/v1/inspections",
            headers=auth_headers(tok_b),
            json={
                "road_id": road_a_id,
                "image_url": "/images/b.jpg",
                "latitude": 12.92,
                "longitude": 77.67,
                "inspection_date": "2026-12-06",
            },
        ).status_code
        == 404
    )
    assert (
        client.put(
            f"/api/v1/team/crews/{crew_a_id}",
            headers=auth_headers(tok_b),
            json={"name": "Hijack", "member_ids": []},
        ).status_code
        == 404
    )

    # Org B analytics summary shows 0 inspections
    summary_b = client.get("/api/v1/analytics/summary", headers=auth_headers(tok_b)).json()
    assert summary_b["total_inspections"] == 0
