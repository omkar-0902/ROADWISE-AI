import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckSquare, ExternalLink, RotateCcw, ScanSearch, Wrench } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { hasPermission } from '../../auth/rbac';
import { ConfirmDialog } from '../../components/app/ConfirmDialog';
import { EmptyState } from '../../components/app/EmptyState';
import { ImageViewer } from '../../components/app/ImageViewer';
import { PageHeader } from '../../components/app/PageHeader';
import { PriorityBar } from '../../components/app/PriorityBar';
import {
  ResponsibilityDisclaimer,
  RoadResponsibilityBadge,
} from '../../components/app/RoadResponsibilityBadge';
import { SkeletonBlock } from '../../components/app/Skeleton';
import { SampleMark, StatusChip } from '../../components/app/StatusChip';
import { Timeline } from '../../components/app/Timeline';
import { useToast } from '../../components/app/Toast';
import { dataRepository } from '../../services';
import type { InspectionEnriched } from '../../services/repository/DataRepository';
import type { ActivityEvent } from '../../types/domain';

export const InspectionDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { session, requestContext } = useAuth();
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const [data, setData] = useState<InspectionEnriched | null>(null);
  const [activity, setActivity] = useState<ActivityEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reopenOpen, setReopenOpen] = useState(false);
  const [reopenReason, setReopenReason] = useState('');

  const load = useCallback(async () => {
    if (!requestContext || !id) return;
    setLoading(true);
    setError(null);
    try {
      const [item, events] = await Promise.all([
        dataRepository.getInspection(requestContext, id),
        dataRepository.listActivity(requestContext, id),
      ]);
      setData(item);
      setActivity(events);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load inspection.');
    } finally {
      setLoading(false);
    }
  }, [requestContext, id]);

  useEffect(() => {
    load();
  }, [load]);

  if (!session) return null;

  if (loading) {
    return (
      <div className="space-y-[16px]">
        <SkeletonBlock className="h-[48px] w-[320px]" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-[20px]">
          <SkeletonBlock className="lg:col-span-7 h-[460px]" />
          <SkeletonBlock className="lg:col-span-5 h-[460px]" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <EmptyState
        variant="error"
        title="Inspection not found"
        description={error ?? 'This inspection does not exist in your organisation.'}
        action={
          <button
            type="button"
            onClick={() => navigate('/app/inspections')}
            className="px-[14px] py-[8px] rounded bg-primary text-on-primary text-[14px]"
          >
            Back to Inspections
          </button>
        }
      />
    );
  }

  const { inspection, road, submitter, priority, detections, repairTask, crew, verificationDecisions, recurrenceFlags } = data;
  const canStartReview = hasPermission(session.user.role, 'inspection.start_review');
  const canAssign = hasPermission(session.user.role, 'repair.assign');
  const canReopen = hasPermission(session.user.role, 'repair.reopen');
  const canVerify =
    hasPermission(session.user.role, 'verification.decide') &&
    inspection.submittedBy !== session.user.id;

  const handleStartReview = async () => {
    if (!requestContext) return;
    try {
      await dataRepository.startReview(requestContext, inspection.id);
      pushToast(`${inspection.code} moved to Under Review.`, 'success');
      load();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Action failed', 'error');
    }
  };

  const handleReopen = async () => {
    if (!requestContext || reopenReason.trim().length < 3) return;
    try {
      await dataRepository.reopenRepair(requestContext, inspection.id, reopenReason);
      pushToast(`${inspection.code} reopened for reassignment.`, 'success');
      setReopenOpen(false);
      setReopenReason('');
      load();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Action failed', 'error');
    }
  };

  return (
    <div className="space-y-[20px]">
      <div className="flex items-center gap-[8px]">
        <button
          type="button"
          onClick={() => navigate('/app/inspections')}
          className="inline-flex items-center gap-[6px] text-[13px] text-on-surface-secondary hover:text-on-surface"
        >
          <ArrowLeft className="w-[15px] h-[15px]" />
          Back to Inspections
        </button>
      </div>

      <PageHeader
        eyebrow={`${road.code} · ${road.name}`}
        title={inspection.code}
        subtitle={inspection.notes}
        actions={
          <>
            <button
              type="button"
              onClick={() => navigate(`/app/detection/${inspection.id}`)}
              className="inline-flex items-center gap-[6px] px-[12px] py-[8px] rounded border border-outline bg-surface text-[13px] font-medium hover:bg-surface-soft"
            >
              <ScanSearch className="w-[15px] h-[15px]" />
              Open in AI Detection
            </button>
            {canStartReview && inspection.status === 'New' && (
              <button
                type="button"
                onClick={handleStartReview}
                className="px-[14px] py-[8px] rounded bg-primary text-on-primary text-[14px] font-medium hover:bg-primary-hover"
              >
                Start review
              </button>
            )}
            {canAssign &&
              road.responsibilityType !== 'external' &&
              (inspection.status === 'Under Review' || inspection.status === 'Reopened') && (
                <button
                  type="button"
                  onClick={() => navigate(`/app/repairs?assign=${inspection.id}`)}
                  className="inline-flex items-center gap-[6px] px-[14px] py-[8px] rounded bg-primary text-on-primary text-[14px] font-medium hover:bg-primary-hover"
                >
                  <Wrench className="w-[15px] h-[15px]" />
                  Assign repair
                </button>
              )}
            {canReopen && inspection.status === 'Verified' && (
              <button
                type="button"
                onClick={() => setReopenOpen(true)}
                className="inline-flex items-center gap-[6px] px-[12px] py-[8px] rounded border border-[#B42318]/40 text-[#B42318] text-[13px] font-medium hover:bg-[#FEF3F2]"
              >
                <RotateCcw className="w-[14px] h-[14px]" />
                Reopen job
              </button>
            )}
            {canVerify && inspection.status === 'Awaiting Verification' && (
              <button
                type="button"
                onClick={() => navigate(`/app/verification/${inspection.id}`)}
                className="inline-flex items-center gap-[6px] px-[14px] py-[8px] rounded bg-primary text-on-primary text-[14px] font-medium hover:bg-primary-hover"
              >
                <CheckSquare className="w-[15px] h-[15px]" />
                Verify repair
              </button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-[20px]">
        {/* Left: Dark asphalt image canvas */}
        <div className="lg:col-span-7 space-y-[12px]">
          <ImageViewer
            imageUrl={inspection.imageUrl}
            alt={`Road inspection ${inspection.code} on ${road.name}`}
            detections={detections}
          />
          <div className="flex flex-wrap items-center justify-between gap-[8px] text-[12px] text-on-surface-secondary">
            <span>
              {detections.filter((d) => d.reviewStatus === 'confirmed').length} confirmed ·{' '}
              {detections.filter((d) => d.reviewStatus === 'pending').length} pending AI suggestion(s)
            </span>
            <button
              type="button"
              onClick={() => navigate(`/app/detection/${inspection.id}`)}
              className="text-primary hover:underline inline-flex items-center gap-[4px]"
            >
              Review boxes in AI Detection <ExternalLink className="w-[12px] h-[12px]" />
            </button>
          </div>
        </div>

        {/* Right: Inspector & Lifecycle Panel */}
        <div className="lg:col-span-5 space-y-[16px]">
          {/* Status & Metadata */}
          <div className="border border-outline bg-surface p-[16px] space-y-[12px]">
            <div className="flex flex-wrap items-center justify-between gap-[8px]">
              <StatusChip
                status={inspection.status}
                isOverdue={data.isOverdue}
                unableToConfirm={Boolean(inspection.unableToConfirmFlag)}
              />
              {inspection.isSample && <SampleMark />}
            </div>

            <dl className="grid grid-cols-2 gap-y-[8px] gap-x-[12px] text-[13px] pt-[8px] border-t border-outline">
              <div>
                <dt className="font-mono text-[11px] uppercase text-on-surface-secondary">
                  Location
                </dt>
                <dd className="font-mono text-[12px] text-on-surface mt-[2px]">
                  {inspection.latitude.toFixed(4)}, {inspection.longitude.toFixed(4)} (
                  {inspection.locationSource})
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[11px] uppercase text-on-surface-secondary">
                  Submitted
                </dt>
                <dd className="text-on-surface mt-[2px]">
                  {inspection.inspectionDate} · {submitter.name}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[11px] uppercase text-on-surface-secondary">
                  Reviewer Severity
                </dt>
                <dd className="font-medium text-on-surface mt-[2px]">
                  {inspection.severity ?? 'Not yet set'}{' '}
                  <span className="font-mono text-[11px] text-on-surface-secondary font-normal">
                    (Human-set)
                  </span>
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[11px] uppercase text-on-surface-secondary">
                  Chainage
                </dt>
                <dd className="font-mono text-[12px] text-on-surface mt-[2px]">
                  {inspection.chainage ?? '—'}
                </dd>
              </div>
            </dl>
          </div>

          {/* Road & Responsibility */}
          <div className="border border-outline bg-surface p-[16px] space-y-[10px]">
            <div className="flex items-center justify-between gap-[8px]">
              <span className="font-mono text-[11px] uppercase text-on-surface-secondary">
                Road Responsibility
              </span>
              <RoadResponsibilityBadge type={road.responsibilityType} />
            </div>
            {road.contractReference && (
              <div className="text-[12px] font-mono text-on-surface">
                Contract: {road.contractReference}
                {road.coverageEnd ? ` · Ends ${road.coverageEnd}` : ''}
              </div>
            )}
            <ResponsibilityDisclaimer />
          </div>

          {/* Priority Breakdown */}
          {priority && (
            <div className="border border-outline bg-surface p-[16px] space-y-[10px]">
              <div className="font-mono text-[11px] uppercase text-on-surface-secondary">
                Priority Assessment
              </div>
              <PriorityBar
                score={priority.score}
                band={priority.band}
                factors={priority.factors}
                showBreakdown
              />
            </div>
          )}

          {/* Linked Repair & Verification */}
          {(repairTask || recurrenceFlags.length > 0) && (
            <div className="border border-outline bg-surface p-[16px] space-y-[10px]">
              <div className="font-mono text-[11px] uppercase text-on-surface-secondary">
                Repair & Verification
              </div>
              {repairTask && (
                <div className="text-[13px] space-y-[4px]">
                  <div>
                    Assigned Crew: <span className="font-medium">{crew?.name ?? repairTask.crewId}</span>
                  </div>
                  <div className="font-mono text-[12px] text-on-surface-secondary">
                    Due {repairTask.dueDate}
                  </div>
                </div>
              )}
              {verificationDecisions.length > 0 && (
                <div className="pt-[8px] border-t border-outline space-y-[6px]">
                  <div className="text-[12px] font-medium text-on-surface">
                    Latest Verification: {verificationDecisions[0].outcome}
                  </div>
                  <p className="text-[12px] text-on-surface-secondary">
                    {verificationDecisions[0].reason}
                  </p>
                </div>
              )}
              {recurrenceFlags.length > 0 && (
                <div className="pt-[8px] border-t border-outline flex items-center justify-between">
                  <span className="text-[12px] text-[#B54708] font-medium">
                    Possible recurrence flag ({recurrenceFlags[0].distanceMeters}m)
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate('/app/recurrence')}
                    className="text-[12px] text-primary hover:underline"
                  >
                    Review flag
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Activity History */}
          <div className="border border-outline bg-surface p-[16px] space-y-[10px]">
            <div className="font-mono text-[11px] uppercase text-on-surface-secondary">
              Activity History
            </div>
            <Timeline events={activity} />
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={reopenOpen}
        title={`Reopen ${inspection.code}`}
        description="Reopening a verified job returns it to the Operations Manager / Admin queue for reassignment. Please record a reason."
        confirmLabel="Reopen job"
        destructive
        onConfirm={handleReopen}
        onCancel={() => setReopenOpen(false)}
      >
        <textarea
          rows={3}
          value={reopenReason}
          onChange={(e) => setReopenReason(e.target.value)}
          placeholder="Reason for reopening (minimum 3 characters)…"
          className="w-full px-[10px] py-[8px] border border-outline rounded text-[13px] focus:outline-none focus:border-primary"
        />
      </ConfirmDialog>
    </div>
  );
};
