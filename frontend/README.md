# frontend/

Complete **React + TypeScript + Vite** application for ROADWISE AI.

## Status

- **Implemented:** the pre-login landing page (marketing site) — hero, problem, approach, capabilities, verification, recurrence, workflow, final CTA and footer.
- **Planned:** the post-login application (authentication, dashboard, reports, map, repair management, verification workflow).

## What belongs here

- React components, pages and sections
- Images, fonts and other assets (`public/`)
- Animations and motion tokens
- Styling and Tailwind configuration
- Vite and TypeScript configuration
- Routing and application state
- Any new frontend functionality

## What NOT to put here

- Backend / API code (goes in `../backend/`)
- ML model or training code (goes in `../ml-model/`)
- Secrets or `.env` files (only `.env.example` is tracked)

## Getting started

```bash
cd frontend
npm install
npm run dev      # start dev server
npm run build    # type-check + production build
npm run preview  # preview the build
```

> The existing pre-login site is complete. Do not redesign or remove existing functionality when adding the post-login app.