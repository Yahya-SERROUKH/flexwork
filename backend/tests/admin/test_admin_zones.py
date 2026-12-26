import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.admin.models import AdminActionLog, Zone
from app.modules.users.models import User


@pytest.fixture
def zone(db: Session) -> Zone:
    zone = Zone(name="Gauthier")
    db.add(zone)
    db.commit()
    return zone


def logged_actions(db: Session) -> list[str]:
    return sorted(db.scalars(select(AdminActionLog.action)))


def test_create_zone(admin_client: TestClient, admin: User, db: Session) -> None:
    response = admin_client.post("/admin/zones", json={"name": " Maârif "})

    assert response.status_code == 201
    body = response.json()
    assert body == {"id": body["id"], "name": "Maârif", "is_active": True}
    log = db.scalars(select(AdminActionLog)).one()
    assert (log.action, log.admin_id, log.target_type, str(log.target_id)) == (
        "zone.create",
        admin.id,
        "zone",
        body["id"],
    )


def test_list_zones_includes_inactive_ones(
    admin_client: TestClient, db: Session, zone: Zone
) -> None:
    db.add(Zone(name="Anfa", is_active=False))
    db.commit()

    body = admin_client.get("/admin/zones").json()

    assert [(item["name"], item["is_active"]) for item in body["items"]] == [
        ("Anfa", False),
        ("Gauthier", True),
    ]
    assert body["total"] == 2
    assert admin_client.get("/admin/zones", params={"search": "gau"}).json()["total"] == 1


@pytest.mark.parametrize(
    "payload", [{}, {"name": " "}, {"name": "x" * 151}, {"name": "Anfa", "is_active": False}]
)
def test_create_invalid_zone_returns_422(
    admin_client: TestClient, payload: dict[str, object]
) -> None:
    assert admin_client.post("/admin/zones", json=payload).status_code == 422


def test_create_duplicate_zone_returns_409(admin_client: TestClient, zone: Zone) -> None:
    response = admin_client.post("/admin/zones", json={"name": "GAUTHIER"})

    assert response.status_code == 409
    assert response.json()["detail"] == "Cette zone existe déjà."


def test_create_deactivated_zone_suggests_reactivation(
    admin_client: TestClient, db: Session, zone: Zone
) -> None:
    zone.is_active = False
    db.commit()

    response = admin_client.post("/admin/zones", json={"name": "Gauthier"})

    assert response.status_code == 409
    assert "réactivez-la" in response.json()["detail"]


def test_deactivate_then_reactivate_zone(admin_client: TestClient, db: Session, zone: Zone) -> None:
    url = f"/admin/zones/{zone.id}"

    assert admin_client.patch(url, json={"is_active": False}).json()["is_active"] is False
    assert db.scalar(select(Zone)) is not None
    assert admin_client.patch(url, json={"is_active": True}).json()["is_active"] is True
    assert logged_actions(db) == ["zone.activate", "zone.deactivate"]


def test_rename_zone(admin_client: TestClient, db: Session, zone: Zone) -> None:
    response = admin_client.patch(f"/admin/zones/{zone.id}", json={"name": "Quartier Gauthier"})

    assert response.status_code == 200
    assert response.json()["name"] == "Quartier Gauthier"
    assert logged_actions(db) == ["zone.update"]


def test_rename_to_existing_zone_returns_409(
    admin_client: TestClient, db: Session, zone: Zone
) -> None:
    other = Zone(name="Anfa")
    db.add(other)
    db.commit()

    response = admin_client.patch(f"/admin/zones/{other.id}", json={"name": "gauthier"})

    assert response.status_code == 409
    assert logged_actions(db) == []


@pytest.mark.parametrize("payload", [{}, {"name": None}, {"is_active": None}, {"is_active": "x"}])
def test_invalid_zone_update_returns_422(
    admin_client: TestClient, zone: Zone, payload: dict[str, object]
) -> None:
    assert admin_client.patch(f"/admin/zones/{zone.id}", json=payload).status_code == 422


def test_unknown_zone_returns_404(admin_client: TestClient) -> None:
    url = f"/admin/zones/{uuid.uuid4()}"

    assert admin_client.patch(url, json={"is_active": False}).status_code == 404


def test_zone_cannot_be_deleted(admin_client: TestClient, db: Session, zone: Zone) -> None:
    assert admin_client.delete(f"/admin/zones/{zone.id}").status_code == 405
    assert db.scalar(select(Zone)) is not None
