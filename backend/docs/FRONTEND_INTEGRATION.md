# ROADWISE AI — Frontend & Backend Integration Audit

This document records the full integration audit between `/frontend` (React 19 + TypeScript + Vite) and `/backend` (FastAPI + SQLAlchemy + JWT). No frontend files were modified during this audit.

---

## 1. Frontend Data & API Usage Inventory

The frontend currently isolates all persistence behind `dataRepository` (`src/services/index.ts`, wired to `MockRepository`) and all AI inference behind `detectionProvider` (`MockDetectionProvider`, with `HttpDetectionProvider` stubbed).

| File | Role / Screen | Data Needed & Actions | Key Frontend Fields & Types |
|---|---|---|---|
| `src/auth/AuthContext.tsx` | All `/app/*` routes | Demo session hydration (`localStorage`), `listDemoOrganisations`, `listDemoUsers`, `createWorkspace`, `switchRole`, `switchOrganisation`, `signOut` | `AuthSession { user, organisation, isDemoMode }`, `RequestContext { userId, organisationId, role }` |
| `src/pages/SignInPage.tsx` | Public (`/sign-in`) | `listDemoOrganisations()`, `listDemoUsers(orgId)`, `signInAs(orgId, userId)` | `Organisation`, `User`, `Role` (`'administrator' \| 'field_ops'`) |
| `src/pages/GetStartedPage.tsx` | Public (`/get-started`) | `createWorkspace({ organisationName, region, adminName, adminEmail })` | `organisationName`, `region`, `adminName`, `adminEmail` (no password) |
| `src/components/app/AppShell.tsx` | Authenticated shell | `listNotifications`, `markNotificationRead`, `markAllNotificationsRead`, `switchRole`, `switchOrganisation` | `Notification { id, organisationId, recipientRole, recipientUserId, title, body, entityUrl, read, createdAt }` |
| `src/pages/app/OverviewPage.tsx` | Overview (`administrator` & `field_ops`) | `listInspections({ pageSize: 200 })`, `listRecurrenceFlags()`, `listInspectionAssignments()`, `listRoads()`, `listActivity()` | `InspectionEnriched[]`, `RecurrenceFlag[]`, `InspectionAssignment[]`, `Road[]`, `ActivityEvent[]` |
| `src/pages/app/InspectionsListPage.tsx` | Inspections list | `listRoads()`, `listInspections({ search, status, priorityBand, roadId, responsibility, overdueOnly, sortBy, sortDir, page, pageSize: 12 })`, client-side CSV export | `PaginatedResult<InspectionEnriched> { items, total, page, pageSize }` |
| `src/pages/app/NewInspectionPage.tsx` | Field capture (`/app/inspections/new`) | `listRoads()`, `createInspection({ roadId, chainage, imageUrl, imageWidth, imageHeight, latitude, longitude, locationSource, inspectionDate, notes, severity, assignmentId })` | Currently uses `URL.createObjectURL(file)` (`blob:...`) or `/images/road/...` instead of multipart file upload |
| `src/pages/app/DetectionWorkspacePage.tsx` | AI Detection (`/app/detection/:id`) | `listInspections({ pageSize: 100 })`, `getInspection(id)`, `detectionProvider.detect(...)`, `saveDetectionRun(...)`, `updateDetectionReview`, `bulkUpdateDetections`, `addManualDetection`, `updateReviewInputs`, `startReview`, `closeInspection` | `Detection { id, source, classLabel, confidence, bbox: {x,y,w,h}, originalBbox, reviewStatus }`, `DetectionRun`, `PrioritySnapshot` |
| `src/pages/app/InspectionDetailPage.tsx` | Inspection detail (`/app/inspections/:id`) | `getInspection(id)`, `listActivity(id)`, `startReview(id)`, `reopenRepair(id, reason)` | `InspectionEnriched` (including `submitter`, `crew`, `repairTask`, `evidence`, `verificationDecisions`, `recurrenceFlags`) |
| `src/pages/app/RoadMapPage.tsx` | Road Intelligence Map (`/app/map`) | `listRoads()`, `listInspections({ pageSize: 200 })`, `listRecurrenceFlags()` | `Road.geometryGeoJson`, `Inspection.{latitude, longitude}`, `PrioritySnapshot.band`, `RecurrenceFlag[]` |
| `src/pages/app/RepairsPage.tsx` | Repairs (`administrator` & `field_ops`) | `listRepairs()`, `listCrews()`, `assignRepair(...)`, `reassignRepair(...)`, `updateRepairProgress(...)` | `InspectionEnriched[]`, `Crew[]`, `afterPhotos` (currently `URL.createObjectURL(file)`) |
| `src/pages/app/VerificationPage.tsx` | Verification (`/app/verification/:id`) | `listVerificationQueue()`, `getInspection(id)`, `recordVerificationDecision(id, { outcome, reason })` | `BeforeAfterSlider` (`evidence.beforeImageUrl`, `evidence.afterImageUrls`), `VerificationDecision[]` |
| `src/pages/app/RecurrencePage.tsx` | Recurrence (`/app/recurrence/:id`) | `listRecurrenceFlags()`, `listInspections({ pageSize: 200 })`, `reviewRecurrenceFlag(flagId, decision, reason)` | `RecurrenceFlag`, `InspectionEnriched` lookup map |
| `src/pages/app/AnalyticsPage.tsx` | Analytics (`administrator` only) | `listInspections({ pageSize: 500 })`, `listRecurrenceFlags()`, client-side chart aggregation + CSV download | `InspectionEnriched[]`, `RecurrenceFlag[]` |
| `src/pages/app/TeamPage.tsx` | Team & Crews (`administrator` only) | `listUsers()`, `listCrews()`, `listInvitations()`, `inviteMember`, `updateMemberRole`, `setMemberStatus`, `upsertCrew` | `User[]`, `Crew[]`, `Invitation { inviteUrl, token }` |
| `src/pages/app/RoadsPage.tsx` | Roads & Contracts | `listRoads()`, `upsertRoad(...)` | `Road { id?, code, name, responsibilityType, contractReference, coverageStart, coverageEnd, roadImportance, notes }` |
| `src/pages/app/SettingsPage.tsx` | Settings | `updateOrganisation({ name, region })`, `resetDemoData()` | `Organisation` |

