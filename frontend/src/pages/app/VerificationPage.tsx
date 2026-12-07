import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, HelpCircle, RotateCcw } from 'lucide-react';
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

export const VerificationPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { session, requestContext } = useAuth();
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const [queue, setQueue] = useState<InspectionEnriched[]>([]);
  const [selected, setSelected] = useState<InspectionEnriched | null>(null);
  const [afterIdx, setAfterIdx] = useState(0);
  const [loading, setLoading] = useState(true);

  const [outcome, setOutcome] = useState<VerificationOutcome>('Verified');
  const [reason, setReason] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);

  const load = useCallback(async () => {
    if (!requestContext) return;
    setLoading(true);
    try {
      const q = await dataRepository.listVerificationQueue(requestContext);
      setQueue(q);
      const targetId = id ?? q[0]?.inspection.id;
      if (targetId) {
        const item = await dataRepository.getInspection(requestContext, targetId);
        setSelected(item);
        setAfterIdx(0);
      } else {
        setSelected(null);
      }
    } finally {
      setLoading(false);
    }
  }, [requestContext, id]);

  useEffect(() => {
    load();
  }, [load]);

  if (!session) return null;

  const canDecide = hasPermission(session.user.role, 'verification.decide');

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

  if (!selected) {
    return (
      <div className="space-y-[16px]">
        <PageHeader
          eyebrow="Repair Verification"
          title="Verification Queue"
          subtitle="Image comparison does not prove a repair. Human review is the final decision."
        />
        <EmptyState
          variant="verification"
          title="No jobs awaiting verification"
          description="Submitted repairs with after-repair photos will appear here ordered by waiting time."
        />
      </div>
    );
  }

  const afterImages = selected.evidence?.afterImageUrls ?? ['/images/road/rw-06-repair-after-1280.jpg'];
  const activeAfter = afterImages[afterIdx] ?? afterImages[0];

  return (
    <div className="space-y-[16px]">
      <PageHeader
        eyebrow={canDecide ? 'Verification Queue' : 'Verification Oversight (Read-Only)'}
        title={`${selected.inspection.code} · ${selected.road.code}`}
        subtitle="Image comparison does not prove a repair. Your review is the final decision."
        actions={
          queue.length > 0 && (
            <select
              aria-label="Select job from verification queue"
              value={selected.inspection.id}
              onChange={(e) => navigate(`/app/verification/${e.target.value}`)}
              className="px-[10px] py-[7px] border border-outline rounded text-[13px] bg-surface"
            >
              {queue.map((q) => (
                <option key={q.inspection.id} value={q.inspection.id}>
                  {q.inspection.code} · {q.road.code}
                  {q.inspection.unableToConfirmFlag ? ' (Unable to confirm)' : ''}
                </option>
              ))}
            </select>
          )
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-[20px]">
        {/* Left: Before / After Slider */}
        <div className="lg:col-span-8 space-y-[10px]">
          <BeforeAfterSlider
            beforeUrl={selected.evidence?.beforeImageUrl ?? selected.inspection.imageUrl}
            afterUrl={activeAfter}
          />

          {afterImages.length > 1 && (
            <div className="flex items-center gap-[8px]">
              <span className="font-mono text-[11px] uppercase text-on-surface-secondary">
                After-repair photos:
              </span>
              {afterImages.map((url, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setAfterIdx(idx)}
                  className={`border p-[2px] ${
                    idx === afterIdx ? 'border-primary' : 'border-outline'
                  }`}
                >
                  <img src={resolveMediaUrl(url)} alt={`After ${idx + 1}`} className="w-[56px] h-[38px] object-cover" />
                </button>
              ))}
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

      <ConfirmDialog
        open={confirmOpen}
        title={`Confirm "${outcome}"`}
        description={`Record verification outcome "${outcome}" for ${selected.inspection.code}? Verification decisions are immutable.`}
        confirmLabel="Record decision"
        onConfirm={handleConfirmDecision}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
};
