import uuid
from collections.abc import Callable
from datetime import UTC, datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.admin.models import AdminActionLog, Report
from app.modules.clients.models import ClientProfile
from app.modules.users.models import User
from app.shared.enums import UserRole

MakeUser = Callable[..., User]


@pytest.fixture
def talent(make_user: MakeUser) -> User:
    return make_user(
        UserRole.TALENT,
        first_name="Yassine",
        last_name="Amrani",
        email="yassine@example.com",
        phone_number="0600000000",
        created_at=datetime(2026, 9, 12, tzinfo=UTC),
    )


@pytest.fixture
def company(make_user: MakeUser, db: Session) -> User:
    user = make_user(UserRole.CLIENT, created_at=datetime(2026, 10, 3, tzinfo=UTC))
    db.add(ClientProfile(user_id=user.id, company_name="Café Tilila"))
    db.commit()
    return user


def add_report(db: Session, reporter: User, reported: User, status: str = "en_attente") -> None:
    db.add(
        Report(reporter_id=reporter.id, reported_user_id=reported.id, reason="Test", status=status)
    )
    db.commit()


def names(client: TestClient, **params: object) -> list[str]:
    response = client.get("/admin/users", params=params)
    assert response.status_code == 200
    body = response.json()
    assert body["total"] == len(body["items"])
    return [item["name"] for item in body["items"]]


def logged_actions(db: Session) -> list[tuple[str, uuid.UUID | None, str, uuid.UUID]]:
    logs = db.scalars(select(AdminActionLog))
    return [(log.action, log.admin_id, log.target_type, log.target_id) for log in logs]


def test_account_exposes_only_expected_fields(admin_client: TestClient, talent: User) -> None:
    response = admin_client.get("/admin/users", params={"role": "talent"})

    item = response.json()["items"][0]
    assert item.pop("created_at").startswith("2026-09-12")
    assert item == {
        "id": str(talent.id),
        "name": "Yassine Amrani",
        "role": "talent",
        "status": "actif",
    }
    for secret in ("password", "not-a-real-hash", "yassine@example.com", "0600000000"):
        assert secret not in response.text


def test_list_is_newest_first_and_paginated(
    admin_client: TestClient, talent: User, company: User
) -> None:
    pages = [
        admin_client.get("/admin/users", params={"page": page, "page_size": 1}).json()
        for page in (1, 2, 3)
    ]

    assert [page["items"][0]["name"] for page in pages] == [
        "Test admin",
        "Café Tilila",
        "Yassine Amrani",
    ]
    assert {page["total"] for page in pages} == {3}


@pytest.mark.parametrize("search", ["yassine amr", "AMRANI", "yassine@"])
def test_search_by_name_or_email(
    admin_client: TestClient, talent: User, company: User, search: str
) -> None:
    assert names(admin_client, search=search) == ["Yassine Amrani"]


def test_search_by_company_and_special_characters(
    admin_client: TestClient, talent: User, company: User
) -> None:
    assert names(admin_client, search="tilila") == ["Café Tilila"]
    assert names(admin_client, search="%") == []


def test_filter_by_status(
    admin_client: TestClient, admin: User, talent: User, company: User, db: Session
) -> None:
    # Deux signalements en attente ne doivent pas dédoubler le compte.
    add_report(db, company, talent)
    add_report(db, admin, talent)
    add_report(db, talent, company, status="traite")

    assert names(admin_client, status="signale") == ["Yassine Amrani"]
    assert names(admin_client, status="actif") == ["Test admin", "Café Tilila"]
    assert names(admin_client, status="suspendu") == []

    talent.is_active = False
    db.commit()

    # « Suspendu » passe avant « Signalé ».
    assert names(admin_client, status="suspendu") == ["Yassine Amrani"]
    assert names(admin_client, status="signale") == []
    assert names(admin_client, status="actif", role="client") == ["Café Tilila"]


@pytest.mark.parametrize("params", [{"role": "x"}, {"status": "x"}, {"page": 0}])
def test_invalid_filters_return_422(admin_client: TestClient, params: dict[str, object]) -> None:
    assert admin_client.get("/admin/users", params=params).status_code == 422


def test_suspend_then_reactivate(
    admin_client: TestClient, admin: User, talent: User, db: Session
) -> None:
    url = f"/admin/users/{talent.id}"

    response = admin_client.patch(url, json={"is_active": False})

    assert (response.status_code, response.json()["status"]) == (200, "suspendu")
    db.refresh(talent)
    assert talent.is_active is False
    assert logged_actions(db) == [("user.suspend", admin.id, "user", talent.id)]

    assert admin_client.patch(url, json={"is_active": True}).json()["status"] == "actif"
    assert sorted(log[0] for log in logged_actions(db)) == ["user.reactivate", "user.suspend"]


def test_reactivated_account_is_still_reported(
    admin_client: TestClient, admin: User, make_user: MakeUser, db: Session
) -> None:
    user = make_user(UserRole.TALENT, is_active=False)
    add_report(db, admin, user)

    response = admin_client.patch(f"/admin/users/{user.id}", json={"is_active": True})

    assert response.json()["status"] == "signale"


def test_unchanged_status_is_not_logged(
    admin_client: TestClient, talent: User, db: Session
) -> None:
    response = admin_client.patch(f"/admin/users/{talent.id}", json={"is_active": True})

    assert response.status_code == 200
    assert logged_actions(db) == []


def test_admin_cannot_suspend_self(admin_client: TestClient, admin: User, db: Session) -> None:
    response = admin_client.patch(f"/admin/users/{admin.id}", json={"is_active": False})

    assert response.status_code == 409
    db.refresh(admin)
    assert admin.is_active is True
    assert logged_actions(db) == []


def test_admin_cannot_suspend_another_admin(
    admin_client: TestClient, make_user: MakeUser, db: Session
) -> None:
    other = make_user(UserRole.ADMIN)

    response = admin_client.patch(f"/admin/users/{other.id}", json={"is_active": False})

    assert response.status_code == 409
    db.refresh(other)
    assert other.is_active is True


@pytest.mark.parametrize(
    "payload", [{}, {"is_active": None}, {"is_active": False, "role": "admin"}]
)
def test_invalid_account_update_returns_422(
    admin_client: TestClient, talent: User, payload: dict[str, object]
) -> None:
    assert admin_client.patch(f"/admin/users/{talent.id}", json=payload).status_code == 422


def test_unknown_account_returns_404(admin_client: TestClient) -> None:
    response = admin_client.patch(f"/admin/users/{uuid.uuid4()}", json={"is_active": False})

    assert response.status_code == 404
