import uuid

from fastapi import BackgroundTasks
from sqlalchemy.orm import Session

from app.modules.availability.service import ensure_valid_slot, find_free_windows
from app.modules.checkin.rules import check_in_opens_at
from app.modules.clients.models import ClientProfile
from app.modules.missions import repository, rules
from app.modules.missions.models import Mission, MissionSkill
from app.modules.missions.schemas import (
    MissionCreate,
    MissionFilters,
    MissionOut,
    MissionPage,
    MissionTalentOut,
)
from app.modules.notifications.service import notify
from app.modules.reviews.schemas import MissionReviewOut
from app.modules.talents.models import TalentProfile
from app.modules.talents.service import get_active_talent_or_404, rate_for, refresh_reliability
from app.shared.enums import CancellationKind, MissionStatus, TalentWorkMode
from app.shared.exceptions import ConflictError, InvalidRequestError, NotFoundError
from app.shared.time import as_utc, format_hour, utc_now


def describe_mission(mission: Mission) -> MissionOut:
    now = utc_now()
    check_in = mission.check_in
    return MissionOut(
        id=mission.id,
        title=mission.title,
        description=mission.description,
        status=mission.status,
        work_mode=mission.work_mode,
        location_or_link=mission.location_or_link,
        mission_date=mission.mission_date,
        start_time=mission.start_time,
        end_time=mission.end_time,
        hourly_rate=mission.hourly_rate,
        estimated_amount=mission.estimated_amount,
        is_flash=mission.is_flash,
        skills=sorted(item.skill.name for item in mission.required_skills),
        talent=_describe_talent(mission.assigned_talent),
        check_in_at=as_utc(check_in.check_in_at) if check_in and check_in.check_in_at else None,
        check_out_at=as_utc(check_in.check_out_at) if check_in and check_in.check_out_at else None,
        check_in_opens_at=check_in_opens_at(mission),
        can_cancel=rules.can_cancel(mission),
        is_late_cancellation=rules.is_late_cancellation(mission, now),
        can_report_absence=rules.can_report_absence(mission, now),
        review=_describe_client_review(mission),
    )


def _describe_client_review(mission: Mission) -> MissionReviewOut | None:
    for review in mission.reviews:
        if review.author_id == mission.client.user_id:
            return MissionReviewOut(
                rating=review.rating,
                punctuality=review.punctuality,
                comment=review.comment,
                created_at=as_utc(review.created_at),
            )
    return None


def _describe_talent(talent: TalentProfile | None) -> MissionTalentOut | None:
    if talent is None:
        return None
    return MissionTalentOut(
        id=talent.id,
        first_name=talent.user.first_name,
        last_name=talent.user.last_name,
        profile_picture=talent.user.profile_picture,
        reliability_score=talent.reliability_score,
    )


def describe_schedule(mission: Mission) -> str:
    return (
        f"le {mission.mission_date:%d/%m/%Y} "
        f"de {format_hour(mission.start_time)} à {format_hour(mission.end_time)}"
    )


def list_missions(session: Session, client: ClientProfile, filters: MissionFilters) -> MissionPage:
    missions, total = repository.list_client_missions(session, client, filters)
    return MissionPage(items=[describe_mission(mission) for mission in missions], total=total)


def get_mission_or_404(
    session: Session, client: ClientProfile, mission_id: uuid.UUID, *, lock: bool = False
) -> Mission:
    # Même réponse pour une mission absente et pour celle d'un autre client.
    mission = repository.get_client_mission(session, client.id, mission_id, lock=lock)
    if mission is None:
        raise NotFoundError("Cette mission n’existe pas.")
    return mission


