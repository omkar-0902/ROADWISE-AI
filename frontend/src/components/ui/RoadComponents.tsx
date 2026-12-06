import React from 'react';
import type { ImageSlot } from '../../data/imageManifest';
import { EASE_OUT, usePrefersReducedMotion, useReveal } from '../../motion';

/* ============================================================================
   1. InspectionPoint: 12px ring (2px stroke) + 4px centre dot + mono chainage
   ============================================================================ */
export interface InspectionPointProps {
  chainage: string;
  active?: boolean;
  dark?: boolean;
  hollow?: boolean;
  onClick?: () => void;
  onMouseEnter?: () => void;
  onFocus?: () => void;
  className?: string;
  ariaLabel?: string;
}

export const InspectionPoint: React.FC<InspectionPointProps> = ({
  chainage,
  active = false,
  dark = false,
  hollow = false,
  onClick,
  onMouseEnter,
  onFocus,
  className = '',
  ariaLabel,
}) => {
  const ringBorder = active
    ? dark
      ? 'border-on-dark-accent'
      : 'border-primary'
    : dark
    ? 'border-marking-white/70'
    : 'border-on-surface';

  const dotFill = hollow
    ? 'bg-transparent'
    : active
    ? dark
      ? 'bg-on-dark-accent'
      : 'bg-primary'
    : dark
    ? 'bg-marking-white/70'
    : 'bg-on-surface';

  const labelColor = active
    ? dark
      ? 'text-on-dark-accent'
      : 'text-primary'
    : dark
    ? 'text-marking-white/80'
    : 'text-on-surface-secondary';

  const content = (
    <span className={`inline-flex items-center gap-[8px] ${className}`}>
      <span
        aria-hidden="true"
        className={`w-[12px] h-[12px] rounded-full border-2 flex items-center justify-center shrink-0 transition-transform duration-250 ${ringBorder}`}
        style={{ transform: active ? 'scale(1)' : 'scale(0.85)' }}
      >
        <span className={`w-[4px] h-[4px] rounded-full ${dotFill}`} />
      </span>
      <span className={`font-mono text-[12px] leading-[16px] tracking-[0.08em] uppercase whitespace-nowrap ${labelColor}`}>
        {chainage}
      </span>
    </span>
  );

  if (onClick || onMouseEnter || onFocus) {
    return (
      <button
        type="button"
        onClick={onClick}
        onMouseEnter={onMouseEnter}
        onFocus={onFocus}
        aria-label={ariaLabel || chainage}
        className="inline-flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 rounded-tag"
      >
        {content}
      </button>
    );
  }

  return content;
};

/* ============================================================================
   2. RoadRibbon: dual 1px edges (14px apart) + 2px dashed centre line + #0058DD fill
   ============================================================================ */
export interface RoadRibbonProps {
  orientation: 'vertical' | 'horizontal';
  progress: number; // 0..1
  dark?: boolean;
  className?: string;
}

export const RoadRibbon: React.FC<RoadRibbonProps> = ({
  orientation,
  progress,
  dark = false,
  className = '',
}) => {
  const reduced = usePrefersReducedMotion();
  const p = reduced ? 1 : Math.max(0, Math.min(1, progress));
  const edgeColor = dark ? 'rgba(244, 246, 250, 0.25)' : '#D8DBE3';
  const baseDashColor = dark ? 'rgba(244, 246, 250, 0.35)' : '#6985B4';
  const activeColor = dark ? '#9AC2FF' : '#0058DD';

  if (orientation === 'vertical') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 16 400"
        preserveAspectRatio="none"
        className={`w-[16px] h-full pointer-events-none ${className}`}
      >
        <line x1="1" y1="0" x2="1" y2="400" stroke={edgeColor} strokeWidth="1" />
        <line x1="15" y1="0" x2="15" y2="400" stroke={edgeColor} strokeWidth="1" />
        <line
          x1="8"
          y1="0"
          x2="8"
          y2="400"
          stroke={baseDashColor}
          strokeWidth="2"
          strokeDasharray="14 10"
        />
        <line
          x1="8"
          y1="0"
          x2="8"
          y2="400"
          stroke={activeColor}
          strokeWidth="2"
          strokeDasharray="400"
          strokeDashoffset={400 * (1 - p)}
        />
      </svg>
    );
  }

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1000 16"
      preserveAspectRatio="none"
      className={`w-full h-[16px] pointer-events-none ${className}`}
    >
      <line x1="0" y1="1" x2="1000" y2="1" stroke={edgeColor} strokeWidth="1" />
      <line x1="0" y1="15" x2="1000" y2="15" stroke={edgeColor} strokeWidth="1" />
      <line
        x1="0"
        y1="8"
        x2="1000"
        y2="8"
        stroke={baseDashColor}
        strokeWidth="2"
        strokeDasharray="14 10"
      />
      <line
        x1="0"
        y1="8"
        x2="1000"
        y2="8"
        stroke={activeColor}
        strokeWidth="2"
        strokeDasharray="1000"
        strokeDashoffset={1000 * (1 - p)}
      />
    </svg>
  );
};

/* ============================================================================
   3. LaneDivider: horizontal dashed centre-line divider drawing left-to-right once
   ============================================================================ */
