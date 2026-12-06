import Lenis from 'lenis';

export type Breakpoint = 'desktop' | 'tablet' | 'mobile';

type FrameCallback = (now: number, scrollY: number, vh: number) => void;
type RevealCallback = (revealed: boolean) => void;

interface ScrollGeometry {
  el: HTMLElement;
  top: number;
  height: number;
  startVH: number;
  endVH: number;
  mode: 'viewport' | 'sticky-track';
  onProgress: (p: number) => void;
  lastProgress: number;
}

class MotionEngine {
  private lenis: Lenis | null = null;
  private rafId: number | null = null;
  private initialized = false;
  private reducedMotion = false;
  private isTouch = false;
  private breakpoint: Breakpoint = 'desktop';
  private scrollPaused = false;

  private frameSubscribers = new Set<FrameCallback>();
  private scrollUnits = new Set<ScrollGeometry>();
  private revealCallbacks = new Map<Element, RevealCallback>();
  private revealObserver: IntersectionObserver | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private prefListeners = new Set<() => void>();

  private mqReduced: MediaQueryList | null = null;
  private mqTouch: MediaQueryList | null = null;
  private mqMobile: MediaQueryList | null = null;
  private mqTablet: MediaQueryList | null = null;

  init(): void {
    if (this.initialized || typeof window === 'undefined') return;
    this.initialized = true;

    this.mqReduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.mqTouch = window.matchMedia('(pointer: coarse)');
    this.mqMobile = window.matchMedia('(max-width: 767px)');
    this.mqTablet = window.matchMedia('(min-width: 768px) and (max-width: 1024px)');

    this.updatePreferences();

    const onPrefChange = () => {
      this.updatePreferences();
      this.prefListeners.forEach((cb) => cb());
    };
    this.mqReduced.addEventListener('change', onPrefChange);
    this.mqTouch.addEventListener('change', onPrefChange);
    this.mqMobile.addEventListener('change', onPrefChange);
    this.mqTablet.addEventListener('change', onPrefChange);

    // Cache geometry on resize & image load, never inside rAF
    this.resizeObserver = new ResizeObserver(() => this.recomputeGeometry());
    this.resizeObserver.observe(document.body);
    window.addEventListener('resize', () => this.recomputeGeometry(), { passive: true });
    window.addEventListener('load', () => this.recomputeGeometry(), { passive: true });

    // Pause loop when tab is hidden
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.stopLoop();
      } else {
        this.startLoop();
      }
    });

    // Handle initial hash on load
    if (window.location.hash) {
      window.setTimeout(() => {
        this.scrollToHash(window.location.hash, true);
      }, 60);
    }

    this.startLoop();
    (window as unknown as Record<string, unknown>).__motionReady = true;

    // Dev / debug hook
    if (import.meta.env.DEV || window.location.search.includes('motiondebug')) {
      (window as unknown as Record<string, unknown>).__motion = {
        revealAll: () => {
          this.revealCallbacks.forEach((cb) => cb(true));
        },
        replay: (id: string) => {
          const el = document.getElementById(id);
          if (!el) return;
          const cb = this.revealCallbacks.get(el);
          if (cb) {
            cb(false);
            requestAnimationFrame(() => cb(true));
          }
        },
        setProgress: (id: string, p: number) => {
          const clamped = Math.max(0, Math.min(1, p));
          this.scrollUnits.forEach((unit) => {
            if (unit.el.id === id || unit.el.closest(`#${id}`)) {
              unit.lastProgress = clamped;
              unit.onProgress(clamped);
            }
          });
        },
        state: () => ({
          reducedMotion: this.reducedMotion,
          breakpoint: this.breakpoint,
          isTouch: this.isTouch,
          lenisActive: Boolean(this.lenis),
          rafRunning: this.rafId !== null,
          scrollUnits: this.scrollUnits.size,
          revealTargets: this.revealCallbacks.size,
        }),
      };
    }
  }

  private updatePreferences(): void {
    this.reducedMotion = Boolean(this.mqReduced?.matches);
    this.isTouch = Boolean(this.mqTouch?.matches);
    this.breakpoint = this.mqMobile?.matches
      ? 'mobile'
      : this.mqTablet?.matches
      ? 'tablet'
      : 'desktop';

    if (this.reducedMotion) {
      document.documentElement.classList.remove('anim');
      this.destroyLenis();
      this.revealCallbacks.forEach((cb) => cb(true));
      this.scrollUnits.forEach((u) => u.onProgress(1));
    } else {
      if (typeof IntersectionObserver !== 'undefined' && typeof Element.prototype.animate === 'function') {
        document.documentElement.classList.add('anim');
      }
      if (this.isTouch || this.breakpoint === 'mobile') {
        this.destroyLenis();
      } else {
        this.initLenis();
      }
    }
  }

  private initLenis(): void {
    if (this.lenis || this.reducedMotion || this.isTouch || this.breakpoint === 'mobile') return;
    this.lenis = new Lenis({
      lerp: 0.075,
      wheelMultiplier: 1,
      smoothWheel: true,
      syncTouch: false,
    });
    if (this.scrollPaused) {
      this.lenis.stop();
    }
  }

  private destroyLenis(): void {
    if (!this.lenis) return;
    this.lenis.destroy();
    this.lenis = null;
  }

  /**
   * Ensures Lenis smooth scroll and the landing rAF loop never run on post-login routes.
   */
  disableForAppRoutes(): void {
    this.destroyLenis();
    this.stopLoop();
    document.body.style.overflow = '';
    document.documentElement.classList.remove('lenis', 'lenis-smooth', 'lenis-stopped');
  }

  enableForLanding(): void {
    if (!this.initialized) return;
    this.updatePreferences();
    this.startLoop();
  }

  private startLoop(): void {
    if (this.rafId !== null || document.hidden) return;
    const tick = (now: number) => {
      if (this.lenis && !this.scrollPaused) {
        this.lenis.raf(now);
      }

      const scrollY = this.lenis ? this.lenis.scroll : window.scrollY;
      const vh = window.innerHeight || 900;

      // Update cached scroll units without reading layout
      this.scrollUnits.forEach((unit) => {
        if (this.reducedMotion) {
          if (unit.lastProgress !== 1) {
            unit.lastProgress = 1;
            unit.onProgress(1);
          }
          return;
        }
        const rectTop = unit.top - scrollY;
        // Skip units well outside viewport (+1vh margin)
        if (rectTop > vh * 2 || rectTop + unit.height < -vh) return;

        let p = 0;
        if (unit.mode === 'sticky-track') {
          const total = Math.max(1, unit.height - vh);
          p = -rectTop / total;
        } else {
          const startY = vh * unit.startVH;
          const endY = vh * unit.endVH;
          p = (startY - rectTop) / Math.max(1, startY - endY);
        }
        const clamped = Math.max(0, Math.min(1, p));
        if (Math.abs(unit.lastProgress - clamped) > 0.0015) {
          unit.lastProgress = clamped;
          unit.onProgress(clamped);
        }
      });

      this.frameSubscribers.forEach((cb) => cb(now, scrollY, vh));
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  recomputeGeometry(): void {
    const scrollY = window.scrollY;
    this.scrollUnits.forEach((unit) => {
      const rect = unit.el.getBoundingClientRect();
      unit.top = rect.top + scrollY;
      unit.height = rect.height;
    });
  }

  registerScrollUnit(
    el: HTMLElement,
    startVH: number,
    endVH: number,
    mode: 'viewport' | 'sticky-track',
    onProgress: (p: number) => void
  ): () => void {
    this.init();
    const rect = el.getBoundingClientRect();
    const unit: ScrollGeometry = {
      el,
      top: rect.top + window.scrollY,
      height: rect.height,
      startVH,
      endVH,
      mode,
      onProgress,
      lastProgress: -1,
    };
    this.scrollUnits.add(unit);
    this.resizeObserver?.observe(el);

    if (this.reducedMotion) {
      unit.lastProgress = 1;
      onProgress(1);
    } else {
      const vh = window.innerHeight || 900;
      const rectTop = rect.top;
      const startY = vh * startVH;
      const endY = vh * endVH;
      const p =
        mode === 'sticky-track'
          ? Math.max(0, Math.min(1, -rectTop / Math.max(1, rect.height - vh)))
          : Math.max(0, Math.min(1, (startY - rectTop) / Math.max(1, startY - endY)));
      unit.lastProgress = p;
      onProgress(p);
    }

    return () => {
      this.scrollUnits.delete(unit);
      this.resizeObserver?.unobserve(el);
    };
  }

  private getRevealObserver(): IntersectionObserver {
    if (!this.revealObserver) {
      this.revealObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            const cb = this.revealCallbacks.get(entry.target);
            if (!cb) continue;
            if (entry.isIntersecting) {
              cb(true);
              this.revealObserver?.unobserve(entry.target);
              this.revealCallbacks.delete(entry.target);
            }
          }
        },
        { rootMargin: '0px 0px -4% 0px', threshold: 0.01 }
      );
    }
    return this.revealObserver;
  }

  observeReveal(el: Element, cb: RevealCallback): () => void {
    this.init();
    if (this.reducedMotion) {
      cb(true);
      return () => {};
    }
    // Elements already above or inside the viewport on load/hash-jump settle instantly
    const rect = el.getBoundingClientRect();
    const vh = window.innerHeight || 900;
    if (rect.top < vh * 0.92) {
      cb(true);
      return () => {};
    }

    this.revealCallbacks.set(el, cb);
    this.getRevealObserver().observe(el);
    return () => {
      this.revealObserver?.unobserve(el);
      this.revealCallbacks.delete(el);
    };
  }

  subscribeFrame(cb: FrameCallback): () => void {
    this.init();
    this.frameSubscribers.add(cb);
    return () => {
      this.frameSubscribers.delete(cb);
    };
  }

  subscribePreferences(cb: () => void): () => void {
    this.init();
    this.prefListeners.add(cb);
    return () => {
      this.prefListeners.delete(cb);
    };
  }

  getReducedMotion(): boolean {
    this.init();
    return this.reducedMotion;
  }

  getBreakpoint(): Breakpoint {
    this.init();
    return this.breakpoint;
  }

  pauseScroll(): void {
    this.scrollPaused = true;
    this.lenis?.stop();
    document.body.style.overflow = 'hidden';
  }

  resumeScroll(): void {
    this.scrollPaused = false;
    document.body.style.overflow = '';
    this.lenis?.start();
  }

  scrollToHash(hash: string, instant = false): void {
    const id = hash.replace(/^#/, '');
    if (!id) return;
    if (id === 'top') {
      if (this.lenis && !instant && !this.reducedMotion) {
        this.lenis.scrollTo(0);
      } else {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
      return;
    }

    const target = document.getElementById(id);
    if (!target) return;

    if (window.location.hash !== `#${id}`) {
      window.history.pushState(null, '', `#${id}`);
    }

    if (this.lenis && !instant && !this.reducedMotion) {
      this.lenis.scrollTo(target, { offset: -8 });
    } else {
      const y = target.getBoundingClientRect().top + window.scrollY - 68;
      window.scrollTo({ top: Math.max(0, y), behavior: 'auto' });
    }

    // Move keyboard/screen-reader focus to the section heading
    const heading = target.querySelector<HTMLElement>('h1, h2, h3') || target;
    if (!heading.hasAttribute('tabindex')) {
      heading.setAttribute('tabindex', '-1');
    }
    heading.focus({ preventScroll: true });
  }
}

export const motionEngine = new MotionEngine();
