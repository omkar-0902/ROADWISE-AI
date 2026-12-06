from tests.conftest import auth_headers, invite_and_accept, register_org


def test_six_role_rbac_boundaries(client):
    reg = register_org(client, org_name="RBAC Infra", email="owner@rbac.test")
    owner_tok = reg["access_token"]

    admin = invite_and_accept(client, owner_tok, "admin@rbac.test", "Ada Admin", "admin")
    ops = invite_and_accept(client, owner_tok, "ops@rbac.test", "Omar Ops", "operations_manager")
    insp = invite_and_accept(client, owner_tok, "insp@rbac.test", "Iris Inspector", "field_inspector")
    crew_u = invite_and_accept(client, owner_tok, "crew@rbac.test", "Carl Crew", "maintenance_crew")
    ver = invite_and_accept(client, owner_tok, "ver@rbac.test", "Vera Verifier", "verification_officer")

    admin_tok = admin["access_token"]
    ops_tok = ops["access_token"]
    insp_tok = insp["access_token"]
    crew_tok = crew_u["access_token"]
    ver_tok = ver["access_token"]

    # 1. Only owner can invite/manage admin or owner
    assert (
        client.post(
            "/api/v1/team/invitations",
            headers=auth_headers(admin_tok),
            json={"email": "newadmin@rbac.test", "name": "NA", "role": "admin"},
        ).status_code
        == 403
    )
    assert (
        client.post(
            "/api/v1/team/invitations",
            headers=auth_headers(admin_tok),
            json={"email": "newops@rbac.test", "name": "NO", "role": "operations_manager"},
        ).status_code
        == 201
    )

    # 2. Operations manager cannot edit org profile or invite members, but can manage roads & crews
    assert (
        client.patch(
            "/api/v1/org",
            headers=auth_headers(ops_tok),
            json={"name": "Renamed"},
        ).status_code
        == 403
    )
    road = client.post(
        "/api/v1/roads",
        headers=auth_headers(ops_tok),
        json={"code": "R-10", "name": "Main Ave", "responsibility_type": "client_owned", "road_importance": "Medium"},
    )
    assert road.status_code == 201
    road_id = road.json()["id"]

    crew = client.post(
        "/api/v1/team/crews",
        headers=auth_headers(ops_tok),
        json={"name": "Crew One", "member_ids": [crew_u["user"]["id"]]},
    )
    assert crew.status_code == 201
    crew_id = crew.json()["id"]

    # 3. Field inspector, maintenance crew, verification officer cannot manage roads or view analytics
    for tok in (insp_tok, crew_tok, ver_tok):
        assert client.get("/api/v1/roads", headers=auth_headers(tok)).status_code == 200
        assert (
            client.post(
                "/api/v1/roads",
                headers=auth_headers(tok),
                json={"code": "R-99", "name": "Bad", "responsibility_type": "client_owned", "road_importance": "Low"},
            ).status_code
            == 403
        )
        assert client.get("/api/v1/analytics/summary", headers=auth_headers(tok)).status_code == 403

    # 4. Field inspector creates inspection, cannot assign repair
    created = client.post(
        "/api/v1/inspections",
        headers=auth_headers(insp_tok),
        json={
            "road_id": road_id,
            "image_url": "/images/p.jpg",
            "latitude": 12.9,
            "longitude": 77.6,
            "inspection_date": "2026-12-06",
            "notes": "Corner pothole",
            "severity": "Moderate",
        },
    )
    assert created.status_code == 201
    insp_id = created.json()["inspection"]["id"]
    det_id = created.json()["detections"][0]["id"]

    # Field inspector cannot adjust sensitive_places
    assert (
        client.patch(
            f"/api/v1/inspections/{insp_id}/review-inputs",
            headers=auth_headers(insp_tok),
            json={"sensitive_places": ["hospital"]},
        ).status_code
        == 403
    )

    # Ops manager starts review, confirms detection, assigns repair
    assert client.post(f"/api/v1/inspections/{insp_id}/start-review", headers=auth_headers(ops_tok)).status_code == 200
    assert (
        client.patch(
            f"/api/v1/detections/{det_id}/review",
            headers=auth_headers(ops_tok),
            json={"action": "confirm"},
        ).status_code
        == 200
    )
    assert (
        client.post(
            f"/api/v1/inspections/{insp_id}/assign-repair",
            headers=auth_headers(insp_tok),
            json={"crew_id": crew_id, "due_date": "2026-12-15"},
        ).status_code
        == 403
    )
    assigned = client.post(
        f"/api/v1/inspections/{insp_id}/assign-repair",
        headers=auth_headers(ops_tok),
        json={"crew_id": crew_id, "due_date": "2026-12-15"},
    )
    assert assigned.status_code == 200

    # Crew gets repair task and moves to Awaiting Verification
    repairs = client.get("/api/v1/repairs", headers=auth_headers(crew_tok)).json()
    assert len(repairs) == 1
    task_id = repairs[0]["id"]

    # Ops manager cannot update crew progress
    assert (
        client.patch(
            f"/api/v1/repairs/{task_id}/progress",
            headers=auth_headers(ops_tok),
            json={"status": "In Progress"},
        ).status_code
        == 403
    )

    assert (
        client.patch(
            f"/api/v1/repairs/{task_id}/progress",
            headers=auth_headers(crew_tok),
            json={"status": "In Progress"},
        ).status_code
        == 200
    )
    assert (
        client.patch(
            f"/api/v1/repairs/{task_id}/progress",
            headers=auth_headers(crew_tok),
            json={"status": "Awaiting Verification", "after_image_urls": ["/images/after.jpg"]},
        ).status_code
        == 200
    )

    # 5. ONLY verification_officer can decide verification (owner/admin/ops/crew cannot)
    for tok in (owner_tok, admin_tok, ops_tok, crew_tok, insp_tok):
        assert (
            client.post(
                f"/api/v1/verification/{insp_id}/decide",
                headers=auth_headers(tok),
                json={"outcome": "Verified", "reason": "Bypass attempt"},
            ).status_code
            == 403
        )

    decided = client.post(
        f"/api/v1/verification/{insp_id}/decide",
        headers=auth_headers(ver_tok),
        json={"outcome": "Verified", "reason": "Verified on-site compaction."},
    )
    assert decided.status_code == 200
    assert decided.json()["inspection"]["status"] == "Verified"
