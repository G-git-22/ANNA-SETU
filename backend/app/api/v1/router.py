"""API v1 router aggregation."""

from fastapi import APIRouter

from app.api.v1.ai import router as ai_router
from app.api.v1.allocations import router as allocations_router
from app.api.v1.analytics import router as analytics_router
from app.api.v1.auth import router as auth_router
from app.api.v1.centres import router as centres_router
from app.api.v1.demands import router as demands_router
from app.api.v1.health import router as health_router
from app.api.v1.math import router as math_router
from app.api.v1.relief_pulse import router as relief_pulse_router
from app.api.v1.resources import router as resources_router
from app.api.v1.simulations import router as simulations_router

api_v1_router = APIRouter()
api_v1_router.include_router(health_router)
api_v1_router.include_router(auth_router)
api_v1_router.include_router(centres_router)
api_v1_router.include_router(demands_router)
api_v1_router.include_router(resources_router)
api_v1_router.include_router(allocations_router)
api_v1_router.include_router(simulations_router)
api_v1_router.include_router(math_router)
api_v1_router.include_router(ai_router)
api_v1_router.include_router(analytics_router)
api_v1_router.include_router(relief_pulse_router)
