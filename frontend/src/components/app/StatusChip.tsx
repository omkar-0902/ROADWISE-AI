import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CircleDot,
  Clock,
  Eye,
  HelpCircle,
  RotateCcw,
  Wrench,
  XCircle,
} from 'lucide-react';
import type { InspectionStatus } from '../../types/domain';

interface StatusChipProps {
  status: InspectionStatus;
  isOverdue?: boolean;
  unableToConfirm?: boolean;
  className?: string;
}

const STATUS_CONFIG: Record<
  InspectionStatus,
  { bg: string; text: string; border: string; Icon: React.FC<{ className?: string }> }
> = {
  New: {
    bg: 'bg-primary-tint',
    text: 'text-primary',
    border: 'border-primary/30',
    Icon: CircleDot,
  },
  'Under Review': {
    bg: 'bg-surface-soft',
    text: 'text-on-surface',
    border: 'border-outline',
    Icon: Eye,
  },
  Assigned: {
    bg: 'bg-primary-tint',
    text: 'text-on-surface',
    border: 'border-primary/30',
    Icon: Clock,
  },
  'In Progress': {
    bg: 'bg-primary-tint',
    text: 'text-primary',
    border: 'border-primary/40',
    Icon: Wrench,
  },
  'Awaiting Verification': {
    bg: 'bg-[#FFFAEB]',
    text: 'text-[#B54708]',
    border: 'border-[#B54708]/30',
    Icon: Eye,
  },
  Verified: {
    bg: 'bg-[#ECFDF5]',
    text: 'text-[#1E6B52]',
    border: 'border-[#1E6B52]/30',
    Icon: CheckCircle2,
  },
  'Needs Rework': {
    bg: 'bg-[#FFFAEB]',
    text: 'text-[#B54708]',
    border: 'border-[#B54708]/40',
    Icon: RotateCcw,
  },
  Reopened: {
    bg: 'bg-[#FEF3F2]',
    text: 'text-[#B42318]',
    border: 'border-[#B42318]/30',
    Icon: AlertTriangle,
  },
  Closed: {
    bg: 'bg-surface-soft',
    text: 'text-on-surface-secondary',
    border: 'border-outline',
    Icon: XCircle,
  },
};

export const StatusChip: React.FC<StatusChipProps> = ({
  status,
  isOverdue = false,
  unableToConfirm = false,
  className = '',
}) => {
  const cfg = STATUS_CONFIG[status];
  const Icon = cfg.Icon;

  return (
    <span className={`inline-flex flex-wrap items-center gap-[6px] ${className}`}>
      <span
        className={`inline-flex items-center gap-[5px] px-[8px] py-[2px] rounded-tag border text-[12px] font-medium leading-[18px] whitespace-nowrap ${cfg.bg} ${cfg.text} ${cfg.border}`}
      >
        <Icon className="w-[13px] h-[13px] shrink-0" aria-hidden="true" />
        <span>{status}</span>
      </span>

      {isOverdue && (
        <span className="inline-flex items-center gap-[4px] px-[6px] py-[2px] rounded-tag border border-[#B42318]/40 bg-[#FEF3F2] text-[#B42318] font-mono text-[11px] uppercase tracking-[0.04em] whitespace-nowrap">
          <AlertTriangle className="w-[11px] h-[11px] shrink-0" aria-hidden="true" />
          Overdue
        </span>
      )}

      {unableToConfirm && status === 'Awaiting Verification' && (
        <span className="inline-flex items-center gap-[4px] px-[6px] py-[2px] rounded-tag border border-hairline-blue text-on-surface-secondary bg-surface font-mono text-[11px] uppercase tracking-[0.04em] whitespace-nowrap">
          <HelpCircle className="w-[11px] h-[11px] shrink-0" aria-hidden="true" />
          Unable to confirm
        </span>
      )}
    </span>
  );
};

export const SampleMark: React.FC<{ className?: string }> = ({ className = '' }) => (
  <span
    className={`inline-flex items-center px-[6px] py-[1px] rounded-tag border border-outline bg-surface-soft text-on-surface-secondary font-mono text-[11px] uppercase tracking-[0.06em] whitespace-nowrap ${className}`}
    title="Seeded sample record for demonstration"
  >
    Sample
  </span>
);
