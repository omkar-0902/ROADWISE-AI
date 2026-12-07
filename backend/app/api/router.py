from fastapi import APIRouter

from app.api.routes import (
    analytics,
    auth,
    detections,
    inspections,
    org,
    recurrence,
    repairs,
    roads,
    team,
    verification,
)


api_router = APIRouter(prefix="/api/v1")

api_router.include_router(auth.router)
api_router.include_router(org.router)
api_router.include_router(team.router)
api_router.include_router(roads.router)
api_router.include_router(inspections.router)
api_router.include_router(detections.router)
api_router.include_router(repairs.router)
api_router.include_router(verification.router)
api_router.include_router(recurrence.router)
api_router.include_router(analytics.router)
