from tests.conftest import auth_headers, invite_and_accept, make_png_bytes, register_org


def test_full_roadwise_workflow_e2e(client):
    # 1. Setup org + team across workflow roles
    reg = register_org(client, org_name="E2E Roadworks", email="owner@e2e.test")
    owner_tok = reg["access_token"]
    ops_tok = invite_and_accept(client, owner_tok, "ops@e2e.test", "Ops Lead", "operations_manager")["access_token"]
    insp_tok = invite_and_accept(client, owner_tok, "insp@e2e.test", "Field Insp", "field_inspector")["access_token"]
    crew_acc = invite_and_accept(client, owner_tok, "crew@e2e.test", "Crew Lead", "maintenance_crew")
    crew_tok = crew_acc["access_token"]
    ver_tok = invite_and_accept(client, owner_tok, "ver@e2e.test", "Ver Officer", "verification_officer")["access_token"]

    crew_res = client.post(
        "/api/v1/team/crews",
        headers=auth_headers(ops_tok),
        json={"name": "Patch Team A", "member_ids": [crew_acc["user"]["id"]]},
    )
    assert crew_res.status_code == 201
    crew_id = crew_res.json()["id"]

    # 2. Create contract road + external road
    contract_road = client.post(
        "/api/v1/roads",
        headers=auth_headers(ops_tok),
        json={
            "code": "SEG-100",
            "name": "Contract Ring Road",
            "responsibility_type": "contract",
            "contract_reference": "AMC-2026",
            "road_importance": "High",
        },
    ).json()
    external_road = client.post(
        "/api/v1/roads",
        headers=auth_headers(ops_tok),
        json={
            "code": "EXT-200",
            "name": "National Highway NH-44",
            "responsibility_type": "external",
            "road_importance": "High",
        },
    ).json()

    # 3. Upload real PNG image
    upload_res = client.post(
        "/api/v1/inspections/upload-image",
        headers=auth_headers(insp_tok),
        files={"file": ("pothole.png", make_png_bytes(640, 480), "image/png")},
    )
    assert upload_res.status_code == 201
    upload_data = upload_res.json()
    assert upload_data["image_width"] == 640
    assert upload_data["image_height"] == 480

    # 4. Field inspector submits inspection -> AI suggestion generated (pending, never auto-confirmed)
    create_res = client.post(
        "/api/v1/inspections",
        headers=auth_headers(insp_tok),
        json={
            "road_id": contract_road["id"],
            "image_url": upload_data["image_url"],
            "image_width": upload_data["image_width"],
            "image_height": upload_data["image_height"],
            "latitude": 12.9279,
            "longitude": 77.6762,
            "location_source": "gps",
            "inspection_date": "2026-12-06",
            "notes": "Pothole near school gate",
            "severity": "High",
            "run_ai_detection": True,
        },
    )
    assert create_res.status_code == 201
    detail = create_res.json()
    insp_id = detail["inspection"]["id"]
    assert detail["inspection"]["status"] == "New"
    assert detail["inspection"]["ai_suggested_severity"] in ("low", "medium", "high")
    assert detail["latest_run"]["mock"] is True
    assert len(detail["detections"]) >= 1
    assert all(d["review_status"] == "pending" for d in detail["detections"])

    # 5. Start review -> verify repair cannot be assigned while AI detections remain pending
    assert client.post(f"/api/v1/inspections/{insp_id}/start-review", headers=auth_headers(ops_tok)).status_code == 200
    blocked_pending = client.post(
        f"/api/v1/inspections/{insp_id}/assign-repair",
        headers=auth_headers(ops_tok),
        json={"crew_id": crew_id, "due_date": "2026-12-20", "notes": "Urgent"},
    )
    assert blocked_pending.status_code == 400
    assert "confirmed detection" in blocked_pending.json()["detail"].lower()

    # 6. Human adjusts bbox + adds sensitive place -> priority updates
    det_id = detail["detections"][0]["id"]
    adj_res = client.patch(
        f"/api/v1/detections/{det_id}/review",
        headers=auth_headers(ops_tok),
        json={"action": "adjust", "bbox": {"x": 0.2, "y": 0.3, "w": 0.25, "h": 0.2}},
    )
    assert adj_res.status_code == 200
    assert adj_res.json()["review_status"] == "confirmed"
    assert adj_res.json()["original_bbox"] is not None

    prio_res = client.patch(
        f"/api/v1/inspections/{insp_id}/review-inputs",
        headers=auth_headers(ops_tok),
        json={"sensitive_places": ["school"]},
    )
    assert prio_res.status_code == 200
    assert prio_res.json()["priority"]["score"] >= 75

    # 7. External road rule: cannot assign repair on an external road
    ext_insp = client.post(
        "/api/v1/inspections",
        headers=auth_headers(insp_tok),
        json={
            "road_id": external_road["id"],
            "image_url": upload_data["image_url"],
            "latitude": 12.95,
            "longitude": 77.70,
            "inspection_date": "2026-12-06",
            "notes": "On NH-44",
            "run_ai_detection": True,
        },
    ).json()
    ext_id = ext_insp["inspection"]["id"]
    ext_det = ext_insp["detections"][0]["id"]
    client.post(f"/api/v1/inspections/{ext_id}/start-review", headers=auth_headers(ops_tok))
    client.patch(f"/api/v1/detections/{ext_det}/review", headers=auth_headers(ops_tok), json={"action": "confirm"})
    ext_assign = client.post(
        f"/api/v1/inspections/{ext_id}/assign-repair",
        headers=auth_headers(ops_tok),
        json={"crew_id": crew_id, "due_date": "2026-12-20"},
    )
    assert ext_assign.status_code == 400
    assert "only client-owned or under-contract" in ext_assign.json()["detail"].lower()

    # Verify "Closed" endpoint/status is removed (Item 6)
    close_res = client.post(
        f"/api/v1/inspections/{ext_id}/close",
        headers=auth_headers(ops_tok),
        json={"reason": "Referred to NHAI external authority"},
    )
    assert close_res.status_code == 404

    # 8. Assign repair on contract road -> In Progress -> fail without after photo -> upload photo -> Awaiting Verification
    assign_res = client.post(
        f"/api/v1/inspections/{insp_id}/assign-repair",
        headers=auth_headers(ops_tok),
        json={"crew_id": crew_id, "due_date": "2026-12-20", "notes": "Hot-mix patch"},
    )
    assert assign_res.status_code == 200
    assert assign_res.json()["inspection"]["status"] == "Assigned"

    task_id = client.get("/api/v1/repairs", headers=auth_headers(crew_tok)).json()[0]["id"]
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
            json={"status": "Awaiting Verification"},
        ).status_code
        == 400
    )

    after_upload = client.post(
        "/api/v1/inspections/upload-image",
        headers=auth_headers(crew_tok),
        files={"file": ("after.png", make_png_bytes(640, 480, (30, 30, 30)), "image/png")},
    ).json()
    submit_ver = client.patch(
        f"/api/v1/repairs/{task_id}/progress",
        headers=auth_headers(crew_tok),
        json={
            "status": "Awaiting Verification",
            "notes": "Patched and compacted",
            "after_image_urls": [after_upload["image_url"]],
        },
    )
    assert submit_ver.status_code == 200
    assert submit_ver.json()["inspection"]["status"] == "Awaiting Verification"

    # 9. Verification outcomes: Unable to Confirm -> Needs Rework -> Resume -> Verified
    u_res = client.post(
        f"/api/v1/verification/{insp_id}/decide",
        headers=auth_headers(ver_tok),
        json={"outcome": "Unable to Confirm", "reason": "Photo too dark at edge"},
    )
    assert u_res.status_code == 200
    assert u_res.json()["inspection"]["status"] == "Awaiting Verification"
    assert u_res.json()["inspection"]["unable_to_confirm_flag"] is not None

    rework_res = client.post(
        f"/api/v1/verification/{insp_id}/decide",
        headers=auth_headers(ver_tok),
        json={"outcome": "Needs Rework", "reason": "Edge sealing incomplete"},
    )
    assert rework_res.status_code == 200
    assert rework_res.json()["inspection"]["status"] == "Needs Rework"

    # Crew resumes and resubmits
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
            json={"status": "Awaiting Verification", "after_image_urls": [after_upload["image_url"]]},
        ).status_code
        == 200
    )

    ver_res = client.post(
        f"/api/v1/verification/{insp_id}/decide",
        headers=auth_headers(ver_tok),
        json={"outcome": "Verified", "reason": "Smooth compacted repair confirmed"},
    )
    assert ver_res.status_code == 200
    assert ver_res.json()["inspection"]["status"] == "Verified"

    decisions = client.get(f"/api/v1/verification/{insp_id}/decisions", headers=auth_headers(ver_tok)).json()
    assert len(decisions) == 3  # Immutable log of all 3 decisions

    # 10. Recurrence monitoring: new inspection within 50m on same road triggers pending RecurrenceFlag
    rec_insp = client.post(
        "/api/v1/inspections",
        headers=auth_headers(insp_tok),
        json={
            "road_id": contract_road["id"],
            "image_url": upload_data["image_url"],
            "latitude": 12.9280,
            "longitude": 77.67625,
            "inspection_date": "2026-12-07",
            "notes": "Repeat depression 12m away",
            "severity": "Moderate",
            "run_ai_detection": False,
        },
    ).json()
    rec_insp_id = rec_insp["inspection"]["id"]
    score_before_confirm = rec_insp["priority"]["score"]
    assert rec_insp["priority"]["factors"]["recurrence"] == 0

    flags = client.get("/api/v1/recurrence/flags?status=pending", headers=auth_headers(ops_tok)).json()
    assert len(flags) == 1
    flag_id = flags[0]["id"]
    assert flags[0]["distance_meters"] <= 50.0

    # Human confirms recurrence -> priority gains 15 points
    conf_flag = client.post(
        f"/api/v1/recurrence/flags/{flag_id}/review",
        headers=auth_headers(ops_tok),
        json={"decision": "confirmed", "reason": "Same wheel-path failure after recent patch"},
    )
    assert conf_flag.status_code == 200
    assert conf_flag.json()["status"] == "confirmed"

    updated_rec_insp = client.get(f"/api/v1/inspections/{rec_insp_id}", headers=auth_headers(ops_tok)).json()
    assert updated_rec_insp["priority"]["factors"]["recurrence"] == 15
    assert updated_rec_insp["priority"]["score"] == score_before_confirm + 15

    # 11. Reopen verified repair -> Reassigned
    reopen = client.post(
        f"/api/v1/inspections/{insp_id}/reopen",
        headers=auth_headers(ops_tok),
        json={"reason": "Confirmed recurrence nearby"},
    )
    assert reopen.status_code == 200
    assert reopen.json()["inspection"]["status"] == "Reopened"

    # 12. Analytics summary & CSV export
    summary = client.get("/api/v1/analytics/summary", headers=auth_headers(ops_tok)).json()
    assert summary["total_inspections"] == 3
    assert summary["confirmed_recurrence_flags"] == 1

    csv_res = client.get("/api/v1/analytics/export.csv", headers=auth_headers(ops_tok))
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res.headers["content-type"]
    assert "SEG-100" in csv_res.text


def test_seed_demo_data_is_idempotent(test_env):
    from app.services.seed import seed_demo_data

    db = test_env["session_factory"]()
    try:
        first = seed_demo_data(db)
        assert first["status"] == "seeded"
        second = seed_demo_data(db)
        assert second["status"] == "already_seeded"
    finally:
        db.close()
