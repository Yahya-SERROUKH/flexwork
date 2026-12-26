"""End-to-end auth checks against a real SQLAlchemy session (SQLite in memory).

PostgreSQL-specific UUID columns are compiled as CHAR(36) for SQLite so the CI
can exercise real commits, unique constraints and rollbacks without a DB server.
"""

import uuid

import pyotp
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, func, select
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.compiler import compiles
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.core.database import Base, get_db
from app.main import app
from app.modules.auth.security import COOKIE_NAME, create_access_token
from app.modules.auth.service import ensure_admin, promote_existing_to_admin
from app.modules.clients.models import ClientProfile
from app.modules.talents.models import TalentProfile
from app.modules.users.models import User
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


@pytest.fixture
def mailbox(monkeypatch):
    messages = {}
    monkeypatch.setattr("app.modules.auth.email_challenge.send_code", messages.__setitem__)
    return messages


def test_register_login_me_logout_against_real_db(
    client: TestClient, db_session: Session, mailbox
) -> None:
    register = client.post("/auth/register", json=TALENT_PAYLOAD)
    assert register.status_code == 201
    user_id = uuid.UUID(register.json()["user"]["id"])

    user = db_session.get(User, user_id)
    assert user is not None
    assert user.email == "amina@example.com"
    assert user.password_hash.startswith("$argon2id$")
    assert user.is_active is True
    assert user.consent_accepted_at is not None
    assert db_session.scalar(select(func.count()).select_from(TalentProfile)) == 1

    login = client.post(
        "/auth/login", json={"email": "amina@example.com", "password": "motdepasse10"}
    )
    assert login.status_code == 202
    assert "set-cookie" not in login.headers
    assert client.get("/auth/me").status_code == 401
    answer = {**login.json(), "code": mailbox[user.email]}
    assert (
        client.post(
            "/auth/login", json={"email": user.email, "password": TALENT_PAYLOAD["password"]}
        ).status_code
        == 429
    )
    verified = client.post("/auth/login/verify", json=answer)
    assert verified.status_code == 200
    cookie = verified.headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=lax" in cookie and "max-age=3600" in cookie
    assert client.post("/auth/login/verify", json=answer).status_code == 401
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
    assert db_session.scalar(select(func.count()).select_from(User)) == 1
    assert db_session.scalar(select(func.count()).select_from(TalentProfile)) == 1


def test_client_profile_is_saved_atomically(client: TestClient, db_session: Session) -> None:
    response = client.post("/auth/register", json=CLIENT_PAYLOAD)
    assert response.status_code == 201
    profile = db_session.scalar(select(ClientProfile))
    assert profile is not None
    assert profile.company_name == "Café Casa"
    assert profile.zone == "Casablanca - Maarif"


def test_suspended_user_cannot_login_or_use_token(client: TestClient, db_session: Session) -> None:
    register = client.post("/auth/register", json=TALENT_PAYLOAD)
    user = db_session.get(User, uuid.UUID(register.json()["user"]["id"]))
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
    assert db_session.scalar(select(func.count()).select_from(User)) == 0


def test_availability_and_mission_application(
    client: TestClient, db_session: Session, mailbox
) -> None:
    from datetime import date, timedelta

    def switch_account(payload):
        assert client.post("/auth/register", json=payload).status_code == 201
        credentials = {key: payload[key] for key in ("email", "password")}
        challenge = client.post("/auth/login", json=credentials)
        assert challenge.status_code == 202
        assert (
            client.post(
                "/auth/login/verify", json={**challenge.json(), "code": mailbox[payload["email"]]}
            ).status_code
            == 200
        )

    switch_account(CLIENT_PAYLOAD)
    offer = dict(
        title="Renfort accueil",
        description="Accueil du matin",
        zone="Rabat",
        scheduled_date=str(date.today() + timedelta(days=7)),
        hourly_rate=50,
        start_time="09:15",
        end_time="11:45",
    )
    response = client.post("/missions", json=offer)
    assert response.status_code == 201
    mission_id = response.json()["id"]
    switch_account(TALENT_PAYLOAD)
    slot = dict(
        category="Accueil", day_of_week=1, hourly_rate=50, start_time="09:00", end_time="12:00"
    )
    response = client.post("/talents/me/availability", json=slot)
    assert response.status_code == 201
    slot_id = response.json()["id"]
    assert client.post("/talents/me/availability", json=slot).status_code == 409
    assert client.get("/talents/availability").json()[0]["id"] == slot_id
    assert client.post(f"/missions/{mission_id}/applications").status_code == 201
    assert client.post(f"/missions/{mission_id}/applications").status_code == 409
    assert client.get("/missions").json()[0]["applied"]
    assert client.delete(f"/talents/me/availability/{slot_id}").status_code == 204
    assert client.get("/talents/availability").json() == []


