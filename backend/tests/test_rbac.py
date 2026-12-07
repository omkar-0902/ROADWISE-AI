from tests.conftest import auth_headers, invite_and_accept, register_org


def test_four_role_rbac_boundaries(client):
    reg = register_org(client, org_name="RBAC Infra", email="owner@rbac.test")
    owner_tok = reg["access_token"]

    admin = invite_and_accept(client, owner_tok, "admin@rbac.test", "Ada Admin", "admin")
    ops = invite_and_accept(client, owner_tok, "ops@rbac.test", "Omar Ops", "operations_manager")
    insp1 = invite_and_accept(client, owner_tok, "insp1@rbac.test", "Iris Inspector", "field_inspector")
    insp2 = invite_and_accept(client, owner_tok, "insp2@rbac.test", "Ivan Inspector", "field_inspector")

    admin_tok = admin["access_token"]
    ops_tok = ops["access_token"]
    insp1_tok = insp1["access_token"]
    insp2_tok = insp2["access_token"]

    # 0. Removed roles and owner invitations are rejected
    for bad_role in ("maintenance_crew", "verification_officer"):
        res = client.post(
            "/api/v1/team/invitations",
            headers=auth_headers(owner_tok),
            json={"email": f"{bad_role}@rbac.test", "name": "Bad", "role": bad_role},
        )
        assert res.status_code == 422

    inv_owner = client.post(
        "/api/v1/team/invitations",
        headers=auth_headers(owner_tok),
        json={"email": "secondowner@rbac.test", "name": "NO", "role": "owner"},
    )
    assert inv_owner.status_code == 400

    # 1. Only owner can invite admin or edit org settings; admin can invite ops/inspector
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
    assert (
        client.patch(
            "/api/v1/org",
            headers=auth_headers(admin_tok),
            json={"name": "Admin Rename Denied"},
        ).status_code
        == 403
    )
    assert (
        client.patch(
            "/api/v1/org",
            headers=auth_headers(owner_tok),
            json={"name": "Owner Renamed Org"},
        ).status_code
        == 200
    )

    # 2. Operations manager cannot edit org profile or invite members, but can manage roads & non-login crews
    assert (
        client.patch(
            "/api/v1/org",
            headers=auth_headers(ops_tok),
            json={"name": "Renamed"},
        ).status_code
        == 403
    )
    assert (
        client.post(
            "/api/v1/team/invitations",
            headers=auth_headers(ops_tok),
            json={"email": "x@rbac.test", "name": "X", "role": "field_inspector"},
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

    # Non-login crew (empty member_ids) works
    crew = client.post(
        "/api/v1/team/crews",
        headers=auth_headers(ops_tok),
        json={"name": "Crew One", "member_ids": []},
    )
    assert crew.status_code == 201
    crew_id = crew.json()["id"]

    # 3. Field inspector cannot manage roads/crews/team or view analytics
    assert client.get("/api/v1/roads", headers=auth_headers(insp1_tok)).status_code == 200
    assert client.get("/api/v1/team/users", headers=auth_headers(insp1_tok)).status_code == 403
    assert (
        client.post(
            "/api/v1/roads",
            headers=auth_headers(insp1_tok),
            json={"code": "R-99", "name": "Bad", "responsibility_type": "client_owned", "road_importance": "Low"},
        ).status_code
        == 403
    )
    assert client.get("/api/v1/analytics/summary", headers=auth_headers(insp1_tok)).status_code == 403

    # 4. Field inspector 1 creates inspection; field inspector 2 has NO access to it
    created = client.post(
        "/api/v1/inspections",
        headers=auth_headers(insp1_tok),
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

    assert client.get(f"/api/v1/inspections/{insp_id}", headers=auth_headers(insp2_tok)).status_code == 403
    assert client.get("/api/v1/inspections", headers=auth_headers(insp2_tok)).json()["total"] == 0

    # Field inspector cannot adjust sensitive_places
    assert (
        client.patch(
            f"/api/v1/inspections/{insp_id}/review-inputs",
            headers=auth_headers(insp1_tok),
            json={"sensitive_places": ["hospital"]},
        ).status_code
        == 403
    )

    # Ops manager starts review, confirms detection, assigns repair to non-login crew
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
            headers=auth_headers(insp1_tok),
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

    # 5. Repair visibility & progress scoping for inspectors:
    # insp1 sees linked repair, insp2 does not; ops cannot update progress
    repairs_1 = client.get("/api/v1/repairs", headers=auth_headers(insp1_tok)).json()
    assert len(repairs_1) == 1
    assert client.get("/api/v1/repairs", headers=auth_headers(insp2_tok)).json() == []
    task_id = repairs_1[0]["id"]

    assert client.get(f"/api/v1/repairs/{task_id}", headers=auth_headers(insp2_tok)).status_code == 403
    assert (
        client.patch(
            f"/api/v1/repairs/{task_id}/progress",
            headers=auth_headers(insp2_tok),
            json={"status": "In Progress"},
        ).status_code
        == 403
    )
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
            headers=auth_headers(insp1_tok),
            json={"status": "In Progress"},
        ).status_code
        == 200
    )
    assert (
        client.patch(
            f"/api/v1/repairs/{task_id}/progress",
            headers=auth_headers(insp1_tok),
            json={"status": "Awaiting Verification", "after_image_urls": ["/images/after.jpg"]},
        ).status_code
        == 200
    )

    # 6. field_inspector cannot record verification decisions; operations_manager verifies
    assert (
        client.post(
            f"/api/v1/verification/{insp_id}/decide",
            headers=auth_headers(insp1_tok),
            json={"outcome": "Verified", "reason": "Inspector bypass attempt"},
        ).status_code
        == 403
    )
    decided = client.post(
        f"/api/v1/verification/{insp_id}/decide",
        headers=auth_headers(ops_tok),
        json={"outcome": "Verified", "reason": "Verified on-site compaction."},
    )
    assert decided.status_code == 200
    assert decided.json()["inspection"]["status"] == "Verified"


def test_self_verification_blocked_for_submitter_and_updater(client):
    reg = register_org(client, org_name="SelfVerify Co", email="owner@selfver.test")
    owner_tok = reg["access_token"]
    ops = invite_and_accept(client, owner_tok, "ops@selfver.test", "Ops One", "operations_manager")
    ops_tok = ops["access_token"]
    insp = invite_and_accept(client, owner_tok, "insp@selfver.test", "Insp One", "field_inspector")
    insp_tok = insp["access_token"]

    road_id = client.post(
        "/api/v1/roads",
        headers=auth_headers(ops_tok),
        json={"code": "SV-1", "name": "Verify Lane", "responsibility_type": "client_owned", "road_importance": "High"},
    ).json()["id"]
    crew_id = client.post(
        "/api/v1/team/crews",
        headers=auth_headers(ops_tok),
        json={"name": "SV Crew", "member_ids": [insp["user"]["id"]]},
    ).json()["id"]

    # Case A: Operations Manager submits an inspection -> cannot verify its repair (403)
    ops_insp = client.post(
        "/api/v1/inspections",
        headers=auth_headers(ops_tok),
        json={
            "road_id": road_id,
            "image_url": "/images/p.jpg",
            "latitude": 12.9,
            "longitude": 77.6,
            "inspection_date": "2026-12-06",
            "notes": "Submitted by ops",
            "run_ai_detection": True,
        },
    ).json()
    ops_insp_id = ops_insp["inspection"]["id"]
    det_id = ops_insp["detections"][0]["id"]
    client.post(f"/api/v1/inspections/{ops_insp_id}/start-review", headers=auth_headers(owner_tok))
    client.patch(f"/api/v1/detections/{det_id}/review", headers=auth_headers(owner_tok), json={"action": "confirm"})
    assigned = client.post(
        f"/api/v1/inspections/{ops_insp_id}/assign-repair",
        headers=auth_headers(owner_tok),
        json={"crew_id": crew_id, "due_date": "2026-12-20"},
    ).json()
    task_id = assigned["repair_task"]["id"]
    client.patch(f"/api/v1/repairs/{task_id}/progress", headers=auth_headers(insp_tok), json={"status": "In Progress"})
    client.patch(
        f"/api/v1/repairs/{task_id}/progress",
        headers=auth_headers(insp_tok),
        json={"status": "Awaiting Verification", "after_image_urls": ["/images/after.jpg"]},
    )

    self_submit_ver = client.post(
        f"/api/v1/verification/{ops_insp_id}/decide",
        headers=auth_headers(ops_tok),
        json={"outcome": "Verified", "reason": "Trying to verify my own submitted inspection"},
    )
    assert self_submit_ver.status_code == 403
    assert "submitted" in self_submit_ver.json()["detail"].lower()

    # Different manager (owner) can verify it cleanly
    assert (
        client.post(
            f"/api/v1/verification/{ops_insp_id}/decide",
            headers=auth_headers(owner_tok),
            json={"outcome": "Verified", "reason": "Independent reviewer verification"},
        ).status_code
        == 200
    )

    # Case B: Inspector updates a repair, gets promoted to operations_manager -> still blocked from verifying that repair (403)
    insp_created = client.post(
        "/api/v1/inspections",
        headers=auth_headers(insp_tok),
        json={
            "road_id": road_id,
            "image_url": "/images/p2.jpg",
            "latitude": 12.91,
            "longitude": 77.61,
            "inspection_date": "2026-12-06",
            "notes": "Updated then promoted",
            "run_ai_detection": True,
        },
    ).json()
    i2_id = insp_created["inspection"]["id"]
    d2_id = insp_created["detections"][0]["id"]
    client.post(f"/api/v1/inspections/{i2_id}/start-review", headers=auth_headers(ops_tok))
    client.patch(f"/api/v1/detections/{d2_id}/review", headers=auth_headers(ops_tok), json={"action": "confirm"})
    a2 = client.post(
        f"/api/v1/inspections/{i2_id}/assign-repair",
        headers=auth_headers(ops_tok),
        json={"crew_id": crew_id, "due_date": "2026-12-20"},
    ).json()
    t2_id = a2["repair_task"]["id"]
    client.patch(f"/api/v1/repairs/{t2_id}/progress", headers=auth_headers(insp_tok), json={"status": "In Progress"})
    client.patch(
        f"/api/v1/repairs/{t2_id}/progress",
        headers=auth_headers(insp_tok),
        json={"status": "Awaiting Verification", "after_image_urls": ["/images/after2.jpg"]},
    )

    client.patch(
        f"/api/v1/team/users/{insp['user']['id']}/role",
        headers=auth_headers(owner_tok),
        json={"role": "operations_manager"},
    )
    promoted_login = client.post(
        "/api/v1/auth/login",
        json={"email": "insp@selfver.test", "password": "Password123!"},
    ).json()
    self_update_ver = client.post(
        f"/api/v1/verification/{i2_id}/decide",
        headers=auth_headers(promoted_login["access_token"]),
        json={"outcome": "Verified", "reason": "Self-verification after promotion"},
    )
    assert self_update_ver.status_code == 403


def test_login_optional_role_validation(client):
    register_org(client, org_name="LoginRole Org", email="owner@loginrole.test")

    # Without role -> 200
    no_role = client.post(
        "/api/v1/auth/login",
        json={"email": "owner@loginrole.test", "password": "Password123!"},
    )
    assert no_role.status_code == 200
    assert "access_token" in no_role.json()

    # Matching role -> 200
    match_role = client.post(
        "/api/v1/auth/login",
        json={"email": "owner@loginrole.test", "password": "Password123!", "role": "owner"},
    )
    assert match_role.status_code == 200
    assert match_role.json()["user"]["role"] == "owner"

    # Mismatched role -> 403 and no token issued
    for bad_role in ("admin", "field_inspector", "maintenance_crew"):
        mismatch = client.post(
            "/api/v1/auth/login",
            json={"email": "owner@loginrole.test", "password": "Password123!", "role": bad_role},
        )
        assert mismatch.status_code == 403
        assert "access_token" not in mismatch.json()
        assert "does not match" in mismatch.json()["detail"].lower()
