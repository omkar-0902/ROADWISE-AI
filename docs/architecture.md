# ROADWISE AI — Frontend Architecture & Build Plan

## 1. Existing Stack & Additions
- **Existing (unchanged):** React 19, TypeScript 5.8, Vite 6, Tailwind CSS v4 (`@tailwindcss/vite`), `lucide-react`, `lenis` (restricted strictly to pre-login `/` landing page).
- **Planned Frontend Dependencies (justified per module):**
  - `react-router-dom` (Phase 1): Client-side routing (`/`, `/sign-in`, `/get-started`, `/app/*`) with role guards and URL-synced filters.
  - `leaflet` + `@types/leaflet` (Phase 3): Interactive road intelligence map with OpenStreetMap tiles (configurable tile URL).
  - `recharts` (Phase 4): Accessible, flat-fill operational charts in Analytics & Reports.
  - `@playwright/test` + `@axe-core/playwright` + `vitest` (Phase 1–4 devDependencies): Unit tests (RBAC, state machine, priority, recurrence, bbox) and real-browser E2E + WCAG AA accessibility + responsive screenshot verification.

---

## 2. Routing & Pre-Login Isolation
- `/` — Existing pre-login landing page. `Navbar`, `Hero`, and `FinalCtaSection` wire `Sign In` → `/sign-in`, `Get Started` → `/get-started`, and `Explore the Platform` → `/app`. `MotionEngine` / Lenis initializes **only** when on `/`.
- `/sign-in` — Sign-in page with `AuthProvider` (`PrototypeDemoAuthProvider` active in demo mode with 2-role quick-select: `Administrator` or `Field Operations Team`, plus organisation selector).
- `/get-started` — Minimal `Administrator` workspace-creation flow (organisation name, region, invite team members with copyable invite links).
- `/app/*` — Authenticated `AppShell` (left rail + 64px top bar + mobile bottom tab bar) wrapped in `RoleGuard`:
  - `/app` → redirects to `/app/overview`
  - `/app/overview` — Role-specific Overview (`LifecycleRibbon`, `LedgerStrip`, role worklist)
  - `/app/inspections` — Searchable, filterable Inspections table
  - `/app/inspections/new` — Mobile-first New Inspection capture flow
  - `/app/inspections/:id` — Split-workspace Inspection Detail
  - `/app/detection` & `/app/detection/:id` — AI Detection Workspace (dark asphalt canvas + SVG bbox editor + review panel)
  - `/app/map` — Road Intelligence Map (Leaflet + synchronised accessible list)
  - `/app/repairs` & `/app/repairs/:id` — Repair Management (`Administrator` assign/track; `Field Operations Team` my jobs + evidence upload)
  - `/app/verification` & `/app/verification/:id` — Repair Verification (`BeforeAfterSlider` + immutable human decision)
  - `/app/recurrence` & `/app/recurrence/:id` — Recurrence Intelligence (segment timeline + map + confirm/reject)
  - `/app/analytics` — Analytics & Reports + CSV export (`Administrator` only)
  - `/app/team` — Team & Crew Management (`Administrator` only)
  - `/app/roads` — Roads & Contracts (`Administrator` manage; `Field Operations Team` read-only)
  - `/app/settings` — Account, Org Profile (`Administrator`), Read-only Prototype Config

---

## 3. Core Architectural Boundaries
- **`src/config/appConfig.ts`**: Centralised config (AI provider mode/endpoint, tile URL, max upload 15 MB, priority weights & mappings, recurrence radius 50m, demo auth flag).
- **`src/auth/AuthContext.tsx` & `src/auth/rbac.ts`**: Single source of truth for the 2 roles (`administrator`, `field_ops`), permissions, navigation items, and route guards.
- **`src/services/repository/DataRepository.ts`**: Typed async repository interface (`MockRepository` backed by `localStorage` + seeded 2-org dataset; `HttpRepository` stub for future REST API). Pages never import mock JSON directly.
- **`src/domain/stateMachine.ts`**: Centralised status transition table (`from`, `to`, `allowedRoles`, `requiresReason`, `preconditions`) enforced on every mutation.
- **`src/domain/priority.ts` & `src/domain/recurrence.ts`**: Pure, unit-tested functions for prototype priority scoring and Haversine recurrence matching.
- **`src/services/detection/`**: `DetectionProvider` boundary (`MockDetectionProvider` + `HttpDetectionProvider` stub).

---

## 4. Phased Build Plan & Risks

| Phase | Deliverables | Key Risks & Mitigations |
|---|---|---|
| **Phase 1: Foundations** | Design-system extensions, shared UI primitives (`AppShell`, `DataTable`, `StatusChip`, `PriorityBar`, `SegmentTag`, `LifecycleRibbon`, `LedgerStrip`, `Timeline`, `Drawer`, `ConfirmDialog`, `Toast`, `Skeleton`, `StateGraphic`), routing + `RoleGuard`, `AuthProvider` (2 roles), `DataRepository` + `MockRepository` (2 orgs seeded), `StateMachine`, landing links wired, stub pages. | **Risk:** Breaking pre-login landing page or leaking Lenis into `/app`. **Mitigation:** Mount `MotionEngine` only on `/`, verify landing page with before/after Playwright screenshots at 1440px & 390px. |
| **Phase 2: Core Inspection & AI Detection** | Role-specific `OverviewPage`, `InspectionsListPage`, `InspectionDetailPage`, `NewInspectionPage` (camera/upload, geolocation/manual pin, 15MB/content-type validation), `priority.ts` + unit tests, `DetectionWorkspace` (dark canvas, zoom/pan, SVG bbox add/edit/confirm/reject, `MockDetectionProvider` async states + banners). | **Risk:** SVG bounding box drift on zoom/pan or responsive resize. **Mitigation:** Store & render all bboxes in normalised `0..1` coordinates inside a locked aspect-ratio SVG layer synced to the image transform. |
| **Phase 3: Map, Repairs & Verification** | `RoadMapPage` (Leaflet + OSM + keyboard list), `RepairsPage` & `RepairDetailPage` (responsibility gate blocking `external` roads, contract date warning, crew evidence upload), `VerificationPage` (`BeforeAfterSlider` with pointer/touch/keyboard + `Unable to Confirm` staying in `Awaiting Verification`). | **Risk:** Slider or map failing keyboard/touch accessibility. **Mitigation:** Implement `role="slider"` with Arrow/Shift+Arrow/Home/End, 44px touch target, and synchronised accessible table beside the map. |
| **Phase 4: Recurrence, Analytics, Admin & Polish** | `RecurrencePage` (50m Haversine + segment timeline), `AnalyticsPage` (Recharts + data-table toggles + CSV export), `TeamPage` (crews + copyable invite links), `RoadsPage`, `SettingsPage`, `GetStartedPage`, Notification inbox, full E2E walkthrough + axe + Lighthouse/responsive audit. | **Risk:** Performance degradation on large tables/charts/maps. **Mitigation:** Route-level `React.lazy`, lazy-load Leaflet & Recharts, virtualise or paginate tables. |
