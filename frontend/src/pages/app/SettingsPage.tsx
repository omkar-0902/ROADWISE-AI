import React, { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { hasPermission, ROLE_META } from '../../auth/rbac';
import { PageHeader } from '../../components/app/PageHeader';
import { useToast } from '../../components/app/Toast';
import { appConfig } from '../../config/appConfig';
import { dataRepository, detectionProvider } from '../../services';
import { MockRepository } from '../../services/repository/MockRepository';

export const SettingsPage: React.FC = () => {
  const { session, requestContext } = useAuth();
  const { pushToast } = useToast();

  const [orgName, setOrgName] = useState(session?.organisation.name ?? '');
  const [region, setRegion] = useState(session?.organisation.region ?? '');

  if (!session) return null;
  const canEditOrg =
    session.user.role === 'owner' && hasPermission(session.user.role, 'org.edit_profile');

  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestContext) return;
    await dataRepository.updateOrganisation(requestContext, { name: orgName, region });
    pushToast('Organisation profile updated.', 'success');
  };

  const handleResetDemo = () => {
    if (dataRepository instanceof MockRepository) {
      dataRepository.resetDemoData();
      pushToast('Demo dataset reset to seeded defaults. Reloading…', 'info');
      window.setTimeout(() => window.location.reload(), 600);
    }
  };

  return (
    <div className="max-w-[900px] space-y-[20px]">
      <PageHeader
        eyebrow="Settings"
        title="Workspace & Configuration"
        subtitle="Account details, organisation profile, and read-only prototype scoring and AI configuration."
      />

      {/* Account */}
      <section className="border border-outline bg-surface p-[18px] space-y-[8px]">
        <h2 className="font-display text-[17px] font-medium text-on-surface">Account</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-[12px] text-[13px] pt-[6px]">
          <div>
            <div className="font-mono text-[11px] uppercase text-on-surface-secondary">Name</div>
            <div className="font-medium mt-[2px]">{session.user.name}</div>
          </div>
          <div>
            <div className="font-mono text-[11px] uppercase text-on-surface-secondary">Email</div>
            <div className="mt-[2px]">{session.user.email}</div>
          </div>
          <div>
            <div className="font-mono text-[11px] uppercase text-on-surface-secondary">Role</div>
            <div className="font-medium text-primary mt-[2px]">
              {ROLE_META[session.user.role].label}
            </div>
          </div>
        </div>
      </section>

      {/* Organisation Profile */}
      <section className="border border-outline bg-surface p-[18px] space-y-[12px]">
        <h2 className="font-display text-[17px] font-medium text-on-surface">
          Organisation Profile
        </h2>
        <form onSubmit={handleSaveOrg} className="grid grid-cols-1 sm:grid-cols-2 gap-[12px]">
          <div>
            <label htmlFor="set-org" className="block text-[13px] font-medium mb-[4px]">
              Organisation Name
            </label>
            <input
              id="set-org"
              disabled={!canEditOrg}
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              className="w-full px-[10px] py-[8px] border border-outline rounded text-[14px] disabled:bg-surface-soft"
            />
          </div>
          <div>
            <label htmlFor="set-reg" className="block text-[13px] font-medium mb-[4px]">
              Operating Region
            </label>
            <input
              id="set-reg"
              disabled={!canEditOrg}
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="w-full px-[10px] py-[8px] border border-outline rounded text-[14px] disabled:bg-surface-soft"
            />
          </div>
          {canEditOrg && (
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="px-[14px] py-[8px] rounded bg-primary text-on-primary text-[13px] font-medium hover:bg-primary-hover"
              >
                Save Organisation Details
              </button>
            </div>
          )}
        </form>
      </section>

      {/* Read-Only Prototype Configuration */}
      <section className="border border-outline bg-surface p-[18px] space-y-[12px]">
        <div className="flex items-center justify-between gap-[8px]">
          <h2 className="font-display text-[17px] font-medium text-on-surface">
            Prototype Configuration (Read-Only)
          </h2>
          <span className="font-mono text-[11px] uppercase px-[8px] py-[2px] border border-outline bg-surface-soft text-on-surface-secondary">
            Prototype values · Subject to review
          </span>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-[12px] text-[13px] pt-[6px]">
          <div className="border border-outline p-[12px] space-y-[4px]">
            <dt className="font-mono text-[11px] uppercase text-on-surface-secondary">
              Priority Weights (Total 100)
            </dt>
            <dd className="font-mono text-[12px]">
              Severity 35 · Road Importance 25 · Sensitive Places 15 · Recurrence 15 · Waiting Time
              10
            </dd>
          </div>
          <div className="border border-outline p-[12px] space-y-[4px]">
            <dt className="font-mono text-[11px] uppercase text-on-surface-secondary">
              Recurrence & Upload Limits
            </dt>
            <dd className="font-mono text-[12px]">
              Radius: {appConfig.recurrenceRadiusMeters} m (same road) · Max Upload:{' '}
              {Math.round(appConfig.maxUploadBytes / (1024 * 1024))} MB
            </dd>
          </div>
          <div className="border border-outline p-[12px] space-y-[4px] sm:col-span-2">
            <dt className="font-mono text-[11px] uppercase text-on-surface-secondary">
              AI Detection Provider Status
            </dt>
            <dd className="font-mono text-[12px]">
              Mode: {detectionProvider.mode === 'mock' ? 'Placeholder (MockDetectionProvider)' : 'Connected (HTTP)'}
            </dd>
          </div>
        </dl>
      </section>

      {/* Demo Data Reset */}
      {session.isDemoMode && (
        <section className="border border-outline bg-surface p-[18px] flex flex-wrap items-center justify-between gap-[12px]">
          <div>
            <h2 className="font-display text-[16px] font-medium text-on-surface">
              Reset Demo Dataset
            </h2>
            <p className="text-[13px] text-on-surface-secondary">
              Restore all seeded inspections, repairs, and recurrence flags to their initial state.
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetDemo}
            className="inline-flex items-center gap-[6px] px-[12px] py-[8px] rounded border border-outline text-[13px] font-medium hover:bg-surface-soft"
          >
            <RotateCcw className="w-[14px] h-[14px]" />
            Reset Demo Data
          </button>
        </section>
      )}
    </div>
  );
};
