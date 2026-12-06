import React, { useEffect, useRef, useState } from 'react';
import { HOW_IT_WORKS_CONTENT } from '../../data/landingContent';
import { IMAGE_MANIFEST } from '../../data/imageManifest';
import {
  Container,
  Eyebrow,
  NumberedMarker,
  Reveal,
  Section,
  SectionHeading,
  StatusIndicator,
} from '../ui/Primitives';
import {
  InspectionPoint,
  PhotoFrame,
  RoadRibbon,
  SegmentTag,
} from '../ui/RoadComponents';
import {
  HOVER_CROSSFADE,
  MOTION_TIMING,
  useMotionFrame,
  usePrefersReducedMotion,
  useReveal,
  useScrollProgress,
} from '../../motion';

type PrioritiseTab = 'priority' | 'map' | 'responsibility' | 'status';

export const HowItWorksSection: React.FC = () => {
  const [journeyRef, ribbonProgress] = useScrollProgress<HTMLDivElement>({
    startOffset: 0.65,
    endOffset: 0.25,
  });
  const reduced = usePrefersReducedMotion();

  // Stage 02 interactive state
  const [noDetectionMode, setNoDetectionMode] = useState(false);

  // Stage 03 interactive tab
  const [prioritiseTab, setPrioritiseTab] = useState<PrioritiseTab>('priority');

  // Stage 04 interactive before/after slider
  const sliderStageRef = useRef<HTMLDivElement | null>(null);
  const [sliderRevealRef, sliderInView] = useReveal<HTMLDivElement>(true);
  const targetPctRef = useRef<number>(50);
  const displayPctRef = useRef<number>(50);
  const [splitPct, setSplitPct] = useState<number>(50);
  const [hasInteracted, setHasInteracted] = useState<boolean>(false);
  const [dragging, setDragging] = useState<boolean>(false);

  const { detect, understand, prioritise, verify } = HOW_IT_WORKS_CONTENT.stages;
  const rw02 = IMAGE_MANIFEST['RW-02'];
  const rw03 = IMAGE_MANIFEST['RW-03'];
  const rw05 = IMAGE_MANIFEST['RW-05'];
  const rw06 = IMAGE_MANIFEST['RW-06'];
  const rw07 = IMAGE_MANIFEST['RW-07-LIGHT'];
  const rw08 = IMAGE_MANIFEST['RW-08'];

  // Intro demonstration on Verify slider (cancelled immediately on input)
  useEffect(() => {
    if (reduced || hasInteracted || !sliderInView) return;
    const t1 = window.setTimeout(() => { targetPctRef.current = 72; }, 250);
    const t2 = window.setTimeout(() => { targetPctRef.current = 34; }, 1050);
    const t3 = window.setTimeout(() => { targetPctRef.current = 50; }, 1950);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [sliderInView, hasInteracted, reduced]);

  useMotionFrame(() => {
    if (reduced) {
      if (displayPctRef.current !== targetPctRef.current) {
        displayPctRef.current = targetPctRef.current;
        setSplitPct(targetPctRef.current);
      }
      return;
    }
    const diff = targetPctRef.current - displayPctRef.current;
    if (Math.abs(diff) > 0.08) {
      displayPctRef.current += diff * 0.2;
      setSplitPct(Math.round(displayPctRef.current * 10) / 10);
    } else if (displayPctRef.current !== targetPctRef.current) {
      displayPctRef.current = targetPctRef.current;
      setSplitPct(targetPctRef.current);
    }
  });

  const updateFromClientX = (clientX: number) => {
    const el = sliderStageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    targetPctRef.current = Math.round(pct * 10) / 10;
  };

  useEffect(() => {
    if (!dragging) return;
    const onPointerMove = (e: PointerEvent) => updateFromClientX(e.clientX);
    const onPointerUp = () => setDragging(false);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [dragging]);

  const handleSliderKeyDown = (e: React.KeyboardEvent) => {
    setHasInteracted(true);
    const step = e.shiftKey ? 10 : 2;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      targetPctRef.current = Math.max(0, targetPctRef.current - step);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      targetPctRef.current = Math.min(100, targetPctRef.current + step);
    } else if (e.key === 'PageDown') {
      e.preventDefault();
      targetPctRef.current = Math.max(0, targetPctRef.current - 10);
    } else if (e.key === 'PageUp') {
      e.preventDefault();
      targetPctRef.current = Math.min(100, targetPctRef.current + 10);
    } else if (e.key === 'Home') {
      e.preventDefault();
      targetPctRef.current = 0;
    } else if (e.key === 'End') {
      e.preventDefault();
      targetPctRef.current = 100;
    }
  };

  return (
    <Section id="how-it-works" theme="soft" labelledBy="how-it-works-heading">
      <Container>
        {/* Section Header + Role Governance Note */}
        <div className="grid grid-cols-4 md:grid-cols-8 lg:grid-cols-12 gap-x-unit-24 gap-y-unit-24 items-end mb-unit-48 lg:mb-unit-64">
          <div className="col-span-4 md:col-span-6 lg:col-span-7">
            <Eyebrow className="mb-unit-16">{HOW_IT_WORKS_CONTENT.eyebrow}</Eyebrow>
            <SectionHeading
              id="how-it-works-heading"
              lines={HOW_IT_WORKS_CONTENT.headlineLines}
            />
          </div>
          <div className="col-span-4 md:col-span-8 lg:col-start-8 lg:col-span-5">
            <p className="type-body text-on-surface-secondary max-w-[56ch]">
              {HOW_IT_WORKS_CONTENT.intro}
            </p>
          </div>
        </div>

        {/* Connected 4-stage journey along a continuous vertical RoadRibbon */}
        <div ref={journeyRef} className="relative pl-[28px] md:pl-[44px] border-t border-outline">
          <div className="hidden md:block absolute left-0 top-0 bottom-0">
            <RoadRibbon orientation="vertical" progress={ribbonProgress} />
          </div>

          {/* =================================================================
              STAGE 01 — DETECT (Field Inspector)
              ================================================================= */}
          <article className="py-unit-48 lg:py-unit-64 border-b border-outline grid grid-cols-4 md:grid-cols-8 lg:grid-cols-12 gap-x-unit-24 gap-y-unit-32 items-center">
            <div className="col-span-4 md:col-span-4 lg:col-span-5 flex flex-col gap-unit-16">
              <InspectionPoint
                chainage={`STAGE ${detect.num} · ${detect.chainage}`}
                active={ribbonProgress >= 0.05}
              />
              <h3 className="type-approach-display text-on-surface">{detect.label}</h3>
              <div className="border-l-2 border-primary pl-[12px]">
                <div className="type-mono-caption text-primary">Role · {detect.role}</div>
                <p className="type-small text-on-surface mt-[2px]">{detect.roleNote}</p>
              </div>
              <p className="type-body text-on-surface-secondary">{detect.description}</p>
              <div className="flex flex-wrap gap-unit-8 pt-[4px]">
                {detect.capabilities.map((cap) => (
                  <span
                    key={cap}
                    className="type-mono-caption px-[10px] py-[4px] bg-surface rounded-tag text-on-surface-secondary"
                  >
                    {cap}
                  </span>
                ))}
              </div>
              <p className="type-mono-caption text-on-surface-secondary">{detect.footnote}</p>
            </div>

            <div className="col-span-4 md:col-span-4 lg:col-start-7 lg:col-span-6">
              <PhotoFrame slot={rw02} reveal="macro" className="w-full aspect-[4/3]">
                <svg
                  className="absolute inset-0 w-full h-full pointer-events-none"
                  viewBox="0 0 800 600"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path
                    d="M 220 260 L 360 235 L 540 250 L 630 315 L 645 380 L 560 445 L 380 465 L 220 430 L 170 345 Z"
                    fill="#0058DD"
                    fillOpacity="0.08"
                    stroke="#0058DD"
                    strokeWidth="2.5"
                  />
                </svg>
                <SegmentTag
                  segment="SEG-04 · CH 0+240"
                  inspectionRef="INS-0412"
                  title="Potential pothole · 94% confidence"
                  className="absolute right-[16px] top-[16px]"
                />
              </PhotoFrame>
              <div className="bg-surface p-unit-16 grid grid-cols-2 sm:grid-cols-4 gap-unit-16">
                <div>
                  <div className="type-mono-caption text-on-surface-secondary">Segment</div>
                  <div className="type-mono-readout text-on-surface mt-[2px]">Ring Rd · Seg 04</div>
                </div>
                <div>
                  <div className="type-mono-caption text-on-surface-secondary">Date</div>
                  <div className="type-mono-readout text-on-surface mt-[2px]">09 Mar 2026</div>
                </div>
                <div>
                  <div className="type-mono-caption text-on-surface-secondary">Location</div>
                  <div className="type-mono-readout text-on-surface mt-[2px]">12.9716° N, 77.59° E</div>
                </div>
                <div>
                  <div className="type-mono-caption text-on-surface-secondary">Sample note</div>
                  <div className="type-mono-readout text-on-surface mt-[2px]">Right-lane spalling</div>
                </div>
              </div>
            </div>
          </article>

          {/* =================================================================
              STAGE 02 — UNDERSTAND (Staff & Operations Review + No-detection variant)
              ================================================================= */}
          <article className="py-unit-48 lg:py-unit-64 border-b border-outline grid grid-cols-4 md:grid-cols-8 lg:grid-cols-12 gap-x-unit-24 gap-y-unit-32 items-center">
            <div className="col-span-4 md:col-span-4 lg:col-span-6 order-2 lg:order-1">
              <div className="bg-surface p-unit-16 flex flex-wrap items-center justify-between gap-unit-16 border-b border-outline">
                <span className="type-mono-caption text-on-surface-secondary">
                  Review state · Sample data
                </span>
                <button
                  type="button"
                  onClick={() => setNoDetectionMode((p) => !p)}
                  className="type-mono-caption px-[12px] py-[6px] border border-outline bg-surface-soft rounded-tag hover:border-primary hover:text-primary transition-colors min-h-[40px]"
                >
                  {noDetectionMode ? 'Show detected state' : 'Show no-detection state'}
                </button>
              </div>
              <PhotoFrame
                slot={noDetectionMode ? rw03 : rw02}
                reveal="macro"
                className="w-full aspect-[3/2]"
              >
                <SegmentTag
                  segment="SEG-04 · CH 0+240"
                  title={
                    noDetectionMode
                      ? 'No pothole detected'
                      : 'Estimated severity · Moderate'
                  }
                  className="absolute right-[16px] top-[16px]"
                >
                  {!noDetectionMode && (
                    <div className="flex items-center gap-[4px]">
                      <span className="w-[20px] h-[4px] bg-primary-tint" />
                      <span className="w-[20px] h-[4px] bg-primary" />
                      <span className="w-[20px] h-[4px] bg-primary-tint" />
                    </div>
                  )}
                </SegmentTag>
              </PhotoFrame>
            </div>

            <div className="col-span-4 md:col-span-4 lg:col-start-8 lg:col-span-5 flex flex-col gap-unit-16 order-1 lg:order-2">
              <InspectionPoint
                chainage={`STAGE ${understand.num} · ${understand.chainage}`}
                active={ribbonProgress >= 0.3}
              />
              <h3 className="type-approach-display text-on-surface">{understand.label}</h3>
              <div className="border-l-2 border-primary pl-[12px]">
                <div className="type-mono-caption text-primary">Role · {understand.role}</div>
                <p className="type-small text-on-surface mt-[2px]">{understand.roleNote}</p>
              </div>
              <p className="type-body text-on-surface-secondary">{understand.description}</p>
              <div className="flex flex-wrap gap-unit-8 pt-[4px]">
                {understand.capabilities.map((cap) => (
                  <span
                    key={cap}
                    className="type-mono-caption px-[10px] py-[4px] bg-surface rounded-tag text-on-surface-secondary"
                  >
                    {cap}
                  </span>
                ))}
              </div>
            </div>
          </article>

          {/* =================================================================
              STAGE 03 — PRIORITISE (Operations Manager + interactive product views)
              ================================================================= */}
          <article className="py-unit-48 lg:py-unit-64 border-b border-outline grid grid-cols-4 md:grid-cols-8 lg:grid-cols-12 gap-x-unit-24 gap-y-unit-32 items-start">
            <div className="col-span-4 md:col-span-4 lg:col-span-5 flex flex-col gap-unit-16">
              <InspectionPoint
                chainage={`STAGE ${prioritise.num} · ${prioritise.chainage}`}
                active={ribbonProgress >= 0.55}
              />
              <h3 className="type-approach-display text-on-surface">{prioritise.label}</h3>
              <div className="border-l-2 border-primary pl-[12px]">
                <div className="type-mono-caption text-primary">Role · {prioritise.role}</div>
                <p className="type-small text-on-surface mt-[2px]">{prioritise.roleNote}</p>
              </div>
              <p className="type-body text-on-surface-secondary">{prioritise.description}</p>
              <p className="type-mono-readout text-on-surface">{prioritise.authorityNote}</p>
              <div className="flex flex-wrap gap-unit-8 pt-[4px]">
                {prioritise.capabilities.map((cap) => (
                  <span
                    key={cap}
                    className="type-mono-caption px-[10px] py-[4px] bg-surface rounded-tag text-on-surface-secondary"
                  >
                    {cap}
                  </span>
                ))}
              </div>
            </div>

            <div className="col-span-4 md:col-span-8 lg:col-start-7 lg:col-span-6 bg-surface">
              {/* Interactive product-view switcher */}
              <div
                role="tablist"
                aria-label="Prioritise workspace views"
                className="flex flex-wrap border-b border-outline"
              >
                {(
                  [
                    ['priority', 'Priority score'],
                    ['map', 'Map & report list'],
                    ['responsibility', 'Road responsibility'],
                    ['status', 'Repair status'],
                  ] as [PrioritiseTab, string][]
                ).map(([key, label]) => {
                  const isSel = prioritiseTab === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={isSel}
                      onClick={() => setPrioritiseTab(key)}
                      className={`px-unit-16 py-[12px] type-mono-caption border-b-2 transition-colors min-h-[44px] ${
                        isSel
                          ? 'border-primary text-primary'
                          : 'border-transparent text-on-surface-secondary hover:text-on-surface'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              <div
                key={prioritiseTab}
                className="p-unit-24 min-h-[340px] flex flex-col justify-between"
                style={{
                  animation: reduced
                    ? `fadeUp ${MOTION_TIMING.reducedCrossfadeDuration}ms ease-in-out forwards`
                    : `tagUnfold ${MOTION_TIMING.crossfadeDuration}ms ${HOVER_CROSSFADE} forwards`,
                }}
              >
                {prioritiseTab === 'priority' && (
                  <div className="flex flex-col gap-unit-16">
                    <div className="flex items-baseline justify-between pb-[12px] border-b border-outline">
                      <div>
                        <div className="type-mono-caption text-on-surface-secondary">
                          Sample priority breakdown
                        </div>
                        <div className="type-h3 text-on-surface mt-[2px]">68 / 100 · High</div>
                      </div>
                      <span className="type-mono-caption text-on-surface-secondary">
                        Prototype decision-support aid
                      </span>
                    </div>
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr>
                          <th className="py-[6px] type-mono-caption text-on-surface-secondary">Factor</th>
                          <th className="py-[6px] type-mono-caption text-on-surface-secondary text-right">Weight</th>
                          <th className="py-[6px] type-mono-caption text-on-surface-secondary text-right">Points</th>
                        </tr>
                      </thead>
                      <tbody>
                        {prioritise.priorityFactors.map((r) => (
                          <tr key={r.factor}>
                            <td className="py-[8px] type-small text-on-surface">{r.factor}</td>
                            <td className="py-[8px] type-mono-readout text-on-surface-secondary text-right tabular-nums">
                              {r.maxPoints}
                            </td>
                            <td className="py-[8px] type-mono-readout text-on-surface text-right tabular-nums font-medium">
                              {r.samplePoints}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <div className="flex flex-wrap gap-unit-16 type-mono-caption text-on-surface-secondary pt-[4px]">
                      {prioritise.priorityBands.map((b) => (
                        <span key={b.band}>
                          {b.band} {b.range}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {prioritiseTab === 'map' && (
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-unit-16 items-stretch">
                    <div className="sm:col-span-7 relative h-[240px] overflow-hidden bg-surface-soft">
                      <img
                        src={rw08.src}
                        srcSet={rw08.srcSet}
                        sizes="400px"
                        alt={rw08.alt}
                        width={rw08.width}
                        height={rw08.height}
                        loading="lazy"
                        className="w-full h-full object-cover opacity-85"
                      />
                      <div className="absolute left-[18%] top-[58%] bg-surface/[0.94] px-[8px] py-[4px] rounded-tag">
                        <InspectionPoint chainage="RPT-104" />
                      </div>
                      <div className="absolute left-[46%] top-[38%] bg-surface/[0.94] px-[8px] py-[4px] rounded-tag">
                        <InspectionPoint chainage="RPT-108 · 68" active />
                      </div>
                    </div>
                    <div className="sm:col-span-5 flex flex-col justify-between bg-surface-soft p-unit-16">
                      <div className="type-mono-caption text-on-surface-secondary">
                        Report list (illustrative)
                      </div>
                      <div className="space-y-[10px]">
                        <div className="border-l-2 border-primary pl-[10px]">
                          <div className="type-small font-medium text-on-surface">RPT-108 · Seg 04</div>
                          <div className="type-mono-caption text-on-surface-secondary">High (68) · Assigned</div>
                        </div>
                        <div className="border-l-2 border-outline pl-[10px]">
                          <div className="type-small font-medium text-on-surface">RPT-104 · Seg 02</div>
                          <div className="type-mono-caption text-on-surface-secondary">Medium (46) · Review</div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {prioritiseTab === 'responsibility' && (
                  <div className="flex flex-col gap-unit-16">
                    <div className="relative w-full h-[120px] overflow-hidden">
                      <img
                        src={rw07.src}
                        srcSet={rw07.srcSet}
                        sizes="560px"
                        alt={rw07.alt}
                        width={rw07.width}
                        height={rw07.height}
                        loading="lazy"
                        className="w-full h-full object-cover opacity-80"
                      />
                      <svg viewBox="0 0 600 120" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
                        <line x1="20" y1="76" x2="220" y2="60" stroke="#0058DD" strokeWidth="4" />
                        <line x1="220" y1="60" x2="410" y2="46" stroke="#0058DD" strokeWidth="4" strokeDasharray="10 6" />
                        <line x1="410" y1="46" x2="580" y2="34" stroke="#6985B4" strokeWidth="4" strokeDasharray="6 6" />
                      </svg>
                    </div>
                    <div className="space-y-[8px]">
                      {prioritise.responsibilityRows.map((row) => (
                        <div
                          key={row.type}
                          className="bg-surface-soft p-[12px] flex flex-col sm:flex-row sm:items-center justify-between gap-[6px]"
                        >
                          <span className="type-small font-medium text-on-surface">{row.type}</span>
                          <StatusIndicator label={row.eligibility} active={row.eligible} />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {prioritiseTab === 'status' && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-unit-16">
                    {prioritise.repairStatuses.map((status, idx) => {
                      const isHighlight = status === 'Awaiting Verification';
                      return (
                        <div
                          key={status}
                          className={`p-[12px] bg-surface-soft border-t-2 ${
                            isHighlight ? 'border-primary' : 'border-outline'
                          }`}
                        >
                          <NumberedMarker num={`0${idx + 1}`} active={isHighlight} />
                          <div className="type-small font-medium text-on-surface mt-[4px]">
                            {status}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </article>

          {/* =================================================================
              STAGE 04 — VERIFY (Maintenance Team & Verification Officer + Full Before/After)
              ================================================================= */}
          <article className="pt-unit-48 lg:pt-unit-64">
            <div className="grid grid-cols-4 md:grid-cols-8 lg:grid-cols-12 gap-x-unit-24 gap-y-unit-24 items-end mb-unit-32">
              <div className="col-span-4 md:col-span-5 lg:col-span-6 flex flex-col gap-unit-16">
                <InspectionPoint
                  chainage={`STAGE ${verify.num} · ${verify.chainage}`}
                  active={ribbonProgress >= 0.8}
                />
                <h3 className="type-approach-display text-on-surface">{verify.label}</h3>
                <div className="border-l-2 border-primary pl-[12px]">
                  <div className="type-mono-caption text-primary">Roles · {verify.role}</div>
                  <p className="type-small text-on-surface mt-[2px]">{verify.roleNote}</p>
                </div>
              </div>
              <div className="col-span-4 md:col-span-8 lg:col-start-8 lg:col-span-5 flex flex-col gap-[10px]">
                <p className="type-body text-on-surface-secondary">{verify.description}</p>
                <StatusIndicator
                  label="Awaiting verification · Verification Officer review required"
                  active
                />
                <p className="type-mono-readout text-on-surface font-medium">{verify.caption}</p>
              </div>
            </div>

            {/* Large Interactive Matched Before/After Slider */}
            <div ref={sliderRevealRef} className="w-full mb-unit-32">
              <div
                style={{
                  clipPath: reduced || sliderInView ? 'inset(0 0 0 0)' : 'inset(0 50% 0 50%)',
                  transition: reduced
                    ? undefined
                    : 'clip-path 1200ms cubic-bezier(0.33, 1, 0.68, 1)',
                }}
              >
                <div
                  ref={sliderStageRef}
                  onPointerDown={(e) => {
                    setHasInteracted(true);
                    setDragging(true);
                    updateFromClientX(e.clientX);
                  }}
                  style={{ touchAction: 'pan-y' }}
                  className="relative w-full aspect-[4/5] md:aspect-[2/1] max-h-[720px] overflow-hidden rounded-none select-none bg-surface cursor-pointer"
                >
                  <img
                    src={rw05.src}
                    srcSet={rw05.srcSet}
                    sizes={rw05.sizes}
                    alt={rw05.alt}
                    width={rw05.width}
                    height={rw05.height}
                    loading="eager"
                    decoding="async"
                    style={{ objectPosition: rw05.focalPoint }}
                    className="absolute inset-0 w-full h-full object-cover rounded-none"
                  />

                  <div
                    className="absolute inset-0 w-full h-full"
                    style={{ clipPath: `inset(0 0 0 ${splitPct}%)` }}
                  >
                    <img
                      src={rw06.src}
                      srcSet={rw06.srcSet}
                      sizes={rw06.sizes}
                      alt={rw06.alt}
                      width={rw06.width}
                      height={rw06.height}
                      loading="eager"
                      decoding="async"
                      style={{ objectPosition: rw06.focalPoint }}
                      className="w-full h-full object-cover rounded-none"
                    />
                  </div>

                  <SegmentTag
                    segment="SEG-04 · CH 0+240"
                    title="Before"
                    className={`absolute left-[16px] md:left-[24px] top-[16px] md:top-[24px] z-10 transition-opacity duration-200 ${
                      splitPct < 14 ? 'opacity-0' : 'opacity-100'
                    }`}
                  />
                  <SegmentTag
                    segment="SEG-04 · CH 0+240"
                    title="After"
                    className={`absolute right-[16px] md:right-[24px] top-[16px] md:top-[24px] z-10 transition-opacity duration-200 ${
                      splitPct > 86 ? 'opacity-0' : 'opacity-100'
                    }`}
                  />

                  <div
                    className={`pointer-events-none absolute left-1/2 bottom-[16px] -translate-x-1/2 z-10 bg-surface/[0.94] px-[12px] py-[4px] rounded-tag transition-opacity duration-300 ${
                      hasInteracted ? 'opacity-0' : 'opacity-100'
                    }`}
                  >
                    <span className="type-mono-caption text-on-surface-secondary">
                      Drag to compare
                    </span>
                  </div>

                  <div
                    role="slider"
                    tabIndex={0}
                    aria-label="Before and after repair comparison"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(splitPct)}
                    aria-valuetext={`${Math.round(splitPct)}% before, ${Math.round(100 - splitPct)}% after`}
                    onKeyDown={handleSliderKeyDown}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.currentTarget.setPointerCapture(e.pointerId);
                      setHasInteracted(true);
                      setDragging(true);
                      updateFromClientX(e.clientX);
                    }}
                    style={{ left: `${splitPct}%` }}
                    className="absolute top-0 bottom-0 z-20 -translate-x-1/2 flex flex-col items-center cursor-grab active:cursor-grabbing touch-none focus-visible:outline-none group"
                  >
                    <svg aria-hidden="true" viewBox="0 0 4 400" preserveAspectRatio="none" className="w-[3px] flex-1">
                      <line x1="2" y1="0" x2="2" y2="400" stroke="#FFFFFF" strokeWidth="3" strokeDasharray="14 10" />
                    </svg>
                    <div
                      className={`rounded-full bg-surface border border-outline shadow-[0_2px_10px_rgba(54,64,86,0.12)] group-focus-visible:ring-2 group-focus-visible:ring-primary group-focus-visible:ring-offset-2 flex items-center justify-center shrink-0 transition-all duration-200 ${
                        dragging
                          ? 'w-[52px] h-[52px] md:w-[56px] md:h-[56px]'
                          : 'w-[44px] h-[44px] md:w-[48px] md:h-[48px]'
                      }`}
                    >
                      <svg width="18" height="12" viewBox="0 0 18 12" fill="none" aria-hidden="true">
                        <path d="M5.5 1.5L1 6L5.5 10.5" stroke="#364056" strokeWidth="1.5" strokeLinecap="square" />
                        <path d="M12.5 1.5L17 6L12.5 10.5" stroke="#364056" strokeWidth="1.5" strokeLinecap="square" />
                      </svg>
                    </div>
                    <svg aria-hidden="true" viewBox="0 0 4 400" preserveAspectRatio="none" className="w-[3px] flex-1">
                      <line x1="2" y1="0" x2="2" y2="400" stroke="#FFFFFF" strokeWidth="3" strokeDasharray="14 10" />
                    </svg>
                  </div>
                </div>
              </div>
            </div>

            {/* Human verification outcomes (illustrative) */}
            <div className="pt-unit-24 border-t border-outline grid grid-cols-4 md:grid-cols-8 lg:grid-cols-12 gap-x-unit-24 gap-y-unit-24">
              {verify.outcomes.map((outcome, idx) => (
                <Reveal key={outcome.label} delayMs={idx * 120} className="col-span-4 md:col-span-4 lg:col-span-4">
                  <h4 className="type-h3 text-on-surface mb-[6px] link-underline inline-block">
                    {outcome.label}
                  </h4>
                  <p className="type-body text-on-surface-secondary">{outcome.note}</p>
                </Reveal>
              ))}
            </div>
          </article>
        </div>
      </Container>
    </Section>
  );
};
