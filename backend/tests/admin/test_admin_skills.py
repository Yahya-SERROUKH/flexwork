import uuid
from collections.abc import Callable
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.admin import repository
from app.modules.admin.models import AdminActionLog
from app.modules.clients.models import ClientProfile
from app.modules.missions.models import Mission, MissionSkill
from app.modules.talents.models import Skill, TalentProfile, TalentSkill
from app.modules.users.models import User
from app.shared.enums import MissionMode, SkillLevel, UserRole


@pytest.fixture
def skill(db: Session) -> Skill:
    skill = Skill(name="Barista", category="Restauration", description="Café")
    db.add(skill)
    db.commit()
    return skill


def logged_actions(db: Session) -> list[tuple[str, uuid.UUID | None, uuid.UUID]]:
    logs = db.scalars(select(AdminActionLog).order_by(AdminActionLog.created_at))
    return [(log.action, log.admin_id, log.target_id) for log in logs]


def test_create_skill(admin_client: TestClient, admin: User, db: Session) -> None:
    response = admin_client.post(
        "/admin/skills", json={"name": "  Caisse ", "category": "Commerce"}
    )

    assert response.status_code == 201
    body = response.json()
    assert body == {
        "id": body["id"],
        "name": "Caisse",
        "category": "Commerce",
        "description": None,
    }
    assert logged_actions(db) == [("skill.create", admin.id, uuid.UUID(body["id"]))]


def test_list_skills_is_sorted_and_paginated(admin_client: TestClient, db: Session) -> None:
    db.add_all(Skill(name=name, category="Test") for name in ("caisse", "Accueil", "Barista"))
    db.commit()

    first = admin_client.get("/admin/skills", params={"page_size": 2}).json()
    second = admin_client.get("/admin/skills", params={"page_size": 2, "page": 2}).json()

    assert [item["name"] for item in first["items"]] == ["Accueil", "Barista"]
    assert [item["name"] for item in second["items"]] == ["caisse"]
    assert (first["total"], second["page"], second["page_size"]) == (3, 2, 2)


def test_search_skills(admin_client: TestClient, skill: Skill) -> None:
    def total(search: str) -> int:
        return admin_client.get("/admin/skills", params={"search": search}).json()["total"]

    assert total("BARI") == 1
    assert total("caisse") == 0
    assert total("%") == 0


@pytest.mark.parametrize(
    "params",
    [{"page": 0}, {"page": 10_001}, {"page_size": 0}, {"page_size": 101}, {"search": "\x00"}],
)
def test_invalid_list_params_return_422(
    admin_client: TestClient, params: dict[str, object]
) -> None:
    assert admin_client.get("/admin/skills", params=params).status_code == 422


@pytest.mark.parametrize(
    "payload",
    [
        {},
        {"name": "Caisse"},
        {"name": "   ", "category": "Commerce"},
        {"name": "x" * 151, "category": "Commerce"},
        {"name": "Caisse", "category": "x" * 101},
        {"name": "Cai\x00sse", "category": "Commerce"},
        {"name": "Caisse", "category": "Commerce", "description": "x" * 1001},
        {"name": "Caisse", "category": "Commerce", "id": str(uuid.uuid4())},
    ],
)
def test_create_invalid_skill_returns_422(
    admin_client: TestClient, db: Session, payload: dict[str, str]
) -> None:
    assert admin_client.post("/admin/skills", json=payload).status_code == 422
    assert logged_actions(db) == []


def test_create_duplicate_skill_returns_409(
    admin_client: TestClient, db: Session, skill: Skill
) -> None:
    response = admin_client.post("/admin/skills", json={"name": "BARISTA", "category": "Autre"})

    assert response.status_code == 409
    assert logged_actions(db) == []