def propose_mission(
    session: Session, client: ClientProfile, payload: MissionCreate, background: BackgroundTasks
) -> MissionOut:
    day, start, end = payload.mission_date, payload.start_time, payload.end_time
    ensure_valid_slot(day, start, end)
    # Verrou : deux demandes simultanées ne peuvent pas réserver le même créneau.
    talent = get_active_talent_or_404(session, payload.talent_id, lock=True)

    talent_skill = next(
        (item for item in talent.talent_skills if item.skill_id == payload.skill_id), None
    )
    if talent_skill is None:
        raise InvalidRequestError("Ce talent ne propose pas cette compétence.")
    if talent_skill.work_mode not in (payload.work_mode.value, TalentWorkMode.BOTH.value):
        raise InvalidRequestError("Ce talent ne propose pas cette compétence dans ce mode.")
    hourly_rate = rate_for(talent, talent_skill)
    if hourly_rate is None:
        raise InvalidRequestError("Ce talent n’a pas encore indiqué son tarif.")

    windows = find_free_windows(session, [talent], day).get(talent.id, [])
    if not any(window.covers(start, end) for window in windows):
        raise ConflictError("Ce talent n’est plus disponible sur tout ce créneau.")
    if repository.has_pending_proposal(session, client.id, talent.id, day, start, end):
        raise ConflictError("Une proposition à ce talent est déjà en attente sur ce créneau.")

    # Le tarif et le montant viennent toujours du serveur, jamais du navigateur.
    mission = Mission(
        client_id=client.id,
        assigned_talent=talent,
        title=payload.title,
        description=payload.description,
        work_mode=payload.work_mode,
        location_or_link=payload.location_or_link,
        zone=client.zone,
        mission_date=day,
        start_time=start,
        end_time=end,
        hourly_rate=hourly_rate,
        estimated_amount=rules.estimate_amount(start, end, hourly_rate),
        status=MissionStatus.PROPOSED,
        required_skills=[MissionSkill(skill=talent_skill.skill)],
        check_in=None,
    )
    session.add(mission)
    session.flush()

    schedule = describe_schedule(mission)
    client_name = client.company_name or client.user.first_name
    notify(
        session,
        background,
        recipient=talent.user,
        mission=mission,
        kind="mission_proposee",
        title=f"{client_name} vous propose une mission",
        message=f"{mission.title}, {schedule}. Montant estimé : {mission.estimated_amount:.2f} DH.",
    )
    notify(
        session,
        background,
        recipient=client.user,
        mission=mission,
        kind="proposition_envoyee",
        title=f"Proposition envoyée à {talent.user.first_name}",
        message=f"{mission.title}, {schedule}. Vous serez prévenu de sa réponse.",
    )
    session.commit()
    return describe_mission(mission)


def cancel_mission(
    session: Session, client: ClientProfile, mission_id: uuid.UUID, background: BackgroundTasks
) -> MissionOut:
    mission = get_mission_or_404(session, client, mission_id, lock=True)
    if not rules.can_cancel(mission):
        raise ConflictError("Cette réservation ne peut plus être annulée.")

    _mark_cancelled(mission, CancellationKind.CLIENT)
    if mission.assigned_talent:
        notify(
            session,
            background,
            recipient=mission.assigned_talent.user,
            mission=mission,
            kind="mission_annulee",
            title=f"Mission annulée : {mission.title}",
            message=f"Le client a annulé la mission prévue {describe_schedule(mission)}.",
        )
    session.commit()
    return describe_mission(mission)


def report_absence(
    session: Session, client: ClientProfile, mission_id: uuid.UUID, background: BackgroundTasks
) -> MissionOut:
    """Le talent accepté ne s'est pas présenté : mission annulée, fiabilité recalculée."""
    mission = get_mission_or_404(session, client, mission_id, lock=True)
    if mission.status != MissionStatus.ASSIGNED:
        raise ConflictError("Seule une mission acceptée et non commencée peut être signalée.")
    if not rules.can_report_absence(mission, utc_now()):
        raise ConflictError(
            f"Vous pourrez signaler une absence à partir de {format_hour(mission.start_time)}."
        )

    _mark_cancelled(mission, CancellationKind.TALENT_ABSENCE)
    talent = mission.assigned_talent
    refresh_reliability(session, talent)
    notify(
        session,
        background,
        recipient=talent.user,
        mission=mission,
        kind="absence_signalee",
        title=f"Absence signalée : {mission.title}",
        message=f"Le client a signalé votre absence {describe_schedule(mission)}. "
        "Votre score de fiabilité a été mis à jour.",
    )
    session.commit()
    return describe_mission(mission)


def _mark_cancelled(mission: Mission, kind: CancellationKind) -> None:
    mission.status = MissionStatus.CANCELLED
    mission.cancelled_at = utc_now()
    mission.cancellation_kind = kind.value
