import uuid
from datetime import timedelta
from decimal import Decimal
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.modules.auth.dependencies import CurrentClientDep, CurrentTalentDep, DbSession
from app.modules.availability.service import ensure_valid_slot, find_free_windows, is_paused_on
from app.modules.checkin.rules import new_check_in
from app.modules.clients.models import ClientProfile
from app.modules.matching.schemas import SearchCriteria
from app.modules.matching.service import search_talents
from app.modules.missions import service
from app.modules.missions.models import Application, Mission, MissionSkill
from app.modules.missions.rules import estimate_amount
from app.modules.missions.schemas import (
    MissionCreate,
    MissionFilters,
    MissionOut,
    MissionPage,
    OpenMissionCreate,
)
from app.modules.notifications.service import notify
from app.modules.talents.models import Skill, TalentProfile
from app.modules.talents.service import rate_for
from app.shared.enums import ApplicationStatus, MissionStatus, TalentWorkMode
from app.shared.time import minutes_of

router = APIRouter(prefix="/missions", tags=["missions"])


def ensure_weekly_limit(session, talent: TalentProfile, mission: Mission) -> None:
    monday = mission.mission_date - timedelta(days=mission.mission_date.weekday())
    sunday = monday + timedelta(days=6)
    committed = session.scalars(
        select(Mission).where(
            Mission.assigned_talent_id == talent.id,
            Mission.id != mission.id,
            Mission.mission_date >= monday,
            Mission.mission_date <= sunday,
            Mission.status.in_(
                (MissionStatus.ASSIGNED, MissionStatus.IN_PROGRESS, MissionStatus.COMPLETED)
            ),
        )
    )
    minutes = sum(minutes_of(item.end_time) - minutes_of(item.start_time) for item in committed)
    proposed = minutes_of(mission.end_time) - minutes_of(mission.start_time)
    if Decimal(minutes + proposed) / Decimal(60) > talent.weekly_hour_limit:
        raise HTTPException(
            409,
            (
                "Cette mission dépasserait votre plafond hebdomadaire "
                f"de {talent.weekly_hour_limit} h."
            ),
        )


@router.post("/open", status_code=status.HTTP_201_CREATED)
def publish_open_mission(
    payload: OpenMissionCreate,
    client: CurrentClientDep,
    session: DbSession,
    background: BackgroundTasks,
):
    ensure_valid_slot(payload.mission_date, payload.start_time, payload.end_time)
    skill = session.get(Skill, payload.skill_id)
    if skill is None:
        raise HTTPException(404, "Compétence introuvable.")
    mission = Mission(
        client_id=client.id,
        assigned_talent=None,
        title=payload.title,
        description=payload.description,
        work_mode=payload.work_mode,
        location_or_link=payload.location_or_link,
        zone=client.zone,
        mission_date=payload.mission_date,
        start_time=payload.start_time,
        end_time=payload.end_time,
        hourly_rate=Decimal(str(payload.hourly_rate)),
        estimated_amount=estimate_amount(
            payload.start_time, payload.end_time, Decimal(str(payload.hourly_rate))
        ),
        is_flash=payload.is_flash,
        status=MissionStatus.OPEN,
        required_skills=[MissionSkill(skill=skill)],
    )
    session.add(mission)
    session.flush()
    matches = search_talents(
        session,
        client,
        SearchCriteria(
            mission_date=payload.mission_date,
            start_time=payload.start_time,
            end_time=payload.end_time,
            skill_id=payload.skill_id,
            mode=payload.work_mode,
            zone=client.zone,
            max_rate=Decimal(str(payload.hourly_rate)),
            limit=60,
        ),
    )
    notified = 0
    for match in matches.items:
        talent = session.scalar(select(TalentProfile).where(TalentProfile.id == match.id))
        if talent is None or (payload.is_flash and not talent.flash_active):
            continue
        label = "Mission Flash" if payload.is_flash else "Nouvelle mission"
        notify(
            session,
            background,
            recipient=talent.user,
            mission=mission,
            kind="mission_flash" if payload.is_flash else "mission_ouverte",
            title=f"{label} : {mission.title}",
            message=(
                f"Nouvelle mission ({payload.mission_date}, "
                f"{payload.start_time}-{payload.end_time}), "
                f"{payload.hourly_rate:g} DH/h dans {client.zone or 'votre zone'}. "
                "Consultez votre espace talent."
            ),
        )

        notified += 1
    session.commit()
    return {
        "id": str(mission.id),
        "status": mission.status.value,
        "estimated_amount": float(mission.estimated_amount),
        "notified": notified,
    }


