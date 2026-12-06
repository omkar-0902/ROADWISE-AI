import React from 'react';
import { FOOTER_CONTENT } from '../../data/landingContent';
import { IMAGE_MANIFEST } from '../../data/imageManifest';
import { BrandMark, Container } from '../ui/Primitives';
import { LaneDivider } from '../ui/RoadComponents';
import { usePrefersReducedMotion, useReveal } from '../../motion';

interface FooterSectionProps {
  onAction?: (action: 'sign-in' | 'get-started') => void;
}

export const FooterSection: React.FC<FooterSectionProps> = ({ onAction }) => {
  const year = new Date().getFullYear();
  const [ref, revealed] = useReveal<HTMLElement>(true);
  const reduced = usePrefersReducedMotion();
  const rw12 = IMAGE_MANIFEST['RW-12'];

  return (
    <footer
      id="about"
      ref={ref}
      className="relative w-full bg-[var(--asphalt-900)] text-marking-white border-t border-marking-white/15 transition-opacity duration-500 overflow-hidden"
      style={{ opacity: reduced || revealed ? 1 : 0 }}
    >
      {/* Seamless dark asphalt texture tile at 4% opacity */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage: `url(${rw12.src})`,
          backgroundRepeat: 'repeat',
          backgroundSize: '256px 256px',
        }}
      />

      <Container className="relative z-10 py-unit-64 lg:py-[80px]">
        <LaneDivider dark className="mb-unit-48" />

        <div className="grid grid-cols-4 md:grid-cols-8 lg:grid-cols-12 gap-x-unit-24 gap-y-unit-48 pb-unit-48 border-b border-marking-white/15">
          <div className="col-span-4 md:col-span-4 lg:col-span-5 flex flex-col gap-unit-16">
            <a href="#top" className="inline-flex items-center self-start min-h-[44px]">
              <BrandMark dark />
            </a>
            <p className="type-small text-marking-white/85 max-w-[42ch]">
              {FOOTER_CONTENT.description}
            </p>
            <p className="type-mono text-on-dark-accent">{FOOTER_CONTENT.tagline}</p>
          </div>

          <div className="col-span-2 md:col-span-2 lg:col-start-7 lg:col-span-3">
            <div className="type-mono-caption text-marking-white/75 mb-unit-16">Platform</div>
            <ul className="flex flex-col">
              {FOOTER_CONTENT.links.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    className="link-underline type-small font-medium text-marking-white hover:text-on-dark-accent transition-colors duration-300 inline-flex items-center min-h-[44px]"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="col-span-2 md:col-span-2 lg:col-span-3">
            <div className="type-mono-caption text-marking-white/75 mb-unit-16">Access</div>
            <div className="flex flex-col items-start">
              <button
                type="button"
                onClick={() => onAction?.('get-started')}
                className="link-underline type-small font-medium text-marking-white hover:text-on-dark-accent transition-colors duration-300 inline-flex items-center min-h-[44px]"
              >
                Get Started
              </button>
              <a
                href="#sign-in"
                onClick={(e) => {
                  e.preventDefault();
                  onAction?.('sign-in');
                }}
                className="link-underline type-small font-medium text-marking-white hover:text-on-dark-accent transition-colors duration-300 inline-flex items-center min-h-[44px]"
              >
                Sign In
              </a>
            </div>
          </div>
        </div>

        <div className="pt-unit-24 flex flex-col sm:flex-row sm:items-center justify-between gap-unit-16">
          <p className="type-mono-caption text-marking-white/80">
            {FOOTER_CONTENT.disclaimer} All road imagery self-hosted for illustrative demonstration.
          </p>
          <p className="type-mono-caption text-marking-white/80">© {year} ROADWISE AI</p>
        </div>
      </Container>
    </footer>
  );
};