---

## 2. Frontend Need → Backend Endpoint Mapping

| Frontend Need | Backend Endpoint | Status | Exact Differences |
|---|---|---|---|
| `listDemoOrganisations()` / `listDemoUsers()` (`AuthContext.tsx`, `SignInPage.tsx`) | *(None — replaced by JWT auth)* | **MISSING ENDPOINT** (intentional) | Real backend uses `POST /api/v1/auth/login` with `{email, password}` instead of passwordless demo user lists. |
| `createWorkspace()` (`GetStartedPage.tsx`) | `POST /api/v1/auth/register-org` | **FIELD-NAME MISMATCH** | Frontend sends `{organisationName, region, adminName, adminEmail}` (no password). Backend expects `{org_name, region, owner_name, email, password}`. |
| `getOrganisation()` / `updateOrganisation()` | `GET /api/v1/org`, `PATCH /api/v1/org` | **FIELD-NAME MISMATCH** | `createdAt` vs `created_at`, `isSample` vs `is_sample`. |
| `listUsers()` / `listInvitations()` / `inviteMember()` | `GET /api/v1/team/users`, `GET/POST /api/v1/team/invitations` | **FIELD-NAME MISMATCH** | `organisationId` vs `org_id`, `lastActiveAt` vs `last_active_at`, `avatarInitials` vs `avatar_initials`, `createdBy` vs `created_by`. Backend `InvitationOut` returns `token` (no `inviteUrl` string — frontend builds `${origin}/accept-invite?token=...`). |
| `updateMemberRole()` / `setMemberStatus()` | `PATCH /api/v1/team/users/{user_id}/role`, `.../status` | **FIELD-NAME MISMATCH** | Role names differ (2 vs 6 roles). |
| `listCrews()` / `upsertCrew()` | `GET/POST /api/v1/team/crews`, `PUT /api/v1/team/crews/{crew_id}` | **SHAPE & FIELD-NAME MISMATCH** | Frontend uses single `upsertCrew`; backend splits `POST` (create) and `PUT` (update). `memberIds` vs `member_ids`. Backend requires crew members to have `role="maintenance_crew"`. |
| `listRoads()` / `upsertRoad()` | `GET/POST /api/v1/roads`, `PATCH /api/v1/roads/{road_id}` | **SHAPE & FIELD-NAME MISMATCH** | Frontend uses single `upsertRoad`; backend splits `POST` and `PATCH`. `responsibilityType` vs `responsibility_type`, `roadImportance` vs `road_importance`, `contractReference` vs `contract_reference`, `coverageStart`/`End` vs `coverage_start`/`end`. |
| Image file upload (`NewInspectionPage`, `RepairsPage`) | `POST /api/v1/inspections/upload-image` | **MISSING CALL IN FRONTEND** | Frontend passes `URL.createObjectURL(file)` (`blob:...`) directly; must first `POST` `multipart/form-data` (`file`) to `/api/v1/inspections/upload-image` to receive `image_url`, `image_width`, `image_height`. |
| `listInspections(filters)` | `GET /api/v1/inspections` | **SHAPE & FIELD-NAME MISMATCH** | Query params: `priorityBand`→`priority`, `roadId`→`road_id`, `overdueOnly`→`overdue_only`, `pageSize`→`page_size`, `q`→`search`; backend lacks `sortBy`/`sortDir`. Response items: `InspectionDetailOut` uses `snake_case`, embeds `road` and `repair_task`/`evidence`/`verification_decisions`, and omits `submitter: User`, `crew: Crew`, and `recurrenceFlags: RecurrenceFlag[]` (which `InspectionEnriched` expects). |
| `getInspection(id)` | `GET /api/v1/inspections/{inspection_id}` | **SHAPE & FIELD-NAME MISMATCH** | Same `InspectionEnriched` vs `InspectionDetailOut` diffs (`snake_case`, `submitter`, `crew`, `recurrenceFlags`). |
| `createInspection(input)` | `POST /api/v1/inspections` | **FIELD-NAME MISMATCH** | `camelCase` vs `snake_case`; backend auto-runs AI detection when `run_ai_detection=true` (default). |
| `startReview(id)` | `POST /api/v1/inspections/{inspection_id}/start-review` | **FIELD-NAME MISMATCH** | Response is `InspectionDetailOut` (`snake_case`). |
| `closeInspection(id, reason)` | *(Removed)* | **MISSING ENDPOINT** (intentional) | `"Closed"` status was removed in the PRD audit (8 exact statuses only). |
| `updateReviewInputs(id, patch)` | `PATCH /api/v1/inspections/{inspection_id}/review-inputs` | **FIELD-NAME MISMATCH** | `sensitivePlaces` vs `sensitive_places`, `sensitivePlaceNote` vs `sensitive_place_note`. |
| `detectionProvider.detect(...)` (`HttpDetectionProvider.ts`) | `POST /detect` **or** `POST /api/v1/inspections/{id}/detect` | **SHAPE MISMATCH** | `HttpDetectionProvider` posts to `VITE_AI_ENDPOINT` and casts raw JSON as `DetectionResult` (`modelName`, `detections[].bbox: {x,y,w,h}`). Standalone `POST /detect` returns `{has_pothole, detection_count, overall_severity, detections: [{bbox: {x1,y1,x2,y2}, confidence, area_percent, severity}]}`. Inspection-linked `POST /api/v1/inspections/{id}/detect` runs YOLO server-side and returns `InspectionDetailOut`. |
| `saveDetectionRun(...)` (`DetectionWorkspacePage.tsx`) | *(Handled server-side by `POST /api/v1/inspections/{id}/detect`)* | **SHAPE MISMATCH** | Backend does not expose a client-writeable `saveDetectionRun` endpoint; server executes inference and persists `DetectionRun` + `Detection` rows directly. |
| `updateDetectionReview` / `bulkUpdateDetections` / `addManualDetection` | `PATCH /api/v1/detections/{id}/review`, `POST /api/v1/inspections/{id}/detections/bulk-review`, `POST /api/v1/inspections/{id}/detections` | **FIELD-NAME MISMATCH** | `detectionIds` vs `detection_ids`, `classLabel` vs `class_label`, `reviewStatus` vs `review_status`, `originalBbox` vs `original_bbox`. |
| `listInspectionAssignments` / `createInspectionAssignment` | `GET/POST /api/v1/inspections/assignments` | **FIELD-NAME MISMATCH** | `roadId`→`road_id`, `assigneeId`→`assignee_id`, `dueDate`→`due_date`. |
| `RoadMapPage` map data | `GET /api/v1/inspections/map` + `GET /api/v1/roads` | **SHAPE & FIELD-NAME MISMATCH** | Frontend currently calls `listInspections({ pageSize: 200 })`; backend provides lightweight `GET /api/v1/inspections/map` (`InspectionMapMarkerOut[]`) with filters. |
| `listRepairs()` | `GET /api/v1/repairs` | **SHAPE MISMATCH** | Frontend `listRepairs()` expects `InspectionEnriched[]`; backend `GET /api/v1/repairs` returns `RepairTaskOut[]` (while `GET /api/v1/inspections` returns `InspectionDetailOut[]` with embedded `repair_task`). |
| `assignRepair` / `reassignRepair` / `updateRepairProgress` / `reopenRepair` | `POST /api/v1/inspections/{id}/assign-repair`, `PATCH /api/v1/repairs/{id}/reassign`, `PATCH /api/v1/repairs/{id}/progress`, `POST /api/v1/inspections/{id}/reopen` | **FIELD-NAME MISMATCH** | `crewId`→`crew_id`, `dueDate`→`due_date`, `contractOverrideNote`→`contract_override_note`, `afterImageUrls`→`after_image_urls`. |
| `listVerificationQueue` / `recordVerificationDecision` | `GET /api/v1/verification/queue`, `POST /api/v1/verification/{id}/decide` | **FIELD-NAME MISMATCH** | `snake_case` vs `camelCase`. Backend restricts `decide` strictly to `verification_officer`. |
| `listRecurrenceFlags` / `reviewRecurrenceFlag` | `GET /api/v1/recurrence/flags`, `POST /api/v1/recurrence/flags/{id}/review` | **FIELD-NAME MISMATCH** | `newInspectionId`→`new_inspection_id`, `priorInspectionId`→`prior_inspection_id`, `distanceMeters`→`distance_meters`. Backend now enriches prior repair fields (`prior_inspection_code`, `prior_repair_status`, `prior_after_image_urls`). |
| `AnalyticsPage` metrics | `GET /api/v1/analytics/summary`, `GET /api/v1/analytics/export.csv` | **SHAPE MISMATCH** | Frontend fetches `listInspections({ pageSize: 500 })` and aggregates client-side; backend provides server-computed `GET /api/v1/analytics/summary` and streaming `export.csv`. |
| `listActivity` / `listNotifications` / `markRead` | `GET /api/v1/activity`, `GET /api/v1/notifications`, `POST /api/v1/notifications/{id}/read`, `.../read-all` | **FIELD-NAME MISMATCH** | `entityType`→`entity_type`, `actorName`→`actor_name`, `recipientRole`→`recipient_role`, `entityUrl`→`entity_url`. |

