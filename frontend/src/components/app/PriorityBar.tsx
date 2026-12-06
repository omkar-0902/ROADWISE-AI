import React from 'react';
import { AlertOctagon, ArrowUpRight, Minus, ShieldAlert } from 'lucide-react';
import type { PriorityBand, PriorityFactors } from '../../types/domain';

interface PriorityBarProps {
  score: number;
  band: PriorityBand;
  factors?: PriorityFactors;
  showBreakdown?: boolean;
  compact?: boolean;
}

const BAND_META: Record<
  PriorityBand,
  { color: string; barColor: string; Icon: React.FC<{ className?: string }> }
> = {
  Critical: { color: 'text-[#B42318]', barColor: 'bg-[#B42318]', Icon: AlertOctagon },
  High: { color: 'text-[#B54708]', barColor: 'bg-[#B54708]', Icon: ShieldAlert },
  Medium: { color: 'text-[#8A6A00]', barColor: 'bg-[#8A6A00]', Icon: ArrowUpRight },
  Low: { color: 'text-on-surface-secondary', barColor: 'bg-hairline-blue', Icon: Minus },
};

export const PriorityBar: React.FC<PriorityBarProps> = ({
  score,
  band,
  factors,
  showBreakdown = false,
  compact = false,
}) => {
  const meta = BAND_META[band];
  const Icon = meta.Icon;

  return (
    <div className={compact ? 'min-w-[110px]' : 'space-y-[8px]'}>
      <div className="flex items-center justify-between gap-[8px]">
        <span className={`inline-flex items-center gap-[4px] text-[12px] font-medium ${meta.color}`}>
          <Icon className="w-[13px] h-[13px] shrink-0" aria-hidden="true" />
          <span>{band}</span>
        </span>
        <span className="font-mono text-[12px] text-on-surface tabular-nums font-medium">
          {score}/100
        </span>
      </div>

      <div
        className="w-full h-[5px] bg-surface-soft border border-outline/70 rounded-none overflow-hidden"
        role="progressbar"
        aria-valuenow={score}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Priority score ${score} out of 100 (${band})`}
      >
        <div
          className={`h-full ${meta.barColor}`}
          style={{ width: `${Math.max(4, Math.min(100, score))}%` }}
        />
      </div>

      {!compact && (
        <p className="font-mono text-[11px] text-on-surface-secondary">
          Prototype decision-support score
        </p>
      )}

      {showBreakdown && factors && (
        <dl className="grid grid-cols-2 gap-x-[16px] gap-y-[6px] pt-[8px] border-t border-outline text-[12px]">
          <div className="flex justify-between">
            <dt className="text-on-surface-secondary">Severity (max 35)</dt>
            <dd className="font-mono tabular-nums text-on-surface">{factors.severity}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-on-surface-secondary">Road importance (25)</dt>
            <dd className="font-mono tabular-nums text-on-surface">{factors.roadImportance}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-on-surface-secondary">Sensitive places (15)</dt>
            <dd className="font-mono tabular-nums text-on-surface">{factors.sensitivePlaces}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-on-surface-secondary">Recurrence (15)</dt>
            <dd className="font-mono tabular-nums text-on-surface">{factors.recurrence}</dd>
          </div>
          <div className="flex justify-between col-span-2">
            <dt className="text-on-surface-secondary">Waiting time (max 10)</dt>
            <dd className="font-mono tabular-nums text-on-surface">{factors.waitingTime}</dd>
          </div>
        </dl>
      )}
    </div>
  );
};
