import React from 'react';
import { StateGraphic, type StateGraphicVariant } from './StateGraphic';

interface EmptyStateProps {
  title: string;
  description: string;
  variant?: StateGraphicVariant;
  action?: React.ReactNode;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  variant = 'empty',
  action,
  className = '',
}) => {
  return (
    <div
      className={`border border-outline bg-surface px-[24px] py-[40px] flex flex-col items-center text-center gap-[12px] ${className}`}
    >
      <StateGraphic variant={variant} />
      <h2 className="font-display text-[18px] font-medium text-on-surface">{title}</h2>
      <p className="text-[14px] text-on-surface-secondary max-w-[46ch]">{description}</p>
      {action && <div className="pt-[6px]">{action}</div>}
    </div>
  );
};
