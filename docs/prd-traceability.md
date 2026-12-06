# ROADWISE AI — PRD v2 Traceability Matrix

Maps every requirement from `ROADWISE_AI_PRD_v2.pdf` to its frontend module, role coverage (2-role model), and delivery phase.

| PRD Section | Requirement | Module / Component | Phase |
|---|---|---|---|
| §1–3 | Private per-organisation workspace; lifecycle `inspect → detect → prioritise → assign → repair → verify → monitor recurrence` | `AuthProvider`, `MockRepository` (2 orgs), `LifecycleRibbon`, `AppShell` | Phase 1–2 |
| §3, §19 | AI results are suggestions only; never auto-confirm or auto-verify | `DetectionWorkspace`, `VerificationWorkspace`, persistent disclaimers | Phase 2–3 |
| §4 | Primary data from field staff; capture/upload image, road/segment, GPS/manual pin, date, notes; no citizen portal | `NewInspectionPage` (`/app/inspections/new`) | Phase 2 |
| §5, §19 | Road responsibility (`client_owned`, `contract`, `external`); external roads blocked from repair assignment with `"External authority / action required"` | `RoadResponsibilityBadge`, `RepairAssignDrawer`, `RoadsPage` | Phase 1, 3, 4 |
| §6, §16 | Role-based access & organisation isolation *(consolidated to 2 roles: Administrator, Field Operations Team)* | `src/auth/rbac.ts`, `RoleGuard`, `MockRepository` org scoping | Phase 1 |
| §9 | Inspection & reporting: upload, road/segment, location, date, notes | `InspectionsListPage`, `InspectionDetailPage`, `NewInspectionPage` | Phase 2 |
| §9, §12 | AI pothole detection: detected regions, confidence, annotated image, human review, clear no-detection state | `DetectionWorkspace`, `ImageViewer`, `DetectionOverlay`, `MockDetectionProvider` | Phase 2 |
| §9, §11 | Severity (reviewer-set) & explainable priority score (35/25/15/15/10 weights, 80–100/60–79/35–59/0–34 bands, factor breakdown, prototype disclaimer) | `src/domain/priority.ts`, `PriorityBar`, `InspectionDetailPage`, `DetectionWorkspace` | Phase 2 |
| §9, §12 | Road map & searchable report list with filters (priority, severity, status, road, overdue) | `InspectionsListPage`, `RoadMapPage` (Leaflet + OSM) | Phase 2–3 |
| §9, §12 | Repair management: assign eligible jobs, track all 8 PRD statuses + `Closed`, crew updates, after-repair evidence | `RepairsPage`, `RepairAssignDrawer`, `RepairDetailPage`, `StateMachine` | Phase 1, 3 |
| §9, §12 | Repair verification: before/after comparison slider, notes, human decision (`Verified`, `Needs Rework`, `Unable to Confirm`) with required reason | `VerificationPage`, `BeforeAfterSlider`, immutable `VerificationDecision` | Phase 3 |
| §9, §12 | Recurrence tracking: location-based flag (50m + same road), prior repair history, human confirm/reject | `src/domain/recurrence.ts`, `RecurrencePage`, `RecurrenceDetailPage` | Phase 4 |
| §9, §12 | Dashboard & reports: totals, high-priority, pending repairs, overdue, verified, recurrence, CSV export | `OverviewPage`, `AnalyticsPage` (Recharts + data tables + CSV export) | Phase 2, 4 |
| §12 | Team & road settings: member roles, crews, invitations, org details, road/contract records | `TeamPage`, `RoadsPage`, `SettingsPage`, `GetStartedPage` | Phase 4 |
| §15 | Core data records & immutable Activity History | `src/types/domain.ts`, `Timeline`, `ActivityEvent` | Phase 1–4 |
| §20 | End-to-end demo walkthrough across roles | Verified in Playwright & manual walkthroughs | Phase 4 |
