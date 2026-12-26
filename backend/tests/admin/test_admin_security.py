import uuid
from collections.abc import Callable
from datetime import UTC, datetime, timedelta

import jwt
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.modules.admin.router import router
from app.modules.users.models import User
from app.shared.enums import UserRole

# Toutes les routes du router : une nouvelle route est testée automatiquement.
ROUTES = [
    (method, route.path.replace("{", "").replace("}", ""))
    for route in router.routes
    for method in sorted(route.methods)
]
ROUTES = [
    (method, path.replace("skill_id", str(uuid.uuid4())).replace("zone_id", str(uuid.uuid4())))
    for method, path in ROUTES
]
ROUTE_IDS = [f"{method} {route.path}" for route in router.routes for method in route.methods]

Headers = Callable[..., dict[str, str]]


def test_all_expected_routes_are_checked() -> None:
    assert len(ROUTES) == 7


@pytest.mark.parametrize(("method", "path"), ROUTES, ids=ROUTE_IDS)
def test_no_token_returns_401(client: TestClient, method: str, path: str) -> None:
    response = client.request(method, path)

    assert response.status_code == 401
    assert response.headers["WWW-Authenticate"] == "Bearer"


@pytest.mark.parametrize("role", [UserRole.TALENT, UserRole.CLIENT])
@pytest.mark.parametrize(("method", "path"), ROUTES, ids=ROUTE_IDS)
def test_other_roles_return_403(
    client: TestClient,
    make_user: Callable[..., User],
    auth_headers: Headers,
    method: str,
    path: str,
    role: UserRole,
) -> None:
    response = client.request(method, path, headers=auth_headers(make_user(role)))

    assert response.status_code == 403


def test_role_claim_alone_does_not_give_access(
    client: TestClient, make_user: Callable[..., User], auth_headers: Headers
) -> None:
    headers = auth_headers(make_user(UserRole.TALENT), role="admin")

    assert client.get("/admin/zones", headers=headers).status_code == 403


@pytest.mark.parametrize(
    "claims",
    [
        {"exp": datetime(2020, 1, 1, tzinfo=UTC)},
        {"sub": "not-a-uuid"},
        {"sub": str(uuid.uuid4())},
    ],
    ids=["expired", "malformed-id", "unknown-user"],
)
def test_invalid_claims_return_401(
    client: TestClient, admin: User, auth_headers: Headers, claims: dict[str, object]
) -> None:
    response = client.get("/admin/zones", headers=auth_headers(admin, **claims))

    assert response.status_code == 401


def test_forged_tokens_return_401(client: TestClient, admin: User) -> None:
    payload = {"sub": str(admin.id), "exp": datetime.now(UTC) + timedelta(minutes=5)}
    wrong_key = jwt.encode(payload, "another-secret-key-of-at-least-32-bytes", algorithm="HS256")
    unsigned = jwt.encode(payload, None, algorithm="none")
    no_expiry = jwt.encode({"sub": str(admin.id)}, get_settings().jwt_secret_key, algorithm="HS256")

    for token in (wrong_key, unsigned, no_expiry, "garbage"):
        response = client.get("/admin/zones", headers={"Authorization": f"Bearer {token}"})
        assert response.status_code == 401


def test_suspended_admin_returns_401(admin_client: TestClient, admin: User, db: Session) -> None:
    assert admin_client.get("/admin/zones").status_code == 200

    admin.is_active = False
    db.commit()

    assert admin_client.get("/admin/zones").status_code == 401
