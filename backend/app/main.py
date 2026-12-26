from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.modules.auth.router import router as auth_router
from app.modules.talents.router import router as talents_router
from app.modules.missions.router import router as missions_router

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


app.include_router(auth_router)
app.include_router(talents_router)
app.include_router(missions_router)


@app.get("/", tags=["health"])
def root() -> dict[str, str]:
    return {"name": "FlexWork", "status": "ok"}


@app.get("/health", tags=["health"])
def health() -> dict[str, str]:
    return {"database": "configured", "status": "ok"}
