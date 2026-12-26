from datetime import date
from decimal import Decimal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import Field
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.modules.auth.dependencies import require_roles
from app.modules.missions.models import Application, Mission
from app.modules.talents.router import Hours
from app.modules.users.models import User
from app.shared.enums import MissionMode, MissionStatus, UserRole

router = APIRouter(prefix="/missions", tags=["missions"])


class MissionInput(Hours):
    title: str = Field(min_length=1, max_length=255, pattern=r"\S")
    description: str = Field(min_length=1, max_length=4000, pattern=r"\S")
    zone: str = Field(min_length=1, max_length=150)
    scheduled_date: date
    hourly_rate: Decimal = Field(gt=0, max_digits=8, decimal_places=2)


@router.post("", status_code=201)
def publish(
    data: MissionInput,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(UserRole.CLIENT)),
):
    if data.scheduled_date < date.today():
        raise HTTPException(422, "La date de mission est passée.")
    minutes = (
        (data.end_time.hour - data.start_time.hour) * 60
        + data.end_time.minute
        - data.start_time.minute
    )
    mission = Mission(
        **data.model_dump(),
        client_id=user.client_profile.id,
        work_mode=MissionMode.ONSITE,
        estimated_amount=round(data.hourly_rate * minutes / 60, 2),
    )
    db.add(mission)
    db.commit()
    return {"id": mission.id}


@router.get("")
def list_missions(
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(UserRole.CLIENT, UserRole.TALENT)),
):
    query = select(Mission).order_by(Mission.scheduled_date, Mission.start_time)
    client = user.role == UserRole.CLIENT
    if client:
        query = query.where(Mission.client_id == user.client_profile.id)
    else:
        query = query.where(
            Mission.status == MissionStatus.OPEN, Mission.scheduled_date >= date.today()
        )
    result = []
    for m in db.scalars(query):
        result.append(
            dict(
                id=m.id,
                title=m.title,
                description=m.description,
                date=m.scheduled_date,
                start=m.start_time,
                end=m.end_time,
                zone=m.zone,
                rate=m.hourly_rate,
                amount=m.estimated_amount,
                status=m.status,
                applicants=[
                    f"{a.talent.user.first_name} {a.talent.user.last_name}" for a in m.applications
                ]
                if client
                else [],
                applied=not client
                and any(a.talent_id == user.talent_profile.id for a in m.applications),
            )
        )
    return result


@router.post("/{mission_id}/applications", status_code=201)
def apply(
    mission_id: UUID,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(UserRole.TALENT)),
):
    mission = db.get(Mission, mission_id, with_for_update=True)
    if not mission:
        raise HTTPException(404, "Mission introuvable")
    if (
        mission.status != MissionStatus.OPEN
        or not mission.scheduled_date
        or mission.scheduled_date < date.today()
    ):
        raise HTTPException(409, "Cette mission ne reçoit plus de candidatures.")
    db.add(Application(mission_id=mission_id, talent_id=user.talent_profile.id))
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Vous avez déjà postulé.")
    return {"status": "envoyee"}
