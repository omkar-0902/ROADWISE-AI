import React, { useState } from 'react';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { ProblemSection } from './components/sections/ProblemSection';
import { HowItWorksSection } from './components/sections/HowItWorksSection';
import { RecurrenceSection } from './components/sections/RecurrenceSection';
import { FinalCtaSection } from './components/sections/FinalCtaSection';
import { FooterSection } from './components/sections/FooterSection';

export const App: React.FC = () => {
  const [notice, setNotice] = useState<string | null>(null);

  const handleAction = (action: 'sign-in' | 'get-started') => {
    setNotice(
      action === 'sign-in'
        ? 'Workspace sign-in is outside this pre-login landing page preview.'
        : 'Workspace onboarding is outside this pre-login landing page preview.'
    );
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface">
      <Navbar onAction={handleAction} />

      {notice && (
        <div
          role="status"
          className="fixed bottom-unit-24 right-unit-24 z-50 max-w-[360px] bg-surface border border-outline border-l-2 border-l-primary px-unit-16 py-[12px] rounded-tag flex items-start justify-between gap-unit-16"
        >
          <span className="type-mono-readout text-on-surface">{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss notice"
            className="type-mono-caption text-on-surface-secondary hover:text-on-surface shrink-0"
          >
            ✕
          </button>
        </div>
      )}

      <main id="main-content" className="overflow-x-clip">
        <Hero onAction={handleAction} />
        <ProblemSection />
        <HowItWorksSection />
        <RecurrenceSection />
        <FinalCtaSection onAction={handleAction} />
      </main>

      <FooterSection onAction={handleAction} />
    </div>
  );
};

export default App;
