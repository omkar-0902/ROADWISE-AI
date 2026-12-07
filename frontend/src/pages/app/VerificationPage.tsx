import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, HelpCircle, Image as ImageIcon, RotateCcw } from 'lucide-react';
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

  const [repairsWithEvidence, setRepairsWithEvidence] = useState<InspectionEnriched[]>([]);
  const [selected, setSelected] = useState<InspectionEnriched | null>(null);
  const [afterIdx, setAfterIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [outcome, setOutcome] = useState<VerificationOutcome>('Verified');
  const [reason, setReason] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    if (!requestContext || !session) return;
    setLoading(true);
    setError(null);
    try {
      const canViewVerQueue = hasPermission(session.user.role, 'verification.view_queue');
      const [verQueue, repairBoard] = await Promise.all([
        canViewVerQueue
          ? dataRepository.listVerificationQueue(requestContext)
          : Promise.resolve([]),
        dataRepository.listRepairs(requestContext),
      ]);

      // Combine queue + all repairs with uploaded evidence or verification history so EVERY repair with evidence is visible
      const mergedMap = new Map<string, InspectionEnriched>();
      for (const item of [...verQueue, ...repairBoard]) {
        const hasEvidence =
          item.evidence !== null ||
          item.verificationDecisions.length > 0 ||
          ['Awaiting Verification', 'Verified', 'Needs Rework'].includes(item.inspection.status);
        if (hasEvidence && !mergedMap.has(item.inspection.id)) {
          mergedMap.set(item.inspection.id, item);
        }
      }

      const combined = Array.from(mergedMap.values()).sort((a, b) => {
        const aAwait = a.inspection.status === 'Awaiting Verification' ? 0 : 1;
        const bAwait = b.inspection.status === 'Awaiting Verification' ? 0 : 1;
        if (aAwait !== bAwait) return aAwait - bAwait;
        return b.inspection.submittedAt.localeCompare(a.inspection.submittedAt);
      });

      setRepairsWithEvidence(combined);
      const targetId = id ?? combined[0]?.inspection.id;
      if (targetId) {
        const fromList = combined.find((c) => c.inspection.id === targetId);
        const item = fromList ?? (await dataRepository.getInspection(requestContext, targetId));
        setSelected(item);
        setAfterIdx(0);
        setDecisionError(null);
      } else {
        setSelected(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load verification repairs.');
    } finally {
      setLoading(false);
    }
  }, [requestContext, session, id]);

  useEffect(() => {
    load();
  }, [load]);

  if (!session) return null;

  const canDecide = hasPermission(session.user.role, 'verification.decide');

  const handleConfirmDecision = async () => {
    if (!requestContext || !selected) return;
    setDecisionError(null);
    setSubmitting(true);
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
      const msg = err instanceof Error ? err.message : 'Decision failed.';
      setDecisionError(msg);
      setConfirmOpen(false);
      pushToast(msg, 'error');
    } finally {
      setSubmitting(false);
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
          eyebrow={canDecide ? 'Repair Verification' : 'Repair Verification (Read-Only)'}
          title="Verification"
          subtitle="Image comparison does not prove a repair. Human review is the final decision."
        />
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
      </div>
    );
  }

  if (!selected) {
    return (
      <div className="space-y-[16px]">
        <PageHeader
          eyebrow={canDecide ? 'Repair Verification' : 'Repair Verification (Read-Only)'}
          title="Verification"
          subtitle="Image comparison does not prove a repair. Human review is the final decision."
        />
        <EmptyState
          variant="verification"
          title="No repairs with evidence yet"
          description="Submitted repairs with before/after repair photographs and verification outcomes will appear here."
        />
      </div>
    );
  }

  const beforeUrl = selected.evidence?.beforeImageUrl ?? selected.inspection.imageUrl;
  const afterImages = selected.evidence?.afterImageUrls ?? [];
  const activeAfter = afterImages[afterIdx] ?? afterImages[0];

  return (
    <div className="space-y-[16px]">
      <PageHeader
        eyebrow={canDecide ? 'Verification & Evidence' : 'Verification Outcomes (Read-Only)'}
        title={`${selected.inspection.code} · ${selected.road.code}`}
        subtitle="Inspect before/after repair photos for every repair with evidence. Operations Managers, Admins, and Owners record decisions."
        actions={
          repairsWithEvidence.length > 0 && (
            <select
              aria-label="Select repair with evidence"
              value={selected.inspection.id}
              onChange={(e) => navigate(`/app/verification/${e.target.value}`)}
              className="px-[10px] py-[7px] border border-outline rounded text-[13px] bg-surface"
            >
              {repairsWithEvidence.map((item) => (
                <option key={item.inspection.id} value={item.inspection.id}>
                  {item.inspection.code} · {item.road.code} ({item.inspection.status})
                </option>
              ))}
            </select>
          )
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-[20px]">
        {/* Left: All Repairs with Evidence Selector */}
        <div className="lg:col-span-3 border border-outline bg-surface divide-y divide-outline self-start max-h-[640px] overflow-y-auto">
          <div className="px-[12px] py-[10px] bg-surface-soft font-mono text-[11px] uppercase tracking-[0.06em] text-on-surface-secondary">
            Repairs With Evidence ({repairsWithEvidence.length})
          </div>
          {repairsWithEvidence.map((item) => {
            const isSel = item.inspection.id === selected.inspection.id;
            const afterCount = item.evidence?.afterImageUrls.length ?? 0;
            return (
              <button
                key={item.inspection.id}
                type="button"
                onClick={() => navigate(`/app/verification/${item.inspection.id}`)}
                className={`w-full text-left p-[12px] space-y-[6px] transition-colors ${
                  isSel ? 'bg-primary-tint/50' : 'hover:bg-surface-soft'
                }`}
              >
                <div className="flex items-center justify-between gap-[6px]">
                  <SegmentTag>{item.inspection.code}</SegmentTag>
                  <StatusChip
                    status={item.inspection.status}
                    unableToConfirm={Boolean(item.inspection.unableToConfirmFlag)}
                  />
                </div>
                <div className="text-[13px] font-medium text-on-surface truncate">
                  {item.road.code} · {item.road.name}
                </div>
                <div className="font-mono text-[11px] text-on-surface-secondary flex items-center justify-between">
                  <span>{item.crew?.name ?? 'Crew'}</span>
                  <span>{afterCount} after photo(s)</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Center: Before / After Slider & Photo Gallery */}
        <div className="lg:col-span-5 space-y-[10px]">
          {activeAfter ? (
            <BeforeAfterSlider beforeUrl={beforeUrl} afterUrl={activeAfter} />
          ) : (
            <div className="border border-outline bg-surface p-[16px] space-y-[12px]">
              <div className="bg-asphalt-950 p-[6px]">
                <img
                  src={resolveMediaUrl(beforeUrl)}
                  alt={`Before repair for ${selected.inspection.code}`}
                  className="w-full h-[280px] object-contain"
                />
              </div>
              <div className="flex items-center gap-[8px] text-[13px] text-on-surface-secondary">
                <ImageIcon className="w-[15px] h-[15px]" />
                <span>No after-repair photos have been uploaded for this repair yet.</span>
              </div>
            </div>
          )}

          {afterImages.length > 0 && (
            <div className="flex flex-wrap items-center gap-[8px]">
              <span className="font-mono text-[11px] uppercase text-on-surface-secondary">
                After-repair photos ({afterImages.length}):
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
                  <img
                    src={resolveMediaUrl(url)}
                    alt={`After ${idx + 1}`}
                    className="w-[56px] h-[38px] object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Evidence Metadata, Decision Panel & Outcomes History */}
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
              <strong>Repair notes:</strong>{' '}
              {selected.evidence?.notes || selected.repairTask?.notes || '—'}
            </div>
            <div className="text-[12px] text-on-surface-secondary">
              Submitted by: {selected.submitter.name}
              {selected.crew ? ` · Crew: ${selected.crew.name}` : ''}
            </div>
            <div className="font-mono text-[11px] text-on-surface-secondary">
              {selected.road.code} · {selected.inspection.latitude.toFixed(4)},{' '}
              {selected.inspection.longitude.toFixed(4)}
            </div>
          </div>

          {decisionError && (
            <div
              role="alert"
              className="p-[12px] border border-[#B42318]/40 bg-[#FEF3F2] text-[#B42318] text-[13px] rounded"
            >
              {decisionError}
            </div>
          )}

          {/* Decision Panel: management roles only */}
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
                      desc: 'Returns job for corrective work.',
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
                disabled={reason.trim().length < 3 || submitting}
                onClick={() => setConfirmOpen(true)}
                className="w-full py-[10px] rounded bg-primary text-on-primary text-[14px] font-medium hover:bg-primary-hover disabled:opacity-45"
              >
                Submit Decision
              </button>
            </div>
          ) : (
            <div className="border border-outline bg-surface p-[14px] text-[13px] text-on-surface-secondary">
              {canDecide
                ? 'This job is not currently awaiting verification.'
                : 'Read-only view: only an Operations Manager, Admin, or Owner can record verification decisions.'}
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
        confirmLabel={submitting ? 'Submitting…' : 'Record decision'}
        onConfirm={handleConfirmDecision}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
};
