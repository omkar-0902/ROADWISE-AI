# backend/

Python + **FastAPI** backend for ROADWISE AI.

## Status

**Planned — not yet implemented.** This folder currently contains only this README.

## What belongs here

- FastAPI application and API endpoints
- Database integration (models, migrations, queries)
- Authentication and role-based access control
- Image upload handling
- Communication with the ML model / inference service
- Business logic for reports, repairs, verification and priority scoring

## Suggested layout (to be created when work begins)

```text
backend/
|-- app/
|   |-- main.py
|   |-- api/
|   |-- core/
|   |-- models/
|   `-- services/
|-- tests/
|-- requirements.txt
`-- README.md
```

## Notes

- Keep secrets out of source control; use environment variables (`.env` is git-ignored).
- Document API endpoints in `../docs/` as they are defined.