import uuid
from collections.abc import Callable

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.admin.models import AdminActionLog, AdminPreferences
from app.modules.users.models import User
from app.shared.enums import UserRole

ME = "/admin/me"
PREFERENCES = "/admin/me/preferences"


def logged_actions(db: Session) -> list[tuple[str, uuid.UUID | None, uuid.UUID]]:
    logs = db.scalars(select(AdminActionLog))
    return [(log.action, log.admin_id, log.target_id) for log in logs]


def test_profile_with_default_preferences(
    admin_client: TestClient, admin: User, db: Session
) -> None:
    response = admin_client.get(ME)

    assert response.status_code == 200
    assert response.json() == {
        "first_name": "Test",
        "last_name": "admin",
        "email": admin.email,
        "preferences": {"notify_badges": True, "notify_reports": True},
    }
    # Une simple lecture n'écrit rien.
    assert db.scalar(select(AdminPreferences)) is None


def test_update_profile(admin_client: TestClient, admin: User, db: Session) -> None:
    response = admin_client.patch(ME, json={"first_name": " Fatima-Zahra ", "last_name": "Alaoui"})

    assert response.status_code == 200
    assert (response.json()["first_name"], response.json()["last_name"]) == (
        "Fatima-Zahra",
        "Alaoui",
    )
    db.refresh(admin)
    assert (admin.first_name, admin.last_name) == ("Fatima-Zahra", "Alaoui")
    assert logged_actions(db) == [("profile.update", admin.id, admin.id)]


def test_update_one_name_keeps_the_other(admin_client: TestClient) -> None:
    body = admin_client.patch(ME, json={"last_name": "Alaoui"}).json()

    assert (body["first_name"], body["last_name"]) == ("Test", "Alaoui")


def test_unchanged_profile_is_not_logged(admin_client: TestClient, db: Session) -> None:
    assert admin_client.patch(ME, json={"first_name": "Test"}).status_code == 200
    assert logged_actions(db) == []


@pytest.mark.parametrize(
    "payload",
    [
        {},
        {"first_name": None},
        {"first_name": "  "},
        {"last_name": "x" * 101},
        {"last_name": "a\x00b"},
        {"first_name": "Ok", "email": "pirate@example.com"},
        {"first_name": "Ok", "role": "talent"},
        {"first_name": "Ok", "is_active": False},
        {"first_name": "Ok", "password_hash": "x"},
        {"first_name": "Ok", "id": str(uuid.uuid4())},
    ],
)
def test_invalid_profile_returns_422(
    admin_client: TestClient, admin: User, db: Session, payload: dict[str, object]
) -> None:
    email = admin.email

    assert admin_client.patch(ME, json=payload).status_code == 422
    db.refresh(admin)
    assert (admin.first_name, admin.email, admin.role) == ("Test", email, UserRole.ADMIN)


def test_update_preferences_one_by_one(admin_client: TestClient, admin: User, db: Session) -> None:
    first = admin_client.patch(PREFERENCES, json={"notify_badges": False})
    second = admin_client.patch(PREFERENCES, json={"notify_reports": False})

    assert first.status_code == 200
    assert first.json()["preferences"] == {"notify_badges": False, "notify_reports": True}
    assert second.json()["preferences"] == {"notify_badges": False, "notify_reports": False}
    assert admin_client.get(ME).json()["preferences"] == second.json()["preferences"]
    assert len(db.scalars(select(AdminPreferences)).all()) == 1
    assert logged_actions(db) == [("preferences.update", admin.id, admin.id)] * 2


def test_unchanged_preferences_are_not_logged(admin_client: TestClient, db: Session) -> None:
    response = admin_client.patch(PREFERENCES, json={"notify_badges": True})

    assert response.status_code == 200
    assert response.json()["preferences"] == {"notify_badges": True, "notify_reports": True}
    assert logged_actions(db) == []


@pytest.mark.parametrize(
    "payload", [{}, {"notify_badges": None}, {"notify_badges": "peut-être"}, {"autre": True}]
)
def test_invalid_preferences_return_422(
    admin_client: TestClient, payload: dict[str, object]
) -> None:
    assert admin_client.patch(PREFERENCES, json=payload).status_code == 422


def test_other_admins_are_never_changed(
    admin_client: TestClient, make_user: Callable[..., User], db: Session
) -> None:
    other = make_user(UserRole.ADMIN, first_name="Autre", last_name="Admin")
    db.add(AdminPreferences(user_id=other.id))
    db.commit()

    admin_client.patch(ME, json={"first_name": "Nouveau"})
    admin_client.patch(PREFERENCES, json={"notify_badges": False})

    db.refresh(other)
    preferences = db.get(AdminPreferences, other.id, populate_existing=True)
    assert (other.first_name, other.last_name) == ("Autre", "Admin")
    assert (preferences.notify_badges, preferences.notify_reports) == (True, True)