@router.get("/talent")
def talent_missions(talent: CurrentTalentDep, session: DbSession):
    missions = session.scalars(
        select(Mission)
        .where(Mission.assigned_talent_id == talent.id)
        .options(
            selectinload(Mission.client).selectinload(ClientProfile.user),
            selectinload(Mission.required_skills),
            selectinload(Mission.reviews),
        )
        .order_by(Mission.mission_date, Mission.start_time)
    )
    return [
        {
            "id": m.id,
            "title": m.title,
            "description": m.description,
            "status": m.status,
            "mission_date": m.mission_date,
            "start_time": m.start_time,
            "end_time": m.end_time,
            "hourly_rate": m.hourly_rate,
            "estimated_amount": m.estimated_amount,
            "is_flash": m.is_flash,
            "work_mode": m.work_mode,
            "client_name": m.client.company_name or m.client.user.first_name,
            "skills": [x.skill.name for x in m.required_skills],
            "qr_token": m.check_in.qr_token if m.check_in else None,
            "pin_code_in": m.check_in.pin_code_in if m.check_in else None,
            "pin_code_out": m.check_in.pin_code_out if m.check_in else None,
            "has_review": any(review.author_id == talent.user_id for review in m.reviews),
        }
        for m in missions
    ]


@router.get("/talent/open")
def open_missions_for_talent(talent: CurrentTalentDep, session: DbSession):
    profile = session.scalar(
        select(TalentProfile)
        .where(TalentProfile.id == talent.id)
        .options(selectinload(TalentProfile.talent_skills))
    )
    skills = {item.skill_id: item for item in profile.talent_skills}
    missions = session.scalars(
        select(Mission)
        .where(Mission.status == MissionStatus.OPEN)
        .options(
            selectinload(Mission.client).selectinload(ClientProfile.user),
            selectinload(Mission.required_skills).selectinload(MissionSkill.skill),
            selectinload(Mission.applications),
        )
        .order_by(Mission.mission_date, Mission.start_time)
    )
    result = []
    for mission in missions:
        if is_paused_on(profile, mission.mission_date):
            continue
        required = [item for item in mission.required_skills if item.skill_id in skills]
        if not required or any(
            skills[item.skill_id].work_mode
            not in (mission.work_mode.value, TalentWorkMode.BOTH.value)
            for item in required
        ):
            continue
        if any(
            rate_for(profile, skills[item.skill_id]) is None
            or rate_for(profile, skills[item.skill_id]) > mission.hourly_rate
            for item in required
        ):
            continue
        if not any(
            window.covers(mission.start_time, mission.end_time)
            for window in find_free_windows(session, [profile], mission.mission_date).get(
                profile.id, []
            )
        ):
            continue
        application = next(
            (item for item in mission.applications if item.talent_id == profile.id), None
        )
        result.append(
            {
                "id": mission.id,
                "title": mission.title,
                "description": mission.description,
                "mission_date": mission.mission_date,
                "start_time": mission.start_time,
                "end_time": mission.end_time,
                "hourly_rate": mission.hourly_rate,
                "estimated_amount": mission.estimated_amount,
                "work_mode": mission.work_mode,
                "is_flash": mission.is_flash,
                "client_name": mission.client.company_name or mission.client.user.first_name,
                "skills": [item.skill.name for item in mission.required_skills],
                "application_status": application.status.value if application else None,
            }
        )
    return result


