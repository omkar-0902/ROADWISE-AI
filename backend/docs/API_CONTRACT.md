# ROADWISE AI — Backend API Contract

Base URL (local dev): `http://127.0.0.1:8000`
OpenAPI Schema: [openapi.json](./openapi.json)

---

## 1. Authentication & Token Flow

All `/api/v1/*` endpoints (except `/api/v1/auth/register-org`, `/api/v1/auth/login`, `/api/v1/auth/accept-invite`) and all `/uploads/{org_id}/{filename}` endpoints require a JWT Bearer token.

### Login Flow

1. **Register a new organisation + `owner`** via `POST /api/v1/auth/register-org`, OR **sign in** via `POST /api/v1/auth/login`, OR **accept an invitation** via `POST /api/v1/auth/accept-invite`.
2. Each returns `access_token` (HS256 JWT containing `sub`, `org_id`, `role`, `exp`), `token_type: "bearer"`, `user`, and `organisation`.
3. Send the token on every subsequent request in the HTTP header:

```http
Authorization: Bearer <access_token>
```

4. Every query and single-record lookup on the server is automatically scoped to the authenticated user's `org_id`. Cross-organisation IDs and cross-organisation files return `404`.

---

## 2. Roles

| Role | Scope |
|---|---|
| `owner` | Everything `admin` can do, plus organisation settings (`PATCH /api/v1/org`) and inviting/managing `admin` accounts. |
| `admin` | Organisation-wide read/operations, team and invitations (`admin` cannot invite/modify `owner`/`admin`), roads and contracts. |
| `operations_manager` | Reviews inspections, manages non-login crews/roads, assigns repairs to crews, records verification decisions (`Verified`, `Needs Rework`, `Unable to Confirm`), reviews recurrence flags, views analytics. Cannot verify a repair they submitted or updated. |
| `field_inspector` | View roads, create/upload inspections, see own/assigned inspections and linked/assigned repairs, update repair progress (`In Progress` -> `Awaiting Verification`), upload after-repair evidence. No access to other inspectors' records or admin functions. |

---

## 3. Health, Direct Inference & Org-Scoped Files

### `GET /health`
- **Allowed roles:** Public
- **Response (`200`):**
```json
{
  "status": "ok",
  "model": "best.pt",
  "conf_threshold": 0.25
}
```
- **Error (`503`):** `{"detail": "model not loaded"}` when weights fail to load and `ALLOW_MOCK_DETECTOR=false`.

### `POST /detect`
- **Allowed roles:** Public inference endpoint
- **Request:** `multipart/form-data` with key `file` (`.jpg`, `.jpeg`, `.png`, `.webp`)
- **Response (`200`):**
```json
{
  "has_pothole": true,
  "detection_count": 1,
  "overall_severity": "medium",
  "detections": [
    {
      "bbox": {"x1": 688, "y1": 532, "x2": 1032, "y2": 675},
      "confidence": 0.8854,
      "area_percent": 5.34,
      "severity": "medium"
    }
  ]
}
```
- **Errors:** `400 {"detail": "..."}` for invalid/unsupported files; `503 {"detail": "model not loaded"}` if model is unavailable.

### `GET /uploads/{org_id}/{filename}` and `GET /api/v1/uploads/{org_id}/{filename}`
- **Allowed roles:** Any authenticated active user whose `org_id` matches `{org_id}` (`404` for cross-org), **or** any `<img src>` request carrying a valid short-lived HMAC-signed `?exp=<unix>&sig=<hex>` query parameter issued by the backend (10-minute TTL, cryptographically bound to `org_id` and `filename`).
- **Response (`200`):** Binary image stream (`image/jpeg`, `image/png`, `image/webp`) for uploaded inspection photos, after-repair photos, and OpenCV-annotated detection images. (`401` if unauthenticated without signature; `403` if expired or tampered signature; `404` if cross-org).

---

## 4. Auth & Organisation Endpoints

