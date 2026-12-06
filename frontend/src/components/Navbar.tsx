import React, { useEffect, useRef, useState } from 'react';
import { NAV_ITEMS } from '../data/landingContent';
import { ArrowIcon } from './ui/Primitives';
import { Logo } from './ui/Logo';
import { motionEngine, useMotionFrame, usePrefersReducedMotion } from '../motion';

interface NavbarProps {
  onAction?: (action: 'sign-in' | 'get-started') => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onAction }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState<string>('');
  const [indicator, setIndicator] = useState<{ left: number; width: number; visible: boolean }>({
    left: 0,
    width: 0,
    visible: false,
  });

  const navRef = useRef<HTMLElement | null>(null);
  const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const drawerRef = useRef<HTMLDivElement | null>(null);
  const menuBtnRef = useRef<HTMLButtonElement | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);
  const lastYRef = useRef<number>(0);
  const reduced = usePrefersReducedMotion();

  // Single shared rAF loop for scrolled / hide-on-scroll-down
  useMotionFrame((_now, scrollY) => {
    const isScrolled = scrollY > 24;
    setScrolled((prev) => (prev !== isScrolled ? isScrolled : prev));

    const focusInside = Boolean(
      headerRef.current && headerRef.current.contains(document.activeElement)
    );
    if (mobileMenuOpen || focusInside) {
      setHidden(false);
    } else if (scrollY > 200 && scrollY > lastYRef.current + 8) {
      setHidden(true);
    } else if (scrollY < lastYRef.current - 6 || scrollY <= 200) {
      setHidden(false);
    }
    lastYRef.current = scrollY;
  });

  // Active-section IntersectionObserver (-45% 0px -50% 0px)
  useEffect(() => {
    const ids = NAV_ITEMS.map((item) => item.sectionId);
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        }
      },
      { rootMargin: '-45% 0px -50% 0px', threshold: 0 }
    );

    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    const heroEl = document.getElementById('top');
    const heroObs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && window.scrollY < 400) {
          setActiveSection('');
        }
      },
      { threshold: 0.3 }
    );
    if (heroEl) heroObs.observe(heroEl);

    return () => {
      observer.disconnect();
      heroObs.disconnect();
    };
  }, []);

  // Update sliding 2px #0058DD active-section indicator
  useEffect(() => {
    const navEl = navRef.current;
    const activeLink = activeSection ? linkRefs.current[activeSection] : null;
    if (!navEl || !activeLink) {
      setIndicator((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    const navRect = navEl.getBoundingClientRect();
    const linkRect = activeLink.getBoundingClientRect();
    setIndicator({
      left: linkRect.left - navRect.left,
      width: linkRect.width,
      visible: true,
    });
  }, [activeSection]);

  // Stop Lenis & trap focus while mobile menu is open
  useEffect(() => {
    if (!mobileMenuOpen) {
      motionEngine.resumeScroll();
      return;
    }
    motionEngine.pauseScroll();
    const drawer = drawerRef.current;
    const focusables = drawer
      ? Array.from(drawer.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'))
      : [];
    focusables[0]?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        menuBtnRef.current?.focus();
      } else if (e.key === 'Tab' && focusables.length > 0) {
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      motionEngine.resumeScroll();
    };
  }, [mobileMenuOpen]);

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (!href.startsWith('#')) return;
    e.preventDefault();
    setMobileMenuOpen(false);
    motionEngine.scrollToHash(href);
  };

  return (
    <>
      <header
        ref={headerRef}
        id="navbar"
        className={`fixed top-0 left-0 right-0 z-40 transition-all duration-300 ease-in-out ${
          scrolled
            ? 'h-[64px] min-[900px]:h-[68px] bg-surface/[0.94] border-b border-outline'
            : 'h-[64px] min-[900px]:h-[84px] bg-surface min-[900px]:bg-transparent border-b border-outline min-[900px]:border-transparent'
        } ${hidden ? '-translate-y-full' : 'translate-y-0'}`}
      >
        {/* Desktop 3-zone layout (>= 900px) */}
        <div className="hidden min-[900px]:grid page-container h-full grid-cols-[1fr_auto_1fr] items-center gap-unit-24">
          <div className="justify-self-start">
            <Logo
              variant="lockup"
              theme="light"
              size={36}
              onClick={(e) => handleNavClick(e, '#top')}
            />
          </div>

          <nav
            ref={navRef}
            aria-label="Primary"
            className="relative justify-self-center flex items-center gap-[32px] lg:gap-[40px]"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.sectionId;
              return (
                <a
                  key={item.href}
                  ref={(el) => {
                    linkRefs.current[item.sectionId] = el;
                  }}
                  href={item.href}
                  onClick={(e) => handleNavClick(e, item.href)}
                  aria-current={isActive ? 'location' : undefined}
                  className="nav-item inline-flex items-center whitespace-nowrap py-[8px]"
                >
                  <span
                    className={`nav-roll type-nav ${
                      isActive ? 'text-primary' : 'text-on-surface'
                    }`}
                  >
                    <span className="nav-roll-inner">
                      <span>{item.label}</span>
                      <span>{item.label}</span>
                    </span>
                  </span>
                </a>
              );
            })}
            <span
              aria-hidden="true"
              className="absolute bottom-0 h-[2px] bg-primary pointer-events-none transition-all duration-450"
              style={{
                left: indicator.left,
                width: indicator.width,
                opacity: indicator.visible ? 1 : 0,
                transitionTimingFunction: 'cubic-bezier(0.33, 1, 0.68, 1)',
              }}
            />
          </nav>

          <div className="justify-self-end flex items-center gap-[24px] lg:gap-[28px]">
            <a
              href="#sign-in"
              onClick={(e) => {
                e.preventDefault();
                onAction?.('sign-in');
              }}
              className="link-underline type-nav text-on-surface whitespace-nowrap inline-flex items-center h-[44px]"
            >
              Sign In
            </a>
            <button
              type="button"
              onClick={() => onAction?.('get-started')}
              className="btn-arrow inline-flex items-center justify-center gap-[8px] h-[44px] px-[22px] rounded bg-primary text-on-primary type-button transition-colors duration-300 ease-in-out hover:bg-primary-hover whitespace-nowrap"
            >
              <span>Get Started</span>
              <ArrowIcon />
            </button>
          </div>
        </div>

        {/* Mobile & Tablet (< 900px) */}
        <div className="flex min-[900px]:hidden page-container h-full items-center justify-between">
          <Logo
            variant="lockup"
            theme="light"
            size={32}
            onClick={(e) => handleNavClick(e, '#top')}
          />

          <button
            ref={menuBtnRef}
            type="button"
            aria-label="Open navigation menu"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            onClick={() => setMobileMenuOpen(true)}
            className="inline-flex items-center justify-center w-[44px] h-[44px] text-on-surface"
          >
            <svg width="22" height="12" viewBox="0 0 22 12" fill="none" aria-hidden="true">
              <line x1="0" y1="2" x2="22" y2="2" stroke="currentColor" strokeWidth="1.5" />
              <line x1="0" y1="10" x2="22" y2="10" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          </button>
        </div>
      </header>

      {/* Mobile Full-Screen Menu Drawer */}
      {mobileMenuOpen && (
        <div
          id="mobile-nav-drawer"
          ref={drawerRef}
          data-lenis-prevent
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
          className="fixed inset-0 z-50 bg-surface text-on-surface flex flex-col justify-between min-[900px]:hidden"
          style={{
            animation: reduced
              ? 'fadeUp 200ms ease-out forwards'
              : 'imgClip 600ms cubic-bezier(0.33, 1, 0.68, 1) forwards',
          }}
        >
          <div className="w-full h-[64px] border-b border-outline shrink-0 page-container flex items-center justify-between">
            <Logo
              variant="lockup"
              theme="light"
              size={32}
              onClick={(e) => handleNavClick(e, '#top')}
            />
            <button
              type="button"
              aria-label="Close navigation menu"
              onClick={() => {
                setMobileMenuOpen(false);
                menuBtnRef.current?.focus();
              }}
              className="inline-flex items-center justify-center w-[44px] h-[44px] text-on-surface"
            >
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
                <line x1="2" y1="2" x2="16" y2="16" stroke="currentColor" strokeWidth="1.5" />
                <line x1="16" y1="2" x2="2" y2="16" stroke="currentColor" strokeWidth="1.5" />
              </svg>
            </button>
          </div>

          <nav
            aria-label="Mobile Navigation"
            className="flex-1 page-container pt-unit-48 flex flex-col gap-unit-24 overflow-y-auto"
          >
            {NAV_ITEMS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => handleNavClick(e, item.href)}
                className="inline-flex items-baseline gap-unit-16 py-[12px] border-b border-outline min-h-[44px]"
              >
                <span className="font-display text-[30px] leading-[36px] font-medium text-on-surface">
                  {item.label}
                </span>
              </a>
            ))}
          </nav>

          <div className="page-container pb-unit-32 pt-unit-24 flex flex-col items-center gap-unit-16 border-t border-outline">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onAction?.('get-started');
              }}
              className="w-full h-[52px] px-[28px] rounded bg-primary text-on-primary type-button inline-flex items-center justify-center gap-[10px] hover:bg-primary-hover transition-colors duration-300"
            >
              <span>Get Started</span>
              <ArrowIcon />
            </button>
            <a
              href="#sign-in"
              onClick={(e) => {
                e.preventDefault();
                setMobileMenuOpen(false);
                onAction?.('sign-in');
              }}
              className="w-full h-[48px] rounded border border-on-surface/30 type-button text-on-surface inline-flex items-center justify-center"
            >
              Sign In
            </a>
          </div>
        </div>
      )}
    </>
  );
};
