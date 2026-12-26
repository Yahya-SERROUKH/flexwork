import uuid
from datetime import UTC, datetime, timedelta

import jwt
import pytest
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient

from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.main import app as main_app
from app.modules.auth import dependencies, email_challenge, service
from app.modules.auth.dependencies import require_roles
from app.modules.auth.security import (
    COOKIE_NAME,
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)
from app.modules.clients.models import ClientProfile
from app.modules.talents.models import TalentProfile
from app.modules.users.models import User
from app.shared.enums import UserRole

TALENT_PAYLOAD = {
    "first_name": "Amina",
    "last_name": "Zekri",
    "email": "amina@example.com",
    "password": "motdepasse10",
    "phone_number": "+212612345678",
    "role": "talent",
    "consent_accepted": True,
}

CLIENT_PAYLOAD = {
    "first_name": "Yahya",
    "last_name": "Serroukh",
    "email": "yahya@example.com",
    "password": "motdepasse10",
    "phone_number": "0612345678",
    "role": "client",
    "company_name": "Café Casa",
    "sector": "Restauration",
    "address": "12 Rue Maarif",
    "zone": "Casablanca - Maarif",
    "consent_accepted": True,
}


class FakeDB:
    """Minimal in-memory session to test the HTTP layer without PostgreSQL."""

    def __init__(self) -> None:
        self.users: dict[str, User] = {}
        self.profiles: list[ClientProfile | TalentProfile] = []

    def add(self, obj: object) -> None:
        if isinstance(obj, User) and obj.email not in self.users:
            self.users[obj.email] = obj
        elif isinstance(obj, (ClientProfile, TalentProfile)):
            self.profiles.append(obj)

    def commit(self) -> None:
        for user in self.users.values():
            if user.id is None:
                user.id = uuid.uuid4()
            if user.created_at is None:
                user.created_at = datetime.now(UTC)
            if user.is_active is None:
                user.is_active = True
            if user.totp_enabled is None:
                user.totp_enabled = False
            if user.totp_attempts is None:
                user.totp_attempts = 0

    def rollback(self) -> None:
        pass

    def refresh(self, obj: object) -> None:
        pass


@pytest.fixture
def fake_db(monkeypatch: pytest.MonkeyPatch) -> FakeDB:
    db = FakeDB()
    monkeypatch.setattr(
        service, "get_user_by_email", lambda session, email: session.users.get(email)
    )
    monkeypatch.setattr(
        dependencies,
        "get_user_by_id",
        lambda session, user_id: next(
            (user for user in session.users.values() if user.id == user_id), None
        ),
    )
    main_app.dependency_overrides[get_db] = lambda: db
    yield db
    main_app.dependency_overrides.clear()


def test_password_hash_uses_argon2id_and_verifies() -> None:
    password_hash = hash_password("motdepasse10")
    assert password_hash.startswith("$argon2id$")
    assert verify_password("motdepasse10", password_hash) is True
    assert verify_password("mauvais_mdp", password_hash) is False


def test_jwt_roundtrip_and_expiration() -> None:
    settings = Settings(jwt_secret_key="test_secret_key_longer_than_32_characters_for_hs256")
    token = create_access_token(uuid.uuid4(), UserRole.TALENT.value, settings)
    payload = decode_access_token(token, settings)
    assert payload is not None
    assert payload["role"] == "talent"

    expired_payload = {
        "sub": str(uuid.uuid4()),
        "role": "talent",
        "exp": datetime.now(UTC) - timedelta(minutes=1),
    }
    expired = jwt.encode(
        expired_payload,
        settings.jwt_secret_key,
        algorithm=settings.jwt_algorithm,
    )
    assert decode_access_token(expired, settings) is None
    assert decode_access_token("not.a.jwt", settings) is None


def test_register_talent_creates_user_and_profile(fake_db: FakeDB) -> None:
    response = TestClient(main_app).post("/auth/register", json=TALENT_PAYLOAD)
    assert response.status_code == 201
    body = response.json()
    assert body["message"] == "Compte créé"
    assert body["user"]["email"] == "amina@example.com"
    assert body["user"]["role"] == "talent"
    assert "password" not in body["user"]
    assert "set-cookie" not in response.headers
    assert len(fake_db.users) == 1
    assert len(fake_db.profiles) == 1
    assert isinstance(fake_db.profiles[0], TalentProfile)
    assert fake_db.profiles[0].status_label == "disponible"


def test_register_client_creates_user_and_profile(fake_db: FakeDB) -> None:
    response = TestClient(main_app).post("/auth/register", json=CLIENT_PAYLOAD)
    assert response.status_code == 201
    assert response.json()["user"]["role"] == "client"
    assert len(fake_db.profiles) == 1
    profile = fake_db.profiles[0]
    assert isinstance(profile, ClientProfile)
    assert profile.company_name == "Café Casa"
    assert profile.zone == "Casablanca - Maarif"


def test_register_duplicate_email_returns_409(fake_db: FakeDB) -> None:
    client = TestClient(main_app)
    assert client.post("/auth/register", json=TALENT_PAYLOAD).status_code == 201
    response = client.post("/auth/register", json={**TALENT_PAYLOAD, "email": "AMINA@example.com"})
    assert response.status_code == 409
    assert response.json()["detail"] == "Cette adresse e-mail est déjà utilisée"
    assert len(fake_db.users) == 1


