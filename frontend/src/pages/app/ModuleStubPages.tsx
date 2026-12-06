import React from 'react';
import { EmptyState } from '../../components/app/EmptyState';
import { PageHeader } from '../../components/app/PageHeader';
import { ResponsibilityDisclaimer } from '../../components/app/RoadResponsibilityBadge';
import { useAuth } from '../../auth/AuthContext';
import { ROLE_META } from '../../auth/rbac';

export const InspectionsStubPage: React.FC = () => (
  <div className="space-y-[20px]">
    <PageHeader
      eyebrow="Workspace · Phase 2"
      title="Inspections & Reports"
      subtitle="Searchable report ledger, split-workspace inspection detail, and mobile-first capture flow."
    />
    <EmptyState
      title="Inspections module ready for Phase 2"
      description="List table, filters, split detail workspace, and new inspection capture will be built in Phase 2 on top of the seeded repository."
    />
  </div>
);

export const DetectionStubPage: React.FC = () => (
  <div className="space-y-[20px]">
    <PageHeader
      eyebrow="AI Detection · Phase 2"
      title="AI Detection Workspace"
      subtitle="Dark asphalt image canvas, interactive SVG bounding-box review, and Placeholder provider status."
    />
    <EmptyState
      variant="detection"
      title="AI Detection workspace ready for Phase 2"
      description="Includes zoom/pan canvas, bounding box confirm/reject/add/adjust, reviewer severity, and the MockDetectionProvider banner."
    />
  </div>
);

export const RoadMapStubPage: React.FC = () => (
  <div className="space-y-[20px]">
    <PageHeader
      eyebrow="Road Intelligence · Phase 3"
      title="Road Map"
      subtitle="Leaflet OpenStreetMap view with priority markers, road responsibility line styles, and keyboard-accessible list."
    />
    <EmptyState
      variant="map"
      title="Road Map ready for Phase 3"
      description="Interactive map layers and synchronised report table will be wired in Phase 3."
    />
  </div>
);

export const RepairsStubPage: React.FC = () => (
  <div className="space-y-[20px]">
    <PageHeader
      eyebrow="Maintenance · Phase 3"
      title="Repair Management"
      subtitle="Eligible repair assignment, crew progress updates, and after-repair photo evidence."
    />
    <ResponsibilityDisclaimer />
    <EmptyState
      title="Repair Management ready for Phase 3"
      description="Assignment drawer with external-road blocking and crew job updates will be wired in Phase 3."
    />
  </div>
);

export const VerificationStubPage: React.FC = () => (
  <div className="space-y-[20px]">
    <PageHeader
      eyebrow="Maintenance · Phase 3"
      title="Repair Verification"
      subtitle="Before-and-after comparison slider and immutable human verification decisions."
    />
    <EmptyState
      variant="verification"
      title="Verification workspace ready for Phase 3"
      description="Includes accessible pointer/touch/keyboard slider and Verified / Needs Rework / Unable to Confirm decisions."
    />
  </div>
);

export const RecurrenceStubPage: React.FC = () => (
  <div className="space-y-[20px]">
    <PageHeader
      eyebrow="Maintenance · Phase 4"
      title="Recurrence Intelligence"
      subtitle="Possible recurrence · matched by location · needs human confirmation."
    />
    <EmptyState
      title="Recurrence Intelligence ready for Phase 4"
      description="50m same-road location matching, segment timeline, and human confirm/reject workflow will be wired in Phase 4."
    />
  </div>
);

export const AnalyticsStubPage: React.FC = () => (
  <div className="space-y-[20px]">
    <PageHeader
      eyebrow="Insights · Phase 4"
      title="Analytics & Reports"
      subtitle="Derived operational charts, accessible data tables, and CSV export for Administrators."
    />
    <EmptyState
      title="Analytics & Reports ready for Phase 4"
      description="Recharts visualisations and CSV exports will be wired in Phase 4."
    />
  </div>
);

export const TeamStubPage: React.FC = () => (
  <div className="space-y-[20px]">
    <PageHeader
      eyebrow="Administration · Phase 4"
      title="Team & Crews"
      subtitle="Manage Administrator and Field Operations Team members, crews, and copyable invite links."
    />
    <EmptyState
      title="Team Management ready for Phase 4"
      description="Member role updates, crew management, and copyable invite links will be wired in Phase 4."
    />
  </div>
);

export const RoadsStubPage: React.FC = () => (
  <div className="space-y-[20px]">
    <PageHeader
      eyebrow="Administration · Phase 4"
      title="Roads & Contracts"
      subtitle="Road segment registry, maintenance responsibility types, and contract coverage dates."
    />
    <ResponsibilityDisclaimer />
    <EmptyState
      title="Roads & Contracts ready for Phase 4"
      description="Road segment editor and GeoJSON support will be wired in Phase 4."
    />
  </div>
);

export const SettingsStubPage: React.FC = () => {
  const { session } = useAuth();
  return (
    <div className="space-y-[20px]">
      <PageHeader
        eyebrow="Administration · Phase 4"
        title="Settings"
        subtitle="Account profile, organisation details, and read-only prototype configuration."
      />
      {session && (
        <div className="border border-outline bg-surface p-[20px] space-y-[8px]">
          <div className="font-mono text-[11px] uppercase text-on-surface-secondary">
            Current Session
          </div>
          <div className="text-[15px] font-medium text-on-surface">{session.user.name}</div>
          <div className="text-[13px] text-on-surface-secondary">
            {ROLE_META[session.user.role].label} · {session.organisation.name}
          </div>
        </div>
      )}
    </div>
  );
};
