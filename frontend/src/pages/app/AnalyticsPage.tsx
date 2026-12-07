import React, { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, Download, Table as TableIcon } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { hasPermission } from '../../auth/rbac';
import { EmptyState } from '../../components/app/EmptyState';
import { PageHeader } from '../../components/app/PageHeader';
import { SkeletonBlock } from '../../components/app/Skeleton';
import { useToast } from '../../components/app/Toast';
import { dataRepository } from '../../services';
import type { InspectionEnriched } from '../../services/repository/DataRepository';
import type { AnalyticsSummary, RecurrenceFlag } from '../../types/domain';

function downloadCsv(filename: string, header: string[], rows: Array<Array<string | number>>) {
  const csv = [
    header.join(','),
    ...rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')),
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const AnalyticsPage: React.FC = () => {
  const { session, requestContext } = useAuth();
  const { pushToast } = useToast();
  const [items, setItems] = useState<InspectionEnriched[]>([]);
  const [recurrenceFlags, setRecurrenceFlags] = useState<RecurrenceFlag[]>([]);
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [daysFilter, setDaysFilter] = useState<'ALL' | '30' | '7'>('ALL');
  const [showTables, setShowTables] = useState(false);

  const loadAnalytics = useCallback(async () => {
    if (!requestContext) return;
    setLoading(true);
    setError(null);
    try {
      const [res, flags, analyticsSummary] = await Promise.all([
        dataRepository.listInspections(requestContext, { pageSize: 200 }),
        dataRepository.listRecurrenceFlags(requestContext),
        dataRepository.getAnalyticsSummary(requestContext),
      ]);
      setItems(res.items);
      setRecurrenceFlags(flags);
      setSummary(analyticsSummary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load analytics data.');
    } finally {
      setLoading(false);
    }
  }, [requestContext]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  if (!session) return null;
  const canExport = hasPermission(session.user.role, 'reports.export');

  const useServerSummary = daysFilter === 'ALL' && summary !== null;

  const cutoffMs =
    daysFilter === 'ALL'
      ? 0
      : Date.now() - Number(daysFilter) * 24 * 60 * 60 * 1000;

  const filtered =
    cutoffMs === 0
      ? items
      : items.filter((i) => new Date(i.inspection.submittedAt).getTime() >= cutoffMs);

  const statusCounts = [
    'New',
    'Under Review',
    'Assigned',
    'In Progress',
    'Awaiting Verification',
    'Verified',
    'Needs Rework',
    'Reopened',
  ].map((status) => ({
    name: status,
    count: useServerSummary
      ? summary.byStatus[status] ?? 0
      : filtered.filter((i) => i.inspection.status === status).length,
  }));

  const priorityData = [
    {
      name: 'Critical',
      count: useServerSummary
        ? summary.byPriorityBand['Critical'] ?? 0
        : filtered.filter((i) => i.priority?.band === 'Critical').length,
      color: '#B42318',
    },
    {
      name: 'High',
      count: useServerSummary
        ? summary.byPriorityBand['High'] ?? 0
        : filtered.filter((i) => i.priority?.band === 'High').length,
      color: '#B54708',
    },
    {
      name: 'Medium',
      count: useServerSummary
        ? summary.byPriorityBand['Medium'] ?? 0
        : filtered.filter((i) => i.priority?.band === 'Medium').length,
      color: '#8A6A00',
    },
    {
      name: 'Low',
      count: useServerSummary
        ? summary.byPriorityBand['Low'] ?? 0
        : filtered.filter((i) => i.priority?.band === 'Low').length,
      color: '#41537A',
    },
  ];

  const allDetections = filtered.flatMap((i) => i.detections);
  const reviewerDecisionsData = [
    {
      name: 'Confirmed',
      count: useServerSummary
        ? summary.byDetectionReviewStatus['confirmed'] ?? 0
        : allDetections.filter((d) => d.reviewStatus === 'confirmed').length,
      color: '#0058DD',
    },
    {
      name: 'Pending',
      count: useServerSummary
        ? summary.byDetectionReviewStatus['pending'] ?? 0
        : allDetections.filter((d) => d.reviewStatus === 'pending').length,
      color: '#6985B4',
    },
    {
      name: 'Rejected',
      count: useServerSummary
        ? summary.byDetectionReviewStatus['rejected'] ?? 0
        : allDetections.filter((d) => d.reviewStatus === 'rejected').length,
      color: '#D8DBE3',
    },
  ];
  const totalReviewedDetections = reviewerDecisionsData.reduce((acc, r) => acc + r.count, 0);

  const allDecisions = filtered.flatMap((i) => i.verificationDecisions);
  const verificationData = [
    {
      name: 'Verified',
      count: useServerSummary
        ? summary.byVerificationOutcome['Verified'] ?? 0
        : allDecisions.filter((d) => d.outcome === 'Verified').length,
      color: '#1E6B52',
    },
    {
      name: 'Needs Rework',
      count: useServerSummary
        ? summary.byVerificationOutcome['Needs Rework'] ?? 0
        : allDecisions.filter((d) => d.outcome === 'Needs Rework').length,
      color: '#B54708',
    },
    {
      name: 'Unable to Confirm',
      count: useServerSummary
        ? summary.byVerificationOutcome['Unable to Confirm'] ?? 0
        : allDecisions.filter((d) => d.outcome === 'Unable to Confirm').length,
      color: '#6985B4',
    },
  ];
  const totalVerificationDecisions = verificationData.reduce((acc, v) => acc + v.count, 0);

  const overdueCount = useServerSummary
    ? summary.overdueRepairsCount
    : filtered.filter((i) => i.isOverdue).length;
  const recurrenceByStatus = [
    {
      name: 'Pending',
      count: useServerSummary
        ? summary.pendingRecurrenceFlags
        : recurrenceFlags.filter((f) => f.status === 'pending').length,
    },
    {
      name: 'Confirmed',
      count: useServerSummary
        ? summary.confirmedRecurrenceFlags
        : recurrenceFlags.filter((f) => f.status === 'confirmed').length,
    },
    { name: 'Rejected', count: recurrenceFlags.filter((f) => f.status === 'rejected').length },
  ];

  const handleExportInspections = async () => {
    try {
      if (daysFilter === 'ALL' && requestContext) {
        const csv = await dataRepository.exportInspectionsCsv(requestContext);
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `roadwise-inspections-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        return;
      }
      downloadCsv(
        `roadwise-inspections-${new Date().toISOString().slice(0, 10)}.csv`,
        ['ID', 'Road', 'Status', 'Severity', 'Priority Score', 'Priority Band', 'Overdue'],
        filtered.map((i) => [
          i.inspection.code,
          i.road.code,
          i.inspection.status,
          i.inspection.severity ?? '',
          i.priority?.score ?? '',
          i.priority?.band ?? '',
          i.isOverdue ? 'Yes' : 'No',
        ])
      );
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to export inspections CSV.', 'error');
    }
  };

  const handleExportRepairs = () => {
    const repairs = filtered.filter((i) => i.repairTask !== null);
    downloadCsv(
      `roadwise-repairs-${new Date().toISOString().slice(0, 10)}.csv`,
      ['ID', 'Road', 'Crew', 'Due Date', 'Status', 'Overdue'],
      repairs.map((r) => [
        r.inspection.code,
        r.road.code,
        r.crew?.name ?? '',
        r.repairTask?.dueDate ?? '',
        r.inspection.status,
        r.isOverdue ? 'Yes' : 'No',
      ])
    );
  };

  return (
    <div className="space-y-[20px]">
      <PageHeader
        eyebrow="Analytics · Operational Insights"
        title="Analytics & Reports"
        subtitle="Derived statistics from organisation records. No predictions or extrapolations."
        actions={
          <div className="flex flex-wrap items-center gap-[8px]">
            <select
              aria-label="Date range filter"
              value={daysFilter}
              onChange={(e) => setDaysFilter(e.target.value as 'ALL' | '30' | '7')}
              className="px-[10px] py-[7px] border border-outline rounded text-[13px] bg-surface"
            >
              <option value="ALL">All time (n={items.length})</option>
              <option value="30">Last 30 days</option>
              <option value="7">Last 7 days</option>
            </select>
            <button
              type="button"
              onClick={() => setShowTables((t) => !t)}
              className={`inline-flex items-center gap-[6px] px-[12px] py-[7px] rounded border text-[13px] font-medium ${
                showTables ? 'border-primary bg-primary-tint text-primary' : 'border-outline bg-surface'
              }`}
            >
              <TableIcon className="w-[14px] h-[14px]" />
              {showTables ? 'Chart view' : 'Data tables'}
            </button>
            {canExport && (
              <>
                <button
                  type="button"
                  onClick={handleExportInspections}
                  className="inline-flex items-center gap-[6px] px-[12px] py-[7px] rounded border border-outline bg-surface text-[13px] font-medium hover:bg-surface-soft"
                >
                  <Download className="w-[14px] h-[14px]" />
                  Inspections CSV
                </button>
                <button
                  type="button"
                  onClick={handleExportRepairs}
                  className="inline-flex items-center gap-[6px] px-[12px] py-[7px] rounded border border-outline bg-surface text-[13px] font-medium hover:bg-surface-soft"
                >
                  <Download className="w-[14px] h-[14px]" />
                  Repairs CSV
                </button>
              </>
            )}
          </div>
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
            onClick={loadAnalytics}
            className="px-[10px] py-[5px] rounded bg-[#B42318] text-white text-[12px] font-medium"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-[16px]">
          <SkeletonBlock className="h-[280px]" />
          <SkeletonBlock className="h-[280px]" />
        </div>
      ) : !error && items.length === 0 && (summary?.totalInspections ?? 0) === 0 ? (
        <EmptyState
          title="No inspection data recorded yet"
          description="Submit road inspections to view live status, priority, verification, and recurrence statistics."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-[16px]">
          {/* 1. Status Distribution */}
          <div className="border border-outline bg-surface p-[16px] space-y-[10px]">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[16px] font-medium text-on-surface">
                Inspections by Status
              </h2>
              <span className="font-mono text-[11px] text-on-surface-secondary">
                Overdue: {overdueCount}
              </span>
            </div>
            {showTables ? (
              <table className="w-full text-[13px] border-collapse">
                <thead>
                  <tr className="border-b border-outline text-left font-mono text-[11px] uppercase text-on-surface-secondary">
                    <th className="py-[6px]">Status</th>
                    <th className="py-[6px] text-right">Count</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline">
                  {statusCounts.map((r) => (
                    <tr key={r.name}>
                      <td className="py-[6px]">{r.name}</td>
                      <td className="py-[6px] text-right font-mono tabular-nums">{r.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={statusCounts} margin={{ top: 8, right: 8, left: -16, bottom: 24 }}>
                    <CartesianGrid stroke="#ECEEF3" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10, fill: '#41537A' }}
                      angle={-25}
                      textAnchor="end"
                      interval={0}
                    />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#41537A' }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#0058DD" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* 2. Priority Distribution */}
          <div className="border border-outline bg-surface p-[16px] space-y-[10px]">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[16px] font-medium text-on-surface">
                Priority Distribution
              </h2>
              <span className="font-mono text-[11px] text-on-surface-secondary">
                Decision-support score
              </span>
            </div>
            {showTables ? (
              <table className="w-full text-[13px] border-collapse">
                <thead>
                  <tr className="border-b border-outline text-left font-mono text-[11px] uppercase text-on-surface-secondary">
                    <th className="py-[6px]">Band</th>
                    <th className="py-[6px] text-right">Count</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline">
                  {priorityData.map((r) => (
                    <tr key={r.name}>
                      <td className="py-[6px]">{r.name}</td>
                      <td className="py-[6px] text-right font-mono tabular-nums">{r.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={priorityData} margin={{ top: 8, right: 8, left: -16, bottom: 8 }}>
                    <CartesianGrid stroke="#ECEEF3" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#41537A' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#41537A' }} />
                    <Tooltip />
                    <Bar dataKey="count">
                      {priorityData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* 3. Reviewer decisions on AI suggestions (NOT model accuracy) */}
          <div className="border border-outline bg-surface p-[16px] space-y-[10px]">
            <div>
              <h2 className="font-display text-[16px] font-medium text-on-surface">
                Reviewer Decisions on AI Suggestions
              </h2>
              <p className="text-[12px] text-on-surface-secondary">
                Human review outcomes (n={totalReviewedDetections}). This is not a measure of model
                accuracy.
              </p>
            </div>
            {showTables ? (
              <table className="w-full text-[13px] border-collapse">
                <tbody className="divide-y divide-outline">
                  {reviewerDecisionsData.map((r) => (
                    <tr key={r.name}>
                      <td className="py-[6px]">{r.name}</td>
                      <td className="py-[6px] text-right font-mono tabular-nums">{r.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="h-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={reviewerDecisionsData} margin={{ top: 8, right: 8, left: -16, bottom: 8 }}>
                    <CartesianGrid stroke="#ECEEF3" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#41537A' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#41537A' }} />
                    <Tooltip />
                    <Bar dataKey="count">
                      {reviewerDecisionsData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* 4. Verification Outcomes & Recurrence Flags */}
          <div className="border border-outline bg-surface p-[16px] space-y-[14px]">
            <h2 className="font-display text-[16px] font-medium text-on-surface">
              Verification Outcomes & Recurrence Flags
            </h2>
            <div className="grid grid-cols-2 gap-[12px]">
              <div className="border border-outline p-[12px] space-y-[6px]">
                <div className="font-mono text-[11px] uppercase text-on-surface-secondary">
                  Verification (n={totalVerificationDecisions})
                </div>
                {verificationData.map((v) => (
                  <div key={v.name} className="flex justify-between text-[13px]">
                    <span>{v.name}</span>
                    <span className="font-mono tabular-nums font-medium">{v.count}</span>
                  </div>
                ))}
              </div>
              <div className="border border-outline p-[12px] space-y-[6px]">
                <div className="font-mono text-[11px] uppercase text-on-surface-secondary">
                  Recurrence Flags (n={recurrenceFlags.length})
                </div>
                {recurrenceByStatus.map((r) => (
                  <div key={r.name} className="flex justify-between text-[13px]">
                    <span>{r.name}</span>
                    <span className="font-mono tabular-nums font-medium">{r.count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
