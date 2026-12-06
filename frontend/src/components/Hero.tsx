import React, { useEffect, useState } from 'react';
import { HERO_STEPS } from '../data/landingContent';
import { IMAGE_MANIFEST } from '../data/imageManifest';
import { ArrowIcon, NumberedMarker } from './ui/Primitives';
import { SegmentTag } from './ui/RoadComponents';
import { motionEngine, usePrefersReducedMotion, useScrollProgress } from '../motion';

interface HeroProps {
  onAction?: (action: 'sign-in' | 'get-started') => void;
}

const CHAINAGE_MARKS = ['CH 0+000', 'CH 0+240', 'CH 0+480', 'CH 0+720'];

export const Hero: React.FC<HeroProps> = ({ onAction }) => {
  const [activeStep, setActiveStep] = useState<1 | 2 | 3 | 4>(1);
  const reduced = usePrefersReducedMotion();
  const [confidenceCount, setConfidenceCount] = useState<number>(reduced ? 94 : 0);
  const [stageRef, scrollProgress] = useScrollProgress<HTMLElement>({
    startOffset: 0,
    endOffset: -1,
  });

  const rw01 = IMAGE_MANIFEST['RW-01'];
  const current = HERO_STEPS[activeStep - 1];
  const parallaxY = reduced ? 0 : Math.round(scrollProgress * 44);

  useEffect(() => {
    if (reduced) {
      setConfidenceCount(94);
      return;
    }
    let startTs = 0;
    const timer = window.setTimeout(() => {
      const unsub = motionEngine.subscribeFrame((now) => {
        if (!startTs) startTs = now;
        const p = Math.min(1, (now - startTs) / 500);
        setConfidenceCount(Math.round(p * 94));
        if (p >= 1) unsub();
      });
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [reduced]);

  const handleExplore = () => {
    motionEngine.scrollToHash('#how-it-works');
  };

  const handleStripKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setActiveStep(HERO_STEPS[(idx + 1) % HERO_STEPS.length].step);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setActiveStep(HERO_STEPS[(idx + HERO_STEPS.length - 1) % HERO_STEPS.length].step);
    }
  };

  return (
    <div id="top" className="w-full bg-surface">
      {/* =====================================================================
          MOBILE HERO (< 768px)
          ===================================================================== */}
      <div className="md:hidden pt-[64px]">
        <div className="page-container pt-unit-24 pb-unit-32 flex flex-col items-start bg-[var(--hero-sky)]">
          <div className="inline-flex items-center gap-[12px] mb-unit-16">
            <span className="w-[24px] h-[1px] bg-on-surface" aria-hidden="true" />
            <span className="font-mono text-[12px] tracking-[0.14em] uppercase font-medium text-on-surface">
              Road Maintenance Intelligence
            </span>
          </div>

          <h1 className="font-display text-[38px] leading-[1.05] tracking-[-0.035em] font-medium text-on-surface mb-unit-16 max-w-[14ch]">
            Smarter roads begin with better intelligence.
          </h1>

          <p className="font-body text-[16px] leading-[1.55] text-on-surface-secondary mb-unit-24">
            ROADWISE AI helps road maintenance teams detect road damage, understand its severity,
            prioritise repairs and verify completed work through one intelligent platform.
          </p>

          <div className="w-full flex flex-col gap-[12px]">
            <button
              type="button"
              onClick={handleExplore}
              className="btn-arrow w-full h-[56px] px-[28px] rounded bg-primary text-on-primary text-[16px] font-medium inline-flex items-center justify-center gap-[10px] hover:bg-primary-hover transition-colors duration-300"
            >
              <span>Explore the Platform</span>
              <ArrowIcon />
            </button>
            <a
              href="#sign-in"
              onClick={(e) => {
                e.preventDefault();
                onAction?.('sign-in');
              }}
              className="w-full h-[56px] rounded border border-on-surface/30 text-[16px] font-medium text-on-surface hover:bg-surface transition-colors duration-300 inline-flex items-center justify-center"
            >
              Sign In
            </a>
          </div>
        </div>

        {/* Full-Bleed 4:5 Photograph */}
        <div className="relative w-full aspect-[4/5] overflow-hidden rounded-none bg-[var(--hero-sky)]">
          <img
            src={rw01.src}
            srcSet={rw01.srcSet}
            sizes="100vw"
            alt={rw01.alt}
            width={800}
            height={1000}
            loading="eager"
            fetchPriority="high"
            className="w-full h-full object-cover object-[66%_75%] rounded-none select-none"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[96px] bg-gradient-to-b from-[var(--hero-sky)] to-transparent"
          />

          <svg
            className="absolute inset-0 w-full h-full pointer-events-none"
            viewBox="0 0 800 1000"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M 288 680 L 395 662 L 510 672 L 580 710 L 598 760 L 560 812 L 458 838 L 330 830 L 242 796 L 216 746 L 240 698 Z"
              fill="#0058DD"
              fillOpacity="0.06"
              stroke="#0058DD"
              strokeWidth="2"
            />
            <g stroke="#0058DD" strokeWidth="1.5" fill="none">
              <path d="M 212 668 V 656 H 224" />
              <path d="M 590 656 H 602 V 668" />
              <path d="M 212 830 V 842 H 224" />
              <path d="M 590 842 H 602 V 830" />
            </g>
            <path d="M 395 662 V 608 H 425" fill="none" stroke="#0058DD" strokeWidth="1.5" />
          </svg>

          <SegmentTag
            segment="SEG-04 · CH 0+240"
            inspectionRef="INS-0412"
            title={current.tagTitle}
            className="absolute right-[20px] top-[50%] z-20"
          >
            {activeStep === 1 && (
              <div className="flex items-center gap-[8px]">
                <span className="font-mono text-[12px] tracking-[0.08em] uppercase text-on-surface-secondary tabular-nums whitespace-nowrap">
                  {confidenceCount}% Confidence
                </span>
                <span className="block w-[56px] h-[3px] bg-primary-tint overflow-hidden" aria-hidden="true">
                  <span className="block h-full w-[94%] bg-primary" />
                </span>
              </div>
            )}
          </SegmentTag>
        </div>

        {/* Mobile 4-segment stepper */}
        <section
          aria-label="Lifecycle Stepper"
          className="page-container py-unit-24 bg-surface border-b border-outline"
        >
          <div className="grid grid-cols-4 gap-unit-8 mb-unit-16">
            {HERO_STEPS.map((item, idx) => {
              const isActive = item.step === activeStep;
              return (
                <button
                  key={item.step}
                  type="button"
                  onClick={() => setActiveStep(item.step)}
                  onKeyDown={(e) => handleStripKeyDown(e, idx)}
                  aria-label={`Step ${item.num}: ${item.label}`}
                  aria-pressed={isActive}
                  className="py-[18px] flex items-center"
                >
                  <span
                    className={`block w-full rounded-none ${
                      isActive ? 'h-[3px] bg-primary' : 'h-[1px] bg-outline'
                    }`}
                  />
                </button>
              );
            })}
          </div>
          <div className="flex items-baseline justify-between gap-unit-16">
            <div className="flex items-baseline gap-[8px]">
              <NumberedMarker num={current.num} active />
              <span className="font-display text-[22px] font-medium text-on-surface">
                {current.label}
              </span>
            </div>
            <span className="type-mono-readout text-on-surface-secondary tabular-nums text-right">
              {current.mobileReadout}
            </span>
          </div>
        </section>
      </div>

      {/* =====================================================================
          TABLET & DESKTOP HERO (md / lg+)
          ===================================================================== */}
      <div className="hidden md:block">
        <section
          ref={stageRef}
          className="relative w-full h-[calc(100svh-124px)] min-h-[640px] max-h-[920px] overflow-hidden rounded-none bg-[var(--hero-sky)]"
        >
          {/* Full-bleed continuous highway photograph (zero white gap above) */}
          <div className="anim-img-wrap absolute inset-0 w-full h-full rounded-none">
            <img
              src={rw01.src}
              srcSet={rw01.srcSet}
              sizes={rw01.sizes}
              alt={rw01.alt}
              width={rw01.width}
              height={rw01.height}
              loading="eager"
              fetchPriority="high"
              style={{
                objectPosition: rw01.focalPoint,
                transformOrigin: activeStep === 2 ? '68% 82%' : 'center center',
                transform:
                  activeStep === 2
                    ? 'scale(1.1)'
                    : `translate3d(0, ${parallaxY}px, 0) scale(1)`,
                transition: 'transform 900ms cubic-bezier(0.33, 1, 0.68, 1)',
              }}
              className="anim-img-inner w-full h-full object-cover rounded-none select-none"
            />

            {/* Subtle top-left sky scrim for AA contrast over distant scrubland (no opaque block) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[56%] bg-gradient-to-b from-[#EAEFF5]/80 via-[#EAEFF5]/40 to-transparent"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-0 top-0 w-[62%] h-[72%] bg-gradient-to-r from-[#EAEFF5]/75 via-[#EAEFF5]/40 to-transparent"
              style={{
                WebkitMaskImage: 'linear-gradient(to bottom, black 55%, transparent 100%)',
                maskImage: 'linear-gradient(to bottom, black 55%, transparent 100%)',
              }}
            />

            {!reduced && (
              <div
                aria-hidden="true"
                className="anim-scan pointer-events-none absolute inset-y-0 left-0 w-[122px] opacity-0 flex justify-end"
              >
                <div className="w-[120px] h-full bg-gradient-to-r from-transparent to-primary/[0.06]" />
                <div className="w-[2px] h-full bg-primary" />
              </div>
            )}
          </div>

          {/* ONE LEFT-ALIGNED TEXT STACK ON SKY */}
          <div className="relative z-10 page-container pt-[88px] lg:pt-[96px] grid grid-cols-12 gap-x-unit-24">
            <div className="col-span-10 lg:col-span-8 flex flex-col items-start">
              <div className="inline-flex items-center gap-[12px] mb-[14px] lg:mb-[16px]">
                <span className="w-[24px] h-[1px] bg-on-surface" aria-hidden="true" />
                <span className="font-mono text-[13px] tracking-[0.14em] uppercase font-medium text-on-surface">
                  Road Maintenance Intelligence
                </span>
              </div>

              <h1
                aria-label="Smarter roads begin with better intelligence."
                className="type-hero-display text-on-surface max-w-[16ch]"
              >
                <span
                  aria-hidden="true"
                  className="block overflow-hidden pb-[0.08em] -mb-[0.08em]"
                  style={{ contain: 'paint' }}
                >
                  <span className="anim-rise-1">Smarter roads begin</span>
                </span>
                <span
                  aria-hidden="true"
                  className="block overflow-hidden pb-[0.08em] -mb-[0.08em]"
                  style={{ contain: 'paint' }}
                >
                  <span className="anim-rise-2">with better intelligence.</span>
                </span>
              </h1>

              <p className="font-body text-[18px] lg:text-[20px] leading-[1.5] text-on-surface-secondary max-w-[520px] mt-[20px] lg:mt-[24px] anim-fade-body">
                ROADWISE AI helps road maintenance teams detect road damage, understand its
                severity, prioritise repairs and verify completed work through one intelligent
                platform.
              </p>

              <div className="mt-[24px] lg:mt-[28px] flex items-center gap-[16px] anim-fade-body">
                <button
                  type="button"
                  onClick={handleExplore}
                  className="btn-arrow inline-flex items-center justify-center gap-[10px] h-[52px] lg:h-[56px] px-[28px] lg:px-[32px] rounded bg-primary text-on-primary text-[16px] font-medium transition-colors duration-300 ease-in-out hover:bg-primary-hover whitespace-nowrap"
                >
                  <span>Explore the Platform</span>
                  <ArrowIcon />
                </button>
                <a
                  href="#sign-in"
                  onClick={(e) => {
                    e.preventDefault();
                    onAction?.('sign-in');
                  }}
                  className="inline-flex items-center justify-center h-[52px] lg:h-[56px] px-[24px] lg:px-[28px] rounded border border-on-surface/30 text-[16px] font-medium text-on-surface bg-surface/85 hover:bg-surface transition-colors duration-300 whitespace-nowrap"
                >
                  Sign In
                </a>
              </div>
            </div>
          </div>

          {/* TIGHT POTHOLE ANNOTATION LAYER */}
          <svg
            className="pothole-group absolute inset-0 w-full h-full z-10 pointer-events-auto"
            viewBox="0 0 1440 800"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M 845 604 L 965 596 L 1095 612 L 1185 650 L 1205 696 L 1145 742 L 1015 756 L 875 738 L 790 692 L 775 642 Z"
              fill="#0058DD"
              fillOpacity="0.06"
            />
            <path
              className="boundary-path anim-boundary transition-[stroke-width] duration-200"
              d="M 845 604 L 965 596 L 1095 612 L 1185 650 L 1205 696 L 1145 742 L 1015 756 L 875 738 L 790 692 L 775 642 Z"
              fill="none"
              stroke="#0058DD"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <g stroke="#0058DD" strokeWidth="1.5" fill="none">
              <path d="M 771 602 V 590 H 783" />
              <path d="M 1197 590 H 1209 V 602" />
              <path d="M 771 748 V 760 H 783" />
              <path d="M 1197 760 H 1209 V 748" />
            </g>
            <path
              className="anim-leader"
              d="M 965 596 V 544 H 1015"
              fill="none"
              stroke="#0058DD"
              strokeWidth="1"
            />
          </svg>

          {/* ONE SegmentTag attached by short leader */}
          <SegmentTag
            segment="SEG-04 · CH 0+240"
            inspectionRef="INS-0412"
            title={current.tagTitle}
            className="anim-tag absolute z-20 right-[var(--page-gutter)] lg:right-auto lg:left-[70.5%] top-[62%]"
          >
            {activeStep === 1 && (
              <div className="flex items-center gap-[10px]">
                <span className="font-mono text-[13px] tracking-[0.06em] uppercase text-on-surface-secondary tabular-nums whitespace-nowrap">
                  {confidenceCount}% Confidence
                </span>
                <span className="block w-[80px] h-[3px] bg-primary-tint overflow-hidden" aria-hidden="true">
                  <span className="anim-bar block h-full w-full bg-primary" />
                </span>
              </div>
            )}
            {activeStep === 2 && (
              <div className="flex items-center gap-[4px]">
                <span className="w-[24px] h-[4px] bg-primary-tint" />
                <span className="w-[24px] h-[4px] bg-primary" />
                <span className="w-[24px] h-[4px] bg-primary-tint" />
                <span className="font-mono text-[13px] tracking-[0.06em] uppercase text-on-surface-secondary ml-[6px]">
                  Moderate
                </span>
              </div>
            )}
            {activeStep === 3 && (
              <div className="font-mono text-[13px] tracking-[0.06em] uppercase text-on-surface-secondary tabular-nums">
                Score 68 / 100 · High
              </div>
            )}
          </SegmentTag>

          {/* Single 12px mono caption bottom-left */}
          <div className="absolute left-[var(--page-gutter)] bottom-unit-16 z-20 bg-surface/[0.94] px-[10px] py-[4px] rounded-tag">
            <span className="type-mono-caption text-on-surface-secondary tabular-nums">
              {rw01.caption}
            </span>
          </div>
        </section>

        {/* FOUR-STEP READOUT STRIP with continuous dashed lane-line + sliding 3px blue segment */}
        <section
          aria-label="Lifecycle Readout Strip"
          className="w-full bg-surface border-b border-outline"
        >
          <div className="page-container pt-[16px] pb-[20px]">
            {/* Continuous dashed lane-line with sliding 3px solid blue active segment */}
            <div className="relative w-full h-[14px] mb-[12px]">
              <svg
                aria-hidden="true"
                viewBox="0 0 1200 4"
                preserveAspectRatio="none"
                className="w-full h-[2px] block mt-[6px]"
              >
                <line
                  x1="0"
                  y1="2"
                  x2="1200"
                  y2="2"
                  stroke="#D8DBE3"
                  strokeWidth="2"
                  strokeDasharray="16 12"
                />
              </svg>
              <div
                aria-hidden="true"
                className="absolute top-[5px] left-0 h-[3px] w-1/4 bg-primary transition-transform duration-450"
                style={{
                  transform: `translateX(${(activeStep - 1) * 100}%)`,
                  transitionTimingFunction: 'cubic-bezier(0.33, 1, 0.68, 1)',
                }}
              />
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-12 gap-unit-24">
              {HERO_STEPS.map((item, idx) => {
                const isActive = item.step === activeStep;
                return (
                  <button
                    key={item.step}
                    type="button"
                    onClick={() => setActiveStep(item.step)}
                    onKeyDown={(e) => handleStripKeyDown(e, idx)}
                    aria-pressed={isActive}
                    className="col-span-1 lg:col-span-3 text-left transition-colors duration-300"
                  >
                    <div className="flex items-center justify-between mb-[4px]">
                      <NumberedMarker num={item.num} active={isActive} />
                      <span className="font-mono text-[12px] tracking-[0.08em] text-on-surface-secondary">
                        {CHAINAGE_MARKS[idx]}
                      </span>
                    </div>
                    <div
                      className={`font-display text-[24px] leading-[1.2] font-medium mb-[4px] ${
                        isActive ? 'text-on-surface' : 'text-on-surface-secondary'
                      }`}
                    >
                      {item.label}
                    </div>
                    <div className="type-mono-readout text-on-surface-secondary tabular-nums">
                      {item.readout}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