---

## 3. Auth Flow Analysis & Connection Steps

- **Frontend (`AuthContext.tsx`, `SignInPage.tsx`, `GetStartedPage.tsx`, `RoleGuard.tsx`):**
  - Stores only `{ organisationId, userId }` in `localStorage` (`roadwise_ai_demo_session_v1`). No password field, no JWT token, no `Authorization` header.
  - `SignInPage.tsx` lists demo orgs/users and signs in by picking a user ID (`signInAs`).
  - `AppShell.tsx` exposes `switchRole` and `switchOrganisation` dropdowns for demo switching.
  - `GetStartedPage.tsx` calls `createWorkspace()` without a password and generates a dummy local invite URL.
- **Backend (`app/api/routes/auth.py`, `app/api/deps.py`):**
  - `POST /api/v1/auth/login` validates `email` + `password` via `bcrypt` and returns `{ access_token, token_type: "bearer", user, organisation }`.
  - `POST /api/v1/auth/register-org` creates an `Organisation` + `owner` `User` (requires `password >= 8` chars) and returns the same `TokenResponse`.
  - `POST /api/v1/auth/accept-invite` redeems an invitation token with `{ token, name, password }`.
  - `GET /api/v1/auth/me` validates `Authorization: Bearer <token>` and returns a refreshed `TokenResponse`.
