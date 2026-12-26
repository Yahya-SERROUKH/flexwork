import uuid
from datetime import date, time

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload
from sqlalchemy.orm.interfaces import ORMOption

from app.modules.clients.models import ClientProfile
from app.modules.missions.models import Mission, MissionSkill
from app.modules.missions.schemas import MissionFilters, MissionOrder
from app.modules.reviews.models import Review
from app.modules.talents.models import TalentProfile
from app.shared.enums import MissionStatus


def _details() -> tuple[ORMOption, ...]:
    return (
        selectinload(Mission.assigned_talent).selectinload(TalentProfile.user),
        selectinload(Mission.required_skills).selectinload(MissionSkill.skill),
        selectinload(Mission.check_in),
        selectinload(Mission.client),
        selectinload(Mission.reviews),
    )


def list_client_missions(
    session: Session, client: ClientProfile, filters: MissionFilters
) -> tuple[list[Mission], int]:
    conditions = [Mission.client_id == client.id]
    if filters.status:
        conditions.append(Mission.status.in_(filters.status))
    if filters.reviewed is not None:
        has_review = Mission.reviews.any(Review.author_id == client.user_id)
        conditions.append(has_review if filters.reviewed else ~has_review)

    total = session.scalar(select(func.count()).select_from(Mission).where(*conditions)) or 0
    order = [Mission.mission_date, Mission.start_time]
    if filters.order == MissionOrder.LATEST_FIRST:
        order = [column.desc() for column in order]
    missions = session.scalars(
        select(Mission)
        .where(*conditions)
        .order_by(*order, Mission.id)
        .limit(filters.limit)
        .offset(filters.offset)
        .options(*_details())
    )
    return list(missions), total


def get_client_mission(
    session: Session, client_id: uuid.UUID, mission_id: uuid.UUID, *, lock: bool = False
) -> Mission | None:
    """Mission du client. `lock` la réserve jusqu'au commit, avant un changement de statut."""
    query = (
        select(Mission)
        .where(Mission.id == mission_id, Mission.client_id == client_id)
        .options(*_details())
    )
    if lock:
        query = query.with_for_update()
    return session.scalar(query)


def has_pending_proposal(
    session: Session,
    client_id: uuid.UUID,
    talent_id: uuid.UUID,
    day: date,
    start: time,
    end: time,
) -> bool:
    """Vrai si ce client attend déjà la réponse du talent sur un horaire qui se chevauche."""
    query = select(Mission.id).where(
        Mission.client_id == client_id,
        Mission.assigned_talent_id == talent_id,
        Mission.status == MissionStatus.PROPOSED,
        Mission.mission_date == day,
        Mission.start_time < end,
        Mission.end_time > start,
    )
    return session.scalar(query.limit(1)) is not None