def test_register_validation_errors(fake_db: FakeDB) -> None:
    client = TestClient(main_app)
    assert client.post("/auth/register", json={**TALENT_PAYLOAD, "email": "bad"}).status_code == 422
    short_password = {**TALENT_PAYLOAD, "password": "short"}
    assert client.post("/auth/register", json=short_password).status_code == 422
    assert (
        client.post("/auth/register", json={**TALENT_PAYLOAD, "phone_number": "abc"}).status_code
        == 422
    )
    invalid_chars = {**TALENT_PAYLOAD, "phone_number": "0612abcd5678"}
    assert client.post("/auth/register", json=invalid_chars).status_code == 422
    too_few_digits = {**TALENT_PAYLOAD, "phone_number": "12-34-56-"}
    assert client.post("/auth/register", json=too_few_digits).status_code == 422
    assert client.post("/auth/register", json={**CLIENT_PAYLOAD, "zone": None}).status_code == 422
    no_consent = {**TALENT_PAYLOAD, "consent_accepted": False}
    assert client.post("/auth/register", json=no_consent).status_code == 422
    assert (
        client.post("/auth/register", json={**TALENT_PAYLOAD, "role": "admin"}).status_code == 422
    )
    assert len(fake_db.users) == 0


def test_login_invalid_credentials_are_generic(fake_db: FakeDB) -> None:
    client = TestClient(main_app)
    client.post("/auth/register", json=TALENT_PAYLOAD)
    for email, password in [
        ("inconnu@example.com", "motdepasse10"),
        ("amina@example.com", "mauvais_mdp"),
    ]:
        response = client.post("/auth/login", json={"email": email, "password": password})
        assert response.status_code == 401
        assert response.json()["detail"] == "Identifiants incorrects"


def test_login_suspended_account_is_403(fake_db: FakeDB) -> None:
    client = TestClient(main_app)
    client.post("/auth/register", json=TALENT_PAYLOAD)
    fake_db.users["amina@example.com"].is_active = False

    response = client.post(
        "/auth/login", json={"email": "amina@example.com", "password": "motdepasse10"}
    )
    assert response.status_code == 403
    assert response.json()["detail"] == "Compte suspendu"


def test_me_requires_valid_cookie(fake_db: FakeDB) -> None:
    client = TestClient(main_app)
    client.post("/auth/register", json=TALENT_PAYLOAD)
    assert client.get("/auth/me").status_code == 401

    token = create_access_token(fake_db.users["amina@example.com"].id, "talent")
    client.cookies.set(COOKIE_NAME, token)
    response = client.get("/auth/me")
    assert response.status_code == 200
    assert response.json()["email"] == "amina@example.com"

    client.cookies.set(COOKIE_NAME, "invalid.token.value")
    assert client.get("/auth/me").status_code == 401

    config = get_settings()
    bad_sub = jwt.encode(
        {"sub": "not-a-uuid", "role": "talent"},
        config.jwt_secret_key,
        algorithm=config.jwt_algorithm,
    )
    client.cookies.set(COOKIE_NAME, bad_sub)
    assert client.get("/auth/me").status_code == 401


def test_logout_clears_cookie(fake_db: FakeDB) -> None:
    client = TestClient(main_app)
    response = client.post("/auth/logout")
    assert response.status_code == 200
    assert response.json()["message"] == "Déconnexion réussie"
    assert f"{COOKIE_NAME}=" in response.headers.get("set-cookie", "")


def test_require_roles_enforces_rbac(fake_db: FakeDB) -> None:
    client = TestClient(main_app)
    client.post("/auth/register", json=TALENT_PAYLOAD)
    user = fake_db.users["amina@example.com"]

    role_app = FastAPI()
    role_app.dependency_overrides[get_db] = lambda: fake_db

    @role_app.get("/admin-only")
    def admin_only(_current: User = Depends(require_roles(UserRole.ADMIN))) -> dict[str, str]:
        return {"ok": "true"}

    role_client = TestClient(role_app)
    role_client.cookies.set(COOKIE_NAME, create_access_token(user.id, user.role.value))
    assert role_client.get("/admin-only").status_code == 403

    user.role = UserRole.ADMIN
    assert role_client.get("/admin-only").status_code == 200


def test_send_code_builds_waggle_html_email(monkeypatch: pytest.MonkeyPatch) -> None:
    sent: dict[str, object] = {}

    class FakeSMTP:
        def __init__(self, *args: object, **kwargs: object) -> None:
            pass

        def __enter__(self) -> "FakeSMTP":
            return self

        def __exit__(self, *args: object) -> bool:
            return False

        def send_message(self, message: object) -> None:
            sent["message"] = message

    monkeypatch.setattr(email_challenge.smtplib, "SMTP", FakeSMTP)
    monkeypatch.setattr(
        email_challenge,
        "get_settings",
        lambda: Settings(
            smtp_host="127.0.0.1",
            smtp_port=1025,
            smtp_sender="bendidikaoutar05@gmail.com",
            smtp_allow_plaintext=True,
        ),
    )

    email_challenge.send_code("bendidi.kaoutar@etu.uae.ac.ma", "291283")

    message = sent["message"]
    assert message["From"] == "Waggle <bendidikaoutar05@gmail.com>"
    parts = list(message.walk())
    assert any(part.get_content_type() == "text/plain" for part in parts)
    html_part = next(part for part in parts if part.get_content_type() == "text/html")
    html_body = html_part.get_payload(decode=True).decode()
    assert "2 9 1 2 8 3" in html_body
    assert "#E85B3C" in html_body
    assert "Waggle" in html_body
