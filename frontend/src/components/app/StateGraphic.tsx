import React from 'react';

export type StateGraphicVariant = 'empty' | 'detection' | 'map' | 'verification' | 'error';

interface StateGraphicProps {
  variant?: StateGraphicVariant;
  className?: string;
}

/**
 * Editorial technical road graphic for empty/processing states.
 * Renders a crisp static SVG by default; optional Rive runtime slot can be added
 * only when .riv assets are supplied.
 */
export const StateGraphic: React.FC<StateGraphicProps> = ({
  variant = 'empty',
  className = '',
}) => {
  return (
    <svg
      width="88"
      height="56"
      viewBox="0 0 88 56"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect x="1" y="1" width="86" height="54" stroke="#D8DBE3" strokeWidth="1" fill="#F8F8FA" />
      {/* Road corridor */}
      <line x1="12" y1="20" x2="76" y2="20" stroke="#D8DBE3" strokeWidth="1" />
      <line x1="12" y1="36" x2="76" y2="36" stroke="#D8DBE3" strokeWidth="1" />
      <line
        x1="12"
        y1="28"
        x2="76"
        y2="28"
        stroke={variant === 'error' ? '#B42318' : '#6985B4'}
        strokeWidth="1.5"
        strokeDasharray="6 4"
      />
      {/* Corner inspection bracket */}
      <path
        d="M35 16 H31 V20 M53 16 H57 V20 M35 40 H31 V36 M53 40 H57 V36"
        stroke={variant === 'error' ? '#B42318' : '#0058DD'}
        strokeWidth="1.5"
      />
      <circle
        cx="44"
        cy="28"
        r="3"
        fill={variant === 'verification' ? '#1E6B52' : variant === 'error' ? '#B42318' : '#0058DD'}
      />
    </svg>
  );
};
