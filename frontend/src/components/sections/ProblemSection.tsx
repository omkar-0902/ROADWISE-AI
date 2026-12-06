import React from 'react';
import { PROBLEM_CONTENT } from '../../data/landingContent';
import { IMAGE_MANIFEST } from '../../data/imageManifest';
import { Container, Eyebrow, NumberedMarker, Reveal, Section, SectionHeading } from '../ui/Primitives';
import { LaneDivider, PhotoFrame } from '../ui/RoadComponents';

export const ProblemSection: React.FC = () => {
  const rw03 = IMAGE_MANIFEST['RW-03'];
  const rw04 = IMAGE_MANIFEST['RW-04'];
  const rw07 = IMAGE_MANIFEST['RW-07-LIGHT'];

  return (
    <Section id="problem" theme="white" labelledBy="problem-heading">
      <Container>
        <div className="grid grid-cols-4 md:grid-cols-8 lg:grid-cols-12 gap-x-unit-24 gap-y-unit-32 items-end mb-unit-48">
          <div className="col-span-4 md:col-span-5 lg:col-span-6">
            <Eyebrow className="mb-unit-16">{PROBLEM_CONTENT.eyebrow}</Eyebrow>
            <SectionHeading id="problem-heading" lines={PROBLEM_CONTENT.headlineLines} />
          </div>
          <div className="col-span-4 md:col-span-8 lg:col-start-8 lg:col-span-5">
            <p className="type-lead text-on-surface-secondary max-w-[54ch]">
              {PROBLEM_CONTENT.body}
            </p>
          </div>
        </div>

        <LaneDivider className="mb-unit-48" />

        {/* Three distinct challenges, each with its own visual presentation */}
        <div className="grid grid-cols-4 md:grid-cols-8 lg:grid-cols-12 gap-x-unit-24 gap-y-unit-48 items-start">
          {/* Challenge 01 — Fragmented Reporting: Macro asphalt photo + scattered inspection artifact */}
          <Reveal delayMs={0} className="col-span-4 md:col-span-4 lg:col-span-4 flex flex-col gap-unit-16">
            <PhotoFrame slot={rw03} reveal="macro" className="w-full aspect-[3/2]" />
            <div className="bg-surface-soft p-unit-16 flex items-center gap-unit-16">
              <img
                src={rw04.src}
                srcSet={rw04.srcSet}
                sizes="64px"
                alt={rw04.alt}
                width={64}
                height={64}
                loading="lazy"
                className="w-[56px] h-[56px] object-cover rounded-none shrink-0"
              />
              <div className="min-w-0">
                <div className="type-mono-caption text-on-surface-secondary">
                  {PROBLEM_CONTENT.challenges[0].artifactLabel}
                </div>
                <div className="type-mono-readout text-on-surface truncate mt-[2px]">
                  {PROBLEM_CONTENT.challenges[0].artifactDetail}
                </div>
              </div>
            </div>
            <div>
              <NumberedMarker num={PROBLEM_CONTENT.challenges[0].num} active className="mb-[6px] block" />
              <h3 className="type-h3 text-on-surface mb-[8px]">
                {PROBLEM_CONTENT.challenges[0].title}
              </h3>
              <p className="type-body text-on-surface-secondary">
                {PROBLEM_CONTENT.challenges[0].description}
              </p>
            </div>
          </Reveal>

          {/* Challenge 02 — Inconsistent Prioritisation: Spreadsheet-style unsorted rows */}
          <Reveal delayMs={120} className="col-span-4 md:col-span-4 lg:col-span-4 flex flex-col gap-unit-16">
            <div className="w-full aspect-[3/2] bg-surface-soft p-unit-24 flex flex-col justify-between border-t-2 border-outline">
              <div className="type-mono-caption text-on-surface-secondary">
                {PROBLEM_CONTENT.challenges[1].artifactLabel}
              </div>
              <div className="space-y-[10px] type-mono-readout text-on-surface tabular-nums">
                <div className="flex justify-between pb-[8px] border-b border-outline">
                  <span>ROW 82 · SEG-02</span>
                  <span className="text-on-surface-secondary">URGENCY: ?</span>
                </div>
                <div className="flex justify-between pb-[8px] border-b border-outline">
                  <span>ROW 83 · SEG-04</span>
                  <span className="text-on-surface-secondary">SCOPE: UNCHECKED</span>
                </div>
                <div className="flex justify-between">
                  <span>ROW 84 · SEG-04</span>
                  <span className="text-on-surface-secondary">PENDING REVIEW</span>
                </div>
              </div>
              <div className="type-mono-caption text-on-surface-secondary">
                {PROBLEM_CONTENT.challenges[1].artifactDetail}
              </div>
            </div>
            <div>
              <NumberedMarker num={PROBLEM_CONTENT.challenges[1].num} active className="mb-[6px] block" />
              <h3 className="type-h3 text-on-surface mb-[8px]">
                {PROBLEM_CONTENT.challenges[1].title}
              </h3>
              <p className="type-body text-on-surface-secondary">
                {PROBLEM_CONTENT.challenges[1].description}
              </p>
            </div>
          </Reveal>

          {/* Challenge 03 — Limited Repair Visibility: High-angle patch photo + missing follow-up */}
          <Reveal delayMs={240} className="col-span-4 md:col-span-8 lg:col-span-4 flex flex-col gap-unit-16">
            <PhotoFrame slot={rw07} reveal="macro" className="w-full aspect-[3/2]" />
            <div className="bg-surface-soft p-unit-16">
              <div className="type-mono-caption text-on-surface-secondary">
                {PROBLEM_CONTENT.challenges[2].artifactLabel}
              </div>
              <div className="type-mono-readout text-on-surface mt-[2px]">
                {PROBLEM_CONTENT.challenges[2].artifactDetail}
              </div>
            </div>
            <div>
              <NumberedMarker num={PROBLEM_CONTENT.challenges[2].num} active className="mb-[6px] block" />
              <h3 className="type-h3 text-on-surface mb-[8px]">
                {PROBLEM_CONTENT.challenges[2].title}
              </h3>
              <p className="type-body text-on-surface-secondary">
                {PROBLEM_CONTENT.challenges[2].description}
              </p>
            </div>
          </Reveal>
        </div>
      </Container>
    </Section>
  );
};
