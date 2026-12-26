import importlib
from collections.abc import Generator

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.core.database import Base

# Les modèles se référencent entre eux : il faut tous les charger.
MODULES = (
    "admin",
    "availability",
    "checkin",
    "clients",
    "jobshare",
    "missions",
    "notifications",
    "reviews",
    "talents",
    "users",
)
for module in MODULES:
    importlib.import_module(f"app.modules.{module}.models")


@pytest.fixture
def db() -> Generator[Session, None, None]:
    """Base SQLite en mémoire, neuve pour chaque test."""
    engine = create_engine(
        "sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    Base.metadata.create_all(engine)
    with Session(engine, autoflush=False, expire_on_commit=False) as session:
        yield session
    engine.dispose()
