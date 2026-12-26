from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.modules.admin import models as admin_models  # noqa: F401
from app.modules.auth.router import router as auth_router
from app.modules.availability import models as availability_models  # noqa: F401
from app.modules.checkin import models as checkin_models  # noqa: F401
from app.modules.clients import models as clients_models  # noqa: F401
from app.modules.jobshare import models as jobshare_models  # noqa: F401
from app.modules.missions import models as missions_models  # noqa: F401
from app.modules.missions.router import router as missions_router
from app.modules.notifications import models as notifications_models  # noqa: F401
from app.modules.reviews import models as reviews_models  # noqa: F401
from app.modules.talents import models as talents_models  # noqa: F401
from app.modules.talents.router import router as talents_router
from app.modules.users import models as users_models  # noqa: F401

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
