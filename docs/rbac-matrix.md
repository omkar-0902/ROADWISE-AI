# ROADWISE AI — Role-Based Access Control (RBAC) & Navigation Matrix

> **Single Source of Truth:** This matrix defines the **exact TWO roles** in the ROADWISE AI post-login application:
> 1. **Administrator** (`administrator`) — combines Organisation Owner, Organisation Admin, and Operations Manager.
> 2. **Field Operations Team** (`field_ops`) — combines Field Inspector, Maintenance Team / Contractor Crew, and Verification Officer.
>
> AI Detection is a **system capability**, never a user role.

---

## 1. Permission Matrix

| Permission Key | Description | Administrator | Field Operations Team |
|---|---|:---:|:---:|
| `org.view_dashboard` | View organisation-wide overview & ledger | ✓ | — (scoped "My Work" overview) |
| `org.edit_profile` | Edit organisation name & profile details | ✓ | — |
| `activity.view_org` | View organisation-wide activity feed | ✓ | — (entity-level only on visible items) |
| `team.view` | View team members & crews | ✓ | — |
| `team.manage_members` | Invite members, change roles, deactivate, manage crews | ✓ | — |
| `roads.view` | View roads & contract responsibility (own org) | ✓ | ✓ (read-only) |
| `roads.manage` | Create/edit roads, geometry & responsibility types | ✓ | — |
| `inspection.create` | Submit new road damage inspection & photo | ✓ (can also test/create) | ✓ |
| `inspection.assign` | Assign inspection requests to Field Operations Team | ✓ | — |
| `inspection.view_all` | View all inspections in own organisation | ✓ | — |
| `inspection.view_scoped` | View own, assigned, crew-linked, or verification-queue items | ✓ | ✓ |
| `detection.run` | Trigger / re-run AI pothole detection | ✓ | ✓ (own/assigned) |
| `detection.review` | Confirm, reject, add, or adjust detection boxes & close | ✓ | ✓ (propose/review own before submit) |
| `severity.set` | Propose severity (`Low`/`Moderate`/`High`) or confirm/override | ✓ (confirm/override) | ✓ (propose) |
| `priority.view` | View priority score & factor breakdown | ✓ | ✓ (on visible items) |
| `priority.adjust_inputs` | Edit sensitive places & confirm priority inputs | ✓ | — |
| `repair.assign` | Assign eligible repair task to a crew with due date | ✓ | — |
| `repair.reassign` | Reassign repair task to another crew | ✓ | — |
| `repair.view_all` | View all repair tasks in own organisation | ✓ | — |
| `repair.view_assigned` | View repair tasks assigned to user's crew | ✓ | ✓ |
| `repair.update_progress` | Update status (`In Progress`, `Awaiting Verification`) & upload after-evidence | — (oversight) | ✓ (assigned crew only) |
| `repair.reopen` | Reopen a `Verified` job with reason | ✓ | — |
| `verification.view_queue` | View verification queue & decision history | ✓ (read-only oversight) | ✓ |
| `verification.decide` | Record `Verified`, `Needs Rework`, or `Unable to Confirm` | — (oversight; *see Open Question #1*) | ✓ |
| `recurrence.view` | View possible recurrence flags & segment history | ✓ | ✓ |
| `recurrence.review` | Confirm or reject a possible recurrence flag with reason | ✓ | — |
| `analytics.view` | View analytics & derived charts | ✓ | — |
| `reports.export` | Export CSV of inspections & repairs | ✓ | — |
| `settings.account` | Manage own account & view prototype config | ✓ | ✓ |
| `settings.org` | Manage organisation settings | ✓ | — |

---

## 2. Navigation Matrix (AppShell Left Rail & Mobile Tab Bar)

| Group | Nav Item | Route | Administrator | Field Operations Team |
|---|---|---|---|---|
| **WORKSPACE** | Overview | `/app/overview` | ✓ (Org Overview) | ✓ (My Work) |
| **WORKSPACE** | Inspections | `/app/inspections` | ✓ (Inspections) | ✓ (My Inspections) |
| **WORKSPACE** | AI Detection | `/app/detection` | ✓ (Review Queue) | ✓ (Detection & Capture) |
| **WORKSPACE** | Road Map | `/app/map` | ✓ (All Org Roads) | ✓ (Scoped Map) |
| **MAINTENANCE** | Repair Management | `/app/repairs` | ✓ (Repair Management) | ✓ (My Jobs) |
| **MAINTENANCE** | Verification | `/app/verification` | ✓ (Read-only Queue) | ✓ (Verification Queue) |
| **MAINTENANCE** | Recurrence | `/app/recurrence` | ✓ (Manage Flags) | ✓ (View Flags) |
| **INSIGHTS** | Analytics & Reports | `/app/analytics` | ✓ | — (Hidden) |
| **ADMINISTRATION** | Team | `/app/team` | ✓ | — (Hidden) |
| **ADMINISTRATION** | Roads & Contracts | `/app/roads` | ✓ (Manage) | ✓ (Read-only Reference) |
| **ADMINISTRATION** | Settings | `/app/settings` | ✓ (Org + Account) | ✓ (Account + Config) |

### Mobile Bottom Tab Bar (Top 4 Destinations + "More" Sheet)
- **Administrator:** `Overview`, `Inspections`, `Repairs`, `Analytics`, + `More` (`AI Detection`, `Road Map`, `Verification`, `Recurrence`, `Team`, `Roads & Contracts`, `Settings`).
- **Field Operations Team:** `Overview`, `Inspections`, `My Jobs`, `Verification`, + `More` (`AI Detection`, `Road Map`, `Recurrence`, `Roads`, `Settings`).

---

## 3. Enforcement Rules
1. **Single Source of Truth:** `src/auth/rbac.ts` exports `PERMISSIONS`, `NAV_ITEMS`, `hasPermission(role, permission)`, and `canAccessRoute(role, path)`.
2. **Route Guards:** `RoleGuard` wraps every `/app/*` route. Unauthenticated users redirect to `/sign-in`; authenticated users lacking permission see a clean **"You don't have access"** view without leaking record existence.
3. **Repository Guards:** Even in the frontend `MockRepository`, every mutation and scoped query checks `session.role` and `session.organisationId` and throws a structured `ForbiddenError` (403) or `NotFoundError` (404 for cross-org) to mirror backend enforcement.