def test_login_code_attempt_limit(client, mailbox):
    client.post("/auth/register", json=TALENT_PAYLOAD)
    credentials = {key: TALENT_PAYLOAD[key] for key in ("email", "password")}
    challenge = client.post("/auth/login", json=credentials).json()
    code = mailbox[credentials["email"]]
    wrong = "000000" if code != "000000" else "000001"
    for _ in range(5):
        assert (
            client.post("/auth/login/verify", json={**challenge, "code": wrong}).status_code == 401
        )
    assert client.post("/auth/login/verify", json={**challenge, "code": code}).status_code == 401


def test_ensure_admin_is_idempotent_and_promote_existing(client, db_session) -> None:
    admin, created = ensure_admin(db_session, "Boss@Waggle.ma", "motdepasse10")
    assert created is True
    assert admin.email == "boss@waggle.ma"
    assert admin.role.value == "admin"

    again, created_again = ensure_admin(db_session, "boss@waggle.ma", "autre_mdp_999")
    assert created_again is False
    assert again.id == admin.id
    assert db_session.scalar(select(func.count()).select_from(User)) == 1

    # Sans reset, l'ancien mot de passe reste le bon ; avec reset, il change.
    assert (
        client.post(
            "/auth/login", json={"email": "boss@waggle.ma", "password": "motdepasse10"}
        ).status_code
        == 202
    )
    ensure_admin(db_session, "boss@waggle.ma", "nouveau_mdp_123", reset_password=True)
    assert (
        client.post(
            "/auth/login", json={"email": "boss@waggle.ma", "password": "motdepasse10"}
        ).status_code
        == 401
    )

    client.post("/auth/register", json=TALENT_PAYLOAD)
    promoted = promote_existing_to_admin(db_session, "AMINA@example.com")
    assert promoted.role.value == "admin"
    with pytest.raises(LookupError):
        promote_existing_to_admin(db_session, "personne@exemple.ma")


def test_register_admin_role_is_rejected(client) -> None:
    response = client.post("/auth/register", json={**TALENT_PAYLOAD, "role": "admin"})
    assert response.status_code == 422


def test_admin_totp_enrollment_replay_and_backup_codes(client, db_session) -> None:
    ensure_admin(db_session, "boss@waggle.ma", "motdepasse10")

    start = client.post("/auth/login", json={"email": "boss@waggle.ma", "password": "motdepasse10"})
    assert start.status_code == 202
    assert "set-cookie" not in start.headers
    payload = start.json()
    assert payload["totp_enrolled"] is False
    assert payload["totp_setup"]["qr_code_data_uri"].startswith("data:image/svg+xml;base64,")

    # Le jeton d'étape MFA n'est jamais une session.
    client.cookies.set(COOKIE_NAME, payload["mfa_token"])
    assert client.get("/auth/me").status_code == 401

    secret = payload["totp_setup"]["secret"]
    real_code = pyotp.TOTP(secret).now()
    wrong_code = "000000" if real_code != "000000" else "000001"
    assert (
        client.post(
            "/auth/mfa/totp/activate",
            json={"mfa_token": payload["mfa_token"], "code": wrong_code},
        ).status_code
        == 401
    )

    activated = client.post(
        "/auth/mfa/totp/activate",
        json={"mfa_token": payload["mfa_token"], "code": real_code},
    )
    assert activated.status_code == 200
    assert len(activated.json()["backup_codes"]) == 8
    assert "httponly" in activated.headers["set-cookie"].lower()
    me = client.get("/auth/me")
    assert me.json()["role"] == "admin"
    assert me.json()["totp_enabled"] is True

    stored = db_session.get(User, uuid.UUID(me.json()["id"]))
    assert stored.totp_secret_encrypted != secret
    assert secret not in stored.totp_secret_encrypted
    assert stored.totp_pending_secret_encrypted is None

    # Anti-rejeu : le même code TOTP ne peut pas servir deux fois.
    second = client.post(
        "/auth/login", json={"email": "boss@waggle.ma", "password": "motdepasse10"}
    ).json()
    assert second["totp_enrolled"] is True
    assert (
        client.post(
            "/auth/mfa/totp/verify",
            json={"mfa_token": second["mfa_token"], "code": real_code},
        ).status_code
        == 401
    )

    # Code de secours : un seul usage.
    backup = activated.json()["backup_codes"][0]
    assert (
        client.post(
            "/auth/mfa/totp/verify",
            json={"mfa_token": second["mfa_token"], "code": backup},
        ).status_code
        == 200
    )
    third = client.post(
        "/auth/login", json={"email": "boss@waggle.ma", "password": "motdepasse10"}
    ).json()
    assert (
        client.post(
            "/auth/mfa/totp/verify",
            json={"mfa_token": third["mfa_token"], "code": backup},
        ).status_code
        == 401
    )