def test_simultaneous_duplicate_returns_409(
    admin_client: TestClient, db: Session, skill: Skill, monkeypatch: pytest.MonkeyPatch
) -> None:
    # La vérification ne voit pas le doublon : c'est la contrainte de la base qui le refuse.
    monkeypatch.setattr(repository, "find_by_name", lambda *args: None)

    response = admin_client.post("/admin/skills", json={"name": "Barista", "category": "Autre"})

    assert response.status_code == 409
    assert logged_actions(db) == []


def test_update_skill(admin_client: TestClient, admin: User, db: Session, skill: Skill) -> None:
    response = admin_client.patch(
        f"/admin/skills/{skill.id}", json={"name": "BARISTA", "description": None}
    )

    assert response.status_code == 200
    assert response.json() == {
        "id": str(skill.id),
        "name": "BARISTA",
        "category": "Restauration",
        "description": None,
    }
    assert logged_actions(db) == [("skill.update", admin.id, skill.id)]


def test_update_without_real_change_is_not_logged(
    admin_client: TestClient, db: Session, skill: Skill
) -> None:
    response = admin_client.patch(f"/admin/skills/{skill.id}", json={"name": "Barista"})

    assert response.status_code == 200
    assert logged_actions(db) == []


def test_rename_to_existing_skill_returns_409(
    admin_client: TestClient, db: Session, skill: Skill
) -> None:
    other = Skill(name="Caisse", category="Commerce")
    db.add(other)
    db.commit()

    response = admin_client.patch(f"/admin/skills/{other.id}", json={"name": "barista"})

    assert response.status_code == 409


@pytest.mark.parametrize("payload", [{}, {"name": None}, {"category": ""}, {"unknown": 1}])
def test_invalid_skill_update_returns_422(
    admin_client: TestClient, skill: Skill, payload: dict[str, object]
) -> None:
    assert admin_client.patch(f"/admin/skills/{skill.id}", json=payload).status_code == 422


def test_delete_skill(admin_client: TestClient, admin: User, db: Session, skill: Skill) -> None:
    response = admin_client.delete(f"/admin/skills/{skill.id}")

    assert response.status_code == 204
    assert db.scalar(select(Skill)) is None
    assert logged_actions(db) == [("skill.delete", admin.id, skill.id)]


def test_delete_skill_used_by_talent_returns_409(
    admin_client: TestClient, db: Session, skill: Skill, make_user: Callable[..., User]
) -> None:
    talent = TalentProfile(user_id=make_user(UserRole.TALENT).id)
    db.add(talent)
    db.flush()
    db.add(
        TalentSkill(
            talent_id=talent.id,
            skill_id=skill.id,
            level=SkillLevel.EXPERT,
            work_mode="presentiel",
        )
    )
    db.commit()

    assert admin_client.delete(f"/admin/skills/{skill.id}").status_code == 409
    assert db.scalar(select(Skill)) is not None
    assert logged_actions(db) == []


def test_delete_skill_used_by_mission_returns_409(
    admin_client: TestClient, db: Session, skill: Skill, make_user: Callable[..., User]
) -> None:
    client_profile = ClientProfile(user_id=make_user(UserRole.CLIENT).id)
    db.add(client_profile)
    db.flush()
    mission = Mission(
        client_id=client_profile.id,
        title="Service",
        description="Service du midi",
        work_mode=MissionMode.ONSITE,
        hourly_rate=Decimal("60"),
        estimated_amount=Decimal("240"),
    )
    db.add(mission)
    db.flush()
    db.add(MissionSkill(mission_id=mission.id, skill_id=skill.id))
    db.commit()

    assert admin_client.delete(f"/admin/skills/{skill.id}").status_code == 409
    assert db.scalar(select(MissionSkill)) is not None


def test_unknown_skill_returns_404(admin_client: TestClient) -> None:
    url = f"/admin/skills/{uuid.uuid4()}"

    assert admin_client.patch(url, json={"name": "Caisse"}).status_code == 404
    assert admin_client.delete(url).status_code == 404


def test_malformed_skill_id_returns_422(admin_client: TestClient) -> None:
    assert admin_client.delete("/admin/skills/abc").status_code == 422