- **What is needed to connect them:**
  1. Replace the passwordless picker in `SignInPage.tsx` (or gate demo mode behind `VITE_ENABLE_DEMO_AUTH`) with an email + password form calling `POST /api/v1/auth/login`.
  2. Add a `password` input to `GetStartedPage.tsx` and call `POST /api/v1/auth/register-org`, plus add an invite-acceptance flow (`?token=...`) calling `POST /api/v1/auth/accept-invite`.
  3. Store `access_token` in `localStorage` (or memory + refresh via `/api/v1/auth/me` on mount) and attach `Authorization: Bearer <token>` in a new `HttpRepository` (`src/services/repository/HttpRepository.ts`).
  4. On `401 Unauthorized`, clear session and redirect to `/sign-in`; disable/hide `switchRole` and `switchOrganisation` when `isDemoMode` is `false` (or trigger real demo-account login if demo mode is enabled).

---

## 4. Enum & Value Differences

| Domain Concept | Frontend (`src/types/domain.ts`) | Backend (`app/core/rbac.py`, `state_machine.py`, `schemas/`) | Compatibility |
|---|---|---|---|
| **User Roles** | 2 roles: `'administrator' \| 'field_ops'` | 6 roles: `'owner' \| 'admin' \| 'operations_manager' \| 'field_inspector' \| 'maintenance_crew' \| 'verification_officer'` | **MISMATCH** — Frontend `rbac.ts`, `AuthContext.tsx`, `SignInPage.tsx`, `TeamPage.tsx`, `OverviewPage.tsx`, `RepairsPage.tsx`, `InspectionDetailPage.tsx` all hardcode `'administrator'` / `'field_ops'`. |
| **Inspection Statuses** | 9 statuses: `'New'`, `'Under Review'`, `'Assigned'`, `'In Progress'`, `'Awaiting Verification'`, `'Verified'`, `'Needs Rework'`, `'Reopened'`, `'Closed'` | 8 statuses: `'New'`, `'Under Review'`, `'Assigned'`, `'In Progress'`, `'Awaiting Verification'`, `'Verified'`, `'Needs Rework'`, `'Reopened'` | **MISMATCH** — Frontend includes `'Closed'` (`InspectionsListPage.tsx`, `DetectionWorkspacePage.tsx`, `AnalyticsPage.tsx`, `stateMachine.ts`), which backend removed. |
| **Priority Bands** | `'Critical' \| 'High' \| 'Medium' \| 'Low'` | `'Critical' \| 'High' \| 'Medium' \| 'Low'` | **MATCH** |
| **Severity & Casing** | `Inspection.severity` & `aiSuggestedSeverity`: `'Low' \| 'Moderate' \| 'High' \| null` | `inspection.severity`: `'Low' \| 'Moderate' \| 'High' \| null`; `inspection.ai_suggested_severity`: `'none' \| 'low' \| 'medium' \| 'high' \| null`; `detection.severity`: `'low' \| 'medium' \| 'high' \| null`; `POST /detect`: `'none' \| 'low' \| 'medium' \| 'high'` / `'low' \| 'medium' \| 'high'` | **MISMATCH** — Backend uses lowercase (`'low'`, `'medium'`, `'high'`, `'none'`) for AI fields (`ai_suggested_severity`, `detections[].severity`, `/detect`), vs Title-Case (`'Low'`, `'Moderate'`, `'High'`) for human-set `inspection.severity`. |
| **Road Responsibility** | `'client_owned' \| 'contract' \| 'external'` | `'client_owned' \| 'contract' \| 'external'` | **MATCH** |
| **Road Importance** | `'Low' \| 'Medium' \| 'High'` | `'Low' \| 'Medium' \| 'High'` | **MATCH** |
| **Verification Outcomes** | `'Verified' \| 'Needs Rework' \| 'Unable to Confirm'` | `'Verified' \| 'Needs Rework' \| 'Unable to Confirm'` | **MATCH** |
| **Detection Review Status** | `'pending' \| 'confirmed' \| 'rejected'` | `'pending' \| 'confirmed' \| 'rejected'` | **MATCH** |
| **Recurrence Status** | `'pending' \| 'confirmed' \| 'rejected'` | `'pending' \| 'confirmed' \| 'rejected'` | **MATCH** |

