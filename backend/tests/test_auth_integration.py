"""End-to-end auth checks against a real SQLAlchemy session (SQLite in memory).

PostgreSQL-specific UUID columns are compiled as CHAR(36) for SQLite so the CI
can exercise real commits, unique constraints and rollbacks without a DB server.
"""

import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, func, select
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.compiler import compiles
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

import app.models.entities as entities
from app.core.database import Base, get_db
from app.main import app
from app.modules.auth.security import COOKIE_NAME, create_access_token
from tests.test_auth import CLIENT_PAYLOAD, TALENT_PAYLOAD


@compiles(UUID, "sqlite")
def compile_uuid_for_sqlite(type_: UUID, compiler: object, **kwargs: object) -> str:
    return "CHAR(36)"


@pytest.fixture
def db_session() -> Session:
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    with Session(engine, expire_on_commit=False) as session:
        yield session


@pytest.fixture
def client(db_session: Session) -> TestClient:
    app.dependency_overrides[get_db] = lambda: db_session
    test_client = TestClient(app)
    yield test_client
    app.dependency_overrides.clear()


def test_register_login_me_logout_against_real_db(client: TestClient, db_session: Session) -> None:
    register = client.post("/auth/register", json=TALENT_PAYLOAD)
    assert register.status_code == 201
    user_id = uuid.UUID(register.json()["user"]["id"])

    user = db_session.get(entities.User, user_id)
    assert user is not None
    assert user.email == "amina@example.com"
    assert user.password_hash.startswith("$argon2id$")
    assert user.is_active is True
    assert user.consent_accepted_at is not None
    assert db_session.scalar(select(func.count()).select_from(entities.TalentProfile)) == 1

    login = client.post(
        "/auth/login", json={"email": "amina@example.com", "password": "motdepasse10"}
    )
    assert login.status_code == 200
    assert client.get("/auth/me").json()["id"] == str(user_id)

    assert client.post("/auth/logout").status_code == 200
    assert client.get("/auth/me").status_code == 401


def test_duplicate_email_is_rejected_without_partial_data(
    client: TestClient, db_session: Session
) -> None:
    assert client.post("/auth/register", json=TALENT_PAYLOAD).status_code == 201
    duplicate = client.post("/auth/register", json={**TALENT_PAYLOAD, "email": "AMINA@EXAMPLE.COM"})
    assert duplicate.status_code == 409
    assert duplicate.json()["detail"] == "Cette adresse e-mail est déjà utilisée"
    assert db_session.scalar(select(func.count()).select_from(entities.User)) == 1
    assert db_session.scalar(select(func.count()).select_from(entities.TalentProfile)) == 1


def test_client_profile_is_saved_atomically(client: TestClient, db_session: Session) -> None:
    response = client.post("/auth/register", json=CLIENT_PAYLOAD)
    assert response.status_code == 201
    profile = db_session.scalar(select(entities.ClientProfile))
    assert profile is not None
    assert profile.company_name == "Café Casa"
    assert profile.zone == "Casablanca - Maarif"


def test_suspended_user_cannot_login_or_use_token(client: TestClient, db_session: Session) -> None:
    register = client.post("/auth/register", json=TALENT_PAYLOAD)
    user = db_session.get(entities.User, uuid.UUID(register.json()["user"]["id"]))
    assert user is not None
    token = create_access_token(user.id, user.role.value)

    user.is_active = False
    db_session.commit()

    login = client.post(
        "/auth/login", json={"email": "amina@example.com", "password": "motdepasse10"}
    )
    assert login.status_code == 403
    assert login.json()["detail"] == "Compte suspendu"

    client.cookies.set(COOKIE_NAME, token)
    assert client.get("/auth/me").status_code == 401


def test_commit_integrity_error_rolls_back_and_returns_409(
    client: TestClient, db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    original_commit = db_session.commit

    def failing_commit() -> None:
        raise IntegrityError("INSERT INTO users", {}, Exception("duplicate key"))

    monkeypatch.setattr(db_session, "commit", failing_commit)
    response = client.post("/auth/register", json=TALENT_PAYLOAD)
    assert response.status_code == 409

    monkeypatch.setattr(db_session, "commit", original_commit)
    assert db_session.scalar(select(func.count()).select_from(entities.User)) == 0
