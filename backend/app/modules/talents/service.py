import uuid
from collections.abc import Iterable
from datetime import timedelta
from decimal import Decimal
from typing import NamedTuple

from sqlalchemy.orm import Session

from app.modules.clients.models import ClientProfile
from app.modules.clients.repository import list_favorite_ids
from app.modules.missions.models import Mission
from app.modules.missions.rules import is_late_cancellation, starts_at
from app.modules.talents import repository
from app.modules.talents.models import TalentProfile, TalentSkill
from app.modules.talents.schemas import (
    ReliabilityOut,
    ReviewOut,
    TalentPublicProfile,
    TalentSkillOut,
    WeeklySlotOut,
)
from app.modules.users.models import User
from app.shared.enums import CancellationKind
from app.shared.exceptions import NotFoundError
from app.shared.time import as_utc

PUNCTUALITY_TOLERANCE = timedelta(minutes=5)

RATING_WEIGHT = 0.5
PUNCTUALITY_WEIGHT = 0.3
HONORED_WEIGHT = 0.2

BADGE_EMAIL = "email"
BADGE_PHONE = "telephone"
# Ordre d'affichage : les badges sont progressifs.
BADGE_ORDER = (BADGE_EMAIL, BADGE_PHONE)


class Reliability(NamedTuple):
    """Composantes entre 0 et 1, None quand il n'y a pas encore d'historique."""

    client_rating: float | None
    punctuality: float | None
    honored: float | None

    @property
    def score(self) -> float | None:
        """Moyenne pondérée sur 5, répartie sur les seules composantes connues."""
        known = [
            (value, weight)
            for value, weight in (
                (self.client_rating, RATING_WEIGHT),
                (self.punctuality, PUNCTUALITY_WEIGHT),
                (self.honored, HONORED_WEIGHT),
            )
            if value is not None
        ]
        if not known:
            return None
        total_weight = sum(weight for _, weight in known)
        return 5 * sum(value * weight for value, weight in known) / total_weight


def compute_reliability(session: Session, talent: TalentProfile) -> Reliability:
    rating = repository.average_rating(session, talent.user_id)
    started = repository.list_started_missions(session, talent.id)
    on_time = sum(
        as_utc(check_in.check_in_at) <= starts_at(mission) + PUNCTUALITY_TOLERANCE
        for mission, check_in in started
    )
    broken = sum(
        _is_broken_commitment(mission)
        for mission in repository.list_missions_cancelled_by_talent(session, talent.id)
    )
    committed = len(started) + broken
    return Reliability(
        client_rating=None if rating is None else rating / 5,
        punctuality=on_time / len(started) if started else None,
        honored=len(started) / committed if committed else None,
    )


def _is_broken_commitment(mission: Mission) -> bool:
    if mission.cancellation_kind == CancellationKind.TALENT_ABSENCE:
        return True
    return mission.cancelled_at is not None and is_late_cancellation(mission, mission.cancelled_at)


def refresh_reliability(session: Session, talent: TalentProfile) -> None:
    """Recalcule le score enregistré. À appeler après un pointage, un avis ou une absence."""
    session.flush()
    score = compute_reliability(session, talent).score
    talent.reliability_score = Decimal(str(round(score or 0, 2)))


def list_badges(session: Session, users: Iterable[User]) -> dict[uuid.UUID, list[str]]:
    users = list(users)
    approved = repository.list_approved_badges(session, [user.id for user in users])
    result: dict[uuid.UUID, list[str]] = {}
    for user in users:
        badges = set(approved.get(user.id, ()))
        if user.email_verified_at:
            badges.add(BADGE_EMAIL)
        if user.phone_verified_at:
            badges.add(BADGE_PHONE)
        extra = sorted(badges.difference(BADGE_ORDER))
        result[user.id] = [badge for badge in BADGE_ORDER if badge in badges] + extra
    return result


def rate_for(talent: TalentProfile, talent_skill: TalentSkill) -> Decimal | None:
    """Tarif propre à la compétence, sinon tarif général du talent."""
    if talent_skill.hourly_rate is not None:
        return talent_skill.hourly_rate
    return talent.hourly_rate


def get_active_talent_or_404(
    session: Session, talent_id: uuid.UUID, *, lock: bool = False
) -> TalentProfile:
    talent = repository.get_active_talent(session, talent_id, lock=lock)
    if talent is None:
        raise NotFoundError("Ce talent n’existe pas ou n’est plus actif.")
    return talent


def get_public_profile(
    session: Session, client: ClientProfile, talent_id: uuid.UUID
) -> TalentPublicProfile:
    talent = get_active_talent_or_404(session, talent_id)
    user = talent.user
    completed = repository.count_completed_missions(session, [talent.id])
    return TalentPublicProfile(
        id=talent.id,
        first_name=user.first_name,
        last_name=user.last_name,
        profile_picture=user.profile_picture,
        status_label=talent.status_label,
        bio=talent.bio,
        zone=talent.zone,
        hourly_rate=talent.hourly_rate,
        is_paused=talent.is_paused,
        badges=list_badges(session, [user])[user.id],
        completed_missions=completed.get(talent.id, 0),
        is_favorite=talent.id in list_favorite_ids(session, client.id),
        reliability=_describe_reliability(compute_reliability(session, talent)),
        skills=[
            TalentSkillOut(
                id=item.skill_id,
                name=item.skill.name,
                level=item.level,
                work_mode=item.work_mode,
                hourly_rate=rate_for(talent, item),
            )
            for item in sorted(talent.talent_skills, key=lambda item: item.skill.name)
        ],
        weekly_slots=[
            WeeklySlotOut(
                day_of_week=slot.day_of_week, start_time=slot.start_time, end_time=slot.end_time
            )
            for slot in sorted(talent.time_slots, key=lambda s: (s.day_of_week, s.start_time))
            if slot.mission_id is None
        ],
        reviews=[
            ReviewOut(
                author=_author_name(review.author),
                rating=review.rating,
                comment=review.comment,
                created_at=as_utc(review.created_at),
            )
            for review in repository.list_recent_reviews(session, user.id)
        ],
    )


def _describe_reliability(reliability: Reliability) -> ReliabilityOut:
    def percent(value: float | None) -> int | None:
        return None if value is None else round(value * 100)

    score = reliability.score
    return ReliabilityOut(
        score=None if score is None else round(score, 1),
        client_rating=percent(reliability.client_rating),
        punctuality=percent(reliability.punctuality),
        honored=percent(reliability.honored),
    )


def _author_name(author: User) -> str:
    if author.client_profile and author.client_profile.company_name:
        return author.client_profile.company_name
    return author.first_name
