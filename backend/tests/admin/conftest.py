import importlib
import uuid
from collections.abc import Callable, Generator
from datetime import UTC, datetime, timedelta

import jwt
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.core.config import get_settings
from app.core.database import Base, get_db
from app.modules.admin.router import router
from app.modules.users.models import User
from app.shared.enums import UserRole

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


@pytest.fixture
def client(db: Session) -> TestClient:
    """Application de test avec le seul router admin : elle ne dépend pas de app/main.py."""
    app = FastAPI()
    app.include_router(router)
    app.dependency_overrides[get_db] = lambda: db
    return TestClient(app)


@pytest.fixture
def make_user(db: Session) -> Callable[..., User]:
    def _make_user(role: UserRole, **fields: object) -> User:
        defaults = {
            "first_name": "Test",
            "last_name": role.value,
            "email": f"{uuid.uuid4()}@example.com",
            "password_hash": "not-a-real-hash",
        }
        user = User(role=role, **(defaults | fields))
        db.add(user)
        db.commit()
        return user

    return _make_user


@pytest.fixture
def auth_headers() -> Callable[..., dict[str, str]]:
    def _auth_headers(user: User, **claims: object) -> dict[str, str]:
        settings = get_settings()
        payload = {
            "sub": str(user.id),
            "role": user.role.value,
            "exp": datetime.now(UTC) + timedelta(minutes=5),
        } | claims
        token = jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)
        return {"Authorization": f"Bearer {token}"}

    return _auth_headers


@pytest.fixture
def admin(make_user: Callable[..., User]) -> User:
    return make_user(UserRole.ADMIN)


@pytest.fixture
def admin_client(
    client: TestClient, admin: User, auth_headers: Callable[..., dict[str, str]]
) -> TestClient:
    client.headers.update(auth_headers(admin))
    return client
