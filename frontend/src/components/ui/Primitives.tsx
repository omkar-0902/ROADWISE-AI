import React, { useEffect, useRef } from 'react';
import {
  animateOnce,
  buildTranslateYKeyframes,
  MOTION_TIMING,
  RISE_CURVE,
  TITLE_CURVE,
  useMotionMultiplier,
  usePrefersReducedMotion,
  useReveal,
} from '../../motion';
import { Logo } from './Logo';

export type SectionTheme = 'white' | 'soft' | 'dark';

interface SectionProps {
  id: string;
  theme?: SectionTheme;
  labelledBy?: string;
  ariaLabel?: string;
  className?: string;
  children: React.ReactNode;
}

const themeClasses: Record<SectionTheme, string> = {
  white: 'bg-surface text-on-surface',
  soft: 'bg-surface-soft text-on-surface',
  dark: 'bg-on-surface text-surface',
};

/**
 * Standard 12/8/4-column section wrapper with fluid vertical padding:
 * clamp(80px, 8.5vw, 128px) desktop, 72px tablet, 64px mobile.
 */
export const Section: React.FC<SectionProps> = ({
  id,
  theme = 'white',
  labelledBy,
  ariaLabel,
  className = '',
  children,
}) => {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      aria-label={ariaLabel}
      className={`w-full py-[64px] md:py-[72px] lg:py-[clamp(80px,8.5vw,128px)] ${themeClasses[theme]} ${className}`}
    >
      {children}
    </section>
  );
};

interface ContainerProps {
  className?: string;
  children: React.ReactNode;
}

/**
 * Single consistent container: width 100%, max-width 1920px, padding-inline clamp(20px, 3.7vw, 56px).
 */
export const Container: React.FC<ContainerProps> = ({ className = '', children }) => (
  <div className={`page-container ${className}`}>
    {children}
  </div>
);

interface EyebrowProps {
  children: React.ReactNode;
  dark?: boolean;
  className?: string;
}

export const Eyebrow: React.FC<EyebrowProps> = ({ children, dark = false, className = '' }) => (
  <div className={`inline-flex items-center gap-[12px] ${className}`}>
    <span
      className={`w-[24px] h-[1px] ${dark ? 'bg-primary-dark-accent' : 'bg-on-surface'}`}
      aria-hidden="true"
    />
    <span
      className={`type-mono ${
        dark ? 'text-primary-dark-accent' : 'text-on-surface-secondary'
      }`}
    >
      {children}
    </span>
  </div>
);

interface SectionHeadingProps {
  id?: string;
  lines: string[];
  dark?: boolean;
  className?: string;
}

/**
 * ENTRANCE: Line-by-line mask reveal using measured TITLE_CURVE (880ms, 90ms stagger).
 * Full text kept accessible via aria-label; split spans are aria-hidden.
 */
export const SectionHeading: React.FC<SectionHeadingProps> = ({
  id,
  lines,
  dark = false,
  className = '',
}) => {
  const [ref, revealed] = useReveal<HTMLHeadingElement>(true);
  const lineRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const reduced = usePrefersReducedMotion();
  const hasAnimated = useRef(false);

  useEffect(() => {
    if (!revealed || reduced || hasAnimated.current) return;
    hasAnimated.current = true;
    lineRefs.current.forEach((el, i) => {
      if (!el) return;
      animateOnce(el, buildTranslateYKeyframes(TITLE_CURVE, 105, 0), {
        duration: MOTION_TIMING.headingLineDuration,
        delay: i * MOTION_TIMING.headingStagger,
        easing: 'linear',
      });
    });
  }, [revealed, reduced]);

  return (
    <h2
      ref={ref}
      id={id}
      aria-label={lines.join(' ')}
      className={`type-h2 ${dark ? 'text-surface' : 'text-on-surface'} ${className}`}
    >
      {lines.map((line, i) => (
        <span
          key={line}
          aria-hidden="true"
          className="block overflow-hidden pb-[0.12em] -mb-[0.12em]"
          style={{ contain: 'paint' }}
        >
          <span
            ref={(el) => {
              lineRefs.current[i] = el;
            }}
            className="reveal-mask-line"
            data-revealed={revealed ? 'true' : 'false'}
          >
            {line}
          </span>
        </span>
      ))}
    </h2>
  );
};

interface RevealProps {
  children: React.ReactNode;
  delayMs?: number;
  className?: string;
}

export const Reveal: React.FC<RevealProps> = ({ children, delayMs = 0, className = '' }) => {
  const [ref, revealed] = useReveal<HTMLDivElement>(true);
  const reduced = usePrefersReducedMotion();
  const mult = useMotionMultiplier();
  const hasAnimated = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!revealed || reduced || !el || hasAnimated.current) return;
    hasAnimated.current = true;
    animateOnce(el, buildTranslateYKeyframes(RISE_CURVE, Math.round(28 * mult), 0, true), {
      duration: MOTION_TIMING.riseDuration,
      delay: delayMs,
      easing: 'linear',
    });
  }, [revealed, reduced, mult, delayMs]);

  return (
    <div
      ref={ref}
      className={`reveal-rise ${className}`}
      data-revealed={revealed ? 'true' : 'false'}
    >
      {children}
    </div>
  );
};

