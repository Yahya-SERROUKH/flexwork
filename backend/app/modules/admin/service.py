import uuid

from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.modules.admin import repository
from app.modules.admin.models import Zone
from app.modules.admin.schemas import (
    Page,
    PageParams,
    SkillCreate,
    SkillOut,
    SkillUpdate,
    ZoneCreate,
    ZoneOut,
    ZoneUpdate,
)
from app.modules.talents.models import Skill
from app.modules.users.models import User

SKILL_EXISTS = "Cette compétence existe déjà."
ZONE_EXISTS = "Cette zone existe déjà."


def _conflict(message: str) -> HTTPException:
    return HTTPException(status.HTTP_409_CONFLICT, message)


def _flush_or_conflict(db: Session, message: str) -> None:
    # Deux requêtes simultanées peuvent passer la vérification du nom : la base tranche.
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise _conflict(message) from None


def _apply_changes(item: Skill | Zone, values: dict[str, object]) -> set[str]:
    changed = {field for field, value in values.items() if getattr(item, field) != value}
    for field in changed:
        setattr(item, field, values[field])
    return changed


def list_skills(db: Session, params: PageParams) -> Page[SkillOut]:
    offset = (params.page - 1) * params.page_size
    items, total = repository.list_by_name(db, Skill, params.search, params.page_size, offset)
    return Page(
        items=[SkillOut.model_validate(item) for item in items],
        total=total,
        page=params.page,
        page_size=params.page_size,
    )


def _get_skill(db: Session, skill_id: uuid.UUID) -> Skill:
    skill = repository.get_for_update(db, Skill, skill_id)
    if skill is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Compétence introuvable.")
    return skill


def create_skill(db: Session, admin: User, data: SkillCreate) -> Skill:
    if repository.find_by_name(db, Skill, data.name):
        raise _conflict(SKILL_EXISTS)
    skill = Skill(**data.model_dump())
    db.add(skill)
    _flush_or_conflict(db, SKILL_EXISTS)
    repository.add_action_log(db, admin.id, "skill.create", "skill", skill.id)
    db.commit()
    return skill


def update_skill(db: Session, admin: User, skill_id: uuid.UUID, data: SkillUpdate) -> Skill:
    skill = _get_skill(db, skill_id)
    values = data.model_dump(exclude_unset=True)
    if "name" in values:
        existing = repository.find_by_name(db, Skill, values["name"])
        if existing and existing.id != skill.id:
            raise _conflict(SKILL_EXISTS)
    if _apply_changes(skill, values):
        _flush_or_conflict(db, SKILL_EXISTS)
        repository.add_action_log(db, admin.id, "skill.update", "skill", skill.id)
        db.commit()
    return skill


def delete_skill(db: Session, admin: User, skill_id: uuid.UUID) -> None:
    # Le verrou pris par _get_skill empêche une attribution entre le contrôle et la suppression.
    skill = _get_skill(db, skill_id)
    if repository.is_skill_used(db, skill.id):
        raise _conflict("Cette compétence est utilisée par un talent ou une mission.")
    db.delete(skill)
    repository.add_action_log(db, admin.id, "skill.delete", "skill", skill.id)
    db.commit()


def list_zones(db: Session, params: PageParams) -> Page[ZoneOut]:
    offset = (params.page - 1) * params.page_size
    items, total = repository.list_by_name(db, Zone, params.search, params.page_size, offset)
    return Page(
        items=[ZoneOut.model_validate(item) for item in items],
        total=total,
        page=params.page,
        page_size=params.page_size,
    )


def create_zone(db: Session, admin: User, data: ZoneCreate) -> Zone:
    existing = repository.find_by_name(db, Zone, data.name)
    if existing:
        raise _conflict(
            ZONE_EXISTS
            if existing.is_active
            else "Cette zone existe déjà mais elle est désactivée : réactivez-la."
        )
    zone = Zone(name=data.name)
    db.add(zone)
    _flush_or_conflict(db, ZONE_EXISTS)
    repository.add_action_log(db, admin.id, "zone.create", "zone", zone.id)
    db.commit()
    return zone


def update_zone(db: Session, admin: User, zone_id: uuid.UUID, data: ZoneUpdate) -> Zone:
    zone = repository.get_for_update(db, Zone, zone_id)
    if zone is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Zone introuvable.")
    values = data.model_dump(exclude_unset=True)
    if "name" in values:
        existing = repository.find_by_name(db, Zone, values["name"])
        if existing and existing.id != zone.id:
            raise _conflict(ZONE_EXISTS)
    changed = _apply_changes(zone, values)
    if changed:
        _flush_or_conflict(db, ZONE_EXISTS)
        if "name" in changed:
            repository.add_action_log(db, admin.id, "zone.update", "zone", zone.id)
        if "is_active" in changed:
            action = "zone.activate" if zone.is_active else "zone.deactivate"
            repository.add_action_log(db, admin.id, action, "zone", zone.id)
        db.commit()
    return zone
