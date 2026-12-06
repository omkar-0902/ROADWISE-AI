/**
 * Measured WAAPI curves & motion tokens for ROADWISE AI.
 * Single source of truth for durations, curves, distances, and thresholds.
 */

export const TITLE_CURVE: readonly number[] = [
  0, 0.0265, 0.1548, 0.2953, 0.4297, 0.5458, 0.6416, 0.7230, 0.7882,
  0.8412, 0.8859, 0.9206, 0.9470, 0.9674, 0.9817, 0.9919, 0.9980, 1,
];

export const RISE_CURVE: readonly number[] = [
  0, 0.1942, 0.3527, 0.4888, 0.6027, 0.6964, 0.7723, 0.8348, 0.8817,
  0.9196, 0.9487, 0.9688, 0.9821, 0.9933, 0.9978, 1,
];

export const EASE_OUT = 'cubic-bezier(0.33, 1, 0.68, 1)';
export const EASE_IN_OUT = 'cubic-bezier(0.65, 0, 0.35, 1)';
export const HOVER_CROSSFADE =
  'linear(0, .01, .04, .09, .18, .28, .40, .52, .62, .70, .77, .82, .87, .91, .94, .96, .98, .99, 1)';

export const MOTION_TIMING = {
  headingLineDuration: 880,
  headingStagger: 90,
  leadDelay: 330,
  ctaDelay: 450,
  ctaStagger: 80,
  riseDuration: 600,
  fadeDuration: 650,
  imageClipDuration: 1100,
  imageScaleDuration: 1700,
  hoverDuration: 300,
  crossfadeDuration: 570,
  reducedCrossfadeDuration: 250,
} as const;

export const BREAKPOINT_MULTIPLIERS = {
  desktop: 1,
  tablet: 0.75,
  mobile: 0.6,
} as const;

export const REVEAL_THRESHOLDS = {
  desktop: { text: 0.82, image: 0.8, section: 0.6 },
  tablet: { text: 0.85, image: 0.82, section: 0.65 },
  mobile: { text: 0.92, image: 0.92, section: 0.92 },
} as const;

/**
 * Maps a 0..1 progress curve to linear WAAPI keyframes for translateY + optional opacity.
 */
export function buildTranslateYKeyframes(
  curve: readonly number[],
  fromPx: number,
  toPx = 0,
  withOpacity = false
): Keyframe[] {
  const n = curve.length - 1;
  return curve.map((p, i) => {
    const val = fromPx + (toPx - fromPx) * p;
    const kf: Keyframe = {
      offset: i / n,
      transform: `translate3d(0, ${val.toFixed(2)}px, 0)`,
    };
    if (withOpacity) {
      kf.opacity = Math.min(1, p * 1.4).toFixed(3);
    }
    return kf;
  });
}

/**
 * Safely runs a one-shot WAAPI animation, commits final style, and cancels the animation
 * so WAAPI objects never accumulate.
 */
export function animateOnce(
  el: HTMLElement,
  keyframes: Keyframe[],
  options: KeyframeAnimationOptions
): Animation | null {
  if (typeof el.animate !== 'function') return null;
  el.style.willChange = 'transform, opacity';
  const anim = el.animate(keyframes, { ...options, fill: 'forwards' });
  anim.finished
    .then(() => {
      try {
        anim.commitStyles();
      } catch {
        // Element may have been unmounted before completion
      }
      anim.cancel();
      el.style.willChange = '';
    })
    .catch(() => {
      el.style.willChange = '';
    });
  return anim;
}
