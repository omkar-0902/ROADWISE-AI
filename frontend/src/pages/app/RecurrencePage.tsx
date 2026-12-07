import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, ExternalLink, GitCompare, MapPin, XCircle } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { hasPermission } from '../../auth/rbac';
import { ConfirmDialog } from '../../components/app/ConfirmDialog';
import { EmptyState } from '../../components/app/EmptyState';
import { PageHeader } from '../../components/app/PageHeader';
import { SegmentTag } from '../../components/app/SegmentTag';
import { SkeletonBlock } from '../../components/app/Skeleton';
import { StatusChip } from '../../components/app/StatusChip';
import { useToast } from '../../components/app/Toast';
import { appConfig, resolveMediaUrl } from '../../config/appConfig';
import { dataRepository } from '../../services';
import type { InspectionEnriched } from '../../services/repository/DataRepository';
import type { RecurrenceFlag, RecurrenceStatus } from '../../types/domain';

export const RecurrencePage: React.FC = () => {
  const { session, requestContext } = useAuth();
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const [flags, setFlags] = useState<RecurrenceFlag[]>([]);
  const [inspections, setInspections] = useState<Map<string, InspectionEnriched>>(new Map());
  const [selectedFlag, setSelectedFlag] = useState<RecurrenceFlag | null>(null);
  const [statusFilter, setStatusFilter] = useState<RecurrenceStatus | 'ALL'>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [decisionModal, setDecisionModal] = useState<'confirmed' | 'rejected' | null>(null);
  const [reason, setReason] = useState('');

  const load = useCallback(async () => {
    if (!requestContext) return;
    setLoading(true);
    setError(null);
    try {
      const [flagList, insRes] = await Promise.all([
        dataRepository.listRecurrenceFlags(requestContext),
        dataRepository.listInspections(requestContext, { pageSize: 200 }),
      ]);
      const map = new Map<string, InspectionEnriched>();
      for (const item of insRes.items) map.set(item.inspection.id, item);
      setFlags(flagList);
      setInspections(map);
      setSelectedFlag((prev) =>
        prev ? flagList.find((f) => f.id === prev.id) ?? flagList[0] ?? null : flagList[0] ?? null
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load recurrence flags.');
    } finally {
      setLoading(false);
    }
  }, [requestContext]);

  useEffect(() => {
    load();
  }, [load]);

  if (!session) return null;

  const canReview = hasPermission(session.user.role, 'recurrence.review');
  const visibleFlags =
    statusFilter === 'ALL' ? flags : flags.filter((f) => f.status === statusFilter);

  const newIns = selectedFlag ? inspections.get(selectedFlag.newInspectionId) : undefined;
  const priorIns = selectedFlag ? inspections.get(selectedFlag.priorInspectionId) : undefined;

  const handleDecision = async () => {
    if (!requestContext || !selectedFlag || !decisionModal) return;
    try {
      await dataRepository.reviewRecurrenceFlag(
        requestContext,
        selectedFlag.id,
        decisionModal,
        reason
      );
      pushToast(
        decisionModal === 'confirmed'
          ? 'Recurrence confirmed (+15 priority points applied).'
          : 'Recurrence match rejected and retained in history.',
        'success'
      );
      setDecisionModal(null);
      setReason('');
      load();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Action failed.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="space-y-[16px]">
        <SkeletonBlock className="h-[48px] w-[320px]" />
        <SkeletonBlock className="h-[420px] w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-[20px]">
      <PageHeader
        eyebrow="Recurrence Intelligence"
        title="Possible Recurrence Flags"
        subtitle={`Possible recurrence · matched by location (within ${appConfig.recurrenceRadiusMeters}m on same road) · needs human confirmation.`}
        actions={
          <select
            aria-label="Filter recurrence flags by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as RecurrenceStatus | 'ALL')}
            className="px-[10px] py-[7px] border border-outline rounded text-[13px] bg-surface"
          >
            <option value="ALL">All flags ({flags.length})</option>
            <option value="pending">Pending review</option>
            <option value="confirmed">Confirmed</option>
            <option value="rejected">Rejected</option>
          </select>
        }
      />

      {error && (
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
      )}

      {visibleFlags.length === 0 ? (
        <EmptyState
          title="No recurrence flags match this filter"
          description="New reports within 50 metres of a previously repaired location on the same road segment are flagged here."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-[20px]">
          {/* Left: Flag list */}
          <div className="lg:col-span-4 border border-outline bg-surface divide-y divide-outline self-start">
            {visibleFlags.map((flag) => {
              const n = inspections.get(flag.newInspectionId);
              const p = inspections.get(flag.priorInspectionId);
              const active = selectedFlag?.id === flag.id;
              return (
                <button
                  key={flag.id}
                  type="button"
                  onClick={() => setSelectedFlag(flag)}
                  className={`w-full text-left p-[14px] space-y-[6px] transition-colors ${
                    active ? 'bg-primary-tint/50' : 'hover:bg-surface-soft'
                  }`}
                >
                  <div className="flex items-center justify-between gap-[8px]">
                    <SegmentTag>{n?.inspection.code ?? flag.newInspectionId}</SegmentTag>
                    <span
                      className={`px-[7px] py-[2px] rounded-tag font-mono text-[11px] uppercase border ${
                        flag.status === 'confirmed'
                          ? 'border-[#B42318]/40 bg-[#FEF3F2] text-[#B42318]'
                          : flag.status === 'rejected'
                          ? 'border-outline bg-surface-soft text-on-surface-secondary'
                          : 'border-[#B54708]/40 bg-[#FFFAEB] text-[#B54708]'
                      }`}
                    >
                      {flag.status}
                    </span>
                  </div>
                  <div className="text-[13px] font-medium text-on-surface">
                    {n?.road.code} · {flag.distanceMeters} m from {p?.inspection.code}
                  </div>
                  <p className="text-[12px] text-on-surface-secondary">
                    Possible recurrence · matched by location · needs human confirmation
                  </p>
                </button>
              );
            })}
          </div>

          {/* Right: Detail & Comparison */}
          {selectedFlag && newIns && priorIns && (
            <div className="lg:col-span-8 space-y-[16px]">
              {/* Segment History RoadRibbon Timeline */}
              <div className="border border-outline bg-surface p-[18px] space-y-[12px]">
                <div className="flex flex-wrap items-center justify-between gap-[8px]">
                  <div>
                    <span className="font-mono text-[11px] uppercase text-on-surface-secondary">
                      Segment History · {newIns.road.code}
                    </span>
                    <h2 className="font-display text-[18px] font-medium text-on-surface">
                      {newIns.road.name}
                    </h2>
                  </div>
                  <span className="inline-flex items-center gap-[5px] px-[8px] py-[3px] rounded-tag border border-outline bg-surface-soft font-mono text-[12px]">
                    <MapPin className="w-[13px] h-[13px] text-primary" />
                    {selectedFlag.distanceMeters} m apart (radius {appConfig.recurrenceRadiusMeters} m)
                  </span>
                </div>

                {/* Horizontal RoadRibbon sequence */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-[10px] pt-[6px]">
                  <div className="border border-outline bg-surface-soft/50 p-[12px] space-y-[4px]">
                    <span className="font-mono text-[11px] text-on-surface-secondary">
                      01 · PRIOR INSPECTION
                    </span>
                    <div className="font-medium text-[14px]">{priorIns.inspection.code}</div>
                    <div className="font-mono text-[11px] text-on-surface-secondary">
                      {priorIns.inspection.inspectionDate}
                    </div>
                  </div>
                  <div className="border border-outline bg-surface-soft/50 p-[12px] space-y-[4px]">
                    <span className="font-mono text-[11px] text-on-surface-secondary">
                      02 · PRIOR REPAIR & VERIFY
                    </span>
                    <StatusChip status={priorIns.inspection.status} />
                    <div className="text-[12px] text-on-surface-secondary truncate">
                      {priorIns.crew?.name ?? 'Maintained'}
                    </div>
                  </div>
                  <div className="border border-primary/40 bg-primary-tint/35 p-[12px] space-y-[4px]">
                    <span className="font-mono text-[11px] text-primary">
                      03 · NEW REPORT
                    </span>
                    <div className="font-medium text-[14px]">{newIns.inspection.code}</div>
                    <div className="font-mono text-[11px] text-on-surface-secondary">
                      {newIns.inspection.inspectionDate}
                    </div>
                  </div>
                </div>
              </div>

              {/* Side-by-side image comparison */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px]">
                <div className="border border-outline bg-surface p-[12px] space-y-[8px]">
                  <div className="flex items-center justify-between">
                    <SegmentTag>{priorIns.inspection.code} · Prior</SegmentTag>
                    <button
                      type="button"
                      onClick={() => navigate(`/app/inspections/${priorIns.inspection.id}`)}
                      className="text-[12px] text-primary hover:underline inline-flex items-center gap-[4px]"
                    >
                      Open <ExternalLink className="w-[12px] h-[12px]" />
                    </button>
                  </div>
                  <div className="bg-asphalt-950 p-[4px]">
                    <img
                      src={resolveMediaUrl(priorIns.inspection.imageUrl)}
                      alt={`Prior report ${priorIns.inspection.code}`}
                      className="w-full h-[210px] object-cover rounded-none"
                    />
                  </div>
                  <p className="text-[12px] text-on-surface-secondary">
                    {priorIns.inspection.notes}
                  </p>
                </div>

                <div className="border border-outline bg-surface p-[12px] space-y-[8px]">
                  <div className="flex items-center justify-between">
                    <SegmentTag>{newIns.inspection.code} · New</SegmentTag>
                    <button
                      type="button"
                      onClick={() => navigate(`/app/inspections/${newIns.inspection.id}`)}
                      className="text-[12px] text-primary hover:underline inline-flex items-center gap-[4px]"
                    >
                      Open <ExternalLink className="w-[12px] h-[12px]" />
                    </button>
                  </div>
                  <div className="bg-asphalt-950 p-[4px]">
                    <img
                      src={resolveMediaUrl(newIns.inspection.imageUrl)}
                      alt={`New report ${newIns.inspection.code}`}
                      className="w-full h-[210px] object-cover rounded-none"
                    />
                  </div>
                  <p className="text-[12px] text-on-surface-secondary">
                    {newIns.inspection.notes}
                  </p>
                </div>
              </div>

              {/* Human Review Actions */}
              <div className="border border-outline bg-surface p-[16px] flex flex-wrap items-center justify-between gap-[12px]">
                <div className="flex items-center gap-[8px] text-[13px] text-on-surface-secondary">
                  <GitCompare className="w-[16px] h-[16px] text-primary shrink-0" />
                  <span>
                    {selectedFlag.status === 'pending'
                      ? 'Confirming adds +15 recurrence points to the new report priority score.'
                      : `Decision recorded (${selectedFlag.status}): ${selectedFlag.reason ?? ''}`}
                  </span>
                </div>

                {canReview && selectedFlag.status === 'pending' && (
                  <div className="flex items-center gap-[8px]">
                    <button
                      type="button"
                      onClick={() => {
                        setReason('Confirmed location-matched repeat damage.');
                        setDecisionModal('confirmed');
                      }}
                      className="inline-flex items-center gap-[6px] px-[12px] py-[8px] rounded bg-primary text-on-primary text-[13px] font-medium hover:bg-primary-hover"
                    >
                      <CheckCircle2 className="w-[15px] h-[15px]" />
                      Confirm Recurrence
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setReason('Separate defect; not recurring.');
                        setDecisionModal('rejected');
                      }}
                      className="inline-flex items-center gap-[6px] px-[12px] py-[8px] rounded border border-outline text-[13px] font-medium hover:bg-surface-soft"
                    >
                      <XCircle className="w-[15px] h-[15px]" />
                      Reject Match
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(decisionModal)}
        title={decisionModal === 'confirmed' ? 'Confirm Possible Recurrence' : 'Reject Recurrence Match'}
        description="Record a reason for this recurrence review decision."
        confirmLabel={decisionModal === 'confirmed' ? 'Confirm recurrence' : 'Reject match'}
        onConfirm={handleDecision}
        onCancel={() => setDecisionModal(null)}
      >
        <textarea
          rows={3}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="w-full px-[10px] py-[8px] border border-outline rounded text-[13px]"
        />
      </ConfirmDialog>
    </div>
  );
};
