import React from 'react';

export interface LogoProps {
  variant?: 'lockup' | 'mark';
  theme?: 'light' | 'dark' | 'mono';
  size?: number;
  href?: string;
  onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  className?: string;
}

/**
 * ROADWISE AI "Framed Road" brand mark & lockup.
 * 40x40 grid: 4 detection corner brackets (#0058DD) enclosing a #364056 perspective road
 * with 3 perspective-shortening centre-line dashes.
 */
export const Logo: React.FC<LogoProps> = ({
  variant = 'lockup',
  theme = 'light',
  size = 36,
  href = '#top',
  onClick,
  className = '',
}) => {
  const isDark = theme === 'dark';
  const isMono = theme === 'mono';

  const bracketColor = isMono
    ? 'currentColor'
    : isDark
    ? 'var(--color-primary-dark-accent)'
    : 'var(--color-primary)';

  const roadColor = isMono
    ? 'currentColor'
    : isDark
    ? 'var(--color-surface)'
    : 'var(--color-on-surface)';

  const dashColor = isMono
    ? 'var(--color-surface)'
    : isDark
    ? 'var(--color-on-surface)'
    : 'var(--color-surface)';

  const wordmarkColor = isMono
    ? 'currentColor'
    : isDark
    ? 'text-surface'
    : 'text-on-surface';

  const aiColor = isMono
    ? 'currentColor'
    : isDark
    ? 'text-primary-dark-accent'
    : 'text-primary';

  const content = (
    <span className={`inline-flex items-center gap-[12px] ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Solid perspective road trapezoid */}
        <polygon points="15.5,9 24.5,9 33,36 7,36" fill={roadColor} />
        {/* 3 perspective-shortening lane-marking dashes */}
        <rect x="19.1" y="12.5" width="1.8" height="3.5" fill={dashColor} />
        <rect x="18.9" y="19" width="2.2" height="5.5" fill={dashColor} />
        <rect x="18.7" y="27.5" width="2.6" height="7" fill={dashColor} />
        {/* 4 detection corner brackets (9-unit arms, 2.5 stroke, square caps, inset 2) */}
        <g stroke={bracketColor} strokeWidth="2.5" strokeLinecap="square" fill="none">
          <path d="M 2 11 V 2 H 11" />
          <path d="M 29 2 H 38 V 11" />
          <path d="M 2 29 V 38 H 11" />
          <path d="M 29 38 H 38 V 29" />
        </g>
      </svg>

      {variant === 'lockup' && (
        <span
          className={`font-wordmark text-[18px] sm:text-[19px] leading-none font-semibold tracking-[0.08em] uppercase whitespace-nowrap ${wordmarkColor}`}
        >
          ROADWISE&#8202;<span className={aiColor}>AI</span>
        </span>
      )}
    </span>
  );

  if (!href) {
    return (
      <span aria-label="ROADWISE AI" className="inline-flex items-center">
        {content}
      </span>
    );
  }

  return (
    <a
      href={href}
      onClick={onClick}
      aria-label="ROADWISE AI — Back to top"
      className="inline-flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 rounded-tag"
    >
      {content}
    </a>
  );
};
