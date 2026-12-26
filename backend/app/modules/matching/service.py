import unicodedata
from decimal import Decimal
from typing import NamedTuple

from sqlalchemy.orm import Session

from app.modules.availability.service import Window, ensure_valid_slot, find_free_windows
from app.modules.clients.models import ClientProfile
from app.modules.clients.repository import list_favorite_ids
from app.modules.matching import repository
from app.modules.matching.schemas import (
    SearchCriteria,
    SearchOptions,
    SearchResults,
    SkillOption,
    SortOrder,
    TalentMatch,
)
from app.modules.talents.models import TalentProfile, TalentSkill
from app.modules.talents.repository import count_completed_missions
from app.modules.talents.service import list_badges, rate_for
from app.shared.enums import MissionMode, TalentWorkMode

RELIABILITY_WEIGHT = 0.40
PROXIMITY_WEIGHT = 0.25
RATE_WEIGHT = 0.20
BADGES_WEIGHT = 0.15

# E-mail, téléphone et un badge spécifique (étudiant, par exemple).
MAX_BADGES = 3
# Sans coordonnées GPS, un autre quartier de la ville compte pour une proximité partielle.
OTHER_ZONE_PROXIMITY = 0.4


class Candidate(NamedTuple):
    talent: TalentProfile
    rate: Decimal
    window: Window
    is_remote: bool


def compatibility_score(
    *, reliability: float, proximity: float, rate_fit: float, badges: int
) -> int:
    """Score de 0 à 100. Les trois premiers critères sont compris entre 0 et 1."""
    score = (
        RELIABILITY_WEIGHT * reliability
        + PROXIMITY_WEIGHT * proximity
        + RATE_WEIGHT * rate_fit
        + BADGES_WEIGHT * min(badges, MAX_BADGES) / MAX_BADGES
    )
    return round(score * 100)


def get_search_options(session: Session) -> SearchOptions:
    return SearchOptions(
        skills=[
            SkillOption(id=skill.id, name=skill.name, category=skill.category)
            for skill in repository.list_skills(session)
        ],
        zones=repository.list_zones(session),
    )


def search_talents(
    session: Session, client: ClientProfile, criteria: SearchCriteria
) -> SearchResults:
    ensure_valid_slot(criteria.mission_date, criteria.start_time, criteria.end_time)
    candidates = _find_candidates(session, criteria)
    if not candidates:
        return SearchResults(items=[], total=0)

    talent_ids = [candidate.talent.id for candidate in candidates]
    badges = list_badges(session, [candidate.talent.user for candidate in candidates])
    completed = count_completed_missions(session, talent_ids)
    favorites = list_favorite_ids(session, client.id)
    lowest_rate = min(candidate.rate for candidate in candidates)
    reference_zone = criteria.zone or client.zone

    matches = []
    for talent, rate, window, is_remote in candidates:
        user = talent.user
        same_zone = is_remote or (talent.zone is not None and talent.zone == reference_zone)
        matches.append(
            TalentMatch(
                id=talent.id,
                first_name=user.first_name,
                last_name=user.last_name,
                profile_picture=user.profile_picture,
                status_label=talent.status_label,
                zone=talent.zone,
                hourly_rate=rate,
                reliability_score=talent.reliability_score,
                completed_missions=completed.get(talent.id, 0),
                is_verified=bool(badges[user.id]),
                is_favorite=talent.id in favorites,
                skills=sorted(item.skill.name for item in talent.talent_skills),
                free_from=window.start,
                free_until=window.end,
                compatibility=compatibility_score(
                    reliability=float(talent.reliability_score) / 5,
                    proximity=1 if same_zone else OTHER_ZONE_PROXIMITY,
                    # Le tarif le plus bas des résultats obtient le maximum.
                    rate_fit=float(lowest_rate / rate) if rate else 1,
                    badges=len(badges[user.id]),
                ),
            )
        )

    if criteria.sort == SortOrder.RATE:
        matches.sort(key=lambda match: (match.hourly_rate, -match.compatibility, str(match.id)))
    else:
        matches.sort(key=lambda match: (-match.compatibility, match.hourly_rate, str(match.id)))
    page = matches[criteria.offset : criteria.offset + criteria.limit]
    return SearchResults(items=page, total=len(matches))


def _find_candidates(session: Session, criteria: SearchCriteria) -> list[Candidate]:
    work_modes = (criteria.mode.value, TalentWorkMode.BOTH.value) if criteria.mode else None
    talents = repository.list_candidates(
        session,
        day_of_week=criteria.mission_date.weekday(),
        skill_id=criteria.skill_id,
        work_modes=work_modes,
        zone=criteria.zone,
    )
    if criteria.name:
        wanted = _normalize(criteria.name)
        talents = [talent for talent in talents if wanted in _normalize(_full_name(talent))]

    windows_by_talent = find_free_windows(session, talents, criteria.mission_date)
    candidates = []
    for talent in talents:
        skills = [
            item
            for item in talent.talent_skills
            if (criteria.skill_id is None or item.skill_id == criteria.skill_id)
            and (work_modes is None or item.work_mode in work_modes)
        ]
        rate = _lowest_rate(talent, skills)
        window = next(
            (
                window
                for window in windows_by_talent.get(talent.id, [])
                if window.covers(criteria.start_time, criteria.end_time)
            ),
            None,
        )
        if rate is None or window is None:
            continue
        if criteria.max_rate is not None and rate > criteria.max_rate:
            continue
        is_remote = criteria.mode == MissionMode.REMOTE or all(
            item.work_mode == TalentWorkMode.REMOTE for item in skills
        )
        candidates.append(Candidate(talent, rate, window, is_remote))
    return candidates


def _lowest_rate(talent: TalentProfile, skills: list[TalentSkill]) -> Decimal | None:
    rates = [rate for item in skills if (rate := rate_for(talent, item)) is not None]
    return min(rates, default=None)


def _full_name(talent: TalentProfile) -> str:
    return f"{talent.user.first_name} {talent.user.last_name}"


def _normalize(text: str) -> str:
    """Minuscules sans accents : « ines » trouve « Inès »."""
    decomposed = unicodedata.normalize("NFKD", " ".join(text.split()))
    return "".join(char for char in decomposed if not unicodedata.combining(char)).casefold()
