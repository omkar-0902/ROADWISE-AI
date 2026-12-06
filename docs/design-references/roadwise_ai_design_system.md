---
name: "ROADWISE AI — Infrastructure Intelligence"
description: "Editorial infrastructure-intelligence design system for ROADWISE AI: full-bleed documentary photography, Instrument Sans + IBM Plex Mono typography, 0/2/4px technical radii, and drafting-style AI annotations."
---

## Overview

ROADWISE AI pairs the restraint of an edge-AI hardware product page with civil road infrastructure. A single full-bleed documentary photograph anchors the screen, with a 12-column survey grid, small precise typography set directly on the pale overcast sky, and a crisp `#0058DD` drafting annotation system.

Brand idea: **the road, read in four steps** — **Detect. Understand. Prioritise. Verify.**

## Colors

White-dominant (`#FFFFFF`) with cool slate headings (`#364056`), secondary slate for all body and small text (`#41537A`), and `#6985B4` reserved strictly for hairlines and inactive decoration. Primary blue (`#0058DD`) appears once per view with clear intent: primary action, detection boundary, and active step rule.

```yaml
colors:
  surface: "#FFFFFF"
  surface-soft: "#F8F8FA"
  primary-tint: "#ECF2FF"
  primary: "#0058DD"
  primary-hover: "#1968E0"
  on-primary: "#FFFFFF"
  on-surface: "#364056"
  on-surface-secondary: "#41537A"
  hairline-blue: "#6985B4"
  outline: "#D8DBE3"
```

## Typography

Two families only: **Instrument Sans** (fallback Inter Tight) for display, UI, and body copy; **IBM Plex Mono** for survey readouts, numerals, and eyebrows.

```yaml
typography:
  display-lg:
    fontFamily: "Instrument Sans"
    fontSize: 52px
    fontWeight: 500
    lineHeight: 56px
    letterSpacing: -1.56px
  display-lg-tablet:
    fontFamily: "Instrument Sans"
    fontSize: 44px
    fontWeight: 500
    lineHeight: 48px
    letterSpacing: -1.32px
  display-lg-mobile:
    fontFamily: "Instrument Sans"
    fontSize: 34px
    fontWeight: 500
    lineHeight: 38px
    letterSpacing: -1.02px
  headline-md:
    fontFamily: "Instrument Sans"
    fontSize: 32px
    fontWeight: 500
    lineHeight: 36px
    letterSpacing: -0.64px
  headline-md-mobile:
    fontFamily: "Instrument Sans"
    fontSize: 28px
    fontWeight: 500
    lineHeight: 34px
    letterSpacing: -0.56px
  strip-label:
    fontFamily: "Instrument Sans"
    fontSize: 18px
    fontWeight: 500
    lineHeight: 24px
    letterSpacing: -0.18px
  body-lg:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 25px
    letterSpacing: 0px
  body-lg-mobile:
    fontFamily: "Instrument Sans"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 23px
    letterSpacing: 0px
  wordmark:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0.96px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  readout-mono:
    fontFamily: "IBM Plex Mono"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0px
  eyebrow:
    fontFamily: "IBM Plex Mono"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 1.54px
  tag-mono:
    fontFamily: "IBM Plex Mono"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.88px
  tag-mono-mobile:
    fontFamily: "IBM Plex Mono"
    fontSize: 10px
    fontWeight: 500
    lineHeight: 13px
    letterSpacing: 0.8px
  numeral-mono:
    fontFamily: "IBM Plex Mono"
    fontSize: 10px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.4px
```

## Layout & Spacing

8px base unit. Desktop 1440px uses a 12-column grid with `48px` outer margins and `24px` gutters (`90px` columns). Tablet uses 8 columns with `32px` margins. Mobile uses 4 columns with `20px` margins.

```yaml
spacing:
  unit-4: 4px
  unit-8: 8px
  unit-16: 16px
  unit-24: 24px
  unit-32: 32px
  unit-48: 48px
  unit-64: 64px
  unit-96: 96px
  unit-120: 120px
```

## Elevation & Depth

Flat technical drafting aesthetic. Zero shadows, zero glassmorphism, zero glow. Hierarchy relies on `1px #D8DBE3` hairlines, `#FFFFFF` 94% tag surfaces with `2px #0058DD` left borders, and the photograph's sky dissolving cleanly into `#FFFFFF`.

## Shapes

Strict technical radii: `0px` for imagery and logo mark, `2px` for annotation tags, `4px` for buttons. No other rounded containers.

```yaml
rounded:
  none: 0px
  tag: 2px
  DEFAULT: 4px
  full: 9999px
```

## Motion & Micro-interaction

Entrances use `cubic-bezier(0.33, 1, 0.68, 1)` and complete under `2.6s`. Hover transitions use `300ms ease-in-out`. Scroll-scrubbed transitions run linearly to scroll position across a pinned `200vh` hero.

```yaml
motion:
  hover:
    duration: 300ms
    delay: 0ms
    timingFunction: ease-in-out
  text-roll:
    duration: 400ms
    delay: 0ms
    timingFunction: cubic-bezier(0.33, 1, 0.68, 1)
  headline-rise:
    duration: 900ms
    delay: 150ms
    timingFunction: cubic-bezier(0.33, 1, 0.68, 1)
  image-mask:
    duration: 1400ms
    delay: 400ms
    timingFunction: cubic-bezier(0.33, 1, 0.68, 1)
  image-scale:
    duration: 2000ms
    delay: 400ms
    timingFunction: cubic-bezier(0.33, 1, 0.68, 1)
  boundary-draw:
    duration: 800ms
    delay: 1700ms
    timingFunction: cubic-bezier(0.33, 1, 0.68, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Technical, documentary, and operational.
- **Terminology:** *Detect potholes*, *estimated severity*, *priority score*, *before-and-after repair evidence*, *human review*. Never claim autonomous verification ("Awaiting verification · Human review required").

## Components

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
