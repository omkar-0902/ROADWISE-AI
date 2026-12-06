# ROADWISE AI — Architecture & Design Decisions

> **Scope note:** This document records all resolved PRD gaps, user overrides, and architectural defaults for the **frontend-only** post-login application of ROADWISE AI. All decisions are minimal, explicit, and reversible.

---

## 1. Overrides & Conflict Resolutions (PRD v2 vs. Project Prompt)

| # | Topic | PRD v2 Position | Project Prompt / User Override | Resolution & Rationale |
|---|---|---|---|---|
| O-1 | **User Roles** | 6 client roles: Organisation Owner, Organisation Admin, Operations Manager, Field Inspector, Maintenance Team / Contractor Crew, Verification Officer. | **Exactly TWO user roles**: `Administrator` (Owner + Admin + Operations Manager) and `Field Operations Team` (Field Inspector + Maintenance Team + Verification Officer). | **Override applied.** All 6 legacy roles are removed from the application, RBAC matrix, seed data, and UI. AI Detection remains a system capability, never a user role. |
| O-2 | **Implementation Scope** | Suggests React frontend + Python/FastAPI backend + PostgreSQL/Supabase + YOLO ML model. | **Frontend-only implementation**: no backend, database, or ML code is built in this repository. | **Override applied.** All data flows through a typed `DataRepository` interface (`MockRepository` active by default, `HttpRepository` stubbed) and `DetectionProvider` interface (`MockDetectionProvider` active by default, `HttpDetectionProvider` stubbed). |
| O-3 | **Rive Animations** | Not mentioned in PRD. | Optional; only load Rive runtime if `.riv` assets are provided. | `StateGraphic` component renders crisp static SVG/CSS graphics by default, with an optional lazy-loaded Rive slot if `.riv` assets are supplied later. |

---

## 2. PRD Gap Resolutions (Section 3 Defaults)

### D-1. Inspection & Repair Statuses
- **Allowed statuses (PRD exact set + 1 extension):**
  `New`, `Under Review`, `Assigned`, `In Progress`, `Awaiting Verification`, `Verified`, `Needs Rework`, `Reopened`, plus **`Closed`** (extension: used when a reviewer rejects every detection and adds none; requires a reason such as *"No damage confirmed"*).
- **"Completed" in UI:** Means submitted for verification (`Awaiting Verification`).
- **"Delayed" / "Overdue":** Never stored as a status. Computed as a derived `isOverdue` boolean flag when `dueDate < today` and status is `Assigned`, `In Progress`, or `Needs Rework`.

### D-2. "Unable to Confirm" Verification Outcome
- `Unable to Confirm` is a recorded **VerificationDecision outcome** (`Verified` | `Needs Rework` | `Unable to Confirm`), **not** a job status.
- When recorded, the job remains in `Awaiting Verification`, flagged with `"Unable to confirm"` and the recorded reason. It can be re-reviewed once additional evidence is provided, or transitioned to `Needs Rework`.

### D-3. Reopened Jobs
- An `Administrator` can reopen a `Verified` job with a mandatory reason (also offered directly from a confirmed recurrence link).
- A `Reopened` job returns to the `Administrator` queue for reassignment (`Reopened` → `Assigned`).

### D-4. Severity Field Attribution
- `severity` (`Low` | `Moderate` | `High`) is a **reviewer-set field**, proposed by `Field Operations Team` during inspection/capture and confirmed or overridden by `Administrator` during review.
- It is **never** labelled as AI output.
- An `aiSuggestedSeverity: Severity | null` field is retained in the data model and stays `null` unless real model documentation confirms severity output.

### D-5. Priority Score Prototype Logic
- **Weights (PRD exact):** Severity `35`, Road importance & traffic `25`, Sensitive places `15`, Repeat reports / recurrence `15`, Waiting time `10` (total `100`).
- **Bands (PRD exact):** `80–100` Critical, `60–79` High, `35–59` Medium, `0–34` Low.
- **Prototype Input Mappings (centralised in `src/config/appConfig.ts`, displayed read-only in Settings with `"Prototype values, subject to review"`):**
  - Severity: `Low` = 10, `Moderate` = 22, `High` = 35
  - Road importance (set on Road record): `Low` = 8, `Medium` = 16, `High` = 25
  - Sensitive places (reviewer ticks `school`, `hospital`, or `other` with type): `0` (none) or `15` (one or more)
  - Confirmed recurrence flag: `0` (none) or `15` (confirmed)
  - Waiting time: linear `0` to `10` points over `14` days since submission (`Math.min(10, Math.round((daysSinceSubmission / 14) * 10))`)
- Every score stores a `PrioritySnapshot` with the per-factor point breakdown and always displays the disclaimer: *"Prototype decision-support score"*.

### D-6. Inspection Assignment & Capture
- `Administrator` can create an `InspectionAssignment` (road segment, assigned `Field Operations Team` member, optional due date, note) which appears in the assignee's **"My work / Assigned inspections"** list.
- `Field Operations Team` can also initiate self-directed inspections or report newly noticed damage through the same capture flow (creates a `New` inspection).

### D-7. Crews
- A `Crew` is a named group of `Field Operations Team` users, managed by `Administrator` in Team Management.
- Repair tasks are assigned to a `Crew`; any member of that crew can update progress and upload after-repair evidence.

### D-8. Roads and Contracts Management
- Managed by `Administrator` in **Roads and Contracts**.
- Responsibility types: `client_owned` (Client-owned / Private), `contract` (Covered by contract), `external` (External / Not authorised).
- Contract reference and active coverage dates (`coverageStart`, `coverageEnd`) are optional.
- Persistent disclaimer on all responsibility surfaces: *"Responsibility is recorded as entered by your organisation. ROADWISE AI does not verify legal permission."*

### D-9. Recurrence Matching
- A new inspection is flagged for possible recurrence when it lies within **50 metres** (configurable in `appConfig.ts`) of a previously repaired location on the **same road/segment**, where "previously repaired" means a repair task that reached `Awaiting Verification` or `Verified`.
- Matching uses `roadId` + **Haversine distance** only — never image similarity.
- Creates a `pending` `RecurrenceFlag`. Confirming adds the 15-point recurrence factor and links the records; rejecting is retained in history and prevents the same pair from re-flagging.

### D-10. Authentication & Demo Mode
- Built on an `AuthProvider` abstraction with `/sign-in` and `/get-started` routes.
- Since this is a frontend-only prototype, `PrototypeDemoAuthProvider` is active (controlled by `VITE_ENABLE_DEMO_AUTH=true`), clearly badged **"Prototype demo access"** in the sign-in screen and user menu, with a 2-role switcher (`Administrator` / `Field Operations Team`) and organisation switcher (`ABC Infrastructure Pvt. Ltd.` / `MetroCivil Roadworks Ltd.`) to prove multi-tenant isolation.
- `/get-started` opens a minimal **Administrator** workspace-creation flow (organisation name, details, invite first team members via copyable invite links — no email sending claimed).

### D-11. Notifications
- In-app notification inbox derived from assignments, status transitions, verification outcomes, and recurrence flags relevant to the user's role and `organisationId`. No email, SMS, or push notifications.

### D-12. Pre-Login Website Protection
- The existing landing page (`/`), its copy, layout, assets, and Lenis scroll-motion are **untouched**, except wiring the `Sign In`, `Get Started`, and `Explore the Platform` actions to `/sign-in`, `/get-started`, and `/app` respectively.
- `MotionEngine` / Lenis smooth-scroll runs **only** on `/` and is explicitly destroyed/disabled on `/sign-in`, `/get-started`, and `/app/*`.
