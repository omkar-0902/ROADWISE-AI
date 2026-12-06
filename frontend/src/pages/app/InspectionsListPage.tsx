import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Download, Plus, Search } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { hasPermission } from '../../auth/rbac';
import { DataTable, type ColumnDef } from '../../components/app/DataTable';
import { PageHeader } from '../../components/app/PageHeader';
import { PriorityBar } from '../../components/app/PriorityBar';
import { RoadResponsibilityBadge } from '../../components/app/RoadResponsibilityBadge';
import { SegmentTag } from '../../components/app/SegmentTag';
import { SampleMark, StatusChip } from '../../components/app/StatusChip';
import { dataRepository } from '../../services';
import type { InspectionEnriched, InspectionListFilters } from '../../services/repository/DataRepository';
import type { InspectionStatus, PriorityBand, ResponsibilityType, Road } from '../../types/domain';

const ALL_STATUSES: InspectionStatus[] = [
  'New',
  'Under Review',
  'Assigned',
  'In Progress',
  'Awaiting Verification',
  'Verified',
  'Needs Rework',
  'Reopened',
  'Closed',
];

export const InspectionsListPage: React.FC = () => {
  const { session, requestContext } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [roads, setRoads] = useState<Road[]>([]);
  const [rows, setRows] = useState<InspectionEnriched[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const search = searchParams.get('q') ?? '';
  const status = (searchParams.get('status') as InspectionStatus | 'ALL') ?? 'ALL';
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

  const loadData = useCallback(async () => {
    if (!requestContext) return;
    setLoading(true);
    setError(null);
    try {
      const [roadList, res] = await Promise.all([
        dataRepository.listRoads(requestContext),
        dataRepository.listInspections(requestContext, {
          search,
          status,
          priorityBand,
          roadId,
          responsibility,
          overdueOnly,
          sortBy,
          sortDir,
          page,
          pageSize: 12,
        }),
      ]);
      setRoads(roadList);
      setRows(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load inspections.');
    } finally {
      setLoading(false);
    }
  }, [requestContext, search, status, priorityBand, roadId, responsibility, overdueOnly, sortBy, sortDir, page]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (!session) return null;

  const canExport = hasPermission(session.user.role, 'reports.export');
  const canCreate = hasPermission(session.user.role, 'inspection.create');

  const handleExportCsv = () => {
    const header = [
      'ID',
      'Road Code',
      'Road Name',
      'Responsibility',
      'Latitude',
      'Longitude',
      'Inspection Date',
      'Submitted By',
      'Confirmed Detections',
      'Status',
      'Overdue',
      'Priority Score',
      'Priority Band',
    ].join(',');
    const lines = rows.map((r) =>
      [
        r.inspection.code,
        r.road.code,
        `"${r.road.name.replace(/"/g, '""')}"`,
        r.road.responsibilityType,
        r.inspection.latitude,
        r.inspection.longitude,
        r.inspection.inspectionDate,
        `"${r.submitter.name}"`,
        r.detections.filter((d) => d.reviewStatus === 'confirmed').length,
        r.inspection.status,
        r.isOverdue ? 'Yes' : 'No',
        r.priority?.score ?? '',
        r.priority?.band ?? '',
      ].join(',')
    );
    const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `roadwise-inspections-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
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

  return (
    <div className="space-y-[18px]">
      <PageHeader
        eyebrow={
          session.user.role === 'administrator'
            ? 'All Organisation Reports'
            : 'My & Scoped Inspections'
        }
        title={session.user.role === 'administrator' ? 'Inspections & Reports' : 'My Inspections'}
        subtitle="Search, filter, and inspect road damage reports across the maintenance lifecycle."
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
                className="inline-flex items-center gap-[6px] px-[14px] py-[8px] rounded bg-primary text-on-primary text-[14px] font-medium hover:bg-primary-hover"
              >
                <Plus className="w-[16px] h-[16px]" />
                New inspection
              </button>
            )}
          </>
        }
      />

      {/* Filter bar */}
      <div className="border border-outline bg-surface p-[12px] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-[10px]">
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
    </div>
  );
};