@router.post("/{mission_id}/applications", status_code=status.HTTP_201_CREATED)
def apply_to_mission(
    mission_id: uuid.UUID,
    payload: dict,
    talent: CurrentTalentDep,
    session: DbSession,
    background: BackgroundTasks,
):
    mission = session.scalar(select(Mission).where(Mission.id == mission_id).with_for_update())
    if mission is None or mission.status != MissionStatus.OPEN:
        raise HTTPException(404, "Cette mission n’est plus ouverte.")
    profile = session.scalar(
        select(TalentProfile)
        .where(TalentProfile.id == talent.id)
        .options(selectinload(TalentProfile.talent_skills))
    )
    if is_paused_on(profile, mission.mission_date):
        raise HTTPException(409, "Votre profil est en pause sur cette date.")
    skills = {item.skill_id: item for item in profile.talent_skills}
    required = list(
        session.scalars(select(MissionSkill).where(MissionSkill.mission_id == mission.id))
    )
    eligible = [
        item
        for item in required
        if item.skill_id in skills
        and skills[item.skill_id].work_mode in (mission.work_mode.value, TalentWorkMode.BOTH.value)
        and rate_for(profile, skills[item.skill_id]) is not None
        and rate_for(profile, skills[item.skill_id]) <= mission.hourly_rate
    ]
    if not eligible or not any(
        window.covers(mission.start_time, mission.end_time)
        for window in find_free_windows(session, [profile], mission.mission_date).get(
            profile.id, []
        )
    ):
        raise HTTPException(
            409, "Cette mission ne correspond pas à vos compétences ou disponibilités."
        )
    application = session.get(Application, (mission.id, profile.id))
    message = str(payload.get("recommendation_message", "")).strip()[:1000] or None
    if application and application.status != ApplicationStatus.WITHDRAWN:
        raise HTTPException(409, "Vous avez déjà répondu à cette mission.")
    if application:
        application.status = ApplicationStatus.SENT
        application.recommendation_message = message
    else:
        application = Application(
            mission_id=mission.id, talent_id=profile.id, recommendation_message=message
        )
        session.add(application)
    notify(
        session,
        background,
        recipient=mission.client.user,
        mission=mission,
        kind="candidature_recue",
        title=f"Nouvelle candidature : {mission.title}",
        message=f"{talent.user.first_name} {talent.user.last_name} a répondu à votre mission.",
    )
    session.commit()
    return {"mission_id": str(mission.id), "status": application.status.value}


@router.post("/{mission_id}/response")
def respond_to_proposal(
    mission_id: uuid.UUID,
    accepted: bool,
    talent: CurrentTalentDep,
    session: DbSession,
    background: BackgroundTasks,
):
    mission = session.scalar(
        select(Mission)
        .where(Mission.id == mission_id, Mission.assigned_talent_id == talent.id)
        .with_for_update()
    )
    if mission is None or mission.status != MissionStatus.PROPOSED:
        raise HTTPException(404, "Proposition introuvable ou déjà traitée.")
    if accepted:
        ensure_weekly_limit(session, talent, mission)
    mission.status = MissionStatus.ASSIGNED if accepted else MissionStatus.REFUSED
    if accepted:
        mission.check_in = new_check_in(mission.work_mode)
    session.commit()
    session.refresh(mission)
    notify(
        session,
        background,
        recipient=mission.client.user,
        mission=mission,
        kind="reponse_mission",
        title="Réponse à votre proposition",
        message=(
            f"{talent.user.first_name} a {'accepté' if accepted else 'refusé'} « {mission.title} »."
        ),
    )
    session.commit()
    return {"id": str(mission.id), "status": mission.status.value}


