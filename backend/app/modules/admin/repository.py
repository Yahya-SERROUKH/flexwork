import uuid

from sqlalchemy import exists, func, select
from sqlalchemy.orm import Session

from app.modules.admin.models import AdminActionLog, Zone
from app.modules.missions.models import MissionSkill
from app.modules.talents.models import Skill, TalentSkill


def list_by_name[T: (Skill, Zone)](
    db: Session, model: type[T], search: str, limit: int, offset: int
) -> tuple[list[T], int]:
    query = select(model)
    if search:
        query = query.where(model.name.icontains(search, autoescape=True))
    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    items = db.scalars(
        query.order_by(func.lower(model.name), model.id).limit(limit).offset(offset)
    ).all()
    return list(items), total


def find_by_name[T: (Skill, Zone)](db: Session, model: type[T], name: str) -> T | None:
    return db.scalar(select(model).where(func.lower(model.name) == func.lower(name)).limit(1))


def get_for_update[T: (Skill, Zone)](db: Session, model: type[T], item_id: uuid.UUID) -> T | None:
    return db.get(model, item_id, with_for_update=True)


def is_skill_used(db: Session, skill_id: uuid.UUID) -> bool:
    used_by_talent = exists().where(TalentSkill.skill_id == skill_id)
    used_by_mission = exists().where(MissionSkill.skill_id == skill_id)
    return bool(db.scalar(select(used_by_talent | used_by_mission)))


def add_action_log(
    db: Session, admin_id: uuid.UUID, action: str, target_type: str, target_id: uuid.UUID
) -> None:
    db.add(
        AdminActionLog(
            admin_id=admin_id, action=action, target_type=target_type, target_id=target_id
        )
    )
