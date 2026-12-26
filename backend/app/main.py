from collections.abc import Awaitable, Callable

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware

from app import models  # noqa: F401  (relations SQLAlchemy)
from app.core.config import get_settings
from app.modules.auth.router import router as auth_router
from app.modules.checkin.router import router as checkin_router
from app.modules.clients.router import router as clients_router
from app.modules.matching.router import router as matching_router
from app.modules.missions.router import router as missions_router
from app.modules.notifications.router import router as notifications_router
from app.modules.reviews.router import router as reviews_router
from app.modules.talents.router import router as talents_router
from app.shared.exceptions import register_exception_handlers

settings = get_settings()

app = FastAPI(
    title="FlexWork API",
    version="1.0.0",
    description="API REST de la plateforme FlexWork",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
register_exception_handlers(app)


@app.middleware("http")
async def add_security_headers(
    request: Request, call_next: Callable[[Request], Awaitable[Response]]
) -> Response:
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    # Réponses propres à l'utilisateur connecté : jamais conservées par un cache.
    response.headers["Cache-Control"] = "no-store"
    return response


for router in (
    auth_router,
    matching_router,
    talents_router,
    clients_router,
    missions_router,
    checkin_router,
    reviews_router,
    notifications_router,
):
    app.include_router(router)


@app.get("/", tags=["health"])
def root() -> dict[str, str]:
    return {"name": "FlexWork", "status": "ok"}


@app.get("/health", tags=["health"])
def health() -> dict[str, str]:
    return {"database": "configured", "status": "ok"}
