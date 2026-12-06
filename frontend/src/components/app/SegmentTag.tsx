import React from 'react';

interface SegmentTagProps {
  children: React.ReactNode;
  accent?: boolean;
  dark?: boolean;
  className?: string;
}

/**
 * Mono identifier / chainage tag reusing the landing page annotation tag style.
 * Shape: 2px radius, 1px hairline border, 2px #0058DD left border when accented.
 */
export const SegmentTag: React.FC<SegmentTagProps> = ({
  children,
  accent = true,
  dark = false,
  className = '',
}) => {
  const base = dark
    ? 'bg-asphalt-800 border-asphalt-700 text-marking-white'
    : 'bg-surface border-outline text-on-surface';
  const left = accent
    ? dark
      ? 'border-l-2 border-l-on-dark-accent'
      : 'border-l-2 border-l-primary'
    : '';

  return (
    <span
      className={`inline-flex items-center gap-[6px] px-[8px] py-[2px] border ${left} ${base} rounded-tag font-mono text-[12px] leading-[16px] tracking-[0.04em] uppercase tabular-nums whitespace-nowrap ${className}`}
    >
      {children}
    </span>
  );
};