---

## 5. CORS & Base URL

- **Frontend expects:** `frontend/.env.example` defines `VITE_API_BASE_URL=http://localhost:8000` (exposed as `appConfig.apiBaseUrl` in `src/config/appConfig.ts`). It also checks `VITE_REPOSITORY_MODE` (`'mock' | 'http'`), `VITE_AI_PROVIDER` (`'mock' | 'http'`), `VITE_AI_ENDPOINT`, and `VITE_ENABLE_DEMO_AUTH`. No Vite dev server proxy is configured in `frontend/vite.config.ts`.
- **Backend configures:** `CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173` in `backend/.env` and `backend/app/core/config.py` with `allow_credentials=True`, `allow_methods=["*"]`, `allow_headers=["*"]`.
- **Note:** If running Vite preview (`npm run preview` on port `4173`), add `http://localhost:4173,http://127.0.0.1:4173` to `CORS_ORIGINS` in `backend/.env`.

---

## 6. Bounding Box Formats

| Endpoint / Component | Format | Coordinate System |
|---|---|---|
| Frontend `DetectionOverlay.tsx` & `domain.ts` (`NormalizedBbox`) | `{ x, y, w, h }` | Normalized `0.0..1.0` from top-left |
| Backend `GET/POST /api/v1/inspections*`, `PATCH /api/v1/detections/{id}/review`, `POST /api/v1/inspections/{id}/detections` | `{ x, y, w, h }` | Normalized `0.0..1.0` from top-left (**MATCH**) |
| Backend `POST /detect` | `{ x1, y1, x2, y2 }` | Absolute pixel coordinates from top-left |
| Frontend `HttpDetectionProvider.ts` | Expects `DetectionResult` with `{ x, y, w, h }` | **GAP:** `DetectionProvider.ts` exports `normaliseBbox(..., 'xyxy_px')`, but `HttpDetectionProvider.ts` line 43 casts raw JSON directly without calling `normaliseBbox()`. |