@router.get("/{mission_id}/applications")
def list_applications(mission_id: uuid.UUID, client: CurrentClientDep, session: DbSession):
    mission = session.scalar(
        select(Mission)
        .where(Mission.id == mission_id, Mission.client_id == client.id)
        .options(
            selectinload(Mission.applications)
            .selectinload(Application.talent)
            .selectinload(TalentProfile.user)
        )
    )
    if mission is None:
        raise HTTPException(404, "Mission introuvable.")
    return [
        {
            "talent_id": item.talent_id,
            "first_name": item.talent.user.first_name,
            "last_name": item.talent.user.last_name,
            "zone": item.talent.zone,
            "reliability_score": item.talent.reliability_score,
            "message": item.recommendation_message,
            "status": item.status.value,
            "applied_at": item.applied_at,
        }
        for item in mission.applications
    ]


@router.post("/{mission_id}/applications/{talent_id}/select")
def select_applicant(
    mission_id: uuid.UUID,
    talent_id: uuid.UUID,
    client: CurrentClientDep,
    session: DbSession,
    background: BackgroundTasks,
):
    mission = session.scalar(
        select(Mission)
        .where(Mission.id == mission_id, Mission.client_id == client.id)
        .options(
            selectinload(Mission.applications)
            .selectinload(Application.talent)
            .selectinload(TalentProfile.user)
        )
        .with_for_update()
    )
    if mission is None or mission.status != MissionStatus.OPEN:
        raise HTTPException(409, "Cette mission n’est plus à pourvoir.")
    chosen = next(
        (
            item
            for item in mission.applications
            if item.talent_id == talent_id and item.status == ApplicationStatus.SENT
        ),
        None,
    )
    if chosen is None:
        raise HTTPException(404, "Candidature introuvable.")
    candidate = session.scalar(
        select(TalentProfile).where(TalentProfile.id == talent_id).with_for_update()
    )
    ensure_weekly_limit(session, candidate, mission)
    mission.assigned_talent_id = talent_id
    mission.status = MissionStatus.ASSIGNED
    mission.check_in = new_check_in(mission.work_mode)
    for item in mission.applications:
        item.status = (
            ApplicationStatus.SELECTED if item is chosen else ApplicationStatus.NOT_SELECTED
        )
        notify(
            session,
            background,
            recipient=item.talent.user,
            mission=mission,
            kind="candidature_retenue" if item is chosen else "mission_pourvue",
            title="Votre candidature a été retenue"
            if item is chosen
            else "La mission a été attribuée",
            message=f"Le client a traité la mission « {mission.title} »."
            if item is chosen
            else f"Une autre candidature a été retenue pour « {mission.title} ». ",
        )
    session.commit()
    return {
        "mission_id": str(mission.id),
        "talent_id": str(talent_id),
        "status": mission.status.value,
    }


@router.get("")
def list_missions(
    filters: Annotated[MissionFilters, Query()], client: CurrentClientDep, session: DbSession
) -> MissionPage:
    return service.list_missions(session, client, filters)


@router.post("", status_code=status.HTTP_201_CREATED)
def propose_mission(
    payload: MissionCreate,
    client: CurrentClientDep,
    session: DbSession,
    background: BackgroundTasks,
) -> MissionOut:
    return service.propose_mission(session, client, payload, background)


@router.get("/{mission_id}")
def get_mission(mission_id: uuid.UUID, client: CurrentClientDep, session: DbSession) -> MissionOut:
    return service.describe_mission(service.get_mission_or_404(session, client, mission_id))


@router.post("/{mission_id}/cancel")
def cancel_mission(
    mission_id: uuid.UUID,
    client: CurrentClientDep,
    session: DbSession,
    background: BackgroundTasks,
) -> MissionOut:
    return service.cancel_mission(session, client, mission_id, background)


@router.post("/{mission_id}/absence")
def report_absence(
    mission_id: uuid.UUID,
    client: CurrentClientDep,
    session: DbSession,
    background: BackgroundTasks,
) -> MissionOut:
    return service.report_absence(session, client, mission_id, background)
