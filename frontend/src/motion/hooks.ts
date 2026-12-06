import { useEffect, useRef, useState } from 'react';
import { motionEngine, type Breakpoint } from './engine';
import { BREAKPOINT_MULTIPLIERS } from './tokens';

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => motionEngine.getReducedMotion());

  useEffect(() => {
    return motionEngine.subscribePreferences(() => {
      setReduced(motionEngine.getReducedMotion());
    });
  }, []);

  return reduced;
}

export function useBreakpoint(): Breakpoint {
  const [bp, setBp] = useState<Breakpoint>(() => motionEngine.getBreakpoint());

  useEffect(() => {
    return motionEngine.subscribePreferences(() => {
      setBp(motionEngine.getBreakpoint());
    });
  }, []);

  return bp;
}

export function useMotionMultiplier(): number {
  const bp = useBreakpoint();
  return BREAKPOINT_MULTIPLIERS[bp];
}

/**
 * ENTRANCE hook: triggers once via the single shared IntersectionObserver.
 */
export function useReveal<T extends HTMLElement = HTMLDivElement>(
  _once = true
): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T | null>(null);
  const reduced = usePrefersReducedMotion();
  const [revealed, setRevealed] = useState<boolean>(reduced);

  useEffect(() => {
    if (reduced) {
      setRevealed(true);
      return;
    }
    const el = ref.current;
    if (!el) return;
    return motionEngine.observeReveal(el, setRevealed);
  }, [reduced]);

  return [ref, revealed];
}

/**
 * SCROLL-LINKED hook: reads normalized [0..1] progress from the single shared rAF loop.
 */
export function useScrollProgress<T extends HTMLElement = HTMLDivElement>(
  options: { startOffset?: number; endOffset?: number; mode?: 'viewport' | 'sticky-track' } = {}
): [React.RefObject<T | null>, number] {
  const { startOffset = 0.85, endOffset = 0.25, mode = 'viewport' } = options;
  const ref = useRef<T | null>(null);
  const reduced = usePrefersReducedMotion();
  const [progress, setProgress] = useState<number>(reduced ? 1 : 0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    return motionEngine.registerScrollUnit(el, startOffset, endOffset, mode, setProgress);
  }, [startOffset, endOffset, mode]);

  return [ref, progress];
}

/**
 * Registers a callback on the single shared rAF loop (for navbar scroll state, slider lerp, etc.).
 */
export function useMotionFrame(
  cb: (now: number, scrollY: number, vh: number) => void
): void {
  const cbRef = useRef(cb);
  cbRef.current = cb;

  useEffect(() => {
    return motionEngine.subscribeFrame((now, scrollY, vh) => {
      cbRef.current(now, scrollY, vh);
    });
  }, []);
}