---

## 7. Image Resolution & Signed URLs

- **Frontend resolution:** Components (`ImageViewer.tsx`, `BeforeAfterSlider.tsx`, `RoadMapPage.tsx`, `RepairsPage.tsx`, `VerificationPage.tsx`, `RecurrencePage.tsx`, `NewInspectionPage.tsx`) pass `imageUrl`, `annotatedImageUrl`, `beforeImageUrl`, and `afterImageUrls` straight into `<img src={...} />`.
- **Seed paths vs Backend uploads:**
  - Frontend seed images (`/images/road/...`) are static assets served by Vite from `frontend/public/`.
  - Backend-stored uploads and OpenCV-annotated detection images (`/uploads/{org_id}/{filename}`) are protected by org scoping. Plain `<img src>` tags do not send `Authorization: Bearer <token>`.
- **Backend implementation added (`app/services/signed_urls.py` & `app/api/routes/files.py`):**
  - Every backend response returning `image_url`, `thumbnail_url`, `annotated_image_url`, `before_image_url`, `after_image_urls`, or `prior_after_image_urls` now automatically signs `/uploads/{org_id}/{filename}` URLs with a 10-minute (`600s`) HMAC-SHA256 signature (`?exp=<unix>&sig=<hex>`).
  - `GET /uploads/{org_id}/{filename}` (and `/api/v1/uploads/{org_id}/{filename}`) accepts either a valid `?exp=...&sig=...` (cryptographically bound to `org_id` and `filename`, no `Authorization` header required for `<img src>`) or `Authorization: Bearer <token>` with `user.org_id == org_id`.
  - Frontend-static paths like `/images/road/...` are left untouched.
  - On the frontend, prepend `appConfig.apiBaseUrl` when a URL starts with `/uploads/` (e.g. `${appConfig.apiBaseUrl}${url}`) so Vite on `:5173` loads the image from FastAPI on `:8000`.

