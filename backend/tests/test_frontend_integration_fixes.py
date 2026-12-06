from tests.conftest import auth_headers, invite_and_accept, register_org


def test_auth_me_restores_session_with_user_and_organisation(client):
    reg = register_org(client, org_name="Restore Org", email="owner@restore.test", owner_name="Rita Owner")
    token = reg["access_token"]

    me = client.get("/api/v1/auth/me", headers=auth_headers(token))
    assert me.status_code == 200
    body = me.json()
    assert body["user"]["id"] == reg["user"]["id"]
    assert body["user"]["email"] == "owner@restore.test"
    assert body["user"]["role"] == "owner"
    assert body["organisation"]["id"] == reg["organisation"]["id"]
    assert body["organisation"]["name"] == "Restore Org"
    assert body["access_token"]

    assert client.get("/api/v1/auth/me").status_code == 401
    assert client.get("/api/v1/auth/me", headers=auth_headers("bad.token.here")).status_code == 401


def test_list_sorting_whitelist_and_embedded_submitter_crew_recurrence(client):
    reg = register_org(client, org_name="Sort & Embed Org", email="owner@embed.test")
    owner_tok = reg["access_token"]
    ops_tok = invite_and_accept(client, owner_tok, "ops@embed.test", "Omar Ops", "operations_manager")["access_token"]
    insp = invite_and_accept(client, owner_tok, "insp@embed.test", "Iris Insp", "field_inspector")
    insp_tok = insp["access_token"]
    crew_acc = invite_and_accept(client, owner_tok, "crew@embed.test", "Carl Crew", "maintenance_crew")
    crew_tok = crew_acc["access_token"]
    ver_tok = invite_and_accept(client, owner_tok, "ver@embed.test", "Vera Ver", "verification_officer")["access_token"]

    # Create crew & test PATCH /crews/{id} + invite_url on invitations
    invs = client.get("/api/v1/team/invitations", headers=auth_headers(owner_tok)).json()
    assert all(i["invite_url"].startswith("/accept-invite?token=") for i in invs)

    crew = client.post(
        "/api/v1/team/crews",
        headers=auth_headers(ops_tok),
        json={"name": "Alpha Crew", "member_ids": []},
    ).json()
    patched_crew = client.patch(
        f"/api/v1/team/crews/{crew['id']}",
        headers=auth_headers(ops_tok),
        json={"name": "Alpha Patch Crew", "member_ids": [crew_acc["user"]["id"]]},
    )
    assert patched_crew.status_code == 200
    assert patched_crew.json()["name"] == "Alpha Patch Crew"
    assert patched_crew.json()["member_ids"] == [crew_acc["user"]["id"]]

    road = client.post(
        "/api/v1/roads",
        headers=auth_headers(ops_tok),
        json={"code": "EMB-1", "name": "Embed Road", "responsibility_type": "contract", "road_importance": "High"},
    ).json()

    # Inspection 1: Low severity, earlier date, becomes Verified
    i1 = client.post(
        "/api/v1/inspections",
        headers=auth_headers(insp_tok),
        json={
            "road_id": road["id"],
            "image_url": "/images/road/rw-05-repair-before-1280.jpg",
            "latitude": 12.9279,
            "longitude": 77.6762,
            "inspection_date": "2026-12-01",
            "notes": "First pothole",
            "severity": "Low",
            "run_ai_detection": True,
        },
    ).json()
    i1_id = i1["inspection"]["id"]
    assert i1["submitter"] == {"id": insp["user"]["id"], "name": "Iris Insp", "role": "field_inspector"}
    assert i1["crew"] is None
    assert i1["recurrence_flags"] == []

    det1 = i1["detections"][0]["id"]
    client.post(f"/api/v1/inspections/{i1_id}/start-review", headers=auth_headers(ops_tok))
    client.patch(f"/api/v1/detections/{det1}/review", headers=auth_headers(ops_tok), json={"action": "confirm"})
    client.post(
        f"/api/v1/inspections/{i1_id}/assign-repair",
        headers=auth_headers(ops_tok),
        json={"crew_id": crew["id"], "due_date": "2026-12-10"},
    )
    task_id = client.get("/api/v1/repairs", headers=auth_headers(crew_tok)).json()[0]["id"]
    client.patch(f"/api/v1/repairs/{task_id}/progress", headers=auth_headers(crew_tok), json={"status": "In Progress"})
    client.patch(
        f"/api/v1/repairs/{task_id}/progress",
        headers=auth_headers(crew_tok),
        json={"status": "Awaiting Verification", "after_image_urls": ["/images/road/rw-06-repair-after-1280.jpg"]},
    )
    client.post(
        f"/api/v1/verification/{i1_id}/decide",
        headers=auth_headers(ver_tok),
        json={"outcome": "Verified", "reason": "Repair verified"},
    )

    # Inspection 2: High severity, later date, nearby (triggers recurrence_flags!)
    i2 = client.post(
        "/api/v1/inspections",
        headers=auth_headers(insp_tok),
        json={
            "road_id": road["id"],
            "image_url": "/images/road/rw-02-pothole-inspection-960.jpg",
            "latitude": 12.9280,
            "longitude": 77.67625,
            "inspection_date": "2026-12-06",
            "notes": "Second pothole nearby",
            "severity": "High",
            "sensitive_places": ["school"],
            "run_ai_detection": False,
        },
    ).json()
    i2_id = i2["inspection"]["id"]

    # Inspection 3: Moderate severity, middle date, Under Review
    i3 = client.post(
        "/api/v1/inspections",
        headers=auth_headers(ops_tok),
        json={
            "road_id": road["id"],
            "image_url": "/images/road/rw-03-macro-cracks-960.jpg",
            "latitude": 12.9400,
            "longitude": 77.6900,
            "inspection_date": "2026-12-03",
            "notes": "Third pothole",
            "severity": "Moderate",
            "run_ai_detection": False,
        },
    ).json()
    i3_id = i3["inspection"]["id"]
    client.post(f"/api/v1/inspections/{i3_id}/start-review", headers=auth_headers(ops_tok))

    # Detail response for i1 has embedded submitter, crew, and recurrence_flags
    detail_i1 = client.get(f"/api/v1/inspections/{i1_id}", headers=auth_headers(ops_tok)).json()
    assert detail_i1["crew"] == {"id": crew["id"], "name": "Alpha Patch Crew"}
    assert len(detail_i1["recurrence_flags"]) == 1
    assert detail_i1["recurrence_flags"][0]["prior_inspection_code"] == "INS-0001"
    assert detail_i1["recurrence_flags"][0]["prior_repair_status"] == "Verified"

    # Detail response for i2 also has embedded recurrence_flags with prior repair history
    detail_i2 = client.get(f"/api/v1/inspections/{i2_id}", headers=auth_headers(ops_tok)).json()
    assert len(detail_i2["recurrence_flags"]) == 1
    assert detail_i2["recurrence_flags"][0]["new_inspection_code"] == "INS-0002"

    # Sorting tests across all whitelisted fields
    by_code_asc = client.get("/api/v1/inspections?sort_by=code&sort_dir=asc", headers=auth_headers(ops_tok)).json()
    assert [x["inspection"]["code"] for x in by_code_asc["items"]] == ["INS-0001", "INS-0002", "INS-0003"]
    assert by_code_asc["items"][0]["crew"] == {"id": crew["id"], "name": "Alpha Patch Crew"}
    assert len(by_code_asc["items"][1]["recurrence_flags"]) == 1

    by_date_asc = client.get(
        "/api/v1/inspections?sort_by=inspection_date&sort_dir=asc", headers=auth_headers(ops_tok)
    ).json()
    assert [x["inspection"]["inspection_date"] for x in by_date_asc["items"]] == [
        "2026-12-01",
        "2026-12-03",
        "2026-12-06",
    ]

    by_sev_desc = client.get("/api/v1/inspections?sort_by=severity&sort_dir=desc", headers=auth_headers(ops_tok)).json()
    assert [x["inspection"]["severity"] for x in by_sev_desc["items"]] == ["High", "Moderate", "Low"]

    by_prio_desc = client.get(
        "/api/v1/inspections?sort_by=priority_score&sort_dir=desc", headers=auth_headers(ops_tok)
    ).json()
    scores = [x["priority"]["score"] for x in by_prio_desc["items"]]
    assert scores == sorted(scores, reverse=True)

    by_status_asc = client.get("/api/v1/inspections?sort_by=status&sort_dir=asc", headers=auth_headers(ops_tok)).json()
    statuses = [x["inspection"]["status"] for x in by_status_asc["items"]]
    assert statuses == sorted(statuses)

    # Non-whitelisted sort_by rejected cleanly (422)
    bad_sort = client.get("/api/v1/inspections?sort_by=password_hash", headers=auth_headers(ops_tok))
    assert bad_sort.status_code == 422

    # Repairs workspace endpoint
    ws_ops = client.get("/api/v1/repairs/workspace", headers=auth_headers(ops_tok)).json()
    # Includes i1 (Verified) and i3 (Under Review), excludes i2 (New)
    ws_codes = {item["inspection"]["code"] for item in ws_ops}
    assert ws_codes == {"INS-0001", "INS-0003"}

    ws_crew = client.get("/api/v1/repairs/workspace", headers=auth_headers(crew_tok)).json()
    assert [item["inspection"]["code"] for item in ws_crew] == ["INS-0001"]
    assert client.get("/api/v1/repairs/workspace", headers=auth_headers(insp_tok)).status_code == 403

    # Inspection-scoped activity endpoint
    act = client.get(f"/api/v1/inspections/{i1_id}/activity", headers=auth_headers(insp_tok))
    assert act.status_code == 200
    assert len(act.json()) >= 3

    # Analytics summary includes verification outcomes & detection review status breakdowns
    summary = client.get("/api/v1/analytics/summary", headers=auth_headers(ops_tok)).json()
    assert summary["by_verification_outcome"]["Verified"] == 1
    assert summary["by_detection_review_status"]["confirmed"] >= 1
