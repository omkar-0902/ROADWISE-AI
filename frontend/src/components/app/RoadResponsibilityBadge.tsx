import React from 'react';
import { Ban, Building2, FileCheck2 } from 'lucide-react';
import type { ResponsibilityType } from '../../types/domain';

const META: Record<
  ResponsibilityType,
  { label: string; style: string; Icon: React.FC<{ className?: string }> }
> = {
  client_owned: {
    label: 'Client-owned',
    style: 'border-primary/40 bg-primary-tint text-on-surface',
    Icon: Building2,
  },
  contract: {
    label: 'Contract',
    style: 'border-hairline-blue bg-surface text-on-surface',
    Icon: FileCheck2,
  },
  external: {
    label: 'External · Not authorised',
    style: 'border-[#B42318]/40 bg-[#FEF3F2] text-[#B42318]',
    Icon: Ban,
  },
};

export const RoadResponsibilityBadge: React.FC<{
  type: ResponsibilityType;
  className?: string;
}> = ({ type, className = '' }) => {
  const m = META[type];
  const Icon = m.Icon;
  return (
    <span
      className={`inline-flex items-center gap-[5px] px-[8px] py-[2px] rounded-tag border text-[12px] font-medium whitespace-nowrap ${m.style} ${className}`}
    >
      <Icon className="w-[12px] h-[12px] shrink-0" aria-hidden="true" />
      <span>{m.label}</span>
    </span>
  );
};

export const ResponsibilityDisclaimer: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <p
    className={`text-[12px] text-on-surface-secondary border-l-2 border-l-hairline-blue pl-[10px] py-[2px] ${className}`}
  >
    Responsibility is recorded as entered by your organisation. ROADWISE AI does not verify
    legal permission.
  </p>
);
