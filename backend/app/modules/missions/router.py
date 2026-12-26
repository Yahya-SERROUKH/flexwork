import uuid
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Query, status

from app.modules.auth.dependencies import CurrentClientDep, DbSession
from app.modules.missions import service
from app.modules.missions.schemas import MissionCreate, MissionFilters, MissionOut, MissionPage

router = APIRouter(prefix="/missions", tags=["missions"])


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
