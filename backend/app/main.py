from importlib import import_module
from pkgutil import iter_modules

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import modules
from app.core.config import settings

app = FastAPI(title="FlexWork API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins.split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Chaque module est branché automatiquement
for module in iter_modules(modules.__path__):
    app.include_router(import_module(f"app.modules.{module.name}.router").router)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
