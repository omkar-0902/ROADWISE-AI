import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  CheckCheck,
  PlusSquare,
  RefreshCw,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { hasPermission, isManagementRole } from '../../auth/rbac';
import { EmptyState } from '../../components/app/EmptyState';
import { ImageViewer } from '../../components/app/ImageViewer';
import { PageHeader } from '../../components/app/PageHeader';
import { PriorityBar } from '../../components/app/PriorityBar';
import { SegmentTag } from '../../components/app/SegmentTag';
import { SkeletonBlock } from '../../components/app/Skeleton';
import { StatusChip } from '../../components/app/StatusChip';
import { useToast } from '../../components/app/Toast';
import { dataRepository } from '../../services';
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
  const navigate = useNavigate();
  const { session, requestContext } = useAuth();
  const { pushToast } = useToast();

  const [queue, setQueue] = useState<InspectionEnriched[]>([]);
  const [data, setData] = useState<InspectionEnriched | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [runState, setRunState] = useState<RunUiState>('idle');
  const [runError, setRunError] = useState<string | null>(null);
  const [selectedDetId, setSelectedDetId] = useState<string | null>(null);
  const [hoveredDetId, setHoveredDetId] = useState<string | null>(null);
  const [drawMode, setDrawMode] = useState(false);

  const [severity, setSeverity] = useState<Severity | null>(null);
  const [sensitivePlaces, setSensitivePlaces] = useState<SensitivePlaceType[]>([]);

  const autorunDone = useRef(false);
  const abortRef = useRef<AbortController | null>(null);

  const loadQueueAndItem = useCallback(async () => {
    if (!requestContext) return;
    setLoading(true);
    setLoadError(null);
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
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load inspection detection workspace.');
    } finally {
      setLoading(false);
    }
  }, [requestContext, id]);

  useEffect(() => {
    loadQueueAndItem();
  }, [loadQueueAndItem]);

  const executeDetection = useCallback(
    async (target: InspectionEnriched) => {
      if (!requestContext) return;
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setRunError(null);
      setRunState('processing');

      try {
        const updated = await dataRepository.runServerDetection(
          requestContext,
          target.inspection.id
        );
        setData(updated);
        setSeverity(updated.inspection.severity);
        setRunState(updated.detections.length > 0 ? 'completed' : 'empty');
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        const msg = err instanceof Error ? err.message : 'Detection failed.';
        const isTimeout = msg.startsWith('TIMEOUT:');
        setRunState(isTimeout ? 'timed_out' : 'failed');
        setRunError(msg.replace(/^TIMEOUT:\s*/, ''));
      }
    },
    [requestContext]
  );

  useEffect(() => {
    const autorun = searchParams.get('autorun') === '1';
    if (autorun && data && !autorunDone.current) {
      autorunDone.current = true;
      const next = new URLSearchParams(searchParams);
      next.delete('autorun');
      next.delete('sim');
      setSearchParams(next, { replace: true });
      if (!data.latestRun) {
        executeDetection(data);
      }
    }
  }, [searchParams, setSearchParams, data, executeDetection]);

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

  if (loadError) {
    return (
      <div
        role="alert"
        className="border border-[#B42318]/40 bg-[#FEF3F2] px-[16px] py-[14px] flex items-center justify-between gap-[12px] text-[13px] text-[#B42318]"
      >
        <span className="inline-flex items-center gap-[8px]">
          <AlertTriangle className="w-[16px] h-[16px] shrink-0" />
          {loadError}
        </span>
        <button
          type="button"
          onClick={loadQueueAndItem}
          className="px-[12px] py-[6px] rounded bg-[#B42318] text-white text-[12px] font-medium"
        >
          Retry
        </button>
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
  const isAdmin = isManagementRole(session.user.role);
  const canAdjustSensitivePlaces = hasPermission(session.user.role, 'priority.adjust_inputs');
  const canStartReview = hasPermission(session.user.role, 'inspection.start_review');
  const canEditDetections =
    isAdmin ||
    (inspection.submittedBy === session.user.id &&
      ['New', 'Under Review'].includes(inspection.status));
  const confirmedCount = detections.filter((d) => d.reviewStatus === 'confirmed').length;
  const pendingIds = detections.filter((d) => d.reviewStatus === 'pending').map((d) => d.id);

  const handleDetectionAction = async (
    detId: string,
    action: 'confirm' | 'reject'
  ) => {
    if (!requestContext || !canEditDetections) return;
    try {
      await dataRepository.updateDetectionReview(requestContext, detId, action);
      const refreshed = await dataRepository.getInspection(requestContext, inspection.id);
      setData(refreshed);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to update detection.', 'error');
    }
  };

  const handleBulkAction = async (action: 'confirm' | 'reject') => {
    if (!requestContext || !canEditDetections || pendingIds.length === 0) return;
    try {
      await dataRepository.bulkUpdateDetections(requestContext, inspection.id, pendingIds, action);
      const refreshed = await dataRepository.getInspection(requestContext, inspection.id);
      setData(refreshed);
      pushToast(
        `${pendingIds.length} detection(s) ${action === 'confirm' ? 'confirmed' : 'rejected'}.`,
        'success'
      );
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Bulk action failed.', 'error');
    }
  };

  const handleAddBox = async (bbox: NormalizedBbox) => {
    if (!requestContext || !canEditDetections) return;
    try {
      const created = await dataRepository.addManualDetection(requestContext, inspection.id, bbox);
      setDrawMode(false);
      setSelectedDetId(created.id);
      const refreshed = await dataRepository.getInspection(requestContext, inspection.id);
      setData(refreshed);
      pushToast('Manual detection added and confirmed.', 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to add detection.', 'error');
    }
  };

  const handleAdjustBox = async (detId: string, bbox: NormalizedBbox) => {
    if (!requestContext || !canEditDetections) return;
    try {
      await dataRepository.updateDetectionReview(requestContext, detId, 'adjust', bbox);
      const refreshed = await dataRepository.getInspection(requestContext, inspection.id);
      setData(refreshed);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to adjust detection.', 'error');
    }
  };

  const handleSaveAssessment = async () => {
    if (!requestContext || !canEditDetections) return false;
    try {
      const payload: { severity: Severity | null; sensitivePlaces?: SensitivePlaceType[] } = {
        severity,
      };
      if (canAdjustSensitivePlaces) {
        payload.sensitivePlaces = sensitivePlaces;
      }
      const updated = await dataRepository.updateReviewInputs(requestContext, inspection.id, payload);
      setData(updated);
      pushToast('Severity and review inputs saved.', 'success');
      return true;
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to save assessment.', 'error');
      return false;
    }
  };

  const handleConfirmAndMoveToReview = async () => {
    if (!requestContext) return;
    const saved = await handleSaveAssessment();
    if (!saved) return;
    if (inspection.status === 'New' && canStartReview) {
      try {
        const updated = await dataRepository.startReview(requestContext, inspection.id);
        setData(updated);
        pushToast(`${inspection.code} moved to Under Review.`, 'success');
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Unable to start review.', 'error');
      }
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
              onClick={() => executeDetection(data)}
              disabled={runState === 'queued' || runState === 'processing' || !canEditDetections}
              className="inline-flex items-center gap-[6px] px-[12px] py-[7px] rounded border border-outline bg-surface text-[13px] font-medium hover:bg-surface-soft disabled:opacity-50"
            >
              <RefreshCw className="w-[14px] h-[14px]" />
              Re-run detection
            </button>
          </div>
        }
      />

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
            Model inference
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
              onClick={() => executeDetection(data)}
              className="px-[10px] py-[5px] rounded bg-[#B42318] text-white text-[12px] font-medium"
            >
              Retry detection
            </button>
            {canEditDetections && (
              <button
                type="button"
                onClick={() => setDrawMode(true)}
                className="px-[10px] py-[5px] rounded border border-[#B42318]/40 bg-white text-[#B42318] text-[12px] font-medium"
              >
                Continue manual review
              </button>
            )}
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
            {canEditDetections && (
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
            )}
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
                {latestRun ? 'Connected' : 'Pending'}
              </span>
            </div>
            <div className="text-[13px] text-on-surface flex flex-wrap gap-x-[12px]">
              <span>{latestRun?.modelName ?? 'YOLO road detector'}</span>
              <span className="font-mono text-on-surface-secondary">
                {latestRun?.modelVersion ?? 'Ready'}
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
              {canEditDetections && (
                <div className="flex flex-wrap gap-[8px]">
                  <button
                    type="button"
                    onClick={() => setDrawMode(true)}
                    className="px-[10px] py-[6px] rounded border border-outline text-[12px] font-medium hover:bg-surface-soft"
                  >
                    Add detection manually
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Detections List */}
          <div className="border border-outline bg-surface p-[14px] space-y-[10px]">
            <div className="flex items-center justify-between gap-[8px]">
              <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-on-surface-secondary">
                Detections ({confirmedCount}/{detections.length} confirmed)
              </span>
              {canEditDetections && pendingIds.length > 0 && (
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

                    {canEditDetections && (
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
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Human Severity & Sensitive Places */}
          <div className="border border-outline bg-surface p-[14px] space-y-[12px]">
            {inspection.aiSuggestedSeverity && (
              <div className="px-[10px] py-[8px] border border-primary/30 bg-primary-tint/40 text-[12px] flex items-center justify-between gap-[8px]">
                <span className="font-medium text-on-surface">AI Severity Suggestion</span>
                <span className="font-mono font-medium text-primary">
                  {inspection.aiSuggestedSeverity} (advisory only)
                </span>
              </div>
            )}

            <div>
              <label htmlFor="rev-severity" className="block text-[13px] font-medium text-on-surface">
                Human-Set Severity
              </label>
              <select
                id="rev-severity"
                disabled={!canEditDetections}
                value={severity ?? ''}
                onChange={(e) => setSeverity((e.target.value as Severity) || null)}
                className="mt-[4px] w-full px-[10px] py-[8px] border border-outline rounded text-[13px] bg-surface disabled:opacity-60"
              >
                <option value="">Not set yet (awaiting human selection)</option>
                <option value="Low">Low (10 pts)</option>
                <option value="Moderate">Moderate (22 pts)</option>
                <option value="High">High (35 pts)</option>
              </select>
            </div>

            {canAdjustSensitivePlaces && (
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
            )}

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
              {canEditDetections && (
                <div className="flex flex-wrap gap-[8px]">
                  <button
                    type="button"
                    onClick={handleConfirmAndMoveToReview}
                    className="px-[14px] py-[8px] rounded bg-primary text-on-primary text-[13px] font-medium hover:bg-primary-hover"
                  >
                    {canStartReview && inspection.status === 'New'
                      ? 'Confirm & Start Review'
                      : 'Save Review'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
