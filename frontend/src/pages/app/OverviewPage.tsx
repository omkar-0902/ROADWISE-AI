import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowRight, CheckSquare, ClipboardList, Plus, Wrench } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { hasPermission, isManagementRole, ROLE_META } from '../../auth/rbac';
import { LedgerStrip } from '../../components/app/LedgerStrip';
import { LifecycleRibbon, type LifecycleCounts } from '../../components/app/LifecycleRibbon';
import { PageHeader } from '../../components/app/PageHeader';
import { SegmentTag } from '../../components/app/SegmentTag';
import { SkeletonBlock } from '../../components/app/Skeleton';
import { StatusChip } from '../../components/app/StatusChip';
import { Timeline } from '../../components/app/Timeline';
import { dataRepository } from '../../services';
import type { InspectionEnriched } from '../../services/repository/DataRepository';
import type {
  ActivityEvent,
  InspectionAssignment,
  PriorityBand,
  RecurrenceFlag,
  Road,
} from '../../types/domain';

export const OverviewPage: React.FC = () => {
  const { session, requestContext } = useAuth();
  const navigate = useNavigate();
  const [items, setItems] = useState<InspectionEnriched[]>([]);
  const [recurrenceFlags, setRecurrenceFlags] = useState<RecurrenceFlag[]>([]);
  const [assignments, setAssignments] = useState<InspectionAssignment[]>([]);
  const [roads, setRoads] = useState<Road[]>([]);
  const [activity, setActivity] = useState<ActivityEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!requestContext || !session) return;
    setLoading(true);
    const canViewOrgActivity = hasPermission(session.user.role, 'activity.view_org');
    const canViewAssignments =
      hasPermission(session.user.role, 'inspection.create') ||
      hasPermission(session.user.role, 'inspection.assign');

    Promise.all([
      dataRepository.listInspections(requestContext, { pageSize: 200 }),
      dataRepository.listRecurrenceFlags(requestContext),
      canViewAssignments
        ? dataRepository.listInspectionAssignments(requestContext)
        : Promise.resolve([]),
      dataRepository.listRoads(requestContext),
      canViewOrgActivity ? dataRepository.listActivity(requestContext) : Promise.resolve([]),
    ])
      .then(([insRes, recFlags, asgs, roadList, act]) => {
        setItems(insRes.items);
        setRecurrenceFlags(recFlags);
        setAssignments(asgs.filter((a) => a.status === 'pending'));
        setRoads(roadList);
        setActivity(act.slice(0, 6));
      })
      .finally(() => setLoading(false));
  }, [requestContext, session]);

  if (!session) return null;

  const isAdmin = isManagementRole(session.user.role);

  const counts: LifecycleCounts = {
    New: items.filter((i) => i.inspection.status === 'New').length,
    'Under Review': items.filter((i) => i.inspection.status === 'Under Review').length,
    Assigned: items.filter((i) => i.inspection.status === 'Assigned').length,
    'In Progress': items.filter((i) => i.inspection.status === 'In Progress').length,
    'Awaiting Verification': items.filter(
      (i) => i.inspection.status === 'Awaiting Verification'
    ).length,
    Verified: items.filter((i) => i.inspection.status === 'Verified').length,
    'Needs Rework': items.filter((i) => i.inspection.status === 'Needs Rework').length,
    Reopened: items.filter((i) => i.inspection.status === 'Reopened').length,
    overdue: items.filter((i) => i.isOverdue).length,
  };

  const pendingRecurrence = recurrenceFlags.filter((f) => f.status === 'pending').length;
  const confirmedDetections = items.reduce(
    (acc, item) =>
      acc + item.detections.filter((d) => d.reviewStatus === 'confirmed').length,
    0
  );

  const priorityCounts: Record<PriorityBand, number> = {
    Critical: items.filter((i) => i.priority?.band === 'Critical').length,
    High: items.filter((i) => i.priority?.band === 'High').length,
    Medium: items.filter((i) => i.priority?.band === 'Medium').length,
    Low: items.filter((i) => i.priority?.band === 'Low').length,
  };

  const needsAttention = items
    .filter(
      (i) =>
        i.isOverdue ||
        i.inspection.status === 'New' ||
        i.inspection.status === 'Reopened'
    )
    .slice(0, 6);

  const myJobs = items
    .filter(
      (i) =>
        i.repairTask &&
        ['Assigned', 'In Progress', 'Needs Rework'].includes(i.inspection.status)
    )
    .sort((a, b) => Number(b.isOverdue) - Number(a.isOverdue));

  const verificationQueue = items.filter(
    (i) => i.inspection.status === 'Awaiting Verification'
  );

  return (
    <div className="space-y-[20px]">
      <PageHeader
        eyebrow={
          isAdmin
            ? `${ROLE_META[session.user.role].label} · Organisation Overview`
            : `${ROLE_META[session.user.role].label} · My Work`
        }
        title={isAdmin ? session.organisation.name : `My Work · ${session.user.name}`}
        subtitle={
          isAdmin
            ? 'Live maintenance lifecycle, priority distribution, overdue repairs, and pending recurrence flags.'
            : 'Assigned road inspections, active repair jobs, and verification queue items.'
        }
        actions={
          hasPermission(session.user.role, 'inspection.create') && (
            <button
              type="button"
              onClick={() => navigate('/app/inspections/new')}
              className="inline-flex items-center gap-[8px] px-[14px] py-[9px] rounded bg-primary text-on-primary text-[14px] font-medium hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <Plus className="w-[16px] h-[16px]" />
              New inspection
            </button>
          )
        }
      />

      {loading ? (
        <div className="space-y-[16px]">
          <SkeletonBlock className="h-[130px] w-full" />
          <SkeletonBlock className="h-[80px] w-full" />
          <SkeletonBlock className="h-[220px] w-full" />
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

          <LedgerStrip
            items={[
              {
                label: 'Inspections',
                value: items.length,
                onClick: () => navigate('/app/inspections'),
              },
              {
                label: 'Confirmed Detections',
                value: confirmedDetections,
                onClick: () => navigate('/app/detection'),
              },
              {
                label: 'Pending Reviews',
                value: counts.New + counts['Under Review'],
                onClick: () => navigate('/app/detection'),
              },
              {
                label: 'Active Repairs',
                value: counts.Assigned + counts['In Progress'] + counts['Needs Rework'],
                onClick: () => navigate('/app/repairs'),
              },
              {
                label: 'Overdue',
                value: counts.overdue,
                tone: counts.overdue > 0 ? 'critical' : 'default',
                onClick: () => navigate('/app/inspections?overdue=true'),
              },
              {
                label: 'Possible Recurrence',
                value: pendingRecurrence,
                tone: pendingRecurrence > 0 ? 'warning' : 'default',
                onClick: () => navigate('/app/recurrence'),
              },
            ]}
          />

          {isAdmin ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-[20px]">
              {/* Priority Breakdown */}
              <div className="lg:col-span-4 border border-outline bg-surface p-[18px] space-y-[14px]">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-[17px] font-medium text-on-surface">
                    Priority Breakdown
                  </h2>
                  <span className="font-mono text-[11px] text-on-surface-secondary">
                    Prototype aid
                  </span>
                </div>
                <div className="space-y-[10px]">
                  {(
                    [
                      { band: 'Critical' as const, color: 'bg-[#B42318]', text: 'text-[#B42318]' },
                      { band: 'High' as const, color: 'bg-[#B54708]', text: 'text-[#B54708]' },
                      { band: 'Medium' as const, color: 'bg-[#8A6A00]', text: 'text-[#8A6A00]' },
                      { band: 'Low' as const, color: 'bg-hairline-blue', text: 'text-on-surface-secondary' },
                    ] as const
                  ).map(({ band, color, text }) => {
                    const count = priorityCounts[band];
                    const pct = items.length ? Math.round((count / items.length) * 100) : 0;
                    return (
                      <button
                        key={band}
                        type="button"
                        onClick={() => navigate(`/app/inspections?priority=${band}`)}
                        className="w-full text-left group"
                      >
                        <div className="flex items-center justify-between text-[13px] mb-[4px]">
                          <span className={`font-medium ${text} group-hover:underline`}>{band}</span>
                          <span className="font-mono text-[12px] tabular-nums text-on-surface">
                            {count}
                          </span>
                        </div>
                        <div className="h-[6px] bg-surface-soft border border-outline/60">
                          <div className={`h-full ${color}`} style={{ width: `${pct}%` }} />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Needs Attention */}
              <div className="lg:col-span-5 border border-outline bg-surface p-[18px] space-y-[12px]">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-[17px] font-medium text-on-surface">
                    Needs Attention
                  </h2>
                  <button
                    type="button"
                    onClick={() => navigate('/app/inspections')}
                    className="text-[13px] text-primary hover:underline inline-flex items-center gap-[4px]"
                  >
                    View all <ArrowRight className="w-[13px] h-[13px]" />
                  </button>
                </div>
                <div className="divide-y divide-outline">
                  {needsAttention.map((item) => (
                    <button
                      key={item.inspection.id}
                      type="button"
                      onClick={() => navigate(`/app/inspections/${item.inspection.id}`)}
                      className="w-full py-[10px] text-left flex items-center justify-between gap-[10px] hover:bg-surface-soft px-[6px] rounded-tag"
                    >
                      <div className="min-w-0 space-y-[3px]">
                        <div className="flex items-center gap-[8px]">
                          <SegmentTag>{item.inspection.code}</SegmentTag>
                          <span className="text-[13px] font-medium text-on-surface truncate">
                            {item.road.code} · {item.road.name}
                          </span>
                        </div>
                        <p className="text-[12px] text-on-surface-secondary truncate">
                          {item.inspection.notes}
                        </p>
                      </div>
                      <StatusChip
                        status={item.inspection.status}
                        isOverdue={item.isOverdue}
                      />
                    </button>
                  ))}
                </div>
              </div>

              {/* Recent Activity */}
              <div className="lg:col-span-3 border border-outline bg-surface p-[18px] space-y-[12px]">
                <h2 className="font-display text-[17px] font-medium text-on-surface">
                  Recent Activity
                </h2>
                <Timeline events={activity} />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-[20px]">
              {/* Assigned Inspections */}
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
                    No pending inspection assignments. You can still submit newly noticed road
                    damage anytime.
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
                              navigate(
                                `/app/inspections/new?roadId=${asg.roadId}&assignmentId=${asg.id}`
                              )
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

              {/* My Active Repair Jobs */}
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
                          <span className="text-[13px] font-medium truncate">
                            {job.road.code}
                          </span>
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

              {/* Verification Queue Summary (Management only) */}
              {hasPermission(session.user.role, 'verification.view_queue') && (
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
                    {verificationQueue.slice(0, 5).map((v) => (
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
                          {v.inspection.unableToConfirmFlag && (
                            <div className="inline-flex items-center gap-[4px] text-[11px] text-[#B54708] mt-[3px]">
                              <AlertTriangle className="w-[11px] h-[11px]" />
                              Unable to confirm flagged
                            </div>
                          )}
                        </div>
                        <StatusChip
                          status={v.inspection.status}
                          unableToConfirm={Boolean(v.inspection.unableToConfirmFlag)}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