---

## 8. Prioritised Fix List

### Backend Should Change (Status)

1. **Completed — Embed `submitter` (`id, name, role`), `crew` (`id, name`), and `recurrence_flags` (enriched with prior repair history) in `InspectionDetailOut`** (`backend/app/schemas/inspections.py`, `backend/app/api/routes/inspections.py`).
2. **Completed — Add whitelisted `sort_by` (`code`, `inspection_date`, `priority_score`, `status`, `severity`, `submitted_at`) and `sort_dir` (`asc`, `desc`) on `GET /api/v1/inspections`** (`backend/app/api/routes/inspections.py`).
3. **Completed — Add missing frontend-needed endpoints & fields:**
   - `GET /api/v1/repairs/workspace` (`InspectionDetailOut[]` for `RepairsPage` assignable + active/done repairs)
   - `GET /api/v1/inspections/{inspection_id}/activity` (inspection-scoped activity timeline)
   - `PATCH /api/v1/team/crews/{crew_id}` (alongside `PUT`)
   - `InvitationOut.invite_url` (`/accept-invite?token=...`)
   - `AnalyticsSummaryOut.by_verification_outcome` & `by_detection_review_status`
   - `http://localhost:4173,http://127.0.0.1:4173` added to default `CORS_ORIGINS`
4. **Completed — Short-lived 10-minute HMAC-signed org-scoped image URLs** (`app/services/signed_urls.py`, `app/api/routes/files.py`), OpenCV annotated images per detection run, `GET /api/v1/inspections/map`, and `GET /api/v1/auth/me` session restoration (`user` + `organisation`).

### Frontend Should Change (Exact Files & Locations)

1. **P0 — Implement `HttpRepository` and wire `src/services/index.ts`**:
   - **Files:** `frontend/src/services/repository/HttpRepository.ts` (new), `frontend/src/services/index.ts` (lines 1–18).
   - **Change:** Create `HttpRepository` implementing `DataRepository` against `appConfig.apiBaseUrl` using `Authorization: Bearer <token>`, mapping backend `snake_case` JSON (`org_id`, `image_url`, `review_status`, `responsibility_type`, etc.) to frontend `camelCase` types, and select `HttpRepository` in `src/services/index.ts` when `appConfig.repositoryMode === 'http'`.
2. **P0 — Connect Real JWT Auth & 6-Role RBAC**:
   - **Files:** `frontend/src/types/domain.ts` (line 6 `Role`), `frontend/src/auth/rbac.ts` (lines 35–214), `frontend/src/auth/AuthContext.tsx` (lines 1–184), `frontend/src/pages/SignInPage.tsx` (lines 1–171), `frontend/src/pages/GetStartedPage.tsx` (lines 18–126), `frontend/src/components/app/AppShell.tsx` (role switcher), `frontend/src/pages/app/TeamPage.tsx` (line 104 `field_ops` filter), `frontend/src/pages/app/OverviewPage.tsx` (line 55), `frontend/src/pages/app/RepairsPage.tsx` (line 82), `frontend/src/pages/app/InspectionDetailPage.tsx` (line 92).
   - **Change:** Support all 6 backend roles (`owner`, `admin`, `operations_manager`, `field_inspector`, `maintenance_crew`, `verification_officer`), store JWT `access_token` in `AuthContext`, add email + password login on `SignInPage.tsx` and password field on `GetStartedPage.tsx`, and filter crew candidates in `TeamPage.tsx` by `role === 'maintenance_crew'`.
