import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CheckSquare,
  ClipboardList,
  Plus,
  RefreshCw,
  ScanSearch,
  Users,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { hasPermission, ROLE_META } from '../../auth/rbac';
import { EmptyState } from '../../components/app/EmptyState';
import { LedgerStrip } from '../../components/app/LedgerStrip';
import { LifecycleRibbon, type LifecycleCounts } from '../../components/app/LifecycleRibbon';
import { PageHeader } from '../../components/app/PageHeader';
import { PriorityBar } from '../../components/app/PriorityBar';
import { SegmentTag } from '../../components/app/SegmentTag';
import { SkeletonBlock } from '../../components/app/Skeleton';
import { StatusChip } from '../../components/app/StatusChip';
import { Timeline } from '../../components/app/Timeline';
import { dataRepository } from '../../services';
import type { InspectionEnriched } from '../../services/repository/DataRepository';
import type {
  ActivityEvent,
  AnalyticsSummary,
  Invitation,
  RecurrenceFlag,
  User,
} from '../../types/domain';

export const OverviewPage: React.FC = () => {
  const { session, requestContext } = useAuth();
  const navigate = useNavigate();

  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [items, setItems] = useState<InspectionEnriched[]>([]);
  const [repairs, setRepairs] = useState<InspectionEnriched[]>([]);
  const [recurrenceFlags, setRecurrenceFlags] = useState<RecurrenceFlag[]>([]);
  const [activity, setActivity] = useState<ActivityEvent[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!requestContext || !session) return;
    setLoading(true);
    setError(null);
    const isAdminOrOwner = session.user.role === 'owner' || session.user.role === 'admin';
    try {
      const [sumRes, insRes, repairRes, recRes, actRes, userRes, invRes] = await Promise.all([
        dataRepository.getAnalyticsSummary(requestContext),
        dataRepository.listInspections(requestContext, { pageSize: 200 }),
        dataRepository.listRepairs(requestContext),
        dataRepository.listRecurrenceFlags(requestContext),
        dataRepository.listActivity(requestContext),
        isAdminOrOwner ? dataRepository.listUsers(requestContext) : Promise.resolve([]),
        isAdminOrOwner ? dataRepository.listInvitations(requestContext) : Promise.resolve([]),
      ]);
      setSummary(sumRes);
      setItems(insRes.items);
      setRepairs(repairRes);
      setRecurrenceFlags(recRes);
      setActivity(actRes.slice(0, 8));
      setUsers(userRes);
      setInvitations(invRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load workspace overview.');
    } finally {
      setLoading(false);
    }
  }, [requestContext, session]);

  useEffect(() => {
    load();
  }, [load]);

  if (!session) return null;

  const isOwnerOrAdmin = session.user.role === 'owner' || session.user.role === 'admin';
  const isOpsManager = session.user.role === 'operations_manager';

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

  const pendingInvitations = invitations.filter((inv) => !inv.acceptedAt);
  const activeUsers = users.filter((u) => u.status === 'active');

  // Operations Manager queues
  const awaitingReview = items.filter((i) =>
    ['New', 'Under Review'].includes(i.inspection.status)
  );
  const aiPendingConfirmation = items.filter((i) =>
    i.detections.some((d) => d.reviewStatus === 'pending')
  );
  const criticalHighItems = items.filter(
    (i) => i.priority?.band === 'Critical' || i.priority?.band === 'High'
  );
  const assignmentQueue = repairs.filter(
    (i) =>
      (i.inspection.status === 'Under Review' || i.inspection.status === 'Reopened') &&
      i.road.responsibilityType !== 'external'
  );
  const activeOrOverdueRepairs = repairs.filter(
    (i) =>
      i.repairTask !== null &&
      (['Assigned', 'In Progress', 'Needs Rework'].includes(i.inspection.status) || i.isOverdue)
  );
  const pendingVerification = items.filter(
    (i) => i.inspection.status === 'Awaiting Verification'
  );
  const reworkRequests = items.filter((i) => i.inspection.status === 'Needs Rework');
  const pendingRecurrenceFlags = recurrenceFlags.filter((f) => f.status === 'pending');

  return (
    <div className="space-y-[20px]">
      <PageHeader
        eyebrow={`${ROLE_META[session.user.role].label} · ${
          isOpsManager ? 'Operations Workspace' : 'Organisation Overview'
        }`}
        title={isOpsManager ? `Operations Overview · ${session.organisation.name}` : session.organisation.name}
        subtitle={
          isOpsManager
            ? 'Inspections awaiting review, AI detections needing confirmation, repair dispatch, verification, and recurrence alerts.'
            : 'Organisation-wide maintenance KPIs, repair monitoring, team status, and audit activity.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-[8px]">
            <button
              type="button"
              onClick={load}
              className="inline-flex items-center gap-[6px] px-[12px] py-[8px] rounded border border-outline bg-surface text-[13px] font-medium hover:bg-surface-soft"
            >
              <RefreshCw className="w-[14px] h-[14px]" />
              Refresh
            </button>
            {hasPermission(session.user.role, 'inspection.create') && (
              <button
                type="button"
                onClick={() => navigate('/app/inspections/new')}
                className="inline-flex items-center gap-[8px] px-[14px] py-[9px] rounded bg-primary text-on-primary text-[14px] font-medium hover:bg-primary-hover"
              >
                <Plus className="w-[16px] h-[16px]" />
                New inspection
              </button>
            )}
          </div>
        }
      />

      {error && (
        <div
          role="alert"
          className="border border-[#B42318]/40 bg-[#FEF3F2] text-[#B42318] px-[16px] py-[12px] rounded flex items-center justify-between gap-[12px]"
        >
          <span className="text-[13px]">{error}</span>
          <button
            type="button"
            onClick={load}
            className="px-[10px] py-[5px] border border-[#B42318]/40 rounded text-[12px] font-medium hover:bg-surface"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-[16px]">
          <SkeletonBlock className="h-[110px] w-full" />
          <SkeletonBlock className="h-[84px] w-full" />
          <SkeletonBlock className="h-[240px] w-full" />
        </div>
      ) : (
        <>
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

          {isOwnerOrAdmin ? (
            <>
              <LedgerStrip
                items={[
                  {
                    label: 'Total Inspections',
                    value: summary?.totalInspections ?? items.length,
                    onClick: () => navigate('/app/inspections'),
                  },
                  {
                    label: 'Critical / High',
                    value: summary?.highOrCriticalCount ?? criticalHighItems.length,
                    tone: (summary?.highOrCriticalCount ?? criticalHighItems.length) > 0 ? 'warning' : 'default',
                    onClick: () => navigate('/app/inspections?priority=Critical'),
                  },
                  {
                    label: 'Active Repairs',
                    value: summary?.pendingRepairsCount ?? activeOrOverdueRepairs.length,
                    onClick: () => navigate('/app/repairs'),
                  },
                  {
                    label: 'Pending Verification',
                    value: summary?.awaitingVerificationCount ?? pendingVerification.length,
                    onClick: () => navigate('/app/verification'),
                  },
                  {
                    label: 'Verified',
                    value: summary?.verifiedCount ?? counts.Verified,
                    onClick: () => navigate('/app/inspections?status=Verified'),
                  },
                  {
                    label: 'Overdue Repairs',
                    value: summary?.overdueRepairsCount ?? counts.overdue,
                    tone: (summary?.overdueRepairsCount ?? counts.overdue) > 0 ? 'critical' : 'default',
                    onClick: () => navigate('/app/inspections?overdue=true'),
                  },
                ]}
              />

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-[20px]">
                {/* Repair Monitoring */}
                <div className="lg:col-span-5 border border-outline bg-surface p-[18px] space-y-[12px]">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-[17px] font-medium text-on-surface inline-flex items-center gap-[8px]">
                      <Wrench className="w-[17px] h-[17px] text-primary" />
                      Repair Monitoring ({activeOrOverdueRepairs.length})
                    </h2>
                    <button
                      type="button"
                      onClick={() => navigate('/app/repairs')}
                      className="text-[13px] text-primary hover:underline inline-flex items-center gap-[4px]"
                    >
                      Repairs <ArrowRight className="w-[13px] h-[13px]" />
                    </button>
                  </div>
                  {activeOrOverdueRepairs.length === 0 ? (
                    <EmptyState
                      title="No active repairs"
                      description="Assigned, in-progress, and overdue repair tasks will appear here."
                    />
                  ) : (
                    <div className="divide-y divide-outline">
                      {activeOrOverdueRepairs.slice(0, 6).map((item) => (
                        <button
                          key={item.inspection.id}
                          type="button"
                          onClick={() => navigate(`/app/inspections/${item.inspection.id}`)}
                          className="w-full py-[10px] px-[6px] text-left flex items-center justify-between gap-[10px] hover:bg-surface-soft rounded-tag"
                        >
                          <div className="min-w-0 space-y-[2px]">
                            <div className="flex items-center gap-[8px]">
                              <SegmentTag>{item.inspection.code}</SegmentTag>
                              <span className="text-[13px] font-medium text-on-surface truncate">
                                {item.road.code} · {item.crew?.name ?? 'Crew'}
                              </span>
                            </div>
                            <div className="font-mono text-[11px] text-on-surface-secondary">
                              Due {item.repairTask?.dueDate ?? '—'}
                            </div>
                          </div>
                          <StatusChip status={item.inspection.status} isOverdue={item.isOverdue} />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Team & Pending Invitations */}
                <div className="lg:col-span-4 border border-outline bg-surface p-[18px] space-y-[12px]">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-[17px] font-medium text-on-surface inline-flex items-center gap-[8px]">
                      <Users className="w-[17px] h-[17px] text-primary" />
                      Team & Invitations
                    </h2>
                    <button
                      type="button"
                      onClick={() => navigate('/app/team')}
                      className="text-[13px] text-primary hover:underline inline-flex items-center gap-[4px]"
                    >
                      Manage <ArrowRight className="w-[13px] h-[13px]" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-[10px]">
                    <div className="border border-outline p-[10px] bg-surface-soft">
                      <div className="font-mono text-[11px] uppercase text-on-surface-secondary">
                        Active Members
                      </div>
                      <div className="font-display text-[22px] font-medium mt-[2px]">
                        {activeUsers.length}
                      </div>
                    </div>
                    <div className="border border-outline p-[10px] bg-surface-soft">
                      <div className="font-mono text-[11px] uppercase text-on-surface-secondary">
                        Pending Invites
                      </div>
                      <div className="font-display text-[22px] font-medium mt-[2px]">
                        {pendingInvitations.length}
                      </div>
                    </div>
                  </div>
                  {pendingInvitations.length === 0 ? (
                    <p className="text-[13px] text-on-surface-secondary">
                      No pending invitations. Invite members from Team and Crews.
                    </p>
                  ) : (
                    <div className="divide-y divide-outline">
                      {pendingInvitations.slice(0, 4).map((inv) => (
                        <div key={inv.id} className="py-[8px] flex items-center justify-between text-[13px]">
                          <span className="truncate font-medium">{inv.email}</span>
                          <span className="font-mono text-[11px] text-on-surface-secondary">
                            {ROLE_META[inv.role]?.label ?? inv.role}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Organisation Activity */}
                <div className="lg:col-span-3 border border-outline bg-surface p-[18px] space-y-[12px]">
                  <h2 className="font-display text-[17px] font-medium text-on-surface">
                    Organisation Activity
                  </h2>
                  {activity.length === 0 ? (
                    <p className="text-[13px] text-on-surface-secondary">No activity recorded yet.</p>
                  ) : (
                    <Timeline events={activity} />
                  )}
                </div>
              </div>
            </>
          ) : (
            /* Operations Manager Overview */
            <>
              <LedgerStrip
                items={[
                  {
                    label: 'Awaiting Review',
                    value: awaitingReview.length,
                    onClick: () => navigate('/app/inspections?status=New'),
                  },
                  {
                    label: 'AI Needs Confirmation',
                    value: aiPendingConfirmation.length,
                    tone: aiPendingConfirmation.length > 0 ? 'warning' : 'default',
                    onClick: () => navigate('/app/detection'),
                  },
                  {
                    label: 'Critical / High',
                    value: criticalHighItems.length,
                    tone: criticalHighItems.length > 0 ? 'warning' : 'default',
                    onClick: () => navigate('/app/inspections?priority=Critical'),
                  },
                  {
                    label: 'Ready to Assign',
                    value: assignmentQueue.length,
                    onClick: () => navigate('/app/repairs'),
                  },
                  {
                    label: 'Pending Verification',
                    value: pendingVerification.length,
                    onClick: () => navigate('/app/verification'),
                  },
                  {
                    label: 'Recurrence Alerts',
                    value: pendingRecurrenceFlags.length,
                    tone: pendingRecurrenceFlags.length > 0 ? 'warning' : 'default',
                    onClick: () => navigate('/app/recurrence'),
                  },
                ]}
              />

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-[20px]">
                {/* Awaiting Review & AI Confirmation */}
                <div className="lg:col-span-4 border border-outline bg-surface p-[18px] space-y-[12px]">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-[17px] font-medium text-on-surface inline-flex items-center gap-[8px]">
                      <ScanSearch className="w-[17px] h-[17px] text-primary" />
                      Review & AI Confirmation ({awaitingReview.length + aiPendingConfirmation.length > 0 ? awaitingReview.length : 0})
                    </h2>
                    <button
                      type="button"
                      onClick={() => navigate('/app/detection')}
                      className="text-[13px] text-primary hover:underline"
                    >
                      Open AI
                    </button>
                  </div>
                  {awaitingReview.length === 0 && aiPendingConfirmation.length === 0 ? (
                    <EmptyState
                      title="All inspections reviewed"
                      description="New submissions and pending AI suggestions will queue here."
                    />
                  ) : (
                    <div className="divide-y divide-outline">
                      {(awaitingReview.length > 0 ? awaitingReview : aiPendingConfirmation)
                        .slice(0, 6)
                        .map((item) => {
                          const pendingAi = item.detections.filter(
                            (d) => d.reviewStatus === 'pending'
                          ).length;
                          return (
                            <button
                              key={item.inspection.id}
                              type="button"
                              onClick={() => navigate(`/app/detection/${item.inspection.id}`)}
                              className="w-full py-[9px] px-[6px] text-left flex items-center justify-between gap-[8px] hover:bg-surface-soft"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-[6px]">
                                  <SegmentTag>{item.inspection.code}</SegmentTag>
                                  <span className="text-[13px] font-medium truncate">
                                    {item.road.code}
                                  </span>
                                </div>
                                <div className="font-mono text-[11px] text-on-surface-secondary mt-[2px]">
                                  {pendingAi} pending AI suggestion(s)
                                </div>
                              </div>
                              <StatusChip status={item.inspection.status} />
                            </button>
                          );
                        })}
                    </div>
                  )}
                </div>

                {/* Repair Dispatch, Overdue & Rework */}
                <div className="lg:col-span-4 border border-outline bg-surface p-[18px] space-y-[12px]">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-[17px] font-medium text-on-surface inline-flex items-center gap-[8px]">
                      <Wrench className="w-[17px] h-[17px] text-primary" />
                      Assignment & Active Repairs
                    </h2>
                    <button
                      type="button"
                      onClick={() => navigate('/app/repairs')}
                      className="text-[13px] text-primary hover:underline"
                    >
                      Open repairs
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-[8px] text-center">
                    <div className="border border-outline p-[8px] bg-surface-soft">
                      <div className="font-mono text-[10px] uppercase text-on-surface-secondary">
                        To Assign
                      </div>
                      <div className="font-display text-[18px] font-medium">
                        {assignmentQueue.length}
                      </div>
                    </div>
                    <div className="border border-outline p-[8px] bg-surface-soft">
                      <div className="font-mono text-[10px] uppercase text-on-surface-secondary">
                        Overdue
                      </div>
                      <div className="font-display text-[18px] font-medium text-[#B42318]">
                        {counts.overdue}
                      </div>
                    </div>
                    <div className="border border-outline p-[8px] bg-surface-soft">
                      <div className="font-mono text-[10px] uppercase text-on-surface-secondary">
                        Rework
                      </div>
                      <div className="font-display text-[18px] font-medium text-[#B54708]">
                        {reworkRequests.length}
                      </div>
                    </div>
                  </div>

                  {assignmentQueue.length === 0 && activeOrOverdueRepairs.length === 0 ? (
                    <EmptyState
                      title="No pending dispatch or active jobs"
                      description="Eligible Under Review repairs and active crew jobs appear here."
                    />
                  ) : (
                    <div className="divide-y divide-outline">
                      {[...assignmentQueue, ...activeOrOverdueRepairs]
                        .slice(0, 5)
                        .map((item) => (
                          <button
                            key={item.inspection.id}
                            type="button"
                            onClick={() =>
                              navigate(
                                assignmentQueue.includes(item)
                                  ? `/app/repairs?assign=${item.inspection.id}`
                                  : `/app/inspections/${item.inspection.id}`
                              )
                            }
                            className="w-full py-[9px] px-[6px] text-left flex items-center justify-between gap-[8px] hover:bg-surface-soft"
                          >
                            <div className="min-w-0">
                              <SegmentTag>{item.inspection.code}</SegmentTag>
                              {item.priority && (
                                <div className="mt-[4px]">
                                  <PriorityBar
                                    score={item.priority.score}
                                    band={item.priority.band}
                                    compact
                                  />
                                </div>
                              )}
                            </div>
                            <StatusChip
                              status={item.inspection.status}
                              isOverdue={item.isOverdue}
                            />
                          </button>
                        ))}
                    </div>
                  )}
                </div>

                {/* Pending Verification & Recurrence Alerts */}
                <div className="lg:col-span-4 border border-outline bg-surface p-[18px] space-y-[14px]">
                  <div className="space-y-[8px]">
                    <div className="flex items-center justify-between">
                      <h2 className="font-display text-[16px] font-medium text-on-surface inline-flex items-center gap-[8px]">
                        <CheckSquare className="w-[16px] h-[16px] text-[#1E6B52]" />
                        Pending Verification ({pendingVerification.length})
                      </h2>
                      <button
                        type="button"
                        onClick={() => navigate('/app/verification')}
                        className="text-[12px] text-primary hover:underline"
                      >
                        Verify
                      </button>
                    </div>
                    {pendingVerification.length === 0 ? (
                      <p className="text-[12px] text-on-surface-secondary">
                        No repairs waiting for verification.
                      </p>
                    ) : (
                      <div className="divide-y divide-outline">
                        {pendingVerification.slice(0, 3).map((v) => (
                          <button
                            key={v.inspection.id}
                            type="button"
                            onClick={() => navigate(`/app/verification/${v.inspection.id}`)}
                            className="w-full py-[8px] px-[4px] text-left flex items-center justify-between gap-[8px] hover:bg-surface-soft"
                          >
                            <span className="font-mono text-[12px] font-medium">
                              {v.inspection.code} · {v.road.code}
                            </span>
                            <CheckCircle2 className="w-[14px] h-[14px] text-[#1E6B52]" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="border-t border-outline pt-[12px] space-y-[8px]">
                    <div className="flex items-center justify-between">
                      <h2 className="font-display text-[16px] font-medium text-on-surface inline-flex items-center gap-[8px]">
                        <AlertTriangle className="w-[16px] h-[16px] text-[#B54708]" />
                        Recurrence Alerts ({pendingRecurrenceFlags.length})
                      </h2>
                      <button
                        type="button"
                        onClick={() => navigate('/app/recurrence')}
                        className="text-[12px] text-primary hover:underline"
                      >
                        Review
                      </button>
                    </div>
                    {pendingRecurrenceFlags.length === 0 ? (
                      <p className="text-[12px] text-on-surface-secondary">
                        No unreviewed recurrence matches.
                      </p>
                    ) : (
                      <div className="divide-y divide-outline">
                        {pendingRecurrenceFlags.slice(0, 3).map((flag) => (
                          <button
                            key={flag.id}
                            type="button"
                            onClick={() => navigate('/app/recurrence')}
                            className="w-full py-[8px] px-[4px] text-left flex items-center justify-between gap-[8px] hover:bg-surface-soft text-[12px]"
                          >
                            <span className="truncate font-medium">
                              {flag.newInspectionCode ?? flag.newInspectionId} near{' '}
                              {flag.priorInspectionCode ?? flag.priorInspectionId}
                            </span>
                            <span className="font-mono text-on-surface-secondary shrink-0">
                              {Math.round(flag.distanceMeters)} m
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="border-t border-outline pt-[12px] space-y-[8px]">
                    <div className="font-mono text-[11px] uppercase text-on-surface-secondary flex items-center gap-[6px]">
                      <ClipboardList className="w-[13px] h-[13px]" />
                      Recent Activity
                    </div>
                    <Timeline events={activity.slice(0, 4)} />
                  </div>
                </div>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
};
