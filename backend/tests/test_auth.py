from datetime import UTC, datetime, timedelta

import jwt
import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.core.config import Settings, get_settings
from app.core.rate_limit import FailureLimiter
from app.core.security import hash_password, verify_password
from app.shared.enums import UserRole

from .conftest import PASSWORD, log_in

CLIENT_ROUTES = [
    ("GET", "/matching/options"),
    ("GET", "/matching/talents?mission_date=2030-01-19&start_time=10:00&end_time=14:00"),
    ("GET", "/talents/00000000-0000-0000-0000-000000000000"),
    ("PUT", "/clients/me/favorites/00000000-0000-0000-0000-000000000000"),
    ("DELETE", "/clients/me/favorites/00000000-0000-0000-0000-000000000000"),
    ("GET", "/missions"),
    ("POST", "/missions"),
    ("GET", "/missions/00000000-0000-0000-0000-000000000000"),
    ("POST", "/missions/00000000-0000-0000-0000-000000000000/cancel"),
    ("POST", "/missions/00000000-0000-0000-0000-000000000000/absence"),
    ("POST", "/missions/00000000-0000-0000-0000-000000000000/review"),
    ("POST", "/checkin/00000000-0000-0000-0000-000000000000/scan"),
]


def test_password_is_hashed_with_argon2() -> None:
    hashed = hash_password("secret")
    assert hashed.startswith("$argon2id$")
    assert verify_password("secret", hashed)
    assert not verify_password("autre", hashed)
    assert not verify_password("compte-inexistant", None)


def test_login_sets_a_protected_cookie(anonymous: TestClient, cafe) -> None:
    response = anonymous.post(
        "/auth/login", json={"email": cafe.user.email.upper(), "password": PASSWORD}
    )
    assert response.status_code == 200
    assert response.json()["display_name"] == "Café Tilila"
    assert response.json()["role"] == "client"
    cookie = response.headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=lax" in cookie
    # Le jeton ne doit apparaître que dans le cookie, hors de portée du JavaScript.
    assert anonymous.cookies["access_token"] not in response.text


def test_me_then_logout(api: TestClient) -> None:
    assert api.get("/auth/me").status_code == 200
    assert api.post("/auth/logout").status_code == 204
    assert api.get("/auth/me").status_code == 401


def test_wrong_password_and_unknown_account_look_the_same(anonymous: TestClient, cafe) -> None:
    wrong = anonymous.post("/auth/login", json={"email": cafe.user.email, "password": "faux"})
    unknown = anonymous.post("/auth/login", json={"email": "x@waggle.test", "password": "faux"})
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json() == unknown.json()


def test_disabled_account_is_rejected(api: TestClient, session, cafe) -> None:
    cafe.user.is_active = False
    session.commit()
    assert api.get("/auth/me").status_code == 401
    credentials = {"email": cafe.user.email, "password": PASSWORD}
    assert api.post("/auth/login", json=credentials).status_code == 401


def test_login_is_blocked_after_repeated_failures(anonymous: TestClient, cafe) -> None:
    for _ in range(5):
        body = {"email": cafe.user.email, "password": "faux"}
        assert anonymous.post("/auth/login", json=body).status_code == 401
    good = {"email": cafe.user.email, "password": PASSWORD}
    assert anonymous.post("/auth/login", json=good).status_code == 429


def test_failure_limiter_forgets_old_failures() -> None:
    now = 0.0
    limiter = FailureLimiter(max_failures=2, window_seconds=10, clock=lambda: now)
    limiter.record_failure("a")
    limiter.record_failure("a")
    assert limiter.is_blocked("a")
    assert not limiter.is_blocked("b")
    now = 10.0
    assert not limiter.is_blocked("a")


@pytest.mark.parametrize("problem", ["signature", "expired", "unsigned", "garbage"])
def test_invalid_tokens_are_rejected(anonymous: TestClient, cafe, problem: str) -> None:
    now = datetime.now(UTC)
    payload = {"sub": str(cafe.user.id), "exp": now + timedelta(hours=1)}
    secret = get_settings().jwt_secret_key
    tokens = {
        "signature": jwt.encode(payload, "x" * 40, algorithm="HS256"),
        "expired": jwt.encode(payload | {"exp": now - timedelta(seconds=1)}, secret, "HS256"),
        "unsigned": jwt.encode(payload, None, algorithm="none"),
        "garbage": "pas-un-jeton",
    }
    anonymous.cookies.set("access_token", tokens[problem])
    assert anonymous.get("/auth/me").status_code == 401


@pytest.mark.parametrize(("method", "path"), CLIENT_ROUTES)
def test_client_routes_require_a_session(anonymous: TestClient, method: str, path: str) -> None:
    assert anonymous.request(method, path).status_code == 401


@pytest.mark.parametrize("role", [UserRole.TALENT, UserRole.ADMIN])
@pytest.mark.parametrize(("method", "path"), CLIENT_ROUTES)
def test_client_routes_reject_other_roles(
    anonymous: TestClient, factory, role: UserRole, method: str, path: str
) -> None:
    log_in(anonymous, factory.user(role))
    assert anonymous.request(method, path).status_code == 403


@pytest.mark.parametrize(
    "secret", [None, "court", "change_me_in_production_use_long_random_string"]
)
def test_production_refuses_a_weak_jwt_secret(secret: str | None, monkeypatch) -> None:
    monkeypatch.delenv("JWT_SECRET_KEY", raising=False)
    values = {} if secret is None else {"jwt_secret_key": secret}
    with pytest.raises(ValidationError):
        Settings(_env_file=None, environment="production", **values)


def test_security_headers_and_cors(anonymous: TestClient) -> None:
    response = anonymous.get("/health", headers={"Origin": "https://pirate.example"})
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"
    assert "access-control-allow-origin" not in response.headers
