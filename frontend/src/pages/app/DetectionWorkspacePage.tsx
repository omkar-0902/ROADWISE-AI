import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  CheckCheck,
  Info,
  PlusSquare,
  RefreshCw,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { ConfirmDialog } from '../../components/app/ConfirmDialog';
import { EmptyState } from '../../components/app/EmptyState';
import { ImageViewer } from '../../components/app/ImageViewer';
import { PageHeader } from '../../components/app/PageHeader';
import { PriorityBar } from '../../components/app/PriorityBar';
import { SegmentTag } from '../../components/app/SegmentTag';
import { SkeletonBlock } from '../../components/app/Skeleton';
import { StatusChip } from '../../components/app/StatusChip';
import { useToast } from '../../components/app/Toast';
import { dataRepository, detectionProvider } from '../../services';
import type { InspectionEnriched } from '../../services/repository/DataRepository';
import type {
  NormalizedBbox,
  SensitivePlaceType,
  Severity,
} from '../../types/domain';

type RunUiState = 'idle' | 'queued' | 'processing' | 'completed' | 'empty' | 'failed' | 'timed_out';

export const DetectionWorkspacePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { session, requestContext } = useAuth();
  const { pushToast } = useToast();

  const [queue, setQueue] = useState<InspectionEnriched[]>([]);
  const [data, setData] = useState<InspectionEnriched | null>(null);
  const [loading, setLoading] = useState(true);

  const [runState, setRunState] = useState<RunUiState>('idle');
  const [runError, setRunError] = useState<string | null>(null);
  const [selectedDetId, setSelectedDetId] = useState<string | null>(null);
  const [hoveredDetId, setHoveredDetId] = useState<string | null>(null);
  const [drawMode, setDrawMode] = useState(false);

  const [severity, setSeverity] = useState<Severity | null>(null);
  const [sensitivePlaces, setSensitivePlaces] = useState<SensitivePlaceType[]>([]);
  const [closeOpen, setCloseOpen] = useState(false);
  const [closeReason, setCloseReason] = useState('No damage confirmed after manual review.');

  const autorunDone = useRef(false);
  const abortRef = useRef<AbortController | null>(null);

  const loadQueueAndItem = useCallback(async () => {
    if (!requestContext) return;
    setLoading(true);
    try {
      const res = await dataRepository.listInspections(requestContext, { pageSize: 100 });
      setQueue(res.items);
      const targetId =
        id ??
        res.items.find((i) => i.inspection.status === 'New' || i.inspection.status === 'Under Review')
          ?.inspection.id ??
        res.items[0]?.inspection.id;

      if (targetId) {
        const enriched = await dataRepository.getInspection(requestContext, targetId);
        setData(enriched);
        setSeverity(enriched.inspection.severity);
        setSensitivePlaces(enriched.inspection.sensitivePlaces);

        if (enriched.latestRun) {
          const st = enriched.latestRun.status;
          if (st === 'completed') setRunState(enriched.detections.length > 0 ? 'completed' : 'empty');
          else if (st === 'completed_empty') setRunState('empty');
          else if (st === 'failed') setRunState('failed');
          else if (st === 'timed_out') setRunState('timed_out');
        }
      } else {
        setData(null);
      }
    } finally {
      setLoading(false);
    }
  }, [requestContext, id]);

  useEffect(() => {
    loadQueueAndItem();
  }, [loadQueueAndItem]);

  const executeDetection = useCallback(
    async (
      target: InspectionEnriched,
      simOutcome: 'auto' | 'empty' | 'error' | 'timeout' = 'auto',
      imageFile?: File
    ) => {
      if (!requestContext) return;
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setRunError(null);
      setRunState('queued');

      try {
        const result = await detectionProvider.detect(
          {
            imageFile,
            imageUrl: target.inspection.imageUrl,
            imageWidth: target.inspection.imageWidth,
            imageHeight: target.inspection.imageHeight,
            inspectionId: target.inspection.id,
            metadata: {
              roadCode: target.road.code,
              latitude: target.inspection.latitude,
              longitude: target.inspection.longitude,
            },
            simulateOutcome: simOutcome,
          },
          (progress) => setRunState(progress),
          ctrl.signal
        );

        const updated = await dataRepository.saveDetectionRun(
          requestContext,
          target.inspection.id,
          {
            provider: detectionProvider.mode,
            modelName: result.modelName,
            modelVersion: result.modelVersion,
            status: result.detections.length > 0 ? 'completed' : 'completed_empty',
            durationMs: result.durationMs,
            annotatedImageUrl: result.annotatedImageUrl,
            rawResponse: result.raw,
          },
          result.detections
        );
        setData(updated);
        setRunState(result.detections.length > 0 ? 'completed' : 'empty');
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        const msg = err instanceof Error ? err.message : 'Detection failed.';
        const isTimeout = msg.startsWith('TIMEOUT:');
        setRunState(isTimeout ? 'timed_out' : 'failed');
        setRunError(msg.replace(/^TIMEOUT:\s*/, ''));
        await dataRepository.saveDetectionRun(
          requestContext,
          target.inspection.id,
          {
            provider: detectionProvider.mode,
            modelName:
              detectionProvider.mode === 'mock' ? 'Placeholder provider' : 'HTTP provider',
            modelVersion: '0.0-mock',
            status: isTimeout ? 'timed_out' : 'failed',
            errorMessage: msg,
          },
          []
        );
      }
    },
    [requestContext]
  );

  useEffect(() => {
    const autorun = searchParams.get('autorun') === '1';
    const sim = (searchParams.get('sim') as 'auto' | 'empty' | 'error' | 'timeout') || 'auto';
    if (autorun && data && !autorunDone.current) {
      autorunDone.current = true;
      const imageFile = (location.state as { imageFile?: File } | null)?.imageFile;
      const next = new URLSearchParams(searchParams);
      next.delete('autorun');
      next.delete('sim');
      setSearchParams(next, { replace: true });
      executeDetection(data, sim, imageFile);
    }
  }, [searchParams, setSearchParams, data, location.state, executeDetection]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  if (!session) return null;

  if (loading) {
    return (
      <div className="space-y-[16px]">
        <SkeletonBlock className="h-[48px] w-[320px]" />
        <SkeletonBlock className="h-[520px] w-full" />
      </div>
    );
  }

  if (!data) {
    return (
      <EmptyState
        variant="detection"
        title="No inspections available for detection"
        description="Create a new road inspection to run AI-assisted pothole detection."
        action={
          <button
            type="button"
            onClick={() => navigate('/app/inspections/new')}
            className="px-[14px] py-[8px] rounded bg-primary text-on-primary text-[14px]"
          >
            New inspection
          </button>
        }
      />
    );
  }

  const { inspection, road, detections, latestRun, priority } = data;
  const isAdmin = session.user.role === 'administrator';
  const confirmedCount = detections.filter((d) => d.reviewStatus === 'confirmed').length;
  const pendingIds = detections.filter((d) => d.reviewStatus === 'pending').map((d) => d.id);

  const handleDetectionAction = async (
    detId: string,
    action: 'confirm' | 'reject'
  ) => {
    if (!requestContext) return;
    await dataRepository.updateDetectionReview(requestContext, detId, action);
    const refreshed = await dataRepository.getInspection(requestContext, inspection.id);
    setData(refreshed);
  };

  const handleBulkAction = async (action: 'confirm' | 'reject') => {
    if (!requestContext || pendingIds.length === 0) return;
    await dataRepository.bulkUpdateDetections(requestContext, inspection.id, pendingIds, action);
    const refreshed = await dataRepository.getInspection(requestContext, inspection.id);
    setData(refreshed);
    pushToast(
      `${pendingIds.length} detection(s) ${action === 'confirm' ? 'confirmed' : 'rejected'}.`,
      'success'
    );
  };

  const handleAddBox = async (bbox: NormalizedBbox) => {
    if (!requestContext) return;
    const created = await dataRepository.addManualDetection(requestContext, inspection.id, bbox);
    setDrawMode(false);
    setSelectedDetId(created.id);
    const refreshed = await dataRepository.getInspection(requestContext, inspection.id);
    setData(refreshed);
    pushToast('Manual detection added and confirmed.', 'success');
  };

  const handleAdjustBox = async (detId: string, bbox: NormalizedBbox) => {
    if (!requestContext) return;
    await dataRepository.updateDetectionReview(requestContext, detId, 'adjust', bbox);
    const refreshed = await dataRepository.getInspection(requestContext, inspection.id);
    setData(refreshed);
  };

  const handleSaveAssessment = async () => {
    if (!requestContext) return;
    const updated = await dataRepository.updateReviewInputs(requestContext, inspection.id, {
      severity,
      sensitivePlaces,
    });
    setData(updated);
    pushToast('Severity and priority inputs saved.', 'success');
  };

  const handleConfirmAndMoveToReview = async () => {
    if (!requestContext) return;
    await handleSaveAssessment();
    if (inspection.status === 'New' && isAdmin) {
      const updated = await dataRepository.startReview(requestContext, inspection.id);
      setData(updated);
      pushToast(`${inspection.code} moved to Under Review.`, 'success');
    } else {
      pushToast('Detection review saved.', 'success');
    }
  };

  const handleClose = async () => {
    if (!requestContext) return;
    try {
      const updated = await dataRepository.closeInspection(
        requestContext,
        inspection.id,
        closeReason
      );
      setData(updated);
      setCloseOpen(false);
      pushToast(`${inspection.code} closed.`, 'info');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to close.', 'error');
    }
  };

  const toggleSensitive = (place: SensitivePlaceType) => {
    setSensitivePlaces((prev) =>
      prev.includes(place) ? prev.filter((p) => p !== place) : [...prev, place]
    );
  };

  return (
    <div className="space-y-[16px]">
      <PageHeader
        eyebrow="AI Detection Workspace"
        title={`${inspection.code} · ${road.code}`}
        subtitle="AI detections are suggestions for human review. Confirm, reject, or draw bounding boxes manually."
        actions={
          <div className="flex flex-wrap items-center gap-[8px]">
            <select
              aria-label="Select inspection from queue"
              value={inspection.id}
              onChange={(e) => navigate(`/app/detection/${e.target.value}`)}
              className="px-[10px] py-[7px] border border-outline rounded text-[13px] bg-surface max-w-[260px]"
            >
              {queue.map((item) => (
                <option key={item.inspection.id} value={item.inspection.id}>
                  {item.inspection.code} · {item.road.code} ({item.inspection.status})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => executeDetection(data, 'auto')}
              disabled={runState === 'queued' || runState === 'processing'}
              className="inline-flex items-center gap-[6px] px-[12px] py-[7px] rounded border border-outline bg-surface text-[13px] font-medium hover:bg-surface-soft disabled:opacity-50"
            >
              <RefreshCw className="w-[14px] h-[14px]" />
              Re-run detection
            </button>
          </div>
        }
      />

      {/* Mandatory MockProvider Placeholder Banner */}
      {detectionProvider.mode === 'mock' && (
        <div
          role="note"
          className="border border-[#B54708]/40 bg-[#FFFAEB] px-[14px] py-[10px] rounded-tag flex items-center gap-[10px] text-[13px] text-[#B54708]"
        >
          <Info className="w-[16px] h-[16px] shrink-0" aria-hidden="true" />
          <span>
            <strong>Development placeholder:</strong> these detections are sample data, not output
            from a real model.
          </span>
        </div>
      )}

      {/* Async Processing Stepper */}
      {(runState === 'queued' || runState === 'processing') && (
        <div
          aria-live="polite"
          className="border border-primary/40 bg-primary-tint/60 px-[14px] py-[10px] flex items-center justify-between text-[13px] text-on-surface"
        >
          <span className="font-medium">
            {runState === 'queued' ? 'Stage 1/2: Queued for detection…' : 'Stage 2/2: Analysing road image…'}
          </span>
          <span className="font-mono text-[11px] uppercase text-primary">
            {detectionProvider.mode === 'mock' ? 'Placeholder provider' : 'Model inference'}
          </span>
        </div>
      )}

      {(runState === 'failed' || runState === 'timed_out') && (
        <div
          role="alert"
          className="border border-[#B42318]/40 bg-[#FEF3F2] px-[14px] py-[12px] flex flex-wrap items-center justify-between gap-[10px] text-[13px] text-[#B42318]"
        >
          <div className="flex items-center gap-[8px]">
            <AlertTriangle className="w-[16px] h-[16px] shrink-0" />
            <span>
              {runState === 'timed_out'
                ? 'Detection timed out before returning results.'
                : `Detection unavailable: ${runError ?? 'provider error'}.`}{' '}
              You can retry or continue with manual review.
            </span>
          </div>
          <div className="flex items-center gap-[8px]">
            <button
              type="button"
              onClick={() => executeDetection(data, 'auto')}
              className="px-[10px] py-[5px] rounded bg-[#B42318] text-white text-[12px] font-medium"
            >
              Retry detection
            </button>
            <button
              type="button"
              onClick={() => setDrawMode(true)}
              className="px-[10px] py-[5px] rounded border border-[#B42318]/40 bg-white text-[#B42318] text-[12px] font-medium"
            >
              Continue manual review
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-[20px]">
        {/* Left: Dark Asphalt Canvas */}
        <div className="lg:col-span-7 space-y-[10px]">
          <ImageViewer
            imageUrl={inspection.imageUrl}
            annotatedImageUrl={latestRun?.annotatedImageUrl}
            alt={`AI detection workspace for ${inspection.code}`}
            detections={detections}
            selectedDetectionId={selectedDetId}
            hoveredDetectionId={hoveredDetId}
            onSelectDetection={setSelectedDetId}
            onHoverDetection={setHoveredDetId}
            drawMode={drawMode}
            onAddBox={handleAddBox}
            onAdjustBox={handleAdjustBox}
            isAnalysing={runState === 'queued' || runState === 'processing'}
          />

          <div className="flex flex-wrap items-center justify-between gap-[8px] text-[12px] text-on-surface-secondary">
            <span>
              Dashed blue = pending AI suggestion · Solid blue = confirmed / reviewer-added · Dotted
              grey = rejected
            </span>
            <button
              type="button"
              onClick={() => setDrawMode((d) => !d)}
              className={`inline-flex items-center gap-[6px] px-[10px] py-[5px] rounded border text-[12px] font-medium ${
                drawMode
                  ? 'border-primary bg-primary text-on-primary'
                  : 'border-outline bg-surface text-on-surface hover:bg-surface-soft'
              }`}
            >
              <PlusSquare className="w-[14px] h-[14px]" />
              {drawMode ? 'Cancel drawing (drag on image)' : 'Add detection manually'}
            </button>
          </div>
        </div>

        {/* Right: Review Panel */}
        <div className="lg:col-span-5 space-y-[14px]">
          {/* Model Info Panel */}
          <div className="border border-outline bg-surface p-[14px] space-y-[6px]">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-on-surface-secondary">
                Model Info
              </span>
              <span className="px-[6px] py-[1px] rounded-tag border border-outline bg-surface-soft font-mono text-[11px]">
                {detectionProvider.mode === 'mock' ? 'Placeholder' : 'Connected'}
              </span>
            </div>
            <div className="text-[13px] text-on-surface flex flex-wrap gap-x-[12px]">
              <span>{latestRun?.modelName ?? 'Placeholder provider'}</span>
              <span className="font-mono text-on-surface-secondary">
                v{latestRun?.modelVersion ?? '0.0-mock'}
              </span>
              {latestRun?.durationMs && (
                <span className="font-mono text-on-surface-secondary">
                  {latestRun.durationMs} ms
                </span>
              )}
            </div>
          </div>

          {/* No detections state */}
          {detections.length === 0 && (runState === 'empty' || runState === 'completed' || runState === 'idle') && (
            <div className="border border-outline bg-surface p-[16px] space-y-[10px]">
              <p className="text-[13px] text-on-surface">
                The model found no potholes in this image. This does not confirm the road is
                undamaged.
              </p>
              <div className="flex flex-wrap gap-[8px]">
                <button
                  type="button"
                  onClick={() => setDrawMode(true)}
                  className="px-[10px] py-[6px] rounded border border-outline text-[12px] font-medium hover:bg-surface-soft"
                >
                  Add detection manually
                </button>
                {isAdmin && inspection.status === 'Under Review' && (
                  <button
                    type="button"
                    onClick={() => setCloseOpen(true)}
                    className="px-[10px] py-[6px] rounded border border-outline text-[12px] font-medium hover:bg-surface-soft"
                  >
                    Close (no damage)
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Detections List */}
          <div className="border border-outline bg-surface p-[14px] space-y-[10px]">
            <div className="flex items-center justify-between gap-[8px]">
              <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-on-surface-secondary">
                Detections ({confirmedCount}/{detections.length} confirmed)
              </span>
              {pendingIds.length > 0 && (
                <div className="flex items-center gap-[6px]">
                  <button
                    type="button"
                    onClick={() => handleBulkAction('confirm')}
                    className="inline-flex items-center gap-[4px] px-[8px] py-[4px] rounded border border-primary/40 bg-primary-tint text-primary text-[12px] font-medium"
                  >
                    <CheckCheck className="w-[13px] h-[13px]" />
                    Confirm all
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBulkAction('reject')}
                    className="inline-flex items-center gap-[4px] px-[8px] py-[4px] rounded border border-outline text-[12px] text-on-surface-secondary hover:bg-surface-soft"
                  >
                    <XCircle className="w-[13px] h-[13px]" />
                    Reject all
                  </button>
                </div>
              )}
            </div>

            <div className="divide-y divide-outline max-h-[220px] overflow-y-auto">
              {detections.map((det, idx) => {
                const isSelected = det.id === selectedDetId;
                return (
                  <div
                    key={det.id}
                    onMouseEnter={() => setHoveredDetId(det.id)}
                    onMouseLeave={() => setHoveredDetId(null)}
                    onClick={() => setSelectedDetId(det.id)}
                    className={`py-[8px] px-[6px] flex items-center justify-between gap-[8px] cursor-pointer ${
                      isSelected ? 'bg-primary-tint/50' : 'hover:bg-surface-soft'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-[6px]">
                        <SegmentTag accent={det.reviewStatus !== 'rejected'}>
                          #{idx + 1} {det.classLabel}
                        </SegmentTag>
                        <span className="font-mono text-[11px] text-on-surface-secondary">
                          {det.source === 'reviewer'
                            ? 'Added by reviewer'
                            : det.confidence !== null
                            ? `${Math.round(det.confidence * 100)}% model confidence`
                            : 'Model'}
                        </span>
                      </div>
                      <div className="font-mono text-[11px] text-on-surface-secondary mt-[2px]">
                        Status: {det.reviewStatus}
                      </div>
                    </div>

                    <div className="flex items-center gap-[4px] shrink-0">
                      <button
                        type="button"
                        aria-label={`Confirm detection ${idx + 1}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDetectionAction(det.id, 'confirm');
                        }}
                        className={`p-[5px] rounded border ${
                          det.reviewStatus === 'confirmed'
                            ? 'border-primary bg-primary text-on-primary'
                            : 'border-outline hover:bg-surface-soft'
                        }`}
                      >
                        <Check className="w-[13px] h-[13px]" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Reject detection ${idx + 1}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDetectionAction(det.id, 'reject');
                        }}
                        className={`p-[5px] rounded border ${
                          det.reviewStatus === 'rejected'
                            ? 'border-on-surface-secondary bg-surface-soft text-on-surface'
                            : 'border-outline hover:bg-surface-soft'
                        }`}
                      >
                        <X className="w-[13px] h-[13px]" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Human Severity & Sensitive Places */}
          <div className="border border-outline bg-surface p-[14px] space-y-[12px]">
            <div>
              <label htmlFor="rev-severity" className="block text-[13px] font-medium text-on-surface">
                Severity{' '}
                <span className="font-mono text-[11px] text-on-surface-secondary font-normal">
                  (Reviewer-set · Not AI output)
                </span>
              </label>
              <select
                id="rev-severity"
                value={severity ?? ''}
                onChange={(e) => setSeverity((e.target.value as Severity) || null)}
                className="mt-[4px] w-full px-[10px] py-[8px] border border-outline rounded text-[13px] bg-surface"
              >
                <option value="">Select severity…</option>
                <option value="Low">Low (10 pts)</option>
                <option value="Moderate">Moderate (22 pts)</option>
                <option value="High">High (35 pts)</option>
              </select>
            </div>

            <div>
              <span className="block text-[13px] font-medium text-on-surface mb-[6px]">
                Nearby Sensitive Places (+15 pts)
              </span>
              <div className="flex flex-wrap gap-[12px] text-[13px]">
                {(['school', 'hospital', 'other'] as SensitivePlaceType[]).map((place) => (
                  <label key={place} className="inline-flex items-center gap-[6px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sensitivePlaces.includes(place)}
                      onChange={() => toggleSensitive(place)}
                      className="accent-primary"
                    />
                    <span className="capitalize">{place}</span>
                  </label>
                ))}
              </div>
            </div>

            {priority && (
              <div className="pt-[8px] border-t border-outline">
                <PriorityBar
                  score={priority.score}
                  band={priority.band}
                  factors={priority.factors}
                />
              </div>
            )}

            <div className="pt-[6px] flex flex-wrap items-center justify-between gap-[8px]">
              <StatusChip status={inspection.status} />
              <div className="flex flex-wrap gap-[8px]">
                {isAdmin && confirmedCount === 0 && inspection.status === 'Under Review' && (
                  <button
                    type="button"
                    onClick={() => setCloseOpen(true)}
                    className="px-[12px] py-[8px] rounded border border-outline text-[13px] font-medium hover:bg-surface-soft"
                  >
                    Close report
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleConfirmAndMoveToReview}
                  className="px-[14px] py-[8px] rounded bg-primary text-on-primary text-[13px] font-medium hover:bg-primary-hover"
                >
                  {isAdmin && inspection.status === 'New'
                    ? 'Confirm & Start Review'
                    : 'Save Review'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={closeOpen}
        title={`Close ${inspection.code}`}
        description="Close this inspection because no road damage was confirmed. A reason is required."
        confirmLabel="Close inspection"
        onConfirm={handleClose}
        onCancel={() => setCloseOpen(false)}
      >
        <textarea
          rows={3}
          value={closeReason}
          onChange={(e) => setCloseReason(e.target.value)}
          className="w-full px-[10px] py-[8px] border border-outline rounded text-[13px]"
        />
      </ConfirmDialog>
    </div>
  );
};
