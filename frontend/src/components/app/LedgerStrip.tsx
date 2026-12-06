import React from 'react';

export interface LedgerMetric {
  label: string;
  value: number;
  onClick?: () => void;
  tone?: 'default' | 'warning' | 'critical';
}

export const LedgerStrip: React.FC<{ items: LedgerMetric[] }> = ({ items }) => {
  return (
    <div className="border border-outline bg-surface grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-outline">
      {items.map((item) => {
        const valColor =
          item.tone === 'critical'
            ? 'text-[#B42318]'
            : item.tone === 'warning'
            ? 'text-[#B54708]'
            : 'text-on-surface';

        const inner = (
          <div className="px-[16px] py-[14px] flex flex-col gap-[4px] text-left w-full">
            <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-on-surface-secondary truncate">
              {item.label}
            </span>
            <span className={`font-mono text-[24px] leading-[1.1] font-medium tabular-nums ${valColor}`}>
              {item.value}
            </span>
          </div>
        );

        if (item.onClick) {
          return (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              className="hover:bg-surface-soft transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
            >
              {inner}
            </button>
          );
        }

        return <div key={item.label}>{inner}</div>;
      })}
    </div>
  );
};
