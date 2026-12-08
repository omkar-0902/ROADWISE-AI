import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, Ban, Camera, CheckCircle2, Wrench } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { hasPermission, isManagementRole } from '../../auth/rbac';
import { DataTable, type ColumnDef } from '../../components/app/DataTable';
import { Drawer } from '../../components/app/Drawer';
import { PageHeader } from '../../components/app/PageHeader';
import { PriorityBar } from '../../components/app/PriorityBar';
import {
  ResponsibilityDisclaimer,
  RoadResponsibilityBadge,
} from '../../components/app/RoadResponsibilityBadge';
import { SegmentTag } from '../../components/app/SegmentTag';
import { StatusChip } from '../../components/app/StatusChip';
import { useToast } from '../../components/app/Toast';
import { appConfig, resolveMediaUrl } from '../../config/appConfig';
import { dataRepository } from '../../services';
import type { InspectionEnriched } from '../../services/repository/DataRepository';
import type { Crew } from '../../types/domain';

const SAMPLE_AFTER_PHOTO = '/images/road/rw-06-repair-after-1280.jpg';

function isContractExpired(item: InspectionEnriched | null): boolean {
  if (!item) return false;
  const r = item.road;
  if (r.responsibilityType !== 'contract' || !r.coverageEnd) return false;
  return r.coverageEnd < new Date().toISOString().slice(0, 10);
}

interface AssignRepairFormProps {
  target: InspectionEnriched;
  crews: Crew[];
  onAssign: (values: {
    inspectionId: string;
    crewId: string;
    dueDate: string;
    notes: string;
    contractOverrideNote?: string;
  }) => Promise<void>;
  onError: (msg: string) => void;
}

