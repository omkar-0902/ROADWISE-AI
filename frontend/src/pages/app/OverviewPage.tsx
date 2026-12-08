import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckSquare,
  ClipboardList,
  Plus,
  Route as RouteIcon,
  ScanSearch,
  Settings,
  Users,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { hasPermission, ROLE_META } from '../../auth/rbac';
import { LedgerStrip } from '../../components/app/LedgerStrip';
import { LifecycleRibbon, type LifecycleCounts } from '../../components/app/LifecycleRibbon';
import { PageHeader } from '../../components/app/PageHeader';
import { RoadResponsibilityBadge } from '../../components/app/RoadResponsibilityBadge';
import { SegmentTag } from '../../components/app/SegmentTag';
import { SkeletonBlock } from '../../components/app/Skeleton';
import { StatusChip } from '../../components/app/StatusChip';
import { Timeline } from '../../components/app/Timeline';
import { dataRepository } from '../../services';
import type { InspectionEnriched } from '../../services/repository/DataRepository';
import type {
  ActivityEvent,
  AnalyticsSummary,
  Crew,
  InspectionAssignment,
  Invitation,
  RecurrenceFlag,
  Road,
  User,
} from '../../types/domain';

interface OverviewData {
  summary: AnalyticsSummary | null;
  items: InspectionEnriched[];
  recurrenceFlags: RecurrenceFlag[];
  assignments: InspectionAssignment[];
  roads: Road[];
  activity: ActivityEvent[];
  users: User[];
  crews: Crew[];
  invitations: Invitation[];
}

