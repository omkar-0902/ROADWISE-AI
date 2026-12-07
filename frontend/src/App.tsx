import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthContext';
import { getRoleHomePath } from './auth/rbac';
import { AppShell } from './components/app/AppShell';
import { RoleGuard } from './components/app/RoleGuard';
import { ToastProvider } from './components/app/Toast';
import { LandingPage } from './pages/LandingPage';
import { SignInPage } from './pages/SignInPage';
import { GetStartedPage } from './pages/GetStartedPage';
import { AcceptInvitePage } from './pages/AcceptInvitePage';
import { OverviewPage } from './pages/app/OverviewPage';

const InspectionsListPage = lazy(() =>
  import('./pages/app/InspectionsListPage').then((m) => ({ default: m.InspectionsListPage }))
);
const InspectionDetailPage = lazy(() =>
  import('./pages/app/InspectionDetailPage').then((m) => ({ default: m.InspectionDetailPage }))
);
const NewInspectionPage = lazy(() =>
  import('./pages/app/NewInspectionPage').then((m) => ({ default: m.NewInspectionPage }))
);
const DetectionWorkspacePage = lazy(() =>
  import('./pages/app/DetectionWorkspacePage').then((m) => ({
    default: m.DetectionWorkspacePage,
  }))
);
const RoadMapPage = lazy(() =>
  import('./pages/app/RoadMapPage').then((m) => ({ default: m.RoadMapPage }))
);
const RepairsPage = lazy(() =>
  import('./pages/app/RepairsPage').then((m) => ({ default: m.RepairsPage }))
);
const VerificationPage = lazy(() =>
  import('./pages/app/VerificationPage').then((m) => ({ default: m.VerificationPage }))
);
const RecurrencePage = lazy(() =>
  import('./pages/app/RecurrencePage').then((m) => ({ default: m.RecurrencePage }))
);
const AnalyticsPage = lazy(() =>
  import('./pages/app/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage }))
);
const TeamPage = lazy(() =>
  import('./pages/app/TeamPage').then((m) => ({ default: m.TeamPage }))
);
const RoadsPage = lazy(() =>
  import('./pages/app/RoadsPage').then((m) => ({ default: m.RoadsPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/app/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

const LazyFallback = (
  <div className="p-[24px] space-y-[12px]">
    <div className="h-[24px] w-[200px] app-skeleton rounded-tag" />
    <div className="h-[140px] w-full app-skeleton rounded-tag" />
  </div>
);

const AppHomeRedirect: React.FC = () => {
  const { session } = useAuth();
  const target = session ? getRoleHomePath(session.user.role) : '/sign-in';
  return <Navigate to={target} replace />;
};

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Suspense fallback={LazyFallback}>
            <Routes>
              {/* Pre-login landing page (untouched visuals & Lenis motion) */}
              <Route path="/" element={<LandingPage />} />

              {/* Auth & Onboarding */}
              <Route path="/sign-in" element={<SignInPage />} />
              <Route path="/get-started" element={<GetStartedPage />} />
              <Route path="/accept-invite" element={<AcceptInvitePage />} />

              {/* Authenticated Post-Login Application */}
              <Route
                path="/app"
                element={
                  <RoleGuard>
                    <AppShell />
                  </RoleGuard>
                }
              >
                <Route index element={<AppHomeRedirect />} />
                <Route path="overview" element={<OverviewPage />} />
                <Route path="inspections" element={<InspectionsListPage />} />
                <Route path="inspections/new" element={<NewInspectionPage />} />
                <Route path="inspections/:id" element={<InspectionDetailPage />} />
                <Route path="detection" element={<DetectionWorkspacePage />} />
                <Route path="detection/:id" element={<DetectionWorkspacePage />} />
                <Route path="map" element={<RoadMapPage />} />
                <Route path="repairs" element={<RepairsPage />} />
                <Route path="repairs/:id" element={<RepairsPage />} />
                <Route path="verification" element={<VerificationPage />} />
                <Route path="verification/:id" element={<VerificationPage />} />
                <Route path="recurrence" element={<RecurrencePage />} />
                <Route path="recurrence/:id" element={<RecurrencePage />} />
                <Route path="analytics" element={<AnalyticsPage />} />
                <Route path="team" element={<TeamPage />} />
                <Route path="roads" element={<RoadsPage />} />
                <Route path="settings" element={<SettingsPage />} />
              </Route>

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
};

export default App;
