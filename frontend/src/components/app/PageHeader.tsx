import React from 'react';

interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  eyebrow,
  title,
  subtitle,
  actions,
}) => {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-[16px] pb-[20px] border-b border-outline">
      <div className="space-y-[4px]">
        {eyebrow && (
          <p className="font-mono text-[12px] uppercase tracking-[0.1em] text-on-surface-secondary">
            {eyebrow}
          </p>
        )}
        <h1 className="font-display text-[28px] sm:text-[32px] leading-[1.12] tracking-[-0.02em] font-medium text-on-surface">
          {title}
        </h1>
        {subtitle && (
          <p className="text-[14px] text-on-surface-secondary max-w-[66ch]">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-[10px] shrink-0">{actions}</div>}
    </div>
  );
};
