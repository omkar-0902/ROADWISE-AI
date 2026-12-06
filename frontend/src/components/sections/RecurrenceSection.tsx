import React, { useState } from 'react';
import { RECURRENCE_CONTENT } from '../../data/landingContent';
import { IMAGE_MANIFEST } from '../../data/imageManifest';
import { Container, Eyebrow, SectionHeading, StatusIndicator } from '../ui/Primitives';
import { InspectionPoint, PhotoFrame } from '../ui/RoadComponents';
import { useBreakpoint, usePrefersReducedMotion, useReveal, useScrollProgress } from '../../motion';

const MARKER_PCT = [18, 50, 82];

export const RecurrenceSection: React.FC = () => {
  const [curtainRef, curtainProgress] = useScrollProgress<HTMLElement>({
    startOffset: 1.0,
    endOffset: 0.55,
  });
  const [trackRef, progress] = useScrollProgress<HTMLDivElement>({
    startOffset: 0.8,
    endOffset: 0.3,
  });
  const [mobileRevealRef, mobileRevealed] = useReveal<HTMLDivElement>(true);
  const reduced = usePrefersReducedMotion();
  const bp = useBreakpoint();
  const isMobile = bp === 'mobile';
  const [activeId, setActiveId] = useState<string>('insp-3');

  const rw07Dark = IMAGE_MANIFEST['RW-07-DARK'];
  const rw12 = IMAGE_MANIFEST['RW-12'];

  const clipTop = reduced ? 0 : Math.max(0, 6 * (1 - curtainProgress));
  const drawT = reduced ? 1 : isMobile ? (mobileRevealed ? 1 : 0) : progress;
  const lineLength = 520;
  const dashOffset = lineLength * (1 - drawT);
  const pulseActive = drawT > 0.92;

  return (
    <section
      id="recurrence"
      ref={curtainRef}
      aria-labelledby="recurrence-heading"
      className="relative w-full py-[64px] md:py-[72px] lg:py-[clamp(80px,8.5vw,128px)] bg-[var(--asphalt-900)] text-marking-white overflow-hidden"
      style={{ clipPath: `inset(${clipTop}% 0 0 0)` }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.05]"
        style={{
          backgroundImage: `url(${rw12.src})`,
          backgroundRepeat: 'repeat',
          backgroundSize: '256px 256px',
        }}
      />

      <Container className="relative z-10">
        <div className="grid grid-cols-4 md:grid-cols-8 lg:grid-cols-12 gap-x-unit-24 gap-y-unit-24 items-end mb-unit-48">
          <div className="col-span-4 md:col-span-6 lg:col-span-7">
            <Eyebrow dark className="mb-unit-16">
              {RECURRENCE_CONTENT.eyebrow}
            </Eyebrow>
            <SectionHeading
              id="recurrence-heading"
              lines={RECURRENCE_CONTENT.headlineLines}
              dark
            />
          </div>
          <div className="col-span-4 md:col-span-8 lg:col-start-8 lg:col-span-5">
            <p className="type-body text-marking-white/85 max-w-[54ch]">
              {RECURRENCE_CONTENT.body}
            </p>
          </div>
        </div>

        {/* Aerial road-location context + highlighted RoadRibbon + InspectionPoints */}
        <div ref={trackRef} className="space-y-unit-32">
          <div ref={mobileRevealRef} className="relative w-full">
            <PhotoFrame
              slot={rw07Dark}
              reveal="iris"
              irisOrigin="82% 52%"
              className="w-full aspect-[4/5] md:aspect-[21/9]"
            >
              <svg
                viewBox="0 0 1000 420"
                preserveAspectRatio="none"
                className="absolute inset-0 w-full h-full pointer-events-none"
                aria-hidden="true"
              >
                <line
                  x1="120"
                  y1="230"
                  x2="880"
                  y2="180"
                  stroke="#0058DD"
                  strokeWidth="14"
                  strokeOpacity={drawT > 0.2 ? 0.18 : 0}
                />
                <line
                  x1="120"
                  y1="230"
                  x2="880"
                  y2="180"
                  stroke="#9AC2FF"
                  strokeWidth="2"
                  strokeDasharray="14 10"
                  strokeDashoffset={770 * (1 - drawT)}
                />
              </svg>

              {RECURRENCE_CONTENT.events.map((evt, idx) => {
                const leftPct = MARKER_PCT[idx];
                const isSelected = activeId === evt.id;
                return (
                  <div
                    key={evt.id}
                    style={{ left: `${leftPct}%` }}
                    className="absolute bottom-[18px] -translate-x-1/2 bg-[var(--asphalt-950)]/90 px-[10px] py-[4px] rounded-tag"
                  >
                    <InspectionPoint
                      chainage={`${evt.inspection} · ${evt.date}`}
                      active={Boolean(evt.flagged) || isSelected}
                      hollow={!evt.flagged}
                      dark
                      onClick={() => setActiveId(evt.id)}
                      onMouseEnter={() => setActiveId(evt.id)}
                      onFocus={() => setActiveId(evt.id)}
                      ariaLabel={`${evt.inspection} (${evt.date}): ${evt.status}`}
                    />
                  </div>
                );
              })}
            </PhotoFrame>
          </div>

          {/* Chronological timeline + Inspection history */}
          <div className="grid grid-cols-4 md:grid-cols-8 lg:grid-cols-12 gap-x-unit-24 gap-y-unit-32 items-start">
            <div className="col-span-4 md:col-span-8 lg:col-span-7 min-w-0">
              <div className="md:hidden type-mono-caption text-marking-white/80 mb-[8px]">
                Scroll inspection timeline →
              </div>
              <div data-lenis-prevent className="w-full overflow-x-auto pb-[8px]">
                <div className="min-w-[600px]">
                  <svg
                    viewBox="0 0 700 92"
                    className="w-full h-auto"
                    role="img"
                    aria-label="Chronological inspection timeline for Segment 04"
                  >
                    <line x1="90" y1="24" x2="610" y2="24" stroke="rgba(244,246,250,0.2)" strokeWidth="2" />
                    <line
                      x1="90"
                      y1="24"
                      x2="610"
                      y2="24"
                      stroke="#9AC2FF"
                      strokeWidth="2"
                      strokeDasharray={lineLength}
                      strokeDashoffset={dashOffset}
                    />
                    {RECURRENCE_CONTENT.events.map((evt, idx) => {
                      const x = 110 + idx * 240;
                      const threshold = idx / (RECURRENCE_CONTENT.events.length - 1);
                      const visible = drawT >= threshold * 0.85;
                      const isSelected = activeId === evt.id;
                      return (
                        <g
                          key={evt.id}
                          transform={`translate(${x}, 24)`}
                          style={{ opacity: visible ? 1 : 0.3, cursor: 'pointer' }}
                          onClick={() => setActiveId(evt.id)}
                          onMouseEnter={() => setActiveId(evt.id)}
                        >
                          {evt.flagged && pulseActive && (
                            <circle
                              r="14"
                              fill="none"
                              stroke="#9AC2FF"
                              strokeWidth="1.5"
                              className="recurrence-pulse-once"
                            />
                          )}
                          <circle
                            r={isSelected ? '7' : '5'}
                            fill={evt.flagged || isSelected ? '#9AC2FF' : '#F4F6FA'}
                          />
                          <text
                            x="0"
                            y="28"
                            textAnchor="middle"
                            fill="#F4F6FA"
                            fontSize="15"
                            fontFamily="Instrument Sans, sans-serif"
                            fontWeight="500"
                          >
                            {evt.inspection}
                          </text>
                          <text
                            x="0"
                            y="48"
                            textAnchor="middle"
                            fill="rgba(244,246,250,0.8)"
                            fontSize="12"
                            fontFamily="IBM Plex Mono, monospace"
                          >
                            {evt.date} · {evt.status}
                          </text>
                        </g>
                      );
                    })}
                  </svg>

                  <div className="mt-[8px] flex flex-wrap items-center justify-between gap-unit-16">
                    <StatusIndicator label={RECURRENCE_CONTENT.flagLabel} active />
                    <span className="type-mono-caption text-marking-white/80">
                      {RECURRENCE_CONTENT.sampleNote}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="col-span-4 md:col-span-8 lg:col-start-9 lg:col-span-4">
              <div className="type-mono-caption text-marking-white mb-[12px]">
                Inspection history
              </div>
              <ol className="border-t border-marking-white/20">
                {RECURRENCE_CONTENT.events.map((evt) => {
                  const isSelected = activeId === evt.id;
                  return (
                    <li
                      key={evt.id}
                      onMouseEnter={() => setActiveId(evt.id)}
                      className={`py-unit-16 pl-unit-16 border-l-2 transition-colors duration-300 ${
                        isSelected
                          ? 'border-l-on-dark-accent bg-[var(--asphalt-800)]'
                          : 'border-l-transparent'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-unit-8">
                        <span
                          className={`font-display text-[17px] leading-[24px] font-medium ${
                            evt.flagged ? 'text-on-dark-accent' : 'text-marking-white'
                          }`}
                        >
                          {evt.inspection} — {evt.status}
                        </span>
                        <span className="type-mono-caption text-marking-white/80 tabular-nums">
                          {evt.date}
                        </span>
                      </div>
                      <p className="font-body text-[16px] leading-[24px] text-marking-white/80 mt-[4px]">
                        {evt.note}
                      </p>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
};
