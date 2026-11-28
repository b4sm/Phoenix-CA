from fastapi import APIRouter

from app.api.v1.endpoints import (
    agents,
    auth,
    dashboard,
    detections,
    hayabusa,
    rules,
    scans,
)

api_router = APIRouter(prefix="/api/v1")

api_router.include_router(auth.router)
api_router.include_router(agents.router)
api_router.include_router(rules.router)
api_router.include_router(hayabusa.router)
api_router.include_router(detections.router)
api_router.include_router(dashboard.router)
api_router.include_router(scans.router)