const AssignRepairForm: React.FC<AssignRepairFormProps> = ({
  target,
  crews,
  onAssign,
  onError,
}) => {
  const [crewId, setCrewId] = useState(crews[0]?.id ?? '');
  const [dueDate, setDueDate] = useState('2026-12-14');
  const [notes, setNotes] = useState(target.inspection.notes);
  const [overrideConfirmed, setOverrideConfirmed] = useState(false);
  const [overrideNote, setOverrideNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const effectiveCrewId = crewId || crews[0]?.id || '';
  const expired = isContractExpired(target);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (target.road.responsibilityType === 'external') {
      onError('External authority / action required — cannot assign repair.');
      return;
    }
    if (expired && (!overrideConfirmed || !overrideNote.trim())) {
      onError('Please confirm expired contract override with a note.');
      return;
    }
    setSubmitting(true);
    try {
      await onAssign({
        inspectionId: target.inspection.id,
        crewId: effectiveCrewId,
        dueDate,
        notes: notes || target.inspection.notes,
        contractOverrideNote: expired ? overrideNote : undefined,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-[16px]">
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-medium">Road Responsibility</span>
        <RoadResponsibilityBadge type={target.road.responsibilityType} />
      </div>

      {target.road.responsibilityType === 'external' ? (
        <div className="p-[12px] border border-[#B42318]/40 bg-[#FEF3F2] text-[#B42318] text-[13px] space-y-[6px]">
          <div className="font-medium flex items-center gap-[6px]">
            <Ban className="w-[15px] h-[15px]" />
            External authority / action required
          </div>
          <p>
            This road is marked outside your organisation&apos;s responsibility. It can be tracked
            as an observation, but cannot be assigned as an authorised repair task.
          </p>
        </div>
      ) : (
        <>
          {expired && (
            <div className="p-[12px] border border-[#B54708]/40 bg-[#FFFAEB] text-[#B54708] text-[13px] space-y-[8px]">
              <div className="font-medium flex items-center gap-[6px]">
                <AlertTriangle className="w-[15px] h-[15px]" />
                Contract coverage ended on {target.road.coverageEnd}
              </div>
              <label className="flex items-start gap-[8px] cursor-pointer text-[12px]">
                <input
                  type="checkbox"
                  checked={overrideConfirmed}
                  onChange={(e) => setOverrideConfirmed(e.target.checked)}
                  className="mt-[2px] accent-primary"
                />
                <span>Confirm authorised extension / work order override</span>
              </label>
              <input
                value={overrideNote}
                onChange={(e) => setOverrideNote(e.target.value)}
                placeholder="Enter extension / work-order reference…"
                className="w-full px-[10px] py-[7px] border border-[#B54708]/40 rounded bg-white text-on-surface text-[13px]"
              />
            </div>
          )}

          <div>
            <label htmlFor="assign-crew" className="block text-[13px] font-medium mb-[4px]">
              Maintenance Crew
            </label>
            <select
              id="assign-crew"
              value={effectiveCrewId}
              onChange={(e) => setCrewId(e.target.value)}
              className="w-full px-[10px] py-[9px] border border-outline rounded text-[14px] bg-surface"
            >
              {crews.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.memberIds.length} members)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="assign-due" className="block text-[13px] font-medium mb-[4px]">
              Due Date
            </label>
            <input
              id="assign-due"
              type="date"
              required
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full px-[10px] py-[9px] border border-outline rounded text-[14px]"
            />
          </div>

          <div>
            <label htmlFor="assign-notes" className="block text-[13px] font-medium mb-[4px]">
              Repair Instructions
            </label>
            <textarea
              id="assign-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-[10px] py-[9px] border border-outline rounded text-[13px]"
            />
          </div>

          <ResponsibilityDisclaimer />

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-[10px] rounded bg-primary text-on-primary text-[14px] font-medium hover:bg-primary-hover disabled:opacity-50"
          >
            {submitting ? 'Assigning…' : 'Confirm & Assign Repair'}
          </button>
        </>
      )}
    </form>
  );
};

interface ReassignRepairFormProps {
  target: InspectionEnriched;
  crews: Crew[];
  onReassign: (repairTaskId: string, crewId: string) => Promise<void>;
}

const ReassignRepairForm: React.FC<ReassignRepairFormProps> = ({
  target,
  crews,
  onReassign,
}) => {
  const [crewId, setCrewId] = useState(target.repairTask?.crewId ?? crews[0]?.id ?? '');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!target.repairTask) return;
    setSubmitting(true);
    try {
      await onReassign(target.repairTask.id, crewId);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-[14px]">
      <div>
        <label htmlFor="reassign-crew" className="block text-[13px] font-medium mb-[4px]">
          Select New Crew
        </label>
        <select
          id="reassign-crew"
          value={crewId}
          onChange={(e) => setCrewId(e.target.value)}
          className="w-full px-[10px] py-[9px] border border-outline rounded text-[14px] bg-surface"
        >
          {crews.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <button
        type="submit"
        disabled={submitting}
        className="w-full py-[10px] rounded bg-primary text-on-primary text-[14px] font-medium disabled:opacity-50"
      >
        {submitting ? 'Saving…' : 'Save Reassignment'}
      </button>
    </form>
  );
};

interface CrewJobUpdateFormProps {
  target: InspectionEnriched;
  onUploadFiles: (files: FileList) => Promise<string[]>;
  onProgress: (values: {
    repairTaskId: string;
    inspectionCode: string;
    nextStatus: 'In Progress' | 'Awaiting Verification';
    notes: string;
    afterImageUrls?: string[];
  }) => Promise<void>;
}

const CrewJobUpdateForm: React.FC<CrewJobUpdateFormProps> = ({
  target,
  onUploadFiles,
  onProgress,
}) => {
  const [workNotes, setWorkNotes] = useState(target.repairTask?.notes ?? '');
  const [afterPhotos, setAfterPhotos] = useState<string[]>(
    target.evidence?.afterImageUrls ?? []
  );
  const [submitting, setSubmitting] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const urls = await onUploadFiles(files);
    if (urls.length > 0) setAfterPhotos((prev) => [...prev, ...urls]);
  };

  const triggerProgress = async (nextStatus: 'In Progress' | 'Awaiting Verification') => {
    if (!target.repairTask) return;
    setSubmitting(true);
    try {
      await onProgress({
        repairTaskId: target.repairTask.id,
        inspectionCode: target.inspection.code,
        nextStatus,
        notes: workNotes || target.repairTask.notes,
        afterImageUrls: nextStatus === 'Awaiting Verification' ? afterPhotos : undefined,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-[16px]">
      <StatusChip status={target.inspection.status} isOverdue={target.isOverdue} />

      <div className="bg-asphalt-950 border border-asphalt-700 p-[4px]">
        <img
          src={resolveMediaUrl(target.inspection.imageUrl)}
          alt="Before repair"
          className="w-full h-[160px] object-cover rounded-none"
        />
      </div>

      <div>
        <label htmlFor="crew-notes" className="block text-[13px] font-medium mb-[4px]">
          Work Notes
        </label>
        <textarea
          id="crew-notes"
          rows={3}
          value={workNotes}
          onChange={(e) => setWorkNotes(e.target.value)}
          placeholder="Record materials used, patch dimensions, or site conditions…"
          className="w-full px-[10px] py-[8px] border border-outline rounded text-[13px]"
        />
      </div>

      {(target.inspection.status === 'Assigned' ||
        target.inspection.status === 'Needs Rework') && (
        <button
          type="button"
          disabled={submitting}
          onClick={() => triggerProgress('In Progress')}
          className="w-full py-[10px] rounded bg-primary text-on-primary text-[14px] font-medium hover:bg-primary-hover disabled:opacity-50"
        >
          {target.inspection.status === 'Needs Rework'
            ? 'Resume Repair Work (In Progress)'
            : 'Start Repair Work (In Progress)'}
        </button>
      )}

      {target.inspection.status === 'In Progress' && (
        <div className="space-y-[12px] pt-[8px] border-t border-outline">
          <div className="text-[13px] font-medium">
            After-Repair Evidence ({afterPhotos.length} photo(s))
          </div>
          <div className="flex flex-wrap gap-[8px]">
            <label className="cursor-pointer inline-flex items-center gap-[6px] px-[12px] py-[8px] rounded border border-outline bg-surface-soft text-[13px] font-medium hover:bg-primary-tint">
              <Camera className="w-[15px] h-[15px] text-primary" />
              Upload after photo
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                capture="environment"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
            <button
              type="button"
              onClick={() => setAfterPhotos((prev) => [...prev, SAMPLE_AFTER_PHOTO])}
              className="px-[10px] py-[8px] rounded border border-outline text-[12px] hover:bg-surface-soft"
            >
              + Use sample after photo
            </button>
          </div>

          {afterPhotos.length > 0 && (
            <div className="grid grid-cols-3 gap-[6px]">
              {afterPhotos.map((url, idx) => (
                <img
                  key={idx}
                  src={resolveMediaUrl(url)}
                  alt={`After repair ${idx + 1}`}
                  className="h-[64px] w-full object-cover border border-outline"
                />
              ))}
            </div>
          )}

          <button
            type="button"
            disabled={afterPhotos.length === 0 || submitting}
            onClick={() => triggerProgress('Awaiting Verification')}
            className="w-full py-[10px] rounded bg-primary text-on-primary text-[14px] font-medium hover:bg-primary-hover disabled:opacity-45 inline-flex items-center justify-center gap-[6px]"
          >
            <CheckCircle2 className="w-[16px] h-[16px]" />
            Submit for Verification
          </button>
        </div>
      )}
    </div>
  );
};

export const RepairsPage: React.FC = () => {
  const { session, requestContext } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const [items, setItems] = useState<InspectionEnriched[]>([]);
  const [crews, setCrews] = useState<Crew[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [assignTarget, setAssignTarget] = useState<InspectionEnriched | null>(null);
  const [reassignTarget, setReassignTarget] = useState<InspectionEnriched | null>(null);
  const [jobTarget, setJobTarget] = useState<InspectionEnriched | null>(null);

  const closeAssignDrawer = useCallback(() => setAssignTarget(null), []);
  const closeReassignDrawer = useCallback(() => setReassignTarget(null), []);
  const closeJobDrawer = useCallback(() => setJobTarget(null), []);

  const load = useCallback(async () => {
    if (!requestContext) return;
    setLoading(true);
    setError(null);
    try {
      const canAssignRepairs = hasPermission(requestContext.role, 'repair.assign');
      const [repairs, crewList] = await Promise.all([
        dataRepository.listRepairs(requestContext),
        canAssignRepairs ? dataRepository.listCrews(requestContext) : Promise.resolve([]),
      ]);
      setItems(repairs);
      setCrews(crewList);

      const assignParam = searchParams.get('assign');
      if (assignParam) {
        const match = repairs.find((r) => r.inspection.id === assignParam);
        if (match) setAssignTarget(match);
        const next = new URLSearchParams(searchParams);
        next.delete('assign');
        setSearchParams(next, { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load repairs.');
    } finally {
      setLoading(false);
    }
  }, [requestContext, searchParams, setSearchParams]);

  useEffect(() => {
    load();
  }, [load]);

  if (!session) return null;
  const isAdmin = isManagementRole(session.user.role);

  const assignable = items.filter(
    (i) => i.inspection.status === 'Under Review' || i.inspection.status === 'Reopened'
  );
  const activeAndDone = items.filter((i) => i.repairTask !== null);

  const handleAssignSubmit = async (values: {
    inspectionId: string;
    crewId: string;
    dueDate: string;
    notes: string;
    contractOverrideNote?: string;
  }) => {
    if (!requestContext) return;
    try {
      await dataRepository.assignRepair(requestContext, values.inspectionId, {
        crewId: values.crewId,
        dueDate: values.dueDate,
        notes: values.notes,
        contractOverrideNote: values.contractOverrideNote,
      });
      pushToast(`Assigned inspection to crew.`, 'success');
      setAssignTarget(null);
      load();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Assignment failed.', 'error');
    }
  };

  const handleReassignSubmit = async (repairTaskId: string, nextCrewId: string) => {
    if (!requestContext) return;
    try {
      await dataRepository.reassignRepair(requestContext, repairTaskId, nextCrewId);
      pushToast(`Crew reassignment saved.`, 'success');
      setReassignTarget(null);
      load();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Reassign failed.', 'error');
    }
  };

  const handleCrewFileUpload = async (files: FileList): Promise<string[]> => {
    if (!requestContext) return [];
    if (appConfig.useMock) {
      return Array.from(files).map((f) => URL.createObjectURL(f));
    }
    try {
      const uploaded = await Promise.all(
        Array.from(files).map((file) => dataRepository.uploadImage(requestContext, file))
      );
      return uploaded.map((u) => u.imageUrl);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to upload photo.', 'error');
      return [];
    }
  };

  const handleCrewProgress = async (values: {
    repairTaskId: string;
    inspectionCode: string;
    nextStatus: 'In Progress' | 'Awaiting Verification';
    notes: string;
    afterImageUrls?: string[];
  }) => {
    if (!requestContext) return;
    try {
      await dataRepository.updateRepairProgress(requestContext, values.repairTaskId, {
        status: values.nextStatus,
        notes: values.notes,
        afterImageUrls: values.afterImageUrls,
      });
      pushToast(
        values.nextStatus === 'In Progress'
          ? `${values.inspectionCode} marked In Progress.`
          : `${values.inspectionCode} submitted for verification.`,
        'success'
      );
      setJobTarget(null);
      load();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  const columns: ColumnDef<InspectionEnriched>[] = [
    {
      key: 'code',
      header: 'ID',
      render: (r) => <SegmentTag>{r.inspection.code}</SegmentTag>,
    },
    {
      key: 'road',
      header: 'Road & Responsibility',
      render: (r) => (
        <div className="space-y-[4px]">
          <div className="font-medium text-on-surface">
            {r.road.code} · {r.road.name}
          </div>
          <RoadResponsibilityBadge type={r.road.responsibilityType} />
        </div>
      ),
    },
    {
      key: 'crew',
      header: 'Crew',
      render: (r) => (
        <span className="text-[13px] text-on-surface">{r.crew?.name ?? 'Unassigned'}</span>
      ),
    },
    {
      key: 'due',
      header: 'Due Date',
      render: (r) => (
        <span className="font-mono text-[12px] tabular-nums">
          {r.repairTask?.dueDate ?? '—'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <StatusChip
          status={r.inspection.status}
          isOverdue={r.isOverdue}
          unableToConfirm={Boolean(r.inspection.unableToConfirmFlag)}
        />
      ),
    },
    {
      key: 'priority',
      header: 'Priority',
      render: (r) =>
        r.priority ? (
          <PriorityBar score={r.priority.score} band={r.priority.band} compact />
        ) : (
          '—'
        ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-[6px]">
          {isAdmin && r.repairTask && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setReassignTarget(r);
              }}
              className="px-[10px] py-[5px] border border-outline rounded text-[12px] font-medium hover:bg-surface-soft"
            >
              Reassign
            </button>
          )}
          {!isAdmin &&
            r.repairTask &&
            ['Assigned', 'In Progress', 'Needs Rework'].includes(r.inspection.status) && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setJobTarget(r);
                }}
                className="px-[10px] py-[5px] rounded bg-primary text-on-primary text-[12px] font-medium hover:bg-primary-hover"
              >
                Update job
              </button>
            )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              navigate(`/app/inspections/${r.inspection.id}`);
            }}
            className="px-[10px] py-[5px] border border-outline rounded text-[12px] hover:bg-surface-soft"
          >
            View
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-[20px]">
      <PageHeader
        eyebrow={isAdmin ? 'Operations · Repair Dispatch' : 'Maintenance Crew · My Jobs'}
        title={isAdmin ? 'Repair Management' : 'My Repair Jobs'}
        subtitle={
          isAdmin
            ? 'Assign eligible repairs to maintenance crews, check road responsibility, and monitor overdue jobs.'
            : 'Update assigned repair progress, upload after-repair photographs, and submit work for verification.'
        }
      />

      <ResponsibilityDisclaimer />

      {/* Administrator: Assignable Reports */}
      {isAdmin && assignable.length > 0 && (
        <section className="space-y-[10px]">
          <h2 className="font-display text-[18px] font-medium text-on-surface">
            Ready for Assignment ({assignable.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-[12px]">
            {assignable.map((item) => {
              const isExternal = item.road.responsibilityType === 'external';
              return (
                <div
                  key={item.inspection.id}
                  className="border border-outline bg-surface p-[14px] space-y-[10px] flex flex-col justify-between"
                >
                  <div className="space-y-[8px]">
                    <div className="flex items-center justify-between gap-[8px]">
                      <SegmentTag>{item.inspection.code}</SegmentTag>
                      <StatusChip status={item.inspection.status} />
                    </div>
                    <div className="text-[14px] font-medium text-on-surface">
                      {item.road.code} · {item.road.name}
                    </div>
                    <RoadResponsibilityBadge type={item.road.responsibilityType} />
                    {item.priority && (
                      <PriorityBar
                        score={item.priority.score}
                        band={item.priority.band}
                        compact
                      />
                    )}
                  </div>

                  {isExternal ? (
                    <div className="p-[8px] border border-[#B42318]/30 bg-[#FEF3F2] text-[#B42318] text-[12px] flex items-center gap-[6px]">
                      <Ban className="w-[14px] h-[14px] shrink-0" />
                      <span>External authority / action required</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAssignTarget(item)}
                      className="w-full py-[8px] rounded bg-primary text-on-primary text-[13px] font-medium hover:bg-primary-hover inline-flex items-center justify-center gap-[6px]"
                    >
                      <Wrench className="w-[14px] h-[14px]" />
                      Assign to crew
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Active & Completed Repairs Table */}
      <section className="space-y-[10px]">
        <h2 className="font-display text-[18px] font-medium text-on-surface">
          {isAdmin ? `Repair Jobs (${activeAndDone.length})` : `Assigned Jobs (${activeAndDone.length})`}
        </h2>
        <DataTable
          columns={columns}
          rows={activeAndDone}
          rowKey={(r) => r.inspection.id}
          loading={loading}
          error={error}
          onRetry={load}
          emptyTitle="No repair jobs yet"
          emptyDescription="Assigned repair jobs will appear here."
          mobileCard={(r) => (
            <div className="space-y-[8px]">
              <div className="flex items-center justify-between">
                <SegmentTag>{r.inspection.code}</SegmentTag>
                <StatusChip status={r.inspection.status} isOverdue={r.isOverdue} />
              </div>
              <div className="text-[14px] font-medium">
                {r.road.code} · {r.crew?.name ?? 'Unassigned'}
              </div>
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-mono text-on-surface-secondary">
                  Due {r.repairTask?.dueDate}
                </span>
                {!isAdmin &&
                  r.repairTask &&
                  ['Assigned', 'In Progress', 'Needs Rework'].includes(r.inspection.status) && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setJobTarget(r);
                      }}
                      className="px-[10px] py-[5px] rounded bg-primary text-on-primary text-[12px]"
                    >
                      Update job
                    </button>
                  )}
              </div>
            </div>
          )}
        />
      </section>

      {/* Administrator Assign Drawer */}
      <Drawer
        open={Boolean(assignTarget)}
        onClose={closeAssignDrawer}
        title={assignTarget ? `Assign Repair · ${assignTarget.inspection.code}` : ''}
        subtitle={assignTarget ? `${assignTarget.road.code} · ${assignTarget.road.name}` : ''}
      >
        {assignTarget && (
          <AssignRepairForm
            key={assignTarget.inspection.id}
            target={assignTarget}
            crews={crews}
            onAssign={handleAssignSubmit}
            onError={(msg) => pushToast(msg, 'error')}
          />
        )}
      </Drawer>

      {/* Administrator Reassign Drawer */}
      <Drawer
        open={Boolean(reassignTarget)}
        onClose={closeReassignDrawer}
        title={reassignTarget ? `Reassign · ${reassignTarget.inspection.code}` : ''}
      >
        {reassignTarget && (
          <ReassignRepairForm
            key={reassignTarget.inspection.id}
            target={reassignTarget}
            crews={crews}
            onReassign={handleReassignSubmit}
          />
        )}
      </Drawer>

      {/* Field Operations Team Job Update Drawer */}
      <Drawer
        open={Boolean(jobTarget)}
        onClose={closeJobDrawer}
        title={jobTarget ? `Update Repair · ${jobTarget.inspection.code}` : ''}
        subtitle={jobTarget ? `${jobTarget.road.code} · ${jobTarget.road.name}` : ''}
      >
        {jobTarget && (
          <CrewJobUpdateForm
            key={jobTarget.inspection.id}
            target={jobTarget}
            onUploadFiles={handleCrewFileUpload}
            onProgress={handleCrewProgress}
          />
        )}
      </Drawer>
    </div>
  );
};
