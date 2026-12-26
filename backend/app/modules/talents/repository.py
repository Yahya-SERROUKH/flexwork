import uuid
from collections import defaultdict
from collections.abc import Collection

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.modules.checkin.models import CheckIn
from app.modules.missions.models import Mission
from app.modules.reviews.models import Review
from app.modules.talents.models import TalentProfile, TalentSkill
from app.modules.users.models import User, VerificationBadge
from app.shared.enums import BadgeStatus, CancellationKind, MissionStatus


def get_active_talent(
    session: Session, talent_id: uuid.UUID, *, lock: bool = False
) -> TalentProfile | None:
    """Talent actif. `lock` réserve sa fiche jusqu'au commit."""
    query = (
        select(TalentProfile)
        .join(TalentProfile.user)
        .where(TalentProfile.id == talent_id, User.is_active)
        .options(
            selectinload(TalentProfile.user),
            selectinload(TalentProfile.time_slots),
            selectinload(TalentProfile.talent_skills).selectinload(TalentSkill.skill),
        )
    )
    if lock:
        query = query.with_for_update(of=TalentProfile)
    return session.scalar(query)


def count_completed_missions(
    session: Session, talent_ids: Collection[uuid.UUID]
) -> dict[uuid.UUID, int]:
    rows = session.execute(
        select(Mission.assigned_talent_id, func.count())
        .where(
            Mission.assigned_talent_id.in_(talent_ids),
            Mission.status == MissionStatus.COMPLETED,
        )
        .group_by(Mission.assigned_talent_id)
    )
    return {talent_id: count for talent_id, count in rows}


def list_approved_badges(
    session: Session, user_ids: Collection[uuid.UUID]
) -> dict[uuid.UUID, set[str]]:
    rows = session.execute(
        select(VerificationBadge.user_id, VerificationBadge.badge_type).where(
            VerificationBadge.user_id.in_(user_ids),
            VerificationBadge.status == BadgeStatus.APPROVED,
        )
    )
    badges: dict[uuid.UUID, set[str]] = defaultdict(set)
    for user_id, badge_type in rows:
        badges[user_id].add(badge_type)
    return badges


def list_recent_reviews(session: Session, user_id: uuid.UUID, limit: int = 10) -> list[Review]:
    return list(
        session.scalars(
            select(Review)
            .where(Review.target_id == user_id)
            .order_by(Review.created_at.desc())
            .limit(limit)
            .options(selectinload(Review.author).selectinload(User.client_profile))
        )
    )


def average_rating(session: Session, user_id: uuid.UUID) -> float | None:
    average = session.scalar(select(func.avg(Review.rating)).where(Review.target_id == user_id))
    return None if average is None else float(average)


def list_started_missions(session: Session, talent_id: uuid.UUID) -> list[tuple[Mission, CheckIn]]:
    rows = session.execute(
        select(Mission, CheckIn)
        .join(CheckIn, CheckIn.mission_id == Mission.id)
        .where(Mission.assigned_talent_id == talent_id, CheckIn.check_in_at.is_not(None))
    )
    return [(mission, check_in) for mission, check_in in rows]


def list_missions_cancelled_by_talent(session: Session, talent_id: uuid.UUID) -> list[Mission]:
    return list(
        session.scalars(
            select(Mission).where(
                Mission.assigned_talent_id == talent_id,
                Mission.status == MissionStatus.CANCELLED,
                Mission.cancellation_kind.in_(
                    (CancellationKind.TALENT, CancellationKind.TALENT_ABSENCE)
                ),
            )
        )
    )
