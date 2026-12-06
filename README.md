# ROADWISE AI

**Detect. Understand. Prioritise. Verify.**

ROADWISE AI is an intelligent road-maintenance platform that helps infrastructure maintenance organisations detect potential potholes using AI, assess damage, prioritise authorised repairs, track maintenance progress and review repair evidence.

---

## Problem statement

Road damage is recorded in too many places. Inspection photos, location details and repair updates often sit in separate tools, messages, spreadsheets or paper records. The result is a maintenance picture that is hard to see, hard to compare and hard to verify.

## Proposed solution

ROADWISE AI brings the whole road-maintenance lifecycle into one workspace:

- **Detect** — inspectors submit a road image with its location; a pretrained AI model suggests where potholes may be, with a confidence value.
- **Understand** — each detection carries an estimated severity beside the annotated image, for staff to confirm or correct.
- **Prioritise** — an explainable priority score shows the points each factor contributes, so managers can see why one report ranks above another.
- **Verify** — after-repair photos and notes sit beside the original evidence, and a Verification Officer records the decision.

AI results are suggestions for staff to review. The platform does not grant permission to work on a road; only roads the organisation is authorised to maintain move into repair assignment.

## Main features

- Inspection and reporting (image, road/segment, location, date, notes)
- AI pothole detection with confidence values and annotated imagery
- Estimated severity and an explainable, factor-based priority score
- Road map and searchable report list with filtering
- Road responsibility / authorisation check before repair assignment
- Repair management with a full status lifecycle
- Repair verification with before/after evidence
- Recurrence intelligence that flags possible repeat damage near repaired segments

## Technology stack

| Area      | Technology                                             |
| --------- | ------------------------------------------------------ |
| Frontend  | React, TypeScript, Vite, Tailwind CSS                  |
| Backend   | Python, FastAPI (planned)                              |
| ML model  | Pothole detection model, training & inference (planned)|
| Docs      | Markdown, PRD (see `docs/`)                            |

> Implemented today: the pre-login frontend (landing page). Backend and ML model are planned and not yet implemented.

## Repository structure

```text
ROADWISE-AI/
|
|-- frontend/      # Complete React + TypeScript + Vite application (pre-login site done)
|-- backend/       # Python + FastAPI backend (planned)
|-- ml-model/      # Pothole detection model, training & inference (planned)
|-- docs/          # PRD, architecture, API and technical documentation
|-- README.md      # This file
`-- .gitignore
```

## Team contribution areas

- **Frontend** — React components, pages, sections, styling, animations, routing, post-login app.
- **Backend** — API endpoints, database integration, authentication and role-based access, image upload, AI model communication.
- **ML model** — pothole detection model, training and inference code, configs and scripts.
- **Docs** — PRD, architecture, API documentation and technical notes.

## Setup instructions

### Prerequisites

- Node.js 18+ and npm
- Python 3.10+ (for backend / ML, once added)

### Frontend

```bash
cd frontend
npm install
npm run dev      # start the Vite dev server
npm run build    # type-check and build for production
npm run preview  # preview the production build
```

The pre-login landing page runs entirely in the frontend. Backend and ML setup instructions will be added to `backend/README.md` and `ml-model/README.md` when that work begins.

## Status

- [x] Pre-login frontend (landing page)
- [ ] Post-login application
- [ ] Backend API (FastAPI)
- [ ] Pothole detection model