### `POST /api/v1/auth/register-org`
- **Allowed roles:** Public
- **Request:**
```json
{
  "org_name": "ABC Infrastructure Pvt. Ltd.",
  "region": "Bengaluru Metro Corridor",
  "owner_name": "Ananya Rao",
  "email": "owner@abcinfra.in",
  "password": "Password123!"
}
```
- **Response (`201`):**
```json
{
  "access_token": "<jwt>",
  "token_type": "bearer",
  "user": {
    "id": "usr-uuid",
    "org_id": "org-uuid",
    "name": "Ananya Rao",
    "email": "owner@abcinfra.in",
    "role": "owner",
    "status": "active",
    "last_active_at": "2026-12-06T18:00:00Z",
    "avatar_initials": "AR",
    "is_sample": false
  },
  "organisation": {
    "id": "org-uuid",
    "name": "ABC Infrastructure Pvt. Ltd.",
    "region": "Bengaluru Metro Corridor",
    "created_at": "2026-12-06T18:00:00Z",
    "is_sample": false
  }
}
```

### `POST /api/v1/auth/login`
- **Allowed roles:** Public (active users only)
- **Request:** `{"email": "owner@abcinfra.in", "password": "Password123!", "role": "owner"}` (`"role"` is optional; if supplied and different from the user's actual role, returns `403` and issues no token)
- **Response (`200`):** Same `TokenResponse` as above.

### `POST /api/v1/auth/accept-invite`
- **Allowed roles:** Public (with valid unused invite token)
- **Request:** `{"token": "<invite-token>", "name": "Priya Menon", "password": "Password123!"}`
- **Response (`200`):** Same `TokenResponse` as above.

### `GET /api/v1/auth/me`
- **Allowed roles:** Any authenticated active user
- **Response (`200`):** Refreshed `TokenResponse` for the current user and organisation.

### `GET /api/v1/org`
- **Allowed roles:** Any authenticated active user
- **Response (`200`):**
```json
{
  "id": "org-uuid",
  "name": "ABC Infrastructure Pvt. Ltd.",
  "region": "Bengaluru Metro Corridor",
  "created_at": "2026-12-06T18:00:00Z",
  "is_sample": true
}
```

### `PATCH /api/v1/org`
- **Allowed roles:** `owner` only (`admin`, `operations_manager`, `field_inspector` receive `403`)
- **Request:** `{"name": "ABC Roadworks Ltd.", "region": "Karnataka Zone"}`
- **Response (`200`):** Updated `OrganisationOut`.

---

## 5. Team, Invitations & Crews

### `GET /api/v1/team/users`
- **Allowed roles:** `owner`, `admin`, `operations_manager`
- **Response (`200`):** `UserOut[]` scoped to `org_id`.

### `GET /api/v1/team/invitations`
- **Allowed roles:** `owner`, `admin`, `operations_manager`
- **Response (`200`):** `InvitationOut[]` scoped to `org_id`.

### `POST /api/v1/team/invitations`
- **Allowed roles:** `owner`, `admin` (only `owner` can invite `admin`; `owner` role cannot be assigned through an invitation)
- **Request:** `{"email": "inspector@abcinfra.in", "name": "Rohan Kulkarni", "role": "field_inspector"}` (allowed roles: `admin`, `operations_manager`, `field_inspector`)
- **Response (`201`):**
```json
{
  "id": "inv-uuid",
  "org_id": "org-uuid",
  "email": "inspector@abcinfra.in",
  "name": "Rohan Kulkarni",
  "role": "field_inspector",
  "token": "<invite-token>",
  "invite_url": "/accept-invite?token=<invite-token>",
  "created_by": "usr-uuid",
  "created_at": "2026-12-06T18:05:00Z",
  "accepted_at": null,
  "is_sample": false
}
```

### `PATCH /api/v1/team/users/{user_id}/role`
- **Allowed roles:** `owner`, `admin` (only `owner` can modify `owner`/`admin`)
- **Request:** `{"role": "operations_manager"}`
- **Response (`200`):** Updated `UserOut`.

### `PATCH /api/v1/team/users/{user_id}/status`
- **Allowed roles:** `owner`, `admin` (only `owner` can modify `owner`/`admin`)
- **Request:** `{"status": "deactivated"}` (`"active"` | `"deactivated"`)
- **Response (`200`):** Updated `UserOut`.

### `GET /api/v1/team/crews`
- **Allowed roles:** All 4 roles (`owner`, `admin`, `operations_manager`, `field_inspector`)
- **Response (`200`):**
```json
[
  {
    "id": "crew-uuid",
    "org_id": "org-uuid",
    "name": "Alpha Patch Crew",
    "member_ids": [],
    "created_at": "2026-12-06T18:05:00Z",
    "is_sample": false
  }
]
```

### `POST /api/v1/team/crews` / `PUT /api/v1/team/crews/{crew_id}` / `PATCH /api/v1/team/crews/{crew_id}`
- **Allowed roles:** `owner`, `admin`, `operations_manager`
- **Request:** `{"name": "Alpha Patch Crew", "member_ids": []}` (crews are non-login records; `member_ids` is optional and may reference `field_inspector` users in the same `org_id`)
- **Response (`201` / `200`):** `CrewOut`.

---

## 6. Roads & Maintenance Responsibility

### `GET /api/v1/roads`
- **Allowed roles:** All 4 roles
- **Response (`200`):** `RoadOut[]` scoped to `org_id`.

### `GET /api/v1/roads/{road_id}`
- **Allowed roles:** All 4 roles
- **Response (`200`):**
```json
{
  "id": "road-uuid",
  "org_id": "org-uuid",
  "code": "SEG-04",
  "name": "Outer Ring Road",
  "geometry_geojson": null,
  "responsibility_type": "contract",
  "contract_reference": "BBMP-AMC-2026-04",
  "coverage_start": "2026-01-01",
  "coverage_end": "2027-12-31",
  "road_importance": "High",
  "notes": null,
  "created_at": "2026-12-06T18:00:00Z",
  "is_sample": false,
  "responsibility_disclaimer": "Responsibility is recorded as entered by your organisation. ROADWISE AI does not verify legal permission."
}
```

### `POST /api/v1/roads` / `PATCH /api/v1/roads/{road_id}`
- **Allowed roles:** `owner`, `admin`, `operations_manager`
- **Request (`POST`):**
```json
{
  "code": "SEG-04",
  "name": "Outer Ring Road",
  "responsibility_type": "contract",
  "contract_reference": "BBMP-AMC-2026-04",
  "coverage_start": "2026-01-01",
  "coverage_end": "2027-12-31",
  "road_importance": "High"
}
```
(`responsibility_type`: `"client_owned"` | `"contract"` | `"external"`)
- **Response (`201` / `200`):** `RoadOut`.

---

## 7. Inspections, Uploads, Map & AI Detections

### `POST /api/v1/inspections/upload-image`
- **Allowed roles:** `owner`, `admin`, `operations_manager`, `field_inspector`
- **Request:** `multipart/form-data` key `file` (`.jpg`, `.jpeg`, `.png`, `.webp`)
- **Response (`201`):**
```json
{
  "image_url": "/uploads/org-uuid/abc123.jpg",
  "filename": "abc123.jpg",
  "content_type": "image/jpeg",
  "size_bytes": 142019,
  "image_width": 960,
  "image_height": 640
}
```

### `GET /api/v1/inspections/assignments`
- **Allowed roles:** All 4 roles (`field_inspector` scoped to own assignments)
- **Response (`200`):** `InspectionAssignmentOut[]`.

### `POST /api/v1/inspections/assignments`
- **Allowed roles:** `owner`, `admin`, `operations_manager`
- **Request:** `{"road_id": "road-uuid", "assignee_id": "usr-insp-uuid", "due_date": "2026-12-12", "note": "Check KM 4"}`
- **Response (`201`):** `InspectionAssignmentOut`.

### `GET /api/v1/inspections`
- **Allowed roles:** All 4 roles (role-scoped within `org_id`)
- **Query Params:** `status`, `priority` (`Critical`/`High`/`Medium`/`Low`), `severity` (`low`/`medium`/`high` or `Low`/`Moderate`/`High`), `road_id`, `responsibility` (`client_owned`/`contract`/`external`), `overdue_only` (`bool`), `search` (`string`), `sort_by` (`code` | `inspection_date` | `priority_score` | `status` | `severity` | `submitted_at`, default `submitted_at`), `sort_dir` (`asc` | `desc`, default `desc`), `page` (`>=1`), `page_size` (`1..200`, default `20`)
- **Response (`200`):**
```json
{
  "items": ["<InspectionDetailOut>"],
  "total": 1,
  "page": 1,
  "page_size": 20
}
```

### `GET /api/v1/inspections/{inspection_id}/activity`
- **Allowed roles:** All 4 roles (same visibility check as `GET /api/v1/inspections/{inspection_id}`)
- **Response (`200`):** `ActivityEventOut[]` for that inspection within `org_id`.

### `GET /api/v1/inspections/map`
- **Allowed roles:** All 4 roles (role-scoped within `org_id`)
- **Query Params:** `status`, `priority`, `severity`, `road_id`, `responsibility`, `overdue_only`, `search`
- **Response (`200`):**
```json
[
  {
    "id": "insp-uuid",
    "code": "INS-0001",
    "latitude": 12.9279,
    "longitude": 77.6762,
    "priority_score": 82,
    "priority_band": "Critical",
    "status": "Under Review",
    "severity": "High",
    "ai_suggested_severity": "high",
    "road_id": "road-uuid",
    "road_code": "SEG-04",
    "road_name": "Outer Ring Road",
    "responsibility_type": "contract",
    "is_repair_eligible": true,
    "is_overdue": false
  }
]
```

### `GET /api/v1/inspections/{inspection_id}`
- **Allowed roles:** All 4 roles (role-scoped within `org_id`)
- **Response (`200`):** Full `InspectionDetailOut` containing `inspection`, `road`, `submitter` (`{id, name, role}`), `is_repair_eligible`, `priority`, `latest_run` (including `annotated_image_url` and `no_detection_message` when `completed_empty`), `detections`, `repair_task`, `crew` (`{id, name}` or `null`), `evidence`, `verification_decisions`, `recurrence_flags` (enriched with prior repair history), `is_overdue`, and `ai_disclaimer`.

### `POST /api/v1/inspections`
- **Allowed roles:** `owner`, `admin`, `operations_manager`, `field_inspector`
- **Request:**
```json
{
  "road_id": "road-uuid",
  "image_url": "/uploads/org-uuid/abc123.jpg",
  "image_width": 960,
  "image_height": 640,
  "latitude": 12.9279,
  "longitude": 77.6762,
  "location_source": "gps",
  "chainage": "KM 4.2",
  "inspection_date": "2026-12-06",
  "notes": "Pothole near school crossing",
  "sensitive_places": ["school"],
  "run_ai_detection": true
}
```
- **Response (`201`):** `InspectionDetailOut` (runs AI detection when `run_ai_detection=true`, generates OpenCV annotated image, stores `ai_suggested_severity` and pending detections, computes priority, and checks 50m Haversine recurrence).

### `POST /api/v1/inspections/{inspection_id}/start-review`
- **Allowed roles:** `owner`, `admin`, `operations_manager` (`New` -> `Under Review`)
- **Response (`200`):** `InspectionDetailOut`.

### `PATCH /api/v1/inspections/{inspection_id}/review-inputs`
- **Allowed roles:** `owner`, `admin`, `operations_manager` (all fields); `field_inspector` (`severity` and `notes` on own `New`/`Under Review` inspections)
- **Request:** `{"severity": "High", "sensitive_places": ["school"], "notes": "Confirmed deep cavity"}`
- **Response (`200`):** Updated `InspectionDetailOut` with recomputed `PrioritySnapshot`.

### `POST /api/v1/inspections/{inspection_id}/detect`
- **Allowed roles:** `owner`, `admin`, `operations_manager`, `field_inspector` (own inspection)
- **Response (`200`):** Updated `InspectionDetailOut` with new `DetectionRun` (including `annotated_image_url`) and `pending` `Detection[]`.

### `PATCH /api/v1/detections/{detection_id}/review`
- **Allowed roles:** `owner`, `admin`, `operations_manager`, `field_inspector` (own `New`/`Under Review` inspection)
- **Request:** `{"action": "adjust", "bbox": {"x": 0.2, "y": 0.3, "w": 0.25, "h": 0.2}}` (`action`: `"confirm"` | `"reject"` | `"adjust"`)
- **Response (`200`):** Updated `DetectionOut`.

### `POST /api/v1/inspections/{inspection_id}/detections/bulk-review`
- **Allowed roles:** `owner`, `admin`, `operations_manager`, `field_inspector` (own `New`/`Under Review` inspection)
- **Request:** `{"detection_ids": ["det-1", "det-2"], "action": "confirm"}`
- **Response (`200`):** `DetectionOut[]`.

### `POST /api/v1/inspections/{inspection_id}/detections`
- **Allowed roles:** `owner`, `admin`, `operations_manager`, `field_inspector` (own `New`/`Under Review` inspection)
- **Purpose:** Add a manual detection (especially when AI finds nothing).
- **Request:** `{"bbox": {"x": 0.2, "y": 0.4, "w": 0.3, "h": 0.3}, "class_label": "pothole", "severity": "high"}`
- **Response (`201`):** Created confirmed `DetectionOut`.

---

## 8. Repairs, Verification & Recurrence

### `GET /api/v1/repairs` / `GET /api/v1/repairs/workspace` / `GET /api/v1/repairs/{repair_task_id}` / `GET /api/v1/repairs/{repair_task_id}/evidence`
- **Allowed roles:** `owner`, `admin`, `operations_manager` (all in org); `field_inspector` (repairs linked to their submitted inspections or assigned to their crews)
- **Response (`200`):**
  - `GET /api/v1/repairs`: `RepairTaskOut[]`
  - `GET /api/v1/repairs/workspace`: `InspectionDetailOut[]` (assignable `Under Review`/`Reopened` items + active/completed repairs for managers; linked/assigned items for `field_inspector`)
  - `GET /api/v1/repairs/{repair_task_id}`: `RepairTaskOut`
  - `GET /api/v1/repairs/{repair_task_id}/evidence`: `RepairEvidenceOut`

### `POST /api/v1/inspections/{inspection_id}/assign-repair`
- **Allowed roles:** `owner`, `admin`, `operations_manager`
- **Preconditions:** Road must be `client_owned` or `contract` (blocks `external` with `400`), `>= 1` confirmed detection, inspection in `Under Review` or `Reopened`.
- **Request:** `{"crew_id": "crew-uuid", "due_date": "2026-12-20", "notes": "Hot-mix patch"}`
- **Response (`200`):** `InspectionDetailOut` (status `Assigned`).

### `PATCH /api/v1/repairs/{repair_task_id}/reassign`
- **Allowed roles:** `owner`, `admin`, `operations_manager`
- **Request:** `{"crew_id": "crew-2-uuid"}`
- **Response (`200`):** Updated `RepairTaskOut`.

### `PATCH /api/v1/repairs/{repair_task_id}/progress`
- **Allowed roles:** `field_inspector` (only on repairs linked to their submitted inspections or assigned to their crew)
- **Request:** `{"status": "Awaiting Verification", "notes": "Compacted patch", "after_image_urls": ["/uploads/org-uuid/after.jpg"]}`
- **Preconditions:** At least 1 after-repair photo is required before `Awaiting Verification`.
- **Response (`200`):** Updated `InspectionDetailOut`.

### `POST /api/v1/inspections/{inspection_id}/reopen`
- **Allowed roles:** `owner`, `admin`, `operations_manager` (`Verified` -> `Reopened`)
- **Request:** `{"reason": "Confirmed recurrence within 50m"}`
- **Response (`200`):** `InspectionDetailOut`.

### `GET /api/v1/verification/queue`
- **Allowed roles:** `operations_manager`, `admin`, `owner`
- **Response (`200`):** `InspectionDetailOut[]` in `Awaiting Verification`, `Verified`, or `Needs Rework`.

### `GET /api/v1/verification/{inspection_id}/decisions`
- **Allowed roles:** `operations_manager`, `admin`, `owner`
- **Response (`200`):** Immutable `VerificationDecisionOut[]` history.

### `POST /api/v1/verification/{inspection_id}/decide`
- **Allowed roles:** `operations_manager`, `admin`, `owner` (returns `403` if the caller submitted the inspection or updated/uploaded evidence on the repair)
- **Request:** `{"outcome": "Verified", "reason": "Smooth compacted repair verified on site"}` (`outcome`: `"Verified"` | `"Needs Rework"` | `"Unable to Confirm"`)
- **Response (`200`):** Updated `InspectionDetailOut` (`Unable to Confirm` keeps status in `Awaiting Verification` with flag).

### `GET /api/v1/recurrence/flags` / `GET /api/v1/recurrence/flags/{flag_id}`
- **Allowed roles:** `owner`, `admin`, `operations_manager` (all in org); `field_inspector` (scoped to accessible inspections)
- **Query Params (`GET /flags`):** `status` (`pending` | `confirmed` | `rejected`)
- **Response (`200`):** Enriched `RecurrenceFlagOut[]` / `RecurrenceFlagOut` linking `prior_inspection_code`, `prior_inspection_date`, `prior_repair_status`, `prior_repair_due_date`, `prior_after_image_urls`, `road_code`, and `road_name`.

### `POST /api/v1/recurrence/flags/{flag_id}/review`
- **Allowed roles:** `owner`, `admin`, `operations_manager`
- **Request:** `{"decision": "confirmed", "reason": "Repeat failure in same wheel path"}` (`"confirmed"` | `"rejected"`)
- **Response (`200`):** Updated `RecurrenceFlagOut` (recomputes `PrioritySnapshot` for `new_inspection_id`).

---

## 9. Analytics, Activity & Notifications

### `GET /api/v1/analytics/summary`
- **Allowed roles:** `owner`, `admin`, `operations_manager`
- **Response (`200`):**
```json
{
  "org_id": "org-uuid",
  "total_inspections": 12,
  "by_status": {"New": 2, "Under Review": 3, "Verified": 4},
  "by_priority_band": {"Critical": 2, "High": 4, "Medium": 4, "Low": 2},
  "by_verification_outcome": {"Verified": 4, "Needs Rework": 1},
  "by_detection_review_status": {"confirmed": 5, "pending": 2, "rejected": 1},
  "high_or_critical_count": 6,
  "pending_repairs_count": 3,
  "overdue_repairs_count": 1,
  "awaiting_verification_count": 2,
  "verified_count": 4,
  "pending_recurrence_flags": 1,
  "confirmed_recurrence_flags": 1,
  "possible_recurrence_cases": 2
}
```

### `GET /api/v1/analytics/export.csv`
- **Allowed roles:** `owner`, `admin`, `operations_manager`
- **Response (`200`):** `text/csv` attachment (`roadwise-inspections-export.csv`) scoped to `org_id`.

### `GET /api/v1/activity`
- **Allowed roles:** `owner`, `admin`, `operations_manager` (org-wide); other roles when `entity_id` is provided for a visible inspection.
- **Response (`200`):** `ActivityEventOut[]`.

### `GET /api/v1/notifications` / `POST /api/v1/notifications/{notification_id}/read` / `POST /api/v1/notifications/read-all`
- **Allowed roles:** Any authenticated active user (scoped to own `user_id` or `role` within `org_id`)
- **Response:** `NotificationOut[]` / `204 No Content`.
