# ROADWISE AI — Backend (`FastAPI + SQLAlchemy + JWT`)

Multi-tenant B2B SaaS backend for road maintenance contractors implementing the full lifecycle:

`inspect -> AI pothole detection -> prioritise -> assign repair -> verify -> monitor recurrence`

---

## Core Guarantees

1. **Strict Organisation Isolation (`org_id`)** — Every tenant record carries `org_id`. Every query and single-record lookup is scoped by the authenticated user's `org_id` (cross-org lookups return `404`).
2. **6-Role RBAC** — `owner`, `admin`, `operations_manager`, `field_inspector`, `maintenance_crew`, `verification_officer`.
3. **AI Output Is a Suggestion Only** — Detections start as `pending`. Model `overall_severity` and per-detection `severity` are stored as AI suggestions (`ai_suggested_severity`) that staff can override and that feed into the priority score's severity factor. Staff can also add manual detections when the AI finds nothing.
4. **Human Confirmation for Verification & Recurrence** — Only `verification_officer` can record `Verified`, `Needs Rework`, or `Unable to Confirm` (immutable `verification_decisions` log with mandatory reason). Recurrence flags (50 m Haversine on the same road) start `pending` and require human confirmation.
5. **Exact Statuses** — `New`, `Under Review`, `Assigned`, `In Progress`, `Awaiting Verification`, `Verified`, `Needs Rework`, `Reopened`.
6. **Road Responsibility Gate** — Only `client_owned` or `contract` roads can be assigned repair jobs; `external` roads are rejected.
7. **Database Portability** — SQLite locally by default (`sqlite:///./roadwise.db`), switchable to Postgres / Supabase via `DATABASE_URL`.

---

## Setup & Running (Windows PowerShell)

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

### Seed Demo Data (2 Isolated Organisations, All 6 Roles)

```powershell
.\.venv\Scripts\python.exe -m app.services.seed
```

### Demo Logins (Password for all seeded users: `Password123!`)

| Organisation | Role | Email | Name |
|---|---|---|---|
| ABC Infrastructure Pvt. Ltd. | `owner` | `owner@abcinfra.in` | Ananya Rao |
| ABC Infrastructure Pvt. Ltd. | `admin` | `admin@abcinfra.in` | Vikram Desai |
| ABC Infrastructure Pvt. Ltd. | `operations_manager` | `ops@abcinfra.in` | Priya Menon |
| ABC Infrastructure Pvt. Ltd. | `field_inspector` | `inspector@abcinfra.in` | Rohan Kulkarni |
| ABC Infrastructure Pvt. Ltd. | `maintenance_crew` | `crew@abcinfra.in` | Karthik Shetty |
| ABC Infrastructure Pvt. Ltd. | `verification_officer` | `verifier@abcinfra.in` | Meera Nair |
| MetroCivil Roadworks Ltd. | `owner` | `owner@metrocivil.in` | Suresh Patil |

### Start Development Server

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

- Health check: `GET http://127.0.0.1:8000/health` -> `{"status":"ok","model":"best.pt","conf_threshold":0.25}`
- Direct inference: `POST http://127.0.0.1:8000/detect` (multipart form key `file`, `.jpg/.jpeg/.png/.webp`)
- API Contract & OpenAPI: [docs/API_CONTRACT.md](./docs/API_CONTRACT.md) and [docs/openapi.json](./docs/openapi.json)
- OpenAPI docs: `http://127.0.0.1:8000/docs`

### Run Tests

```powershell
.\.venv\Scripts\python.exe -m pytest -v
```

---

## Database Migrations (Alembic)

Alembic is configured in [alembic.ini](./alembic.ini) and [alembic/env.py](./alembic/env.py) and reads `DATABASE_URL` automatically from `.env`:

```powershell
# Apply all migrations (SQLite locally or Postgres/Supabase via DATABASE_URL)
.\.venv\Scripts\python.exe -m alembic upgrade head

# Create a new migration after editing SQLAlchemy models
.\.venv\Scripts\python.exe -m alembic revision --autogenerate -m "describe_change"
```

---

## ML Model Integration (`ml/ai_detector.py` + `ml/best.pt`)

`app/services/ai_detector.py` loads `RoadwiseDetector` once at application startup using `AI_DETECTOR_SCRIPT_PATH=ml/ai_detector.py` and `AI_MODEL_WEIGHTS_PATH=ml/best.pt` (resolved relative to `backend/`).

- If weights fail to load or are missing and `ALLOW_MOCK_DETECTOR=false` (default), `/health` and `/detect` return HTTP `503 {"detail": "model not loaded"}`.
- Setting `ALLOW_MOCK_DETECTOR=true` enables mock responses marked with `"mock": true` for environments without weights.

---

## Switching to Postgres / Supabase

Install `psycopg[binary]` and set `DATABASE_URL` in `.env`:

```env
DATABASE_URL=postgresql+psycopg://postgres:<password>@db.<project>.supabase.co:5432/postgres
```

`app/core/database.py` also normalizes `postgres://` and bare `postgresql://` URLs automatically.
