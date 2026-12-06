import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import type { InspectionStatus } from '../../types/domain';

export interface LifecycleCounts {
  New: number;
  'Under Review': number;
  Assigned: number;
  'In Progress': number;
  'Awaiting Verification': number;
  Verified: number;
  'Needs Rework': number;
  Reopened: number;
  overdue: number;
}

const MAIN_STAGES: Array<{ status: InspectionStatus; label: string }> = [
  { status: 'New', label: 'New' },
  { status: 'Under Review', label: 'Under Review' },
  { status: 'Assigned', label: 'Assigned' },
  { status: 'In Progress', label: 'In Progress' },
  { status: 'Awaiting Verification', label: 'Awaiting Verification' },
  { status: 'Verified', label: 'Verified' },
];

interface LifecycleRibbonProps {
  counts: LifecycleCounts;
  onSelectStatus?: (status: InspectionStatus | 'OVERDUE') => void;
}

/**
 * Shared signature element: road-ribbon graphic (two edge lines, dashed centre line)
 * divided into the 6 core lifecycle stages with live counts, plus exception flags.
 */
export const LifecycleRibbon: React.FC<LifecycleRibbonProps> = ({
  counts,
  onSelectStatus,
}) => {
  return (
    <section
      aria-label="Road maintenance lifecycle"
      className="border border-outline bg-surface p-[16px] sm:p-[20px] space-y-[14px]"
    >
      <div className="flex flex-wrap items-center justify-between gap-[10px]">
        <span className="font-mono text-[12px] uppercase tracking-[0.08em] text-on-surface-secondary">
          Maintenance Lifecycle
        </span>
        <div className="flex flex-wrap items-center gap-[8px]">
          {counts['Needs Rework'] > 0 && (
            <button
              type="button"
              onClick={() => onSelectStatus?.('Needs Rework')}
              className="inline-flex items-center gap-[5px] px-[8px] py-[2px] rounded-tag border border-[#B54708]/40 bg-[#FFFAEB] text-[#B54708] font-mono text-[12px] tabular-nums hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <RotateCcw className="w-[12px] h-[12px]" aria-hidden="true" />
              Needs Rework: {counts['Needs Rework']}
            </button>
          )}
          {counts.Reopened > 0 && (
            <button
              type="button"
              onClick={() => onSelectStatus?.('Reopened')}
              className="inline-flex items-center gap-[5px] px-[8px] py-[2px] rounded-tag border border-[#B42318]/30 bg-[#FEF3F2] text-[#B42318] font-mono text-[12px] tabular-nums hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Reopened: {counts.Reopened}
            </button>
          )}
          {counts.overdue > 0 && (
            <button
              type="button"
              onClick={() => onSelectStatus?.('OVERDUE')}
              className="inline-flex items-center gap-[5px] px-[8px] py-[2px] rounded-tag border border-[#B42318]/40 bg-[#FEF3F2] text-[#B42318] font-mono text-[12px] tabular-nums hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <AlertTriangle className="w-[12px] h-[12px]" aria-hidden="true" />
              Overdue: {counts.overdue}
            </button>
          )}
        </div>
      </div>

      {/* Road-ribbon graphic */}
      <div className="relative pt-[6px]">
        <div className="hidden md:block relative h-[14px] mb-[10px]" aria-hidden="true">
          <div className="absolute inset-x-0 top-0 h-[1px] bg-outline" />
          <div
            className="absolute inset-x-0 top-[6px] h-[2px]"
            style={{
              backgroundImage:
                'repeating-linear-gradient(to right, #6985B4 0 12px, transparent 12px 22px)',
            }}
          />
          <div className="absolute inset-x-0 bottom-0 h-[1px] bg-outline" />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-[8px]">
          {MAIN_STAGES.map((stage, idx) => {
            const count = counts[stage.status as keyof LifecycleCounts] ?? 0;
            return (
              <button
                key={stage.status}
                type="button"
                onClick={() => onSelectStatus?.(stage.status)}
                className="group text-left border border-outline bg-surface-soft/50 hover:bg-primary-tint/50 hover:border-primary/50 px-[12px] py-[10px] rounded-tag transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <div className="flex items-center justify-between gap-[6px]">
                  <span className="font-mono text-[11px] text-on-surface-secondary tabular-nums">
                    0{idx + 1}
                  </span>
                  <span className="font-mono text-[18px] font-medium text-on-surface tabular-nums group-hover:text-primary">
                    {count}
                  </span>
                </div>
                <div className="mt-[4px] text-[13px] font-medium text-on-surface truncate">
                  {stage.label}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
