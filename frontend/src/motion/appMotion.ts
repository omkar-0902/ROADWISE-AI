/**
 * Shared motion tokens for the post-login application.
 * Operational motion only: no Lenis, no scroll-triggered entrances, no parallax.
 */

export const APP_MOTION = {
  easeOut: 'cubic-bezier(0.33, 1, 0.68, 1)',
  easeInOut: 'cubic-bezier(0.65, 0, 0.35, 1)',
  microMs: 140,
  hoverMs: 180,
  drawerMs: 280,
  pageMs: 220,
  railMs: 280,
  ribbonDrawMs: 700,
  countUpMs: 550,
  scanLineMs: 1600,
} as const;