3. **P0 — Upload Real Files Before Submitting Inspections or After-Repair Evidence**:
   - **Files:** `frontend/src/pages/app/NewInspectionPage.tsx` (lines 64–128), `frontend/src/pages/app/RepairsPage.tsx` (lines 138–153).
   - **Change:** Replace `URL.createObjectURL(file)` submission values with `POST /api/v1/inspections/upload-image` (`multipart/form-data` key `file`) and pass the returned `image_url`, `image_width`, and `image_height` into `createInspection` / `updateRepairProgress`.
4. **P0 — Align AI Detection Integration (`DetectionWorkspacePage` & `HttpDetectionProvider`)**:
   - **Files:** `frontend/src/pages/app/DetectionWorkspacePage.tsx` (lines 96–166), `frontend/src/services/detection/HttpDetectionProvider.ts` (lines 11–44).
   - **Change:** In HTTP mode, call `POST /api/v1/inspections/{id}/detect` (which runs YOLO server-side and returns persisted `DetectionRun` + `Detection[]` + `annotated_image_url`), instead of client-side `detect()` + `saveDetectionRun()`. If calling standalone `POST /detect`, map `overall_severity` / `detections[].severity` and call `normaliseBbox(det.bbox, imageWidth, imageHeight, 'xyxy_px')`.
5. **P1 — Resolve Backend Upload URLs in `<img src>`**:
   - **Files:** `frontend/src/components/app/ImageViewer.tsx` (line 179), `frontend/src/components/app/BeforeAfterSlider.tsx`, `frontend/src/pages/app/RoadMapPage.tsx` (line 289), `frontend/src/pages/app/RepairsPage.tsx` (lines 549, 614), `frontend/src/pages/app/VerificationPage.tsx` (line 152), `frontend/src/pages/app/RecurrencePage.tsx` (lines 232, 255).
   - **Change:** Add a helper `resolveMediaUrl(url)` that prefixes `appConfig.apiBaseUrl` when `url.startsWith('/uploads/')` so signed backend image URLs load directly in `<img>` tags across origins.
6. **P1 — Remove `"Closed"` Status & Normalize AI Severity Display**:
   - **Files:** `frontend/src/types/domain.ts` (lines 14–26), `frontend/src/domain/stateMachine.ts` (lines 25–30), `frontend/src/pages/app/InspectionsListPage.tsx` (lines 16–26), `frontend/src/pages/app/DetectionWorkspacePage.tsx` (lines 53–54, 284), `frontend/src/pages/app/AnalyticsPage.tsx` (lines 68–78).
   - **Change:** Remove `'Closed'` status and `closeInspection` UI actions to match the backend's 8 statuses, and map backend's lowercase `ai_suggested_severity` (`'none' | 'low' | 'medium' | 'high'`) to UI labels (`'Low'`, `'Moderate'`, `'High'`, `'None'`).
7. **P2 — Split `upsertRoad` / `upsertCrew`, Connect `RoadMapPage` & `AnalyticsPage` Endpoints**:
   - **Files:** `frontend/src/pages/app/RoadsPage.tsx` (line 69), `frontend/src/pages/app/TeamPage.tsx` (line 94), `frontend/src/pages/app/RoadMapPage.tsx` (lines 68–76), `frontend/src/pages/app/AnalyticsPage.tsx` (lines 45–48).
   - **Change:** Route create vs edit to `POST` vs `PATCH`/`PUT`, optionally use `GET /api/v1/inspections/map` for markers and `GET /api/v1/analytics/summary` + `/export.csv` for dashboard metrics & exports.
