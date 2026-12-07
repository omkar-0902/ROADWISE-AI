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
import { resolveMediaUrl } from '../../config/appConfig';
import { dataRepository } from '../../services';
import type { InspectionEnriched } from '../../services/repository/DataRepository';
import type { Crew } from '../../types/domain';

export const RepairsPage: React.FC = () => {
  const { session, requestContext } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const [items, setItems] = useState<InspectionEnriched[]>([]);
  const [crews, setCrews] = useState<Crew[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Assign Drawer state (Administrator)
  const [assignTarget, setAssignTarget] = useState<InspectionEnriched | null>(null);
  const [crewId, setCrewId] = useState('');
  const [dueDate, setDueDate] = useState('2026-12-14');
  const [assignNotes, setAssignNotes] = useState('');
  const [contractOverrideConfirmed, setContractOverrideConfirmed] = useState(false);
  const [contractOverrideNote, setContractOverrideNote] = useState('');

  // Reassign state
  const [reassignTarget, setReassignTarget] = useState<InspectionEnriched | null>(null);

  // Crew Update Drawer state (Field Operations Team)
  const [jobTarget, setJobTarget] = useState<InspectionEnriched | null>(null);
  const [workNotes, setWorkNotes] = useState('');
  const [afterPhotos, setAfterPhotos] = useState<string[]>([]);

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
      if (crewList[0] && !crewId) setCrewId(crewList[0].id);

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
  }, [requestContext, crewId, searchParams, setSearchParams]);

  useEffect(() => {
    load();
  }, [load]);

  if (!session) return null;
  const isAdmin = isManagementRole(session.user.role);
  const canAssign = hasPermission(session.user.role, 'repair.assign');
  const canReassign = hasPermission(session.user.role, 'repair.reassign');
  const canUpdateProgress = hasPermission(session.user.role, 'repair.update_progress');

  const reviewQueue = items.filter(
    (i) => i.inspection.status === 'Under Review' || i.inspection.status === 'Reopened'
  );
  const assignable = reviewQueue.filter((i) => i.road.responsibilityType !== 'external');
  const externalObservations = reviewQueue.filter((i) => i.road.responsibilityType === 'external');
  const activeAndDone = items.filter((i) => i.repairTask !== null);

  const isContractExpired = (item: InspectionEnriched | null) => {
    if (!item) return false;
    const r = item.road;
    if (r.responsibilityType !== 'contract' || !r.coverageEnd) return false;
    return r.coverageEnd < new Date().toISOString().slice(0, 10);
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestContext || !assignTarget) return;
    if (assignTarget.road.responsibilityType === 'external') {
      pushToast('External authority / action required — cannot assign repair.', 'error');
      return;
    }
    if (isContractExpired(assignTarget) && (!contractOverrideConfirmed || !contractOverrideNote.trim())) {
      pushToast('Please confirm expired contract override with a note.', 'error');
      return;
    }
    try {
      await dataRepository.assignRepair(requestContext, assignTarget.inspection.id, {
        crewId,
        dueDate,
        notes: assignNotes || assignTarget.inspection.notes,
        contractOverrideNote: isContractExpired(assignTarget) ? contractOverrideNote : undefined,
      });
      pushToast(`Assigned ${assignTarget.inspection.code} to crew.`, 'success');
      setAssignTarget(null);
      setAssignNotes('');
      setContractOverrideConfirmed(false);
      setContractOverrideNote('');
      load();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Assignment failed.', 'error');
    }
  };

  const handleReassignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestContext || !reassignTarget?.repairTask) return;
    try {
      await dataRepository.reassignRepair(requestContext, reassignTarget.repairTask.id, crewId);
      pushToast(`Reassigned ${reassignTarget.inspection.code}.`, 'success');
      setReassignTarget(null);
      load();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Reassign failed.', 'error');
    }
  };

  const handleCrewFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || !requestContext) return;
    try {
      const uploaded = await Promise.all(
        Array.from(files).map((file) => dataRepository.uploadImage(requestContext, file))
      );
      setAfterPhotos((prev) => [...prev, ...uploaded.map((u) => u.imageUrl)]);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to upload photo.', 'error');
    }
  };

  const handleCrewProgress = async (nextStatus: 'In Progress' | 'Awaiting Verification') => {
    if (!requestContext || !jobTarget?.repairTask) return;
    try {
      await dataRepository.updateRepairProgress(requestContext, jobTarget.repairTask.id, {
        status: nextStatus,
        notes: workNotes || jobTarget.repairTask.notes,
        afterImageUrls: nextStatus === 'Awaiting Verification' ? afterPhotos : undefined,
      });
      pushToast(
        nextStatus === 'In Progress'
          ? `${jobTarget.inspection.code} marked In Progress.`
          : `${jobTarget.inspection.code} submitted for verification.`,
        'success'
      );
      setJobTarget(null);
      setAfterPhotos([]);
      setWorkNotes('');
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
          {canReassign && r.repairTask && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setCrewId(r.repairTask!.crewId);
                setReassignTarget(r);
              }}
              className="px-[10px] py-[5px] border border-outline rounded text-[12px] font-medium hover:bg-surface-soft"
            >
              Reassign
            </button>
          )}
          {canUpdateProgress &&
            r.repairTask &&
            ['Assigned', 'In Progress', 'Needs Rework'].includes(r.inspection.status) && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setWorkNotes(r.repairTask?.notes ?? '');
                  setAfterPhotos(r.evidence?.afterImageUrls ?? []);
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
        eyebrow={isAdmin ? 'Operations · Repair Dispatch' : 'Field Inspector · My Repairs'}
        title={isAdmin ? 'Repair Management' : 'My Repairs'}
        subtitle={
          isAdmin
            ? 'Assign eligible repairs to maintenance crews, check road responsibility, and monitor overdue jobs.'
            : 'Update assigned repair progress, upload after-repair photographs, and submit work for verification.'
        }
      />

      <ResponsibilityDisclaimer />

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

      {/* Management: Eligible Assignable Reports */}
      {canAssign && assignable.length > 0 && (
        <section className="space-y-[10px]">
          <h2 className="font-display text-[18px] font-medium text-on-surface">
            Ready for Assignment ({assignable.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-[12px]">
            {assignable.map((item) => (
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

                <button
                  type="button"
                  onClick={() => {
                    setAssignNotes(item.inspection.notes);
                    setAssignTarget(item);
                  }}
                  className="w-full py-[8px] rounded bg-primary text-on-primary text-[13px] font-medium hover:bg-primary-hover inline-flex items-center justify-center gap-[6px]"
                >
                  <Wrench className="w-[14px] h-[14px]" />
                  Assign to crew
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* External Road Observations (never assignable to internal crews) */}
      {canAssign && externalObservations.length > 0 && (
        <section className="space-y-[10px]">
          <h2 className="font-display text-[18px] font-medium text-on-surface">
            External authority / action required ({externalObservations.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-[12px]">
            {externalObservations.map((item) => (
              <div
                key={item.inspection.id}
                className="border border-[#B42318]/30 bg-surface p-[14px] space-y-[10px] flex flex-col justify-between"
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
                </div>

                <div className="p-[8px] border border-[#B42318]/30 bg-[#FEF3F2] text-[#B42318] text-[12px] flex items-center gap-[6px]">
                  <Ban className="w-[14px] h-[14px] shrink-0" />
                  <span>External authority / action required — crew assignment disabled</span>
                </div>
              </div>
            ))}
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
                {canUpdateProgress &&
                  r.repairTask &&
                  ['Assigned', 'In Progress', 'Needs Rework'].includes(r.inspection.status) && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setWorkNotes(r.repairTask?.notes ?? '');
                        setAfterPhotos(r.evidence?.afterImageUrls ?? []);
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
        onClose={() => setAssignTarget(null)}
        title={assignTarget ? `Assign Repair · ${assignTarget.inspection.code}` : ''}
        subtitle={assignTarget ? `${assignTarget.road.code} · ${assignTarget.road.name}` : ''}
      >
        {assignTarget && (
          <form onSubmit={handleAssignSubmit} className="space-y-[16px]">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-medium">Road Responsibility</span>
              <RoadResponsibilityBadge type={assignTarget.road.responsibilityType} />
            </div>

            {assignTarget.road.responsibilityType === 'external' ? (
              <div className="p-[12px] border border-[#B42318]/40 bg-[#FEF3F2] text-[#B42318] text-[13px] space-y-[6px]">
                <div className="font-medium flex items-center gap-[6px]">
                  <Ban className="w-[15px] h-[15px]" />
                  External authority / action required
                </div>
                <p>
                  This road is marked outside your organisation&apos;s responsibility. It can be
                  tracked as an observation, but cannot be assigned as an authorised repair task.
                </p>
              </div>
            ) : (
              <>
                {isContractExpired(assignTarget) && (
                  <div className="p-[12px] border border-[#B54708]/40 bg-[#FFFAEB] text-[#B54708] text-[13px] space-y-[8px]">
                    <div className="font-medium flex items-center gap-[6px]">
                      <AlertTriangle className="w-[15px] h-[15px]" />
                      Contract coverage ended on {assignTarget.road.coverageEnd}
                    </div>
                    <label className="flex items-start gap-[8px] cursor-pointer text-[12px]">
                      <input
                        type="checkbox"
                        checked={contractOverrideConfirmed}
                        onChange={(e) => setContractOverrideConfirmed(e.target.checked)}
                        className="mt-[2px] accent-primary"
                      />
                      <span>Confirm authorised extension / work order override</span>
                    </label>
                    <input
                      value={contractOverrideNote}
                      onChange={(e) => setContractOverrideNote(e.target.value)}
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
                    value={crewId}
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
                    value={assignNotes}
                    onChange={(e) => setAssignNotes(e.target.value)}
                    className="w-full px-[10px] py-[9px] border border-outline rounded text-[13px]"
                  />
                </div>

                <ResponsibilityDisclaimer />

                <button
                  type="submit"
                  className="w-full py-[10px] rounded bg-primary text-on-primary text-[14px] font-medium hover:bg-primary-hover"
                >
                  Confirm & Assign Repair
                </button>
              </>
            )}
          </form>
        )}
      </Drawer>

      {/* Administrator Reassign Drawer */}
      <Drawer
        open={Boolean(reassignTarget)}
        onClose={() => setReassignTarget(null)}
        title={reassignTarget ? `Reassign · ${reassignTarget.inspection.code}` : ''}
      >
        <form onSubmit={handleReassignSubmit} className="space-y-[14px]">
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
            className="w-full py-[10px] rounded bg-primary text-on-primary text-[14px] font-medium"
          >
            Save Reassignment
          </button>
        </form>
      </Drawer>

      {/* Field Operations Team Job Update Drawer */}
      <Drawer
        open={Boolean(jobTarget)}
        onClose={() => setJobTarget(null)}
        title={jobTarget ? `Update Repair · ${jobTarget.inspection.code}` : ''}
        subtitle={jobTarget ? `${jobTarget.road.code} · ${jobTarget.road.name}` : ''}
      >
        {jobTarget && (
          <div className="space-y-[16px]">
            <StatusChip status={jobTarget.inspection.status} isOverdue={jobTarget.isOverdue} />

            <div className="bg-asphalt-950 border border-asphalt-700 p-[4px]">
              <img
                src={resolveMediaUrl(jobTarget.inspection.imageUrl)}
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

            {(jobTarget.inspection.status === 'Assigned' ||
              jobTarget.inspection.status === 'Needs Rework') && (
              <button
                type="button"
                onClick={() => handleCrewProgress('In Progress')}
                className="w-full py-[10px] rounded bg-primary text-on-primary text-[14px] font-medium hover:bg-primary-hover"
              >
                {jobTarget.inspection.status === 'Needs Rework'
                  ? 'Resume Repair Work (In Progress)'
                  : 'Start Repair Work (In Progress)'}
              </button>
            )}

            {jobTarget.inspection.status === 'In Progress' && (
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
                      onChange={handleCrewFileUpload}
                      className="sr-only"
                    />
                  </label>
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
                  disabled={afterPhotos.length === 0}
                  onClick={() => handleCrewProgress('Awaiting Verification')}
                  className="w-full py-[10px] rounded bg-primary text-on-primary text-[14px] font-medium hover:bg-primary-hover disabled:opacity-45 inline-flex items-center justify-center gap-[6px]"
                >
                  <CheckCircle2 className="w-[16px] h-[16px]" />
                  Submit for Verification
                </button>
              </div>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
};
