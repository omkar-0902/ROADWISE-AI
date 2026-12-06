# ROADWISE AI — Motion Map

Unified motion architecture in `src/motion/` (`tokens.ts`, `engine.ts`, `hooks.ts`) using **Lenis 1.1.13** (`autoRaf: false`, `lerp: 0.075`, `smoothWheel: true`, `syncTouch: false`) driven by **one single `requestAnimationFrame` loop** and **one shared `IntersectionObserver`**.

## Entrance Guard & Safety
- Inline head script in `index.html` adds `anim` to `<html>` before first paint only when `!prefers-reduced-motion`, `IntersectionObserver`, and `Element.prototype.animate` exist.
- Watchdog removes `anim` after `3000ms` if the motion engine fails to initialize.
- `<noscript>` keeps all elements visible.
- Elements already above or inside the viewport on load/reload/hash-jump settle to their final state immediately.

## Motion Inventory

| Section / Component | Animation | Type | Trigger | Duration & Curve | Reduced-Motion Fallback |
| --- | --- | --- | --- | --- | --- |
| **Navbar** | Scrolled state (`84px -> 68px`, `94%` white, hairline) + hide-on-scroll-down | SCROLL-LINKED | `scrollY > 24` / `> 200` | `300ms ease-in-out` / `350ms` | Instant state change |
| **Navbar** | Link text-roll & underline draw | INTERACTIVE | Hover / `:focus-visible` | `350ms` / `300ms` `EASE_OUT` | Instant text/underline |
| **Navbar** | Sliding `2px #0058DD` active-section indicator | SCROLL-LINKED | `IntersectionObserver` (`-45% 0px -50% 0px`) | `450ms EASE_OUT` | Instant snap |
| **Navbar (Mobile)** | Full-screen drawer `clip-path` reveal | INTERACTIVE | Menu button click | `600ms EASE_OUT` | `200ms` opacity fade |
| **Hero** | `RW-01` Road Wedge `clip-path` reveal + inner scale `1.10 -> 1.0` | ENTRANCE | Load (`0ms`) | `1400ms` (`1000ms` mobile) / `2000ms EASE_OUT` | Final state immediately |
| **Hero Strip** | Continuous dashed lane-line + sliding `3px #0058DD` active segment | INTERACTIVE | Click / Arrow keys | `450ms EASE_OUT` | Instant segment switch |
| **Problem** | `LaneDivider` left-to-right draw | ENTRANCE | `IntersectionObserver` | `900ms EASE_OUT` | Final state immediately |
| **How It Works** | `RoadRibbon` vertical fill + `InspectionPoint` chainage activation (Stages 01–04) | SCROLL-LINKED | `[60, 30]` + viewport centre | Linear / `250ms` | Final state immediately |
| **How It Works** | Stage 01–03 strips (`RW-02` wide, `RW-03` macro wipe, interactive priority tabs) | ENTRANCE / INTERACTIVE | `IntersectionObserver` / Click / Arrow keys | `1000ms EASE_OUT` / `250ms` | Final state immediately |
| **How It Works (Verify)** | Stage 04 before/after `RW-05`/`RW-06` split slider (`role="slider"`, `lerp 0.2`) | ENTRANCE / INTERACTIVE | `IntersectionObserver` / Pointer / Touch / Arrow keys | `1200ms EASE_OUT` / `lerp 0.2` in shared rAF | Instant position update |
| **Recurrence** | Dark asphalt curtain rise (`#161B26`) + `RW-07-DARK` iris reveal | SCROLL-LINKED / ENTRANCE | `[100, 55]` / `IntersectionObserver` | Linear / `1500ms EASE_OUT` | Final state immediately |
| **Footer** | Calm block fade + `LaneDivider` draw | ENTRANCE | `IntersectionObserver` | `500ms` / `900ms` | Final state immediately |
| **Hero** | Headline line-by-line mask rise | ENTRANCE | Load (`150ms`, `90ms` stagger) | `900ms EASE_OUT` | Final state immediately |
| **Hero** | Illustrative scan line sweep (`2px` + `6%` wash) | ENTRANCE | Load (`1100ms`) | `1100ms EASE_IN_OUT` | Omitted |
| **Hero** | Pothole boundary draw, leader, tag unfold, `0->94%` confidence count | ENTRANCE | Load (`1250ms–2300ms`) | `700ms` / `350ms` / `500ms` | Final state immediately |
| **Hero** | Photo parallax (`<= 6%` inner image layer) | SCROLL-LINKED | Scroll out of hero | Linear to scroll | Disabled |
| **Hero Strip** | Step selection (`tag` swap + `Understand` 10% push-in) | INTERACTIVE | Click / Arrow keys | `400ms` / `900ms EASE_OUT` | `250ms` crossfade, no zoom |
| **All Sections** | `SectionHeading` line-by-line WAAPI mask reveal | ENTRANCE | `IntersectionObserver` | `880ms TITLE_CURVE`, `90ms` stagger | Final state immediately |
| **Problem** | Challenge cards & `#0058DD` rule draw | ENTRANCE | `IntersectionObserver` | `600ms RISE_CURVE`, `120ms` stagger | Final state immediately |
| **Recurrence** | Timeline `stroke-dashoffset` draw + single final pulse | SCROLL-LINKED / ENTRANCE | `[80, 30]` | Linear / `1200ms` once | Final state, no pulse |
| **Recurrence** | Marker ↔ Inspection history highlight | INTERACTIVE | Hover / Focus / Click | `250ms` | Instant highlight |
| **Final CTA** | Dark panel `clip-path` rise + photo scale/parallax | SCROLL-LINKED | `[100, 55]` | Linear to scroll | Final state immediately |
| **Final CTA** | Tagline word-by-word rise | ENTRANCE | `IntersectionObserver` | `500ms`, `120ms` stagger | Final state immediately |
| **Footer** | Calm block opacity fade | ENTRANCE | `IntersectionObserver` | `500ms` | Final state immediately |
