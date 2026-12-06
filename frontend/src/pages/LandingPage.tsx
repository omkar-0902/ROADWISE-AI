import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { Hero } from '../components/Hero';
import { ProblemSection } from '../components/sections/ProblemSection';
import { HowItWorksSection } from '../components/sections/HowItWorksSection';
import { RecurrenceSection } from '../components/sections/RecurrenceSection';
import { FinalCtaSection } from '../components/sections/FinalCtaSection';
import { FooterSection } from '../components/sections/FooterSection';
import { motionEngine } from '../motion';

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();

  useEffect(() => {
    motionEngine.enableForLanding();
    return () => {
      motionEngine.disableForAppRoutes();
    };
  }, []);

  const handleAction = (action: 'sign-in' | 'get-started') => {
    navigate(action === 'sign-in' ? '/sign-in' : '/get-started');
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface">
      <Navbar onAction={handleAction} />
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
