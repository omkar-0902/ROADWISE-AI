import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Camera, CheckCircle2, Download, Plus, Search, Wrench } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { hasPermission, isManagementRole } from '../../auth/rbac';
import { DataTable, type ColumnDef } from '../../components/app/DataTable';
import { Drawer } from '../../components/app/Drawer';
import { EmptyState } from '../../components/app/EmptyState';
import { PageHeader } from '../../components/app/PageHeader';
import { PriorityBar } from '../../components/app/PriorityBar';
import { RoadResponsibilityBadge } from '../../components/app/RoadResponsibilityBadge';
import { SegmentTag } from '../../components/app/SegmentTag';
import { SampleMark, StatusChip } from '../../components/app/StatusChip';
import { Timeline } from '../../components/app/Timeline';
import { useToast } from '../../components/app/Toast';
import { resolveMediaUrl } from '../../config/appConfig';
import { dataRepository } from '../../services';
import type { InspectionEnriched, InspectionListFilters } from '../../services/repository/DataRepository';
import type {
  ActivityEvent,
  InspectionStatus,
  PriorityBand,
  ResponsibilityType,
  Road,
  Severity,
} from '../../types/domain';

const ALL_STATUSES: InspectionStatus[] = [
  'New',
  'Under Review',
  'Assigned',
  'In Progress',
  'Awaiting Verification',
  'Verified',
  'Needs Rework',
  'Reopened',
];

