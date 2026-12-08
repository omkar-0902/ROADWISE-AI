import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, HelpCircle, RotateCcw } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { hasPermission } from '../../auth/rbac';
import { BeforeAfterSlider } from '../../components/app/BeforeAfterSlider';
import { ConfirmDialog } from '../../components/app/ConfirmDialog';
import { EmptyState } from '../../components/app/EmptyState';
import { PageHeader } from '../../components/app/PageHeader';
import { SegmentTag } from '../../components/app/SegmentTag';
import { SkeletonBlock } from '../../components/app/Skeleton';
import { StatusChip } from '../../components/app/StatusChip';
import { useToast } from '../../components/app/Toast';
import { resolveMediaUrl } from '../../config/appConfig';
import { dataRepository } from '../../services';
import type { InspectionEnriched } from '../../services/repository/DataRepository';
import type { VerificationOutcome } from '../../types/domain';

type VerificationTab = 'Awaiting Verification' | 'Verified' | 'Needs Rework' | 'All';

const VERIFICATION_TABS: readonly VerificationTab[] = [
  'Awaiting Verification',
  'Verified',
  'Needs Rework',
  'All',
];

export const VerificationPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { session, requestContext } = useAuth();
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const [queue, setQueue] = useState<InspectionEnriched[]>([]);
  const [activeTab, setActiveTab] = useState<VerificationTab>('All');
  const [selectedId, setSelectedId] = useState<string | null>(id ?? null);
  const [afterIdx, setAfterIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [outcome, setOutcome] = useState<VerificationOutcome>('Verified');
  const [reason, setReason] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);

  const load = useCallback(async () => {
    if (!requestContext) return;
    setLoading(true);
    setError(null);
    try {
      const q = await dataRepository.listVerificationQueue(requestContext);
      const withEvidence = q.filter(
        (item) => (item.evidence?.afterImageUrls?.length ?? 0) > 0
      );
      setQueue(withEvidence);
      setSelectedId((prev) => {
        if (id && withEvidence.some((item) => item.inspection.id === id)) return id;
        if (prev && withEvidence.some((item) => item.inspection.id === prev)) return prev;
        return withEvidence[0]?.inspection.id ?? null;
      });
      setAfterIdx(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load verification evidence.');
    } finally {
      setLoading(false);
    }
  }, [requestContext, id]);

  useEffect(() => {
    load();
  }, [load]);

  const tabCounts = useMemo(
    () => ({
      'Awaiting Verification': queue.filter((i) => i.inspection.status === 'Awaiting Verification')
        .length,
      Verified: queue.filter((i) => i.inspection.status === 'Verified').length,
      'Needs Rework': queue.filter((i) => i.inspection.status === 'Needs Rework').length,
      All: queue.length,
    }),
    [queue]
  );

  const filteredQueue = useMemo(
    () =>
      activeTab === 'All'
        ? queue
        : queue.filter((item) => item.inspection.status === activeTab),
    [queue, activeTab]
  );

  const selected = useMemo(
    () =>
      filteredQueue.find((item) => item.inspection.id === selectedId) ??
      filteredQueue[0] ??
      null,
    [filteredQueue, selectedId]
  );

  if (!session) return null;

  const canDecide = hasPermission(session.user.role, 'verification.decide');

  const handleSelectItem = (inspectionId: string) => {
    setSelectedId(inspectionId);
    setAfterIdx(0);
    if (id !== inspectionId) {
      navigate(`/app/verification/${inspectionId}`, { replace: true });
    }
  };

  const handleTabChange = (tab: VerificationTab) => {
    setActiveTab(tab);
    setAfterIdx(0);
    const nextList =
      tab === 'All' ? queue : queue.filter((item) => item.inspection.status === tab);
    if (nextList.length > 0 && !nextList.some((item) => item.inspection.id === selectedId)) {
      setSelectedId(nextList[0].inspection.id);
    }
  };

  const handleConfirmDecision = async () => {
    if (!requestContext || !selected) return;
    try {
      await dataRepository.recordVerificationDecision(requestContext, selected.inspection.id, {
        outcome,
        reason,
      });
      pushToast(`Recorded "${outcome}" on ${selected.inspection.code}.`, 'success');
      setConfirmOpen(false);
      setReason('');
      load();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Decision failed.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="space-y-[16px]">
        <SkeletonBlock className="h-[48px] w-[320px]" />
        <SkeletonBlock className="h-[480px] w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-[16px]">
        <PageHeader
          eyebrow={canDecide ? 'Repair Verification' : 'Verification Oversight (Read-Only)'}
          title="Verification Queue"
          subtitle="Image comparison does not prove a repair. Human review is the final decision."
        />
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
      </div>
    );
  }

  if (queue.length === 0) {
    return (
      <div className="space-y-[16px]">
        <PageHeader
          eyebrow={canDecide ? 'Repair Verification' : 'Verification Oversight (Read-Only)'}
          title="Verification Queue"
          subtitle="Image comparison does not prove a repair. Human review is the final decision."
        />
        <EmptyState
          variant="verification"
          title="No repairs with evidence yet"
          description="Submitted repairs with after-repair photos will appear here for comparison and decision."
        />
      </div>
    );
  }

  const afterImages = selected?.evidence?.afterImageUrls ?? [];
  const activeAfter = afterImages[afterIdx] ?? afterImages[0] ?? '';

  return (
    <div className="space-y-[16px]">
      <PageHeader
        eyebrow={canDecide ? 'Verification Queue' : 'Verification Oversight (Read-Only)'}
        title={selected ? `${selected.inspection.code} · ${selected.road.code}` : 'Verification Queue'}
        subtitle="Image comparison does not prove a repair. Your review is the final decision."
      />

      {/* Status Filter Tabs */}
      <div className="flex flex-wrap items-center gap-[8px] border-b border-outline pb-[10px]" role="tablist" aria-label="Verification status tabs">
        {VERIFICATION_TABS.map((tab) => {
          const active = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleTabChange(tab)}
              className={`px-[12px] py-[6px] rounded text-[13px] font-medium border transition-colors ${
                active
                  ? 'border-primary bg-primary-tint text-primary'
                  : 'border-outline bg-surface text-on-surface-secondary hover:bg-surface-soft hover:text-on-surface'
              }`}
            >
              {tab} ({tabCounts[tab]})
            </button>
          );
        })}
      </div>

      {!selected ? (
        <EmptyState
          variant="verification"
          title={`No repairs in "${activeTab}"`}
          description="Select another tab to inspect other repairs with uploaded evidence."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-[20px]">
          {/* Left: Repairs with Evidence List */}
          <div className="lg:col-span-3 border border-outline bg-surface divide-y divide-outline self-start max-h-[620px] overflow-y-auto">
            <div className="px-[12px] py-[9px] bg-surface-soft font-mono text-[11px] uppercase tracking-[0.06em] text-on-surface-secondary">
              Repairs with Evidence ({filteredQueue.length})
            </div>
            {filteredQueue.map((item) => {
              const isSelected = item.inspection.id === selected.inspection.id;
              const photoCount = item.evidence?.afterImageUrls.length ?? 0;
              return (
                <button
                  key={item.inspection.id}
                  type="button"
                  onClick={() => handleSelectItem(item.inspection.id)}
                  className={`w-full text-left p-[12px] space-y-[5px] transition-colors ${
                    isSelected ? 'bg-primary-tint/50' : 'hover:bg-surface-soft'
                  }`}
                >
                  <div className="flex items-center justify-between gap-[6px]">
                    <SegmentTag>{item.inspection.code}</SegmentTag>
                    <StatusChip
                      status={item.inspection.status}
                      unableToConfirm={Boolean(item.inspection.unableToConfirmFlag)}
                    />
                  </div>
                  <div className="text-[13px] font-medium text-on-surface">
                    {item.road.code} · {item.road.name}
                  </div>
                  <div className="font-mono text-[11px] text-on-surface-secondary">
                    {photoCount} after photo{photoCount === 1 ? '' : 's'}
                    {item.crew ? ` · ${item.crew.name}` : ''}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Center: Before / After Slider + Multiple After Photos */}
          <div className="lg:col-span-5 space-y-[10px]">
            {activeAfter ? (
              <BeforeAfterSlider
                beforeUrl={selected.evidence?.beforeImageUrl ?? selected.inspection.imageUrl}
                afterUrl={activeAfter}
              />
            ) : (
              <EmptyState
                variant="verification"
                title="No after-repair photo uploaded"
                description="Waiting for crew to upload after-repair evidence."
              />
            )}

            {afterImages.length > 1 && (
              <div className="space-y-[6px]">
                <div className="font-mono text-[11px] uppercase text-on-surface-secondary">
                  After-repair photos ({afterImages.length} — select to compare):
                </div>
                <div className="flex flex-wrap items-center gap-[8px]">
                  {afterImages.map((url, idx) => (
                    <button
                      key={`${selected.inspection.id}-${idx}`}
                      type="button"
                      onClick={() => setAfterIdx(idx)}
                      className={`border p-[2px] ${
                        idx === afterIdx ? 'border-primary ring-2 ring-primary/30' : 'border-outline'
                      }`}
                    >
                      <img
                        src={resolveMediaUrl(url)}
                        alt={`After ${idx + 1}`}
                        className="w-[68px] h-[46px] object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right: Evidence Metadata & Decision Panel */}
          <div className="lg:col-span-4 space-y-[14px]">
          <div className="border border-outline bg-surface p-[16px] space-y-[10px]">
            <div className="flex items-center justify-between gap-[8px]">
              <SegmentTag>{selected.inspection.code}</SegmentTag>
              <StatusChip
                status={selected.inspection.status}
                unableToConfirm={Boolean(selected.inspection.unableToConfirmFlag)}
              />
            </div>
            <div className="text-[13px] text-on-surface">
              <strong>Crew notes:</strong> {selected.evidence?.notes ?? selected.repairTask?.notes}
            </div>
            <div className="font-mono text-[11px] text-on-surface-secondary">
              {selected.road.code} · {selected.inspection.latitude.toFixed(4)},{' '}
              {selected.inspection.longitude.toFixed(4)}
            </div>
          </div>

          {/* Decision Panel */}
          {canDecide && selected.inspection.status === 'Awaiting Verification' ? (
            <div className="border border-outline bg-surface p-[16px] space-y-[12px]">
              <h2 className="font-display text-[17px] font-medium text-on-surface">
                Record Verification Decision
              </h2>

              <div className="space-y-[6px]" role="radiogroup" aria-label="Verification outcome">
                {(
                  [
                    {
                      value: 'Verified' as const,
                      desc: 'Repair meets requirements and evidence is clear.',
                      Icon: CheckCircle2,
                    },
                    {
                      value: 'Needs Rework' as const,
                      desc: 'Returns job to crew for corrective work.',
                      Icon: RotateCcw,
                    },
                    {
                      value: 'Unable to Confirm' as const,
                      desc: 'Stays in Awaiting Verification; requests clearer evidence.',
                      Icon: HelpCircle,
                    },
                  ] as const
                ).map(({ value, desc, Icon }) => {
                  const active = outcome === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setOutcome(value)}
                      className={`w-full text-left p-[10px] border rounded transition-colors ${
                        active
                          ? 'border-primary bg-primary-tint/50'
                          : 'border-outline hover:bg-surface-soft'
                      }`}
                    >
                      <div className="flex items-center gap-[8px] text-[14px] font-medium text-on-surface">
                        <Icon className="w-[15px] h-[15px] text-primary" />
                        {value}
                      </div>
                      <p className="text-[12px] text-on-surface-secondary mt-[2px]">{desc}</p>
                    </button>
                  );
                })}
              </div>

              <div>
                <label htmlFor="ver-reason" className="block text-[13px] font-medium mb-[4px]">
                  Decision Reason (required)
                </label>
                <textarea
                  id="ver-reason"
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Describe surface finish, edge sealing, or evidence quality…"
                  className="w-full px-[10px] py-[8px] border border-outline rounded text-[13px]"
                />
              </div>

              <button
                type="button"
                disabled={reason.trim().length < 3}
                onClick={() => setConfirmOpen(true)}
                className="w-full py-[10px] rounded bg-primary text-on-primary text-[14px] font-medium hover:bg-primary-hover disabled:opacity-45"
              >
                Submit Decision
              </button>
            </div>
          ) : (
            <div className="border border-outline bg-surface p-[16px] text-[13px] text-on-surface-secondary">
              {canDecide
                ? 'This job is not currently awaiting verification.'
                : 'Oversight mode: Verification Officers record verification decisions.'}
            </div>
          )}

          {/* Immutable Decision History */}
          <div className="border border-outline bg-surface p-[16px] space-y-[10px]">
            <div className="font-mono text-[11px] uppercase tracking-[0.06em] text-on-surface-secondary">
              Verification History (Immutable)
            </div>
            {selected.verificationDecisions.length === 0 ? (
              <p className="text-[13px] text-on-surface-secondary">No decisions recorded yet.</p>
            ) : (
              <div className="divide-y divide-outline">
                {selected.verificationDecisions.map((d) => (
                  <div key={d.id} className="py-[8px] space-y-[3px]">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-medium text-on-surface">{d.outcome}</span>
                      <span className="font-mono text-[11px] text-on-surface-secondary">
                        {new Date(d.decidedAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-[12px] text-on-surface-secondary">{d.reason}</p>
                    <p className="font-mono text-[11px] text-on-surface-secondary">
                      By {d.reviewerName}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
          </div>
        </div>
      )}

      {selected && (
        <ConfirmDialog
          open={confirmOpen}
          title={`Confirm "${outcome}"`}
          description={`Record verification outcome "${outcome}" for ${selected.inspection.code}? Verification decisions are immutable.`}
          confirmLabel="Record decision"
          onConfirm={handleConfirmDecision}
          onCancel={() => setConfirmOpen(false)}
        />
      )}
    </div>
  );
};