export const OverviewPage: React.FC = () => {
  const { session, requestContext } = useAuth();
  const navigate = useNavigate();

  const [state, setState] = useState<OverviewData>({
    summary: null,
    items: [],
    recurrenceFlags: [],
    assignments: [],
    roads: [],
    activity: [],
    users: [],
    crews: [],
    invitations: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!requestContext || !session) return;
    setLoading(true);
    setError(null);
    const role = session.user.role;
    const canViewAnalytics = hasPermission(role, 'analytics.view');
    const canViewOrgActivity = hasPermission(role, 'activity.view_org');
    const canViewTeam = hasPermission(role, 'team.view');
    const canViewAssignments =
      hasPermission(role, 'inspection.create') || hasPermission(role, 'inspection.assign');

    try {
      const [
        summary,
        insRes,
        recFlags,
        asgs,
        roadList,
        act,
        userList,
        crewList,
        inviteList,
      ] = await Promise.all([
        canViewAnalytics ? dataRepository.getAnalyticsSummary(requestContext) : Promise.resolve(null),
        dataRepository.listInspections(requestContext, { pageSize: 200 }),
        dataRepository.listRecurrenceFlags(requestContext),
        canViewAssignments
          ? dataRepository.listInspectionAssignments(requestContext)
          : Promise.resolve([]),
        dataRepository.listRoads(requestContext),
        canViewOrgActivity ? dataRepository.listActivity(requestContext) : Promise.resolve([]),
        canViewTeam ? dataRepository.listUsers(requestContext) : Promise.resolve([]),
        canViewTeam ? dataRepository.listCrews(requestContext) : Promise.resolve([]),
        canViewTeam ? dataRepository.listInvitations(requestContext) : Promise.resolve([]),
      ]);

      setState({
        summary,
        items: insRes.items,
        recurrenceFlags: recFlags,
        assignments: asgs.filter((a) => a.status === 'pending'),
        roads: roadList,
        activity: act.slice(0, 8),
        users: userList,
        crews: crewList,
        invitations: inviteList.filter((i) => !i.acceptedAt),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load workspace overview.');
    } finally {
      setLoading(false);
    }
  }, [requestContext, session]);

  useEffect(() => {
    load();
  }, [load]);

  if (!session) return null;

  const role = session.user.role;
  const roleMeta = ROLE_META[role];
  const { summary, items, recurrenceFlags, assignments, roads, activity, users, crews, invitations } =
    state;

  const counts: LifecycleCounts = {
    New: summary?.byStatus['New'] ?? items.filter((i) => i.inspection.status === 'New').length,
    'Under Review':
      summary?.byStatus['Under Review'] ??
      items.filter((i) => i.inspection.status === 'Under Review').length,
    Assigned:
      summary?.byStatus['Assigned'] ?? items.filter((i) => i.inspection.status === 'Assigned').length,
    'In Progress':
      summary?.byStatus['In Progress'] ??
      items.filter((i) => i.inspection.status === 'In Progress').length,
    'Awaiting Verification':
      summary?.awaitingVerificationCount ??
      items.filter((i) => i.inspection.status === 'Awaiting Verification').length,
    Verified:
      summary?.verifiedCount ?? items.filter((i) => i.inspection.status === 'Verified').length,
    'Needs Rework':
      summary?.byStatus['Needs Rework'] ??
      items.filter((i) => i.inspection.status === 'Needs Rework').length,
    Reopened:
      summary?.byStatus['Reopened'] ?? items.filter((i) => i.inspection.status === 'Reopened').length,
    overdue: summary?.overdueRepairsCount ?? items.filter((i) => i.isOverdue).length,
  };

  const totalInspections = summary?.totalInspections ?? items.length;
  const criticalOrHighCount =
    summary?.highOrCriticalCount ??
    items.filter((i) => i.priority?.band === 'Critical' || i.priority?.band === 'High').length;
  const activeRepairsCount =
    summary?.pendingRepairsCount ??
    counts.Assigned + counts['In Progress'] + counts['Needs Rework'];
  const pendingRecurrenceCount =
    summary?.pendingRecurrenceFlags ??
    recurrenceFlags.filter((f) => f.status === 'pending').length;
  const verifiedOutcomeCount =
    summary?.byVerificationOutcome['Verified'] ??
    counts.Verified;
  const reworkOutcomeCount =
    summary?.byVerificationOutcome['Needs Rework'] ?? counts['Needs Rework'];

  // Operations Manager daily work queues
  const awaitingReviewItems = items.filter((i) => i.inspection.status === 'New');
  const pendingDetectionsItems = items.filter((i) =>
    i.detections.some((d) => d.reviewStatus === 'pending')
  );
  const criticalHighItems = items.filter(
    (i) => i.priority?.band === 'Critical' || i.priority?.band === 'High'
  );
  const readyForAssignmentItems = items.filter(
    (i) =>
      (i.inspection.status === 'Under Review' || i.inspection.status === 'Reopened') &&
      i.road.responsibilityType !== 'external'
  );
  const overdueItems = items.filter((i) => i.isOverdue);
  const awaitingVerificationItems = items.filter(
    (i) => i.inspection.status === 'Awaiting Verification'
  );
  const pendingRecurrenceFlags = recurrenceFlags.filter((f) => f.status === 'pending');

  // Non-management lists
  const myJobs = items
    .filter(
      (i) =>
        i.repairTask &&
        ['Assigned', 'In Progress', 'Needs Rework'].includes(i.inspection.status)
    )
    .sort((a, b) => Number(b.isOverdue) - Number(a.isOverdue));

  const headerEyebrow =
    role === 'owner'
      ? `${roleMeta.label} · Executive Oversight`
      : role === 'admin'
      ? `${roleMeta.label} · Team, Crews & Contracts`
      : role === 'operations_manager'
      ? `${roleMeta.label} · Daily Operations Queue`
      : `${roleMeta.label} · My Work`;

  const headerTitle =
    role === 'owner'
      ? `${session.organisation.name} · Executive Overview`
      : role === 'admin'
      ? `${session.organisation.name} · Administration`
      : role === 'operations_manager'
      ? 'Operations Work Queue'
      : `My Work · ${session.user.name}`;

  const renderErrorBanner = () =>
    error && (
      <div
        role="alert"
        className="border border-[#B42318]/40 bg-[#FEF3F2] px-[14px] py-[12px] flex items-center justify-between gap-[10px] text-[13px] text-[#B42318]"
      >
        <span className="inline-flex items-center gap-[8px]">
          <AlertTriangle className="w-[16px] h-[16px] shrink-0" />
          {error}
        </span>
        <button
          type="button"
          onClick={load}
          className="px-[10px] py-[5px] rounded bg-[#B42318] text-white text-[12px] font-medium"
        >
          Retry
        </button>
      </div>
    );

  const renderSkeleton = () => (
    <div className="space-y-[16px]">
      <SkeletonBlock className="h-[110px] w-full" />
      <SkeletonBlock className="h-[220px] w-full" />
    </div>
  );

  // ==================== 1. OWNER OVERVIEW ====================
  const renderOwnerOverview = () => (
    <div className="space-y-[20px]">
      <LedgerStrip
        items={[
          {
            label: 'Total Inspections',
            value: totalInspections,
            onClick: () => navigate('/app/inspections'),
          },
          {
            label: 'Critical / High',
            value: criticalOrHighCount,
            tone: criticalOrHighCount > 0 ? 'warning' : 'default',
            onClick: () => navigate('/app/inspections?priority=Critical'),
          },
          {
            label: 'Active Repairs',
            value: activeRepairsCount,
            onClick: () => navigate('/app/repairs'),
          },
          {
            label: 'Verified Repairs',
            value: counts.Verified,
            onClick: () => navigate('/app/verification'),
          },
          {
            label: 'Overdue',
            value: counts.overdue,
            tone: counts.overdue > 0 ? 'critical' : 'default',
            onClick: () => navigate('/app/inspections?overdue=true'),
          },
          {
            label: 'Pending Invites',
            value: invitations.length,
            onClick: () => navigate('/app/team'),
          },
        ]}
      />

      <LifecycleRibbon
        counts={counts}
        onSelectStatus={(status) =>
          navigate(
            status === 'OVERDUE'
              ? '/app/inspections?overdue=true'
              : `/app/inspections?status=${encodeURIComponent(status)}`
          )
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-[20px]">
        {/* Repair & Verification Performance */}
        <div className="lg:col-span-4 border border-outline bg-surface p-[18px] space-y-[14px]">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-[17px] font-medium text-on-surface inline-flex items-center gap-[8px]">
              <BarChart3 className="w-[17px] h-[17px] text-primary" />
              Repair &amp; Verification Performance
            </h2>
            <button
              type="button"
              onClick={() => navigate('/app/analytics')}
              className="text-[12px] text-primary hover:underline"
            >
              Analytics
            </button>
          </div>
          <div className="grid grid-cols-2 gap-[10px] text-[13px]">
            <div className="border border-outline p-[10px]">
              <div className="font-mono text-[11px] uppercase text-on-surface-secondary">
                Verified Outcomes
              </div>
              <div className="font-mono text-[20px] font-medium text-[#1E6B52] mt-[2px]">
                {verifiedOutcomeCount}
              </div>
            </div>
            <div className="border border-outline p-[10px]">
              <div className="font-mono text-[11px] uppercase text-on-surface-secondary">
                Needs Rework
              </div>
              <div className="font-mono text-[20px] font-medium text-[#B54708] mt-[2px]">
                {reworkOutcomeCount}
              </div>
            </div>
            <div className="border border-outline p-[10px]">
              <div className="font-mono text-[11px] uppercase text-on-surface-secondary">
                Awaiting Verify
              </div>
              <div className="font-mono text-[20px] font-medium mt-[2px]">
                {counts['Awaiting Verification']}
              </div>
            </div>
            <div className="border border-outline p-[10px]">
              <div className="font-mono text-[11px] uppercase text-on-surface-secondary">
                Recurrence Flags
              </div>
              <div className="font-mono text-[20px] font-medium mt-[2px]">
                {pendingRecurrenceCount}
              </div>
            </div>
          </div>

          {/* Team Size, Invitations & Owner-Only Settings Link */}
          <div className="pt-[10px] border-t border-outline space-y-[10px]">
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-on-surface-secondary">Team Members (Active / Total)</span>
              <span className="font-mono font-medium">
                {users.filter((u) => u.status === 'active').length} / {users.length}
              </span>
            </div>
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-on-surface-secondary">Pending Invitations</span>
              <span className="font-mono font-medium">{invitations.length}</span>
            </div>
            <div className="flex flex-wrap gap-[8px] pt-[4px]">
              <button
                type="button"
                onClick={() => navigate('/app/settings')}
                className="flex-1 inline-flex items-center justify-center gap-[6px] px-[12px] py-[8px] rounded bg-primary text-on-primary text-[13px] font-medium hover:bg-primary-hover"
              >
                <Settings className="w-[14px] h-[14px]" />
                Workspace Settings (Owner)
              </button>
              <button
                type="button"
                onClick={() => navigate('/app/team')}
                className="px-[12px] py-[8px] rounded border border-outline text-[13px] hover:bg-surface-soft"
              >
                Team
              </button>
            </div>
          </div>
        </div>

        {/* Organisation-Wide Activity Feed */}
        <div className="lg:col-span-8 border border-outline bg-surface p-[18px] space-y-[12px]">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-[17px] font-medium text-on-surface">
              Organisation Activity Feed
            </h2>
            <span className="font-mono text-[11px] uppercase text-on-surface-secondary">
              Latest {activity.length} events
            </span>
          </div>
          {activity.length === 0 ? (
            <p className="text-[13px] text-on-surface-secondary">No activity recorded yet.</p>
          ) : (
            <Timeline events={activity} />
          )}
        </div>
      </div>
    </div>
  );

  // ==================== 2. ADMIN OVERVIEW ====================
  const renderAdminOverview = () => {
    const activeUsers = users.filter((u) => u.status === 'active');
    const roleBreakdown = users.reduce<Record<string, number>>((acc, u) => {
      acc[u.role] = (acc[u.role] ?? 0) + 1;
      return acc;
    }, {});
    const today = new Date().toISOString().slice(0, 10);

    return (
      <div className="space-y-[20px]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-[20px]">
          {/* Team Members & Roles */}
          <div className="lg:col-span-6 border border-outline bg-surface p-[18px] space-y-[12px]">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[17px] font-medium text-on-surface inline-flex items-center gap-[8px]">
                <Users className="w-[17px] h-[17px] text-primary" />
                Team Members &amp; Roles ({activeUsers.length} active)
              </h2>
              <button
                type="button"
                onClick={() => navigate('/app/team')}
                className="text-[13px] text-primary hover:underline inline-flex items-center gap-[4px]"
              >
                Manage team <ArrowRight className="w-[13px] h-[13px]" />
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-[8px]">
              {Object.entries(roleBreakdown).map(([rKey, count]) => (
                <div key={rKey} className="border border-outline p-[10px]">
                  <div className="font-mono text-[11px] text-on-surface-secondary truncate">
                    {ROLE_META[rKey as keyof typeof ROLE_META]?.shortLabel ?? rKey}
                  </div>
                  <div className="font-mono text-[19px] font-medium mt-[2px]">{count}</div>
                </div>
              ))}
            </div>
            <div className="pt-[8px] border-t border-outline">
              <div className="font-mono text-[11px] uppercase text-on-surface-secondary mb-[6px]">
                Pending Invitations ({invitations.length})
              </div>
              {invitations.length === 0 ? (
                <p className="text-[12px] text-on-surface-secondary">No pending invitations.</p>
              ) : (
                <div className="divide-y divide-outline">
                  {invitations.slice(0, 4).map((inv) => (
                    <div key={inv.id} className="py-[6px] flex items-center justify-between text-[13px]">
                      <span className="truncate">{inv.email}</span>
                      <span className="font-mono text-[11px] text-on-surface-secondary">
                        {ROLE_META[inv.role]?.shortLabel ?? inv.role}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Crews Summary */}
          <div className="lg:col-span-6 border border-outline bg-surface p-[18px] space-y-[12px]">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[17px] font-medium text-on-surface inline-flex items-center gap-[8px]">
                <Wrench className="w-[17px] h-[17px] text-primary" />
                Maintenance Crews ({crews.length})
              </h2>
              <button
                type="button"
                onClick={() => navigate('/app/team')}
                className="text-[13px] text-primary hover:underline inline-flex items-center gap-[4px]"
              >
                Manage crews <ArrowRight className="w-[13px] h-[13px]" />
              </button>
            </div>
            {crews.length === 0 ? (
              <p className="text-[13px] text-on-surface-secondary">No crews configured yet.</p>
            ) : (
              <div className="divide-y divide-outline">
                {crews.map((c) => {
                  const lead = c.leadId ? users.find((u) => u.id === c.leadId) : undefined;
                  return (
                    <div key={c.id} className="py-[8px] flex items-center justify-between gap-[10px]">
                      <div>
                        <div className="text-[14px] font-medium text-on-surface">{c.name}</div>
                        {lead && (
                          <div className="text-[12px] text-on-surface-secondary">
                            Lead: {lead.name}
                          </div>
                        )}
                      </div>
                      <span className="font-mono text-[12px] text-on-surface-secondary">
                        {c.memberIds.length} member{c.memberIds.length === 1 ? '' : 's'}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Roads & Contracts Coverage */}
        <div className="border border-outline bg-surface p-[18px] space-y-[12px]">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-[17px] font-medium text-on-surface inline-flex items-center gap-[8px]">
              <RouteIcon className="w-[17px] h-[17px] text-primary" />
              Roads &amp; Contracts ({roads.length})
            </h2>
            <button
              type="button"
              onClick={() => navigate('/app/roads')}
              className="text-[13px] text-primary hover:underline inline-flex items-center gap-[4px]"
            >
              Open Roads &amp; Contracts <ArrowRight className="w-[13px] h-[13px]" />
            </button>
          </div>
          {roads.length === 0 ? (
            <p className="text-[13px] text-on-surface-secondary">No road segments configured.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-[10px]">
              {roads.slice(0, 6).map((r) => {
                const expired =
                  r.responsibilityType === 'contract' && r.coverageEnd && r.coverageEnd < today;
                return (
                  <div key={r.id} className="border border-outline p-[12px] space-y-[6px]">
                    <div className="flex items-center justify-between gap-[6px]">
                      <SegmentTag>{r.code}</SegmentTag>
                      <RoadResponsibilityBadge type={r.responsibilityType} />
                    </div>
                    <div className="text-[13px] font-medium text-on-surface truncate">{r.name}</div>
                    <div className="font-mono text-[11px] text-on-surface-secondary">
                      {r.coverageEnd ? (
                        <span className={expired ? 'text-[#B54708] font-medium' : ''}>
                          Coverage until {r.coverageEnd}
                          {expired ? ' (Expired)' : ''}
                        </span>
                      ) : (
                        `Importance: ${r.roadImportance}`
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Short Operations Summary */}
        <LedgerStrip
          items={[
            {
              label: 'Total Inspections',
              value: totalInspections,
              onClick: () => navigate('/app/inspections'),
            },
            {
              label: 'Pending Review',
              value: counts.New + counts['Under Review'],
              onClick: () => navigate('/app/inspections?status=New'),
            },
            {
              label: 'Active Repairs',
              value: activeRepairsCount,
              onClick: () => navigate('/app/repairs'),
            },
            {
              label: 'Overdue Repairs',
              value: counts.overdue,
              tone: counts.overdue > 0 ? 'critical' : 'default',
              onClick: () => navigate('/app/inspections?overdue=true'),
            },
            {
              label: 'Awaiting Verify',
              value: counts['Awaiting Verification'],
              onClick: () => navigate('/app/verification'),
            },
            {
              label: 'Pending Recurrence',
              value: pendingRecurrenceCount,
              onClick: () => navigate('/app/recurrence'),
            },
          ]}
        />
      </div>
    );
  };

  // ==================== 3. OPERATIONS MANAGER OVERVIEW ====================
  const renderOpsManagerOverview = () => {
    const queueCards = [
      {
        title: 'Inspections Awaiting Review',
        count: awaitingReviewItems.length,
        cta: 'Review New',
        onClick: () => navigate('/app/inspections?status=New'),
        tone: awaitingReviewItems.length > 0 ? 'warning' : 'default',
      },
      {
        title: 'AI Detections to Confirm',
        count: pendingDetectionsItems.length,
        cta: 'Open Detection',
        onClick: () =>
          navigate(
            pendingDetectionsItems[0]
              ? `/app/detection/${pendingDetectionsItems[0].inspection.id}`
              : '/app/detection'
          ),
        tone: pendingDetectionsItems.length > 0 ? 'warning' : 'default',
      },
      {
        title: 'Critical & High Priority',
        count: criticalHighItems.length,
        cta: 'View Priority',
        onClick: () => navigate('/app/inspections?priority=Critical'),
        tone: criticalHighItems.length > 0 ? 'critical' : 'default',
      },
      {
        title: 'Ready for Assignment',
        count: readyForAssignmentItems.length,
        cta: 'Assign Crews',
        onClick: () => navigate('/app/repairs'),
        tone: 'default',
      },
      {
        title: 'Overdue Repairs',
        count: overdueItems.length,
        cta: 'Inspect Overdue',
        onClick: () => navigate('/app/inspections?overdue=true'),
        tone: overdueItems.length > 0 ? 'critical' : 'default',
      },
      {
        title: 'Awaiting Verification',
        count: awaitingVerificationItems.length,
        cta: 'Open Verification',
        onClick: () => navigate('/app/verification'),
        tone: 'default',
      },
    ] as const;

    return (
      <div className="space-y-[20px]">
        {/* Work Queue Tiles */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-[12px]">
          {queueCards.map((card) => (
            <button
              key={card.title}
              type="button"
              onClick={card.onClick}
              className="border border-outline bg-surface p-[14px] text-left flex flex-col justify-between gap-[10px] hover:bg-surface-soft transition-colors"
            >
              <div>
                <div className="font-mono text-[11px] uppercase tracking-[0.05em] text-on-surface-secondary">
                  {card.title}
                </div>
                <div
                  className={`font-mono text-[26px] font-semibold tabular-nums mt-[4px] ${
                    card.tone === 'critical'
                      ? 'text-[#B42318]'
                      : card.tone === 'warning'
                      ? 'text-[#B54708]'
                      : 'text-on-surface'
                  }`}
                >
                  {card.count}
                </div>
              </div>
              <span className="text-[12px] font-medium text-primary inline-flex items-center gap-[4px]">
                {card.cta} <ArrowRight className="w-[12px] h-[12px]" />
              </span>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-[20px]">
          {/* Detection & Triage Queue */}
          <div className="lg:col-span-6 border border-outline bg-surface p-[18px] space-y-[12px]">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[17px] font-medium text-on-surface inline-flex items-center gap-[8px]">
                <ScanSearch className="w-[17px] h-[17px] text-primary" />
                Detection Confirmation &amp; Review ({awaitingReviewItems.length + pendingDetectionsItems.length})
              </h2>
              <button
                type="button"
                onClick={() => navigate('/app/detection')}
                className="text-[13px] text-primary hover:underline"
              >
                Open workspace
              </button>
            </div>
            {awaitingReviewItems.length === 0 && pendingDetectionsItems.length === 0 ? (
              <p className="text-[13px] text-on-surface-secondary">
                All submitted inspections and AI detections have been triaged.
              </p>
            ) : (
              <div className="divide-y divide-outline">
                {Array.from(
                  new Map(
                    [...awaitingReviewItems, ...pendingDetectionsItems].map((i) => [
                      i.inspection.id,
                      i,
                    ])
                  ).values()
                )
                  .slice(0, 6)
                  .map((item) => (
                    <div
                      key={item.inspection.id}
                      className="py-[9px] flex items-center justify-between gap-[10px]"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-[6px]">
                          <SegmentTag>{item.inspection.code}</SegmentTag>
                          <span className="text-[13px] font-medium truncate">
                            {item.road.code} · {item.road.name}
                          </span>
                        </div>
                        <div className="text-[12px] text-on-surface-secondary truncate mt-[2px]">
                          {item.detections.filter((d) => d.reviewStatus === 'pending').length} pending AI detection(s)
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate(`/app/detection/${item.inspection.id}`)}
                        className="shrink-0 px-[10px] py-[5px] rounded border border-outline text-[12px] font-medium hover:bg-surface-soft"
                      >
                        Review AI
                      </button>
                    </div>
                  ))}
              </div>
            )}
          </div>

          {/* Ready for Assignment & Overdue */}
          <div className="lg:col-span-6 border border-outline bg-surface p-[18px] space-y-[12px]">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[17px] font-medium text-on-surface inline-flex items-center gap-[8px]">
                <Wrench className="w-[17px] h-[17px] text-primary" />
                Dispatch Queue &amp; Overdue ({readyForAssignmentItems.length + overdueItems.length})
              </h2>
              <button
                type="button"
                onClick={() => navigate('/app/repairs')}
                className="text-[13px] text-primary hover:underline"
              >
                Open Repairs
              </button>
            </div>
            {readyForAssignmentItems.length === 0 && overdueItems.length === 0 ? (
              <p className="text-[13px] text-on-surface-secondary">
                No unassigned repairs or overdue jobs at the moment.
              </p>
            ) : (
              <div className="divide-y divide-outline">
                {readyForAssignmentItems.slice(0, 4).map((item) => (
                  <div
                    key={item.inspection.id}
                    className="py-[9px] flex items-center justify-between gap-[10px]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-[6px]">
                        <SegmentTag>{item.inspection.code}</SegmentTag>
                        <StatusChip status={item.inspection.status} />
                      </div>
                      <div className="text-[12px] text-on-surface-secondary truncate mt-[2px]">
                        {item.road.code} · {item.priority?.band ?? 'Unscored'} priority
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate(`/app/repairs?assign=${item.inspection.id}`)}
                      className="shrink-0 px-[10px] py-[5px] rounded bg-primary text-on-primary text-[12px] font-medium hover:bg-primary-hover"
                    >
                      Assign crew
                    </button>
                  </div>
                ))}
                {overdueItems.slice(0, 3).map((item) => (
                  <div
                    key={`od-${item.inspection.id}`}
                    className="py-[9px] flex items-center justify-between gap-[10px]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-[6px]">
                        <SegmentTag>{item.inspection.code}</SegmentTag>
                        <StatusChip status={item.inspection.status} isOverdue />
                      </div>
                      <div className="text-[12px] text-on-surface-secondary truncate mt-[2px]">
                        {item.road.code} · Due {item.repairTask?.dueDate ?? '—'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate(`/app/inspections/${item.inspection.id}`)}
                      className="shrink-0 px-[10px] py-[5px] rounded border border-[#B42318]/40 text-[#B42318] text-[12px] font-medium hover:bg-[#FEF3F2]"
                    >
                      Inspect overdue
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Verification & Recurrence Alerts */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-[20px]">
          <div className="lg:col-span-6 border border-outline bg-surface p-[18px] space-y-[10px]">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[17px] font-medium text-on-surface inline-flex items-center gap-[8px]">
                <CheckSquare className="w-[17px] h-[17px] text-[#1E6B52]" />
                Awaiting Verification ({awaitingVerificationItems.length})
              </h2>
              <button
                type="button"
                onClick={() => navigate('/app/verification')}
                className="text-[13px] text-primary hover:underline"
              >
                Open Verification
              </button>
            </div>
            {awaitingVerificationItems.length === 0 ? (
              <p className="text-[13px] text-on-surface-secondary">No repairs awaiting verification.</p>
            ) : (
              <div className="divide-y divide-outline">
                {awaitingVerificationItems.slice(0, 4).map((v) => (
                  <button
                    key={v.inspection.id}
                    type="button"
                    onClick={() => navigate(`/app/verification/${v.inspection.id}`)}
                    className="w-full py-[8px] text-left flex items-center justify-between gap-[8px] hover:bg-surface-soft px-[4px]"
                  >
                    <span className="text-[13px] font-medium">
                      {v.inspection.code} · {v.road.code}
                    </span>
                    <StatusChip
                      status={v.inspection.status}
                      unableToConfirm={Boolean(v.inspection.unableToConfirmFlag)}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-6 border border-outline bg-surface p-[18px] space-y-[10px]">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[17px] font-medium text-on-surface inline-flex items-center gap-[8px]">
                <AlertTriangle className="w-[17px] h-[17px] text-[#B54708]" />
                Recurrence Alerts ({pendingRecurrenceFlags.length})
              </h2>
              <button
                type="button"
                onClick={() => navigate('/app/recurrence')}
                className="text-[13px] text-primary hover:underline"
              >
                Review Recurrence
              </button>
            </div>
            {pendingRecurrenceFlags.length === 0 ? (
              <p className="text-[13px] text-on-surface-secondary">No pending recurrence alerts.</p>
            ) : (
              <div className="divide-y divide-outline">
                {pendingRecurrenceFlags.slice(0, 4).map((flag) => (
                  <button
                    key={flag.id}
                    type="button"
                    onClick={() => navigate('/app/recurrence')}
                    className="w-full py-[8px] text-left flex items-center justify-between gap-[8px] hover:bg-surface-soft px-[4px]"
                  >
                    <span className="text-[13px] font-medium">
                      {flag.roadCode ?? flag.roadId} · {flag.distanceMeters} m from prior repair
                    </span>
                    <span className="font-mono text-[11px] uppercase text-[#B54708]">
                      Needs review
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  // ==================== 4. FIELD / CREW / VERIFIER WORKSPACE ====================
  const renderWorkerOverview = () => (
    <div className="space-y-[20px]">
      <LifecycleRibbon
        counts={counts}
        onSelectStatus={(status) =>
          navigate(
            status === 'OVERDUE'
              ? '/app/inspections?overdue=true'
              : `/app/inspections?status=${encodeURIComponent(status)}`
          )
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-[20px]">
        <div className="lg:col-span-4 border border-outline bg-surface p-[18px] space-y-[12px]">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-[17px] font-medium text-on-surface inline-flex items-center gap-[8px]">
              <ClipboardList className="w-[17px] h-[17px] text-primary" />
              Assigned Inspections
            </h2>
            <span className="font-mono text-[12px] tabular-nums text-on-surface-secondary">
              {assignments.length}
            </span>
          </div>
          {assignments.length === 0 ? (
            <p className="text-[13px] text-on-surface-secondary">
              No pending inspection assignments.
            </p>
          ) : (
            <div className="divide-y divide-outline">
              {assignments.map((asg) => {
                const road = roads.find((r) => r.id === asg.roadId);
                return (
                  <div key={asg.id} className="py-[10px] space-y-[6px]">
                    <div className="flex items-center justify-between">
                      <SegmentTag>{road?.code ?? asg.roadId}</SegmentTag>
                      {asg.dueDate && (
                        <span className="font-mono text-[11px] text-on-surface-secondary">
                          Due {asg.dueDate}
                        </span>
                      )}
                    </div>
                    <p className="text-[13px] text-on-surface">{asg.note || road?.name}</p>
                    <button
                      type="button"
                      onClick={() =>
                        navigate(`/app/inspections/new?roadId=${asg.roadId}&assignmentId=${asg.id}`)
                      }
                      className="text-[13px] font-medium text-primary hover:underline inline-flex items-center gap-[4px]"
                    >
                      Start inspection <ArrowRight className="w-[13px] h-[13px]" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-4 border border-outline bg-surface p-[18px] space-y-[12px]">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-[17px] font-medium text-on-surface inline-flex items-center gap-[8px]">
              <Wrench className="w-[17px] h-[17px] text-primary" />
              My Repair Jobs
            </h2>
            <button
              type="button"
              onClick={() => navigate('/app/repairs')}
              className="text-[13px] text-primary hover:underline"
            >
              Open all
            </button>
          </div>
          <div className="divide-y divide-outline">
            {myJobs.slice(0, 5).map((job) => (
              <button
                key={job.inspection.id}
                type="button"
                onClick={() => navigate(`/app/inspections/${job.inspection.id}`)}
                className="w-full py-[10px] text-left flex items-center justify-between gap-[8px] hover:bg-surface-soft px-[6px]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-[6px]">
                    <SegmentTag>{job.inspection.code}</SegmentTag>
                    <span className="text-[13px] font-medium truncate">{job.road.code}</span>
                  </div>
                  <div className="font-mono text-[11px] text-on-surface-secondary mt-[3px]">
                    Due {job.repairTask?.dueDate}
                  </div>
                </div>
                <StatusChip status={job.inspection.status} isOverdue={job.isOverdue} />
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-4 border border-outline bg-surface p-[18px] space-y-[12px]">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-[17px] font-medium text-on-surface inline-flex items-center gap-[8px]">
              <CheckSquare className="w-[17px] h-[17px] text-[#1E6B52]" />
              Verification Queue
            </h2>
            <button
              type="button"
              onClick={() => navigate('/app/verification')}
              className="text-[13px] text-primary hover:underline"
            >
              Review queue
            </button>
          </div>
          <div className="divide-y divide-outline">
            {awaitingVerificationItems.slice(0, 5).map((v) => (
              <button
                key={v.inspection.id}
                type="button"
                onClick={() => navigate(`/app/verification/${v.inspection.id}`)}
                className="w-full py-[10px] text-left flex items-center justify-between gap-[8px] hover:bg-surface-soft px-[6px]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-[6px]">
                    <SegmentTag>{v.inspection.code}</SegmentTag>
                    <span className="text-[13px] font-medium truncate">{v.road.code}</span>
                  </div>
                </div>
                <StatusChip
                  status={v.inspection.status}
                  unableToConfirm={Boolean(v.inspection.unableToConfirmFlag)}
                />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-[20px]">
      <PageHeader
        eyebrow={headerEyebrow}
        title={headerTitle}
        subtitle={roleMeta.purpose}
        actions={
          <>
            {role === 'owner' && (
              <button
                type="button"
                onClick={() => navigate('/app/settings')}
                className="inline-flex items-center gap-[6px] px-[12px] py-[8px] rounded border border-outline bg-surface text-[13px] font-medium hover:bg-surface-soft"
              >
                <Settings className="w-[15px] h-[15px]" />
                Settings
              </button>
            )}
            {hasPermission(role, 'inspection.create') && (
              <button
                type="button"
                onClick={() => navigate('/app/inspections/new')}
                className="inline-flex items-center gap-[8px] px-[14px] py-[9px] rounded bg-primary text-on-primary text-[14px] font-medium hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <Plus className="w-[16px] h-[16px]" />
                New inspection
              </button>
            )}
          </>
        }
      />

      {renderErrorBanner()}

      {loading
        ? renderSkeleton()
        : error
        ? null
        : role === 'owner'
        ? renderOwnerOverview()
        : role === 'admin'
        ? renderAdminOverview()
        : role === 'operations_manager'
        ? renderOpsManagerOverview()
        : renderWorkerOverview()}
    </div>
  );
};