export const InspectionsListPage: React.FC = () => {
  const { session, requestContext } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { pushToast } = useToast();

  const [roads, setRoads] = useState<Road[]>([]);
  const [rows, setRows] = useState<InspectionEnriched[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Field Inspector home sections (My Repairs & Recent Activity)
  const [myRepairs, setMyRepairs] = useState<InspectionEnriched[]>([]);
  const [recentActivity, setRecentActivity] = useState<ActivityEvent[]>([]);
  const [jobTarget, setJobTarget] = useState<InspectionEnriched | null>(null);
  const [workNotes, setWorkNotes] = useState('');
  const [afterPhotos, setAfterPhotos] = useState<string[]>([]);
  const [updatingJob, setUpdatingJob] = useState(false);

  const search = searchParams.get('q') ?? '';
  const status = (searchParams.get('status') as InspectionStatus | 'ALL') ?? 'ALL';
  const severity = (searchParams.get('severity') as Severity | 'ALL') ?? 'ALL';
  const priorityBand = (searchParams.get('priority') as PriorityBand | 'ALL') ?? 'ALL';
  const roadId = searchParams.get('roadId') ?? 'ALL';
  const responsibility = (searchParams.get('responsibility') as ResponsibilityType | 'ALL') ?? 'ALL';
  const overdueOnly = searchParams.get('overdue') === 'true';
  const sortBy = (searchParams.get('sortBy') as InspectionListFilters['sortBy']) ?? 'submittedAt';
  const sortDir = (searchParams.get('sortDir') as 'asc' | 'desc') ?? 'desc';
  const page = Number(searchParams.get('page') ?? '1');

  const updateParam = (key: string, val: string | null) => {
    const next = new URLSearchParams(searchParams);
    if (!val || val === 'ALL' || val === 'false') {
      next.delete(key);
    } else {
      next.set(key, val);
    }
    if (key !== 'page') next.delete('page');
    setSearchParams(next, { replace: true });
  };

  const isFieldInspector = session?.user.role === 'field_inspector';

  const loadData = useCallback(async () => {
    if (!requestContext) return;
    setLoading(true);
    setError(null);
    try {
      const [roadList, res, repairsList] = await Promise.all([
        dataRepository.listRoads(requestContext),
        dataRepository.listInspections(requestContext, {
          search,
          status,
          severity,
          priorityBand,
          roadId,
          responsibility,
          overdueOnly,
          sortBy,
          sortDir,
          page,
          pageSize: 12,
        }),
        isFieldInspector ? dataRepository.listRepairs(requestContext) : Promise.resolve([]),
      ]);
      setRoads(roadList);
      setRows(res.items);
      setTotal(res.total);
      setMyRepairs(repairsList);

      if (isFieldInspector && res.items.length > 0) {
        const activityLists = await Promise.all(
          res.items.slice(0, 3).map((item) =>
            dataRepository.listActivity(requestContext, item.inspection.id).catch(() => [])
          )
        );
        const merged = activityLists
          .flat()
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .slice(0, 6);
        setRecentActivity(merged);
      } else {
        setRecentActivity([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load inspections.');
    } finally {
      setLoading(false);
    }
  }, [
    requestContext,
    search,
    status,
    severity,
    priorityBand,
    roadId,
    responsibility,
    overdueOnly,
    sortBy,
    sortDir,
    page,
    isFieldInspector,
  ]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (!session) return null;

  const canExport = hasPermission(session.user.role, 'reports.export');
  const canCreate = hasPermission(session.user.role, 'inspection.create');
  const isManager = isManagementRole(session.user.role);

  const handleExportCsv = async () => {
    if (!requestContext) return;
    try {
      const csv = await dataRepository.exportInspectionsCsv(requestContext);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `roadwise-inspections-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export inspections CSV.');
    }
  };

  const handleInspectorPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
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

  const handleInspectorRepairProgress = async (
    nextStatus: 'In Progress' | 'Awaiting Verification'
  ) => {
    if (!requestContext || !jobTarget?.repairTask) return;
    setUpdatingJob(true);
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
      loadData();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    } finally {
      setUpdatingJob(false);
    }
  };

  const handleSort = (col: string) => {
    const nextDir = sortBy === col && sortDir === 'desc' ? 'asc' : 'desc';
    const next = new URLSearchParams(searchParams);
    next.set('sortBy', col);
    next.set('sortDir', nextDir);
    setSearchParams(next, { replace: true });
  };

  const columns: ColumnDef<InspectionEnriched>[] = [
    {
      key: 'code',
      header: 'ID',
      sortable: true,
      render: (r) => (
        <div className="flex items-center gap-[6px]">
          <SegmentTag>{r.inspection.code}</SegmentTag>
          {r.inspection.isSample && <SampleMark />}
        </div>
      ),
    },
    {
      key: 'road',
      header: 'Road / Segment',
      render: (r) => (
        <div>
          <div className="font-medium text-on-surface">
            {r.road.code} · {r.road.name}
          </div>
          <div className="font-mono text-[11px] text-on-surface-secondary">
            {r.inspection.chainage ? `${r.inspection.chainage} · ` : ''}
            {r.inspection.latitude.toFixed(4)}, {r.inspection.longitude.toFixed(4)}
          </div>
        </div>
      ),
    },
    {
      key: 'submittedAt',
      header: 'Date & Submitter',
      sortable: true,
      render: (r) => (
        <div>
          <div className="font-mono text-[12px] text-on-surface tabular-nums">
            {r.inspection.inspectionDate}
          </div>
          <div className="text-[12px] text-on-surface-secondary">{r.submitter.name}</div>
        </div>
      ),
    },
    {
      key: 'detections',
      header: 'Detections',
      render: (r) => {
        const confirmed = r.detections.filter((d) => d.reviewStatus === 'confirmed').length;
        return (
          <span className="font-mono text-[12px] tabular-nums">
            {confirmed}/{r.detections.length}
          </span>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (r) => (
        <StatusChip
          status={r.inspection.status}
          isOverdue={r.isOverdue}
          unableToConfirm={Boolean(r.inspection.unableToConfirmFlag)}
        />
      ),
    },
    {
      key: 'priorityScore',
      header: 'Priority',
      sortable: true,
      render: (r) =>
        r.priority ? (
          <PriorityBar score={r.priority.score} band={r.priority.band} compact />
        ) : (
          <span className="text-[12px] text-on-surface-secondary">—</span>
        ),
    },
    {
      key: 'responsibility',
      header: 'Responsibility',
      render: (r) => <RoadResponsibilityBadge type={r.road.responsibilityType} />,
    },
  ];

  const activeMyRepairs = myRepairs.filter((r) => r.repairTask !== null);

  return (
    <div className="space-y-[20px]">
      <PageHeader
        eyebrow={isManager ? 'All Organisation Reports' : 'Field Inspector · Scoped Workspace'}
        title={isManager ? 'Inspections & Reports' : 'My Inspections'}
        subtitle={
          isManager
            ? 'Search, filter, and inspect road damage reports across the maintenance lifecycle.'
            : 'Inspections you submitted or linked to your crews, your repair progress updates, and recent activity.'
        }
        actions={
          <>
            {canExport && (
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-[6px] px-[12px] py-[8px] rounded border border-outline bg-surface text-[13px] font-medium text-on-surface hover:bg-surface-soft"
              >
                <Download className="w-[15px] h-[15px]" />
                Export CSV
              </button>
            )}
            {canCreate && (
              <button
                type="button"
                onClick={() => navigate('/app/inspections/new')}
                className="inline-flex items-center gap-[6px] px-[16px] py-[9px] rounded bg-primary text-on-primary text-[14px] font-medium hover:bg-primary-hover"
              >
                <Plus className="w-[16px] h-[16px]" />
                New Inspection
              </button>
            )}
          </>
        }
      />

      {/* Filter bar */}
      <div className="border border-outline bg-surface p-[12px] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-[10px]">
        <div className="relative lg:col-span-2">
          <Search className="w-[15px] h-[15px] text-on-surface-secondary absolute left-[10px] top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => updateParam('q', e.target.value)}
            placeholder="Search ID, road, notes…"
            aria-label="Filter inspections by text"
            className="w-full pl-[32px] pr-[10px] py-[7px] border border-outline rounded text-[13px] bg-surface-soft focus:outline-none focus:border-primary"
          />
        </div>

        <select
          aria-label="Filter by status"
          value={status}
          onChange={(e) => updateParam('status', e.target.value)}
          className="px-[10px] py-[7px] border border-outline rounded text-[13px] bg-surface"
        >
          <option value="ALL">All statuses</option>
          {ALL_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by severity"
          value={severity}
          onChange={(e) => updateParam('severity', e.target.value)}
          className="px-[10px] py-[7px] border border-outline rounded text-[13px] bg-surface"
        >
          <option value="ALL">All severities</option>
          <option value="High">High</option>
          <option value="Moderate">Moderate</option>
          <option value="Low">Low</option>
        </select>

        <select
          aria-label="Filter by priority"
          value={priorityBand}
          onChange={(e) => updateParam('priority', e.target.value)}
          className="px-[10px] py-[7px] border border-outline rounded text-[13px] bg-surface"
        >
          <option value="ALL">All priorities</option>
          <option value="Critical">Critical (80–100)</option>
          <option value="High">High (60–79)</option>
          <option value="Medium">Medium (35–59)</option>
          <option value="Low">Low (0–34)</option>
        </select>

        <select
          aria-label="Filter by road"
          value={roadId}
          onChange={(e) => updateParam('roadId', e.target.value)}
          className="px-[10px] py-[7px] border border-outline rounded text-[13px] bg-surface"
        >
          <option value="ALL">All roads</option>
          {roads.map((r) => (
            <option key={r.id} value={r.id}>
              {r.code} · {r.name}
            </option>
          ))}
        </select>

        <label className="inline-flex items-center gap-[8px] px-[10px] py-[7px] border border-outline rounded text-[13px] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={overdueOnly}
            onChange={(e) => updateParam('overdue', e.target.checked ? 'true' : null)}
            className="accent-primary"
          />
          <span>Overdue only</span>
        </label>
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.inspection.id}
        loading={loading}
        error={error}
        onRetry={loadData}
        emptyTitle="No inspections match your filters"
        emptyDescription="Submit a new road inspection or adjust your search and filter criteria."
        sortBy={sortBy}
        sortDir={sortDir}
        onSort={handleSort}
        onRowClick={(r) => navigate(`/app/inspections/${r.inspection.id}`)}
        page={page}
        pageSize={12}
        total={total}
        onPageChange={(p) => updateParam('page', String(p))}
        mobileCard={(r) => (
          <div className="space-y-[8px]">
            <div className="flex items-center justify-between gap-[8px]">
              <SegmentTag>{r.inspection.code}</SegmentTag>
              <StatusChip status={r.inspection.status} isOverdue={r.isOverdue} />
            </div>
            <div className="text-[14px] font-medium text-on-surface">
              {r.road.code} · {r.road.name}
            </div>
            <div className="flex items-center justify-between text-[12px] text-on-surface-secondary">
              <span className="font-mono">{r.inspection.inspectionDate}</span>
              {r.priority && (
                <span className="font-mono">
                  {r.priority.band} ({r.priority.score})
                </span>
              )}
            </div>
          </div>
        )}
      />

      {/* Field Inspector Home Sections: My Repairs + Recent Activity */}
      {isFieldInspector && !loading && !error && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-[20px]">
          <section className="lg:col-span-7 border border-outline bg-surface p-[18px] space-y-[12px]">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[17px] font-medium text-on-surface inline-flex items-center gap-[8px]">
                <Wrench className="w-[17px] h-[17px] text-primary" />
                My Repairs ({activeMyRepairs.length})
              </h2>
              <button
                type="button"
                onClick={() => navigate('/app/repairs')}
                className="text-[13px] text-primary hover:underline"
              >
                Open My Repairs
              </button>
            </div>

            {activeMyRepairs.length === 0 ? (
              <EmptyState
                title="No repairs assigned yet"
                description="Repairs linked to your submitted inspections or assigned to your crews will appear here for progress updates and after-repair photo uploads."
              />
            ) : (
              <div className="divide-y divide-outline">
                {activeMyRepairs.map((item) => {
                  const canUpdate = ['Assigned', 'In Progress', 'Needs Rework'].includes(
                    item.inspection.status
                  );
                  return (
                    <div
                      key={item.inspection.id}
                      className="py-[10px] flex flex-wrap items-center justify-between gap-[10px]"
                    >
                      <div className="min-w-0 space-y-[3px]">
                        <div className="flex items-center gap-[8px]">
                          <SegmentTag>{item.inspection.code}</SegmentTag>
                          <span className="text-[13px] font-medium text-on-surface">
                            {item.road.code} · {item.crew?.name ?? 'Crew'}
                          </span>
                        </div>
                        <div className="font-mono text-[11px] text-on-surface-secondary">
                          Due {item.repairTask?.dueDate ?? '—'}
                        </div>
                      </div>
                      <div className="flex items-center gap-[8px]">
                        <StatusChip status={item.inspection.status} isOverdue={item.isOverdue} />
                        {canUpdate && (
                          <button
                            type="button"
                            onClick={() => {
                              setWorkNotes(item.repairTask?.notes ?? '');
                              setAfterPhotos(item.evidence?.afterImageUrls ?? []);
                              setJobTarget(item);
                            }}
                            className="px-[10px] py-[5px] rounded bg-primary text-on-primary text-[12px] font-medium hover:bg-primary-hover"
                          >
                            Update repair
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="lg:col-span-5 border border-outline bg-surface p-[18px] space-y-[12px]">
            <h2 className="font-display text-[17px] font-medium text-on-surface">
              Recent Activity
            </h2>
            {recentActivity.length === 0 ? (
              <p className="text-[13px] text-on-surface-secondary">
                No recent activity on your inspections yet.
              </p>
            ) : (
              <Timeline events={recentActivity} />
            )}
          </section>
        </div>
      )}

      {/* Field Inspector Repair Progress Drawer */}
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
              <label htmlFor="insp-crew-notes" className="block text-[13px] font-medium mb-[4px]">
                Work Notes
              </label>
              <textarea
                id="insp-crew-notes"
                rows={3}
                value={workNotes}
                onChange={(e) => setWorkNotes(e.target.value)}
                placeholder="Record materials used, patch dimensions, or site conditions…"
                className="w-full px-[10px] py-[8px] border border-outline rounded text-[13px]"
              />
            </div>

            {['Assigned', 'Needs Rework'].includes(jobTarget.inspection.status) && (
              <button
                type="button"
                disabled={updatingJob}
                onClick={() => handleInspectorRepairProgress('In Progress')}
                className="w-full py-[9px] rounded border border-primary text-primary text-[13px] font-medium hover:bg-primary-tint/40 disabled:opacity-50"
              >
                Mark In Progress
              </button>
            )}

            {jobTarget.inspection.status === 'In Progress' && (
              <div className="space-y-[10px] pt-[8px] border-t border-outline">
                <div className="text-[13px] font-medium">
                  After-Repair Evidence ({afterPhotos.length} photo(s))
                </div>
                <label className="cursor-pointer inline-flex items-center gap-[6px] px-[12px] py-[8px] rounded border border-outline bg-surface-soft text-[13px] font-medium hover:bg-primary-tint">
                  <Camera className="w-[15px] h-[15px] text-primary" />
                  Upload after photo
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    capture="environment"
                    onChange={handleInspectorPhotoUpload}
                    className="sr-only"
                  />
                </label>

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
                  disabled={afterPhotos.length === 0 || updatingJob}
                  onClick={() => handleInspectorRepairProgress('Awaiting Verification')}
                  className="w-full py-[10px] rounded bg-primary text-on-primary text-[14px] font-medium hover:bg-primary-hover disabled:opacity-45 inline-flex items-center justify-center gap-[6px]"
                >
                  <CheckCircle2 className="w-[15px] h-[15px]" />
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
