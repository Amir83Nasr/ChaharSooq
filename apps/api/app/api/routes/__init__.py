"""Thin route handlers — validation + status codes only, logic in services."""

from fastapi import APIRouter

from app.api.routes import (
    ai,
    auth,
    backups,
    categories,
    competitors,
    dashboard,
    exports,
    health,
    integrations,
    products,
    reports,
    sale_types,
    settings,
    users,
)

router = APIRouter()
router.include_router(health.router)
router.include_router(ai.router)
router.include_router(auth.router)
router.include_router(backups.router)
router.include_router(dashboard.router)
router.include_router(reports.router)
router.include_router(products.router)
router.include_router(sale_types.router)
router.include_router(competitors.router)
router.include_router(exports.router)
router.include_router(categories.router)
router.include_router(integrations.router)
router.include_router(settings.router)
router.include_router(users.router)
