import React from 'react';
import { CTA_CONTENT } from '../../data/landingContent';
import { IMAGE_MANIFEST } from '../../data/imageManifest';
import { Container, PrimaryButton } from '../ui/Primitives';
import { useBreakpoint, usePrefersReducedMotion, useReveal, useScrollProgress } from '../../motion';

interface FinalCtaSectionProps {
  onAction?: (action: 'sign-in' | 'get-started') => void;
}

export const FinalCtaSection: React.FC<FinalCtaSectionProps> = ({ onAction }) => {
  const [scrollRef, progress] = useScrollProgress<HTMLElement>({
    startOffset: 1.0,
    endOffset: 0.55,
  });
  const [revealRef, revealed] = useReveal<HTMLDivElement>(true);
  const reduced = usePrefersReducedMotion();
  const bp = useBreakpoint();
  const isMobile = bp === 'mobile';

  const rw11 = IMAGE_MANIFEST['RW-11'];
  const clipTop = reduced ? 0 : Math.max(0, 6 * (1 - progress));
  const imgScale = reduced || isMobile ? 1 : 1.12 - 0.12 * progress;
  const imgParallaxY = reduced || isMobile ? 0 : (progress - 0.5) * 48;

  return (
    <section
      id="cta"
      ref={scrollRef}
      aria-labelledby="cta-heading"
      className="relative w-full bg-[var(--asphalt-900)] text-marking-white overflow-hidden"
      style={{ clipPath: `inset(${clipTop}% 0 0 0)` }}
    >
      <img
        src={rw11.src}
        srcSet={rw11.srcSet}
        sizes={rw11.sizes}
        alt={rw11.alt}
        width={rw11.width}
        height={rw11.height}
        loading="lazy"
        decoding="async"
        style={{
          objectPosition: rw11.focalPoint,
          transform: `translate3d(0, ${imgParallaxY}px, 0) scale(${imgScale})`,
        }}
        className="absolute inset-0 w-full h-full object-cover rounded-none select-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#12161F]/90 via-[#161B26]/68 to-[#161B26]/25"
      />

      <Container className="relative z-10 py-[80px] md:py-[112px] lg:py-[144px]">
        <div ref={revealRef} className="max-w-[780px]">
          <div className="type-mono text-on-dark-accent mb-unit-24 flex flex-wrap gap-x-[10px]">
            {CTA_CONTENT.tagline.split(' ').map((word, idx) => (
              <span
                key={word}
                className="inline-block transition-all duration-500"
                style={{
                  opacity: reduced || revealed ? 1 : 0,
                  transform: reduced || revealed ? 'translateY(0)' : 'translateY(8px)',
                  transitionDelay: reduced ? '0ms' : `${idx * 120}ms`,
                }}
              >
                {word}
              </span>
            ))}
          </div>

          <h2
            id="cta-heading"
            className="font-display text-[34px] sm:text-[44px] lg:text-[58px] leading-[1.06] tracking-[-0.03em] font-medium text-marking-white mb-unit-24"
          >
            {CTA_CONTENT.headlineLines.map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </h2>

          <p className="type-lead text-marking-white/90 max-w-[54ch] mb-unit-32">
            {CTA_CONTENT.body}
          </p>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-unit-16 sm:gap-unit-24">
            <PrimaryButton
              onClick={() => onAction?.('get-started')}
              className="w-full sm:w-auto"
            >
              Get Started
            </PrimaryButton>
            <a
              href="#sign-in"
              onClick={(e) => {
                e.preventDefault();
                onAction?.('sign-in');
              }}
              className="w-full sm:w-auto text-center type-button text-marking-white underline underline-offset-4 decoration-1 hover:text-on-dark-accent transition-colors duration-300 py-[10px] min-h-[44px] inline-flex items-center justify-center whitespace-nowrap"
            >
              Sign In
            </a>
          </div>
        </div>
      </Container>
    </section>
  );
};