interface ImageRevealProps {
  src: string;
  alt: string;
  width: number;
  height: number;
  className?: string;
  imgClassName?: string;
  priority?: boolean;
}

/**
 * ENTRANCE: Clip-path image reveal with inner scale 1.08 -> 1.0 (0px radius).
 */
export const ImageReveal: React.FC<ImageRevealProps> = ({
  src,
  alt,
  width,
  height,
  className = '',
  imgClassName = '',
  priority = false,
}) => {
  const [ref, revealed] = useReveal<HTMLDivElement>(true);
  return (
    <div
      ref={ref}
      className={`reveal-img overflow-hidden rounded-none bg-surface-soft ${className}`}
      data-revealed={revealed ? 'true' : 'false'}
    >
      <img
        src={src}
        alt={alt}
        width={width}
        height={height}
        loading={priority ? 'eager' : 'lazy'}
        decoding={priority ? 'sync' : 'async'}
        className={`reveal-img-inner w-full h-full object-cover rounded-none select-none ${imgClassName}`}
      />
    </div>
  );
};

export const Hairline: React.FC<{ dark?: boolean; className?: string }> = ({
  dark = false,
  className = '',
}) => (
  <div
    aria-hidden="true"
    className={`w-full h-[1px] ${dark ? 'bg-surface/20' : 'bg-outline'} ${className}`}
  />
);

/**
 * Single reusable AnnotationTag component (white 94%, 2px blue left border, 12-13px mono, 10x14px pad, subtle shadow).
 */
export const AnnotationTag: React.FC<{
  title: string;
  children?: React.ReactNode;
  className?: string;
}> = ({ title, children, className = '' }) => (
  <div
    className={`bg-surface/[0.94] rounded-tag border-l-2 border-primary px-[14px] py-[10px] shadow-[0_2px_10px_rgba(54,64,86,0.06)] flex flex-col gap-[6px] ${className}`}
  >
    <span className="type-mono-caption text-on-surface whitespace-nowrap">{title}</span>
    {children}
  </div>
);

/**
 * Consistent 13px mono numbered marker ("01" style).
 */
export const NumberedMarker: React.FC<{
  num: string;
  active?: boolean;
  dark?: boolean;
  className?: string;
}> = ({ num, active = false, dark = false, className = '' }) => (
  <span
    className={`font-mono text-[13px] leading-[18px] tracking-[0.06em] font-medium tabular-nums ${
      active
        ? dark
          ? 'text-primary-dark-accent'
          : 'text-primary'
        : dark
        ? 'text-surface/80'
        : 'text-on-surface-secondary'
    } ${className}`}
  >
    {num}
  </span>
);

/**
 * Status indicator: 8px dot + 13px label; blue marks active/flagged only.
 */
export const StatusIndicator: React.FC<{
  label: string;
  active?: boolean;
  className?: string;
}> = ({ label, active = false, className = '' }) => (
  <span className={`inline-flex items-center gap-[8px] ${className}`}>
    <span
      aria-hidden="true"
      className={`w-[8px] h-[8px] rounded-full shrink-0 ${
        active ? 'bg-primary' : 'bg-outline'
      }`}
    />
    <span
      className={`type-mono-readout font-medium ${
        active ? 'text-primary' : 'text-on-surface-secondary'
      }`}
    >
      {label}
    </span>
  </span>
);

export const ArrowIcon: React.FC = () => (
  <span className="arrow-swap" aria-hidden="true">
    <svg className="arrow-swap-primary" width="14" height="14" viewBox="0 0 14 14" fill="none">
      <path
        d="M2.5 7H11.5M11.5 7L7.5 3M11.5 7L7.5 11"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="square"
      />
    </svg>
    <svg className="arrow-swap-clone" width="14" height="14" viewBox="0 0 14 14" fill="none">
      <path
        d="M2.5 7H11.5M11.5 7L7.5 3M11.5 7L7.5 11"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="square"
      />
    </svg>
  </span>
);

/**
 * Reusable Primary Button (52px high, 28px horizontal padding, 4px radius, 15px text, arrow swap).
 */
export const PrimaryButton: React.FC<{
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
  compact?: boolean;
}> = ({ children, onClick, className = '', compact = false }) => (
  <button
    type="button"
    onClick={onClick}
    className={`btn-arrow inline-flex items-center justify-center gap-[10px] ${
      compact ? 'h-[44px] px-[22px]' : 'h-[52px] px-[28px]'
    } rounded bg-primary text-on-primary type-button transition-colors duration-300 ease-in-out hover:bg-primary-hover whitespace-nowrap ${className}`}
  >
    <span>{children}</span>
    <ArrowIcon />
  </button>
);

export const BrandMark: React.FC<{ dark?: boolean }> = ({ dark = false }) => (
  <Logo variant="lockup" theme={dark ? 'dark' : 'light'} href="" />
);
