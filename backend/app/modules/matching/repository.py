import uuid
from collections.abc import Collection

from sqlalchemy import and_, select
from sqlalchemy.orm import Session, selectinload

from app.modules.availability.models import TimeSlot
from app.modules.talents.models import Skill, TalentProfile, TalentSkill
from app.modules.users.models import User


def list_candidates(
    session: Session,
    *,
    day_of_week: int,
    skill_id: uuid.UUID | None,
    work_modes: Collection[str] | None,
    zone: str | None,
) -> list[TalentProfile]:
    """Talents actifs qui travaillent ce jour-là, avant le filtrage horaire strict."""
    skill_conditions = [TalentSkill.talent_id == TalentProfile.id]
    if skill_id:
        skill_conditions.append(TalentSkill.skill_id == skill_id)
    if work_modes:
        skill_conditions.append(TalentSkill.work_mode.in_(work_modes))

    query = (
        select(TalentProfile)
        .join(TalentProfile.user)
        .where(
            User.is_active,
            select(TalentSkill.talent_id).where(and_(*skill_conditions)).exists(),
            select(TimeSlot.id)
            .where(TimeSlot.talent_id == TalentProfile.id, TimeSlot.day_of_week == day_of_week)
            .exists(),
        )
        .options(
            selectinload(TalentProfile.user),
            selectinload(TalentProfile.talent_skills).selectinload(TalentSkill.skill),
        )
    )
    if zone:
        query = query.where(TalentProfile.zone == zone)
    return list(session.scalars(query))


def list_skills(session: Session) -> list[Skill]:
    return list(session.scalars(select(Skill).order_by(Skill.name)))


def list_zones(session: Session) -> list[str]:
    query = (
        select(TalentProfile.zone)
        .join(TalentProfile.user)
        .where(User.is_active, TalentProfile.zone.is_not(None))
        .distinct()
        .order_by(TalentProfile.zone)
    )
    return [zone for zone in session.scalars(query) if zone]