export const LaneDivider: React.FC<{ dark?: boolean; className?: string }> = ({
  dark = false,
  className = '',
}) => {
  const [ref, revealed] = useReveal<HTMLDivElement>(true);
  const reduced = usePrefersReducedMotion();

  return (
    <div ref={ref} aria-hidden="true" className={`w-full overflow-hidden ${className}`}>
      <svg
        viewBox="0 0 1200 4"
        preserveAspectRatio="none"
        className="w-full h-[4px] block"
        style={{
          clipPath: reduced || revealed ? 'inset(0 0 0 0)' : 'inset(0 100% 0 0)',
          transition: reduced ? undefined : `clip-path 900ms ${EASE_OUT}`,
        }}
      >
        <line
          x1="0"
          y1="2"
          x2="1200"
          y2="2"
          stroke={dark ? 'rgba(244, 246, 250, 0.35)' : 'rgba(105, 133, 180, 0.5)'}
          strokeWidth="2"
          strokeDasharray="16 12"
        />
      </svg>
    </div>
  );
};

/* ============================================================================
   4. SegmentTag: AnnotationTag extended with segment/chainage + inspection ref
   ============================================================================ */
export const SegmentTag: React.FC<{
  title: string;
  segment?: string;
  inspectionRef?: string;
  children?: React.ReactNode;
  className?: string;
}> = ({ title, segment, inspectionRef, children, className = '' }) => (
  <div
    className={`bg-surface/[0.94] rounded-tag border-l-2 border-primary px-[14px] py-[10px] shadow-[0_2px_10px_rgba(54,64,86,0.06)] flex flex-col gap-[4px] ${className}`}
  >
    {(segment || inspectionRef) && (
      <span className="font-mono text-[12px] leading-[14px] tracking-[0.08em] uppercase text-on-surface-secondary">
        {[segment, inspectionRef].filter(Boolean).join(' · ')}
      </span>
    )}
    <span className="type-mono-caption text-on-surface whitespace-nowrap">{title}</span>
    {children}
  </div>
);

/* ============================================================================
   5. PhotoFrame: unified 0-radius image wrapper with art-directed sources & reveals
   ============================================================================ */
export type RevealVariant = 'wedge' | 'iris' | 'macro' | 'none';

export interface PhotoFrameProps {
  slot: ImageSlot;
  reveal?: RevealVariant;
  irisOrigin?: string;
  parallaxY?: number;
  priority?: boolean;
  className?: string;
  imgClassName?: string;
  caption?: string;
  children?: React.ReactNode;
}

export const PhotoFrame: React.FC<PhotoFrameProps> = ({
  slot,
  reveal = 'macro',
  irisOrigin = '50% 50%',
  parallaxY = 0,
  priority = false,
  className = '',
  imgClassName = '',
  caption,
  children,
}) => {
  const [ref, revealed] = useReveal<HTMLDivElement>(true);
  const reduced = usePrefersReducedMotion();

  const getClipPath = () => {
    if (reduced || reveal === 'none' || revealed) {
      return reveal === 'iris' ? `circle(150% at ${irisOrigin})` : 'inset(0 0 0 0)';
    }
    if (reveal === 'wedge') {
      const vx = slot.vanishingPoint?.vx ?? '62%';
      const hy = slot.vanishingPoint?.hy ?? '44%';
      return `polygon(${vx} ${hy}, ${vx} ${hy}, 100% 100%, 0% 100%)`;
    }
    if (reveal === 'iris') {
      return `circle(0% at ${irisOrigin})`;
    }
    return 'inset(0 100% 0 0)';
  };

  const duration =
    reveal === 'wedge' ? '1400ms' : reveal === 'iris' ? '1500ms' : '1000ms';

  return (
    <div
      ref={ref}
      className={`relative overflow-hidden rounded-none ${className}`}
      style={{ backgroundColor: slot.placeholderColor }}
    >
      <div
        className="w-full h-full"
        style={{
          clipPath: getClipPath(),
          transition:
            reduced || reveal === 'none'
              ? undefined
              : `clip-path ${duration} ${EASE_OUT}`,
        }}
      >
        <img
          src={slot.src}
          srcSet={slot.srcSet}
          sizes={slot.sizes}
          width={slot.width}
          height={slot.height}
          alt={slot.alt}
          loading="eager"
          fetchPriority={priority ? 'high' : undefined}
          decoding={priority ? 'sync' : 'async'}
          style={{
            objectPosition: slot.focalPoint,
            transform: `translate3d(0, ${parallaxY}px, 0) scale(${
              reduced || reveal === 'none' || revealed ? 1 : 1.08
            })`,
            transition: reduced ? undefined : `transform 1600ms ${EASE_OUT}`,
          }}
          className={`w-full h-full object-cover rounded-none select-none ${imgClassName}`}
        />
      </div>
      {children}
      {caption && (
        <div className="absolute left-[12px] bottom-[12px] z-20 bg-surface/[0.94] px-[10px] py-[4px] rounded-tag">
          <span className="type-mono-caption text-on-surface-secondary tabular-nums">
            {caption}
          </span>
        </div>
      )}
    </div>
  );
};
