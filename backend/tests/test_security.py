"""Contrôles appliqués à toutes les routes, y compris celles ajoutées plus tard."""

import re

import pytest
from fastapi.routing import APIRoute

from app.main import app
from app.models import CheckIn
from app.shared.enums import MissionStatus, UserRole

from .conftest import PASSWORD_HASH, QR_TOKEN, log_in

PUBLIC_ROUTES = {
    ("GET", "/"),
    ("GET", "/health"),
    ("POST", "/auth/login"),
    ("POST", "/auth/logout"),
}
# Accessibles à tout compte connecté, quel que soit son rôle.
SHARED_ROUTES = {("GET", "/auth/me"), ("GET", "/notifications"), ("POST", "/notifications/read")}

UNKNOWN_ID = "00000000-0000-0000-0000-000000000000"
INJECTIONS = ["' OR '1'='1", "'; DROP TABLE users; --", "%", "_", "\\", "<script>alert(1)</script>"]


def all_routes() -> list[tuple[str, str]]:
    found = {
        (method, path)
        for path, operations in app.openapi()["paths"].items()
        for method in (name.upper() for name in operations)
    }
    assert len(found) > 15
    return sorted(found)


def url_of(path: str) -> str:
    return re.sub(r"\{[^}]+\}", UNKNOWN_ID, path)


def test_every_route_is_documented() -> None:
    # Une route masquée échapperait aux contrôles ci-dessous.
    assert not [r.path for r in app.routes if isinstance(r, APIRoute) and not r.include_in_schema]


@pytest.mark.parametrize("route", [r for r in all_routes() if r not in PUBLIC_ROUTES], ids=str)
def test_every_private_route_needs_a_session(anonymous, route) -> None:
    method, path = route
    assert anonymous.request(method, url_of(path)).status_code == 401
    anonymous.cookies.set("access_token", "faux.jeton.signe")
    assert anonymous.request(method, url_of(path)).status_code == 401


@pytest.mark.parametrize(
    "route", [r for r in all_routes() if r not in PUBLIC_ROUTES | SHARED_ROUTES], ids=str
)
@pytest.mark.parametrize("role", [UserRole.TALENT, UserRole.ADMIN])
def test_client_routes_refuse_other_roles(anonymous, factory, route, role) -> None:
    log_in(anonymous, factory.user(role))
    method, path = route
    assert anonymous.request(method, url_of(path)).status_code == 403


@pytest.mark.parametrize(
    ("method", "path", "body"),
    [
        ("GET", "/missions/{id}", None),
        ("POST", "/missions/{id}/cancel", None),
        ("POST", "/missions/{id}/absence", None),
        ("POST", "/missions/{id}/review", {"rating": 5, "punctuality": 3}),
        ("POST", "/checkin/{id}/scan", {"code": QR_TOKEN, "step": "debut"}),
    ],
)
def test_another_clients_mission_looks_like_a_missing_one(
    api, factory, session, method, path, body
) -> None:
    mission = factory.mission(
        factory.client("Boutique Nejma"),
        factory.talent(),
        status=MissionStatus.ASSIGNED,
        check_in=CheckIn(qr_token=QR_TOKEN),
    )
    theirs = api.request(method, path.format(id=mission.id), json=body)
    missing = api.request(method, path.format(id=UNKNOWN_ID), json=body)
    assert theirs.status_code == missing.status_code == 404
    assert theirs.json() == missing.json()
    session.refresh(mission)
    assert mission.status == MissionStatus.ASSIGNED


@pytest.mark.parametrize("text", INJECTIONS)
def test_search_text_is_never_interpreted(api, factory, text: str) -> None:
    factory.talent()
    slot = {"mission_date": "2030-01-19", "start_time": "10:00", "end_time": "14:00"}
    for field in ("name", "zone"):
        response = api.get("/matching/talents", params=slot | {field: text})
        assert response.status_code == 200
        assert response.json()["total"] == 0
    assert api.get("/matching/talents", params=slot).json()["total"] == 1


def test_private_data_never_leaves_the_server(api, factory, cafe) -> None:
    talent = factory.talent()
    talent.user.phone = "+212600000000"
    factory.session.commit()
    mission = factory.mission(cafe, talent, check_in=CheckIn(qr_token=QR_TOKEN))
    slot = "mission_date=2030-01-19&start_time=10:00&end_time=14:00"
    for path in (
        f"/matching/talents?{slot}",
        f"/talents/{talent.id}",
        "/missions",
        f"/missions/{mission.id}",
        "/auth/me",
        "/notifications",
    ):
        text = api.get(path).text
        for secret in (talent.user.email, talent.user.phone, PASSWORD_HASH, QR_TOKEN):
            assert secret not in text, path


def test_other_websites_cannot_read_the_api(api) -> None:
    response = api.get("/auth/me", headers={"Origin": "https://pirate.example"})
    assert "access-control-allow-origin" not in response.headers


def test_responses_carry_security_headers(anonymous) -> None:
    for path in ("/health", "/auth/me"):
        headers = anonymous.get(path).headers
        assert headers["x-content-type-options"] == "nosniff"
        assert headers["x-frame-options"] == "DENY"
        assert headers["cache-control"] == "no-store"
