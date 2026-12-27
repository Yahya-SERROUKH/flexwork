import uuid

from fastapi import APIRouter, BackgroundTasks

from app.modules.auth.dependencies import CurrentClientDep, DbSession
from app.modules.checkin import service
from app.modules.checkin.schemas import ScanRequest
from app.modules.missions.schemas import MissionOut

router = APIRouter(prefix="/checkin", tags=["checkin"])


@router.post("/{mission_id}/scan")
def scan(
    mission_id: uuid.UUID,
    payload: ScanRequest,
    client: CurrentClientDep,
    session: DbSession,
    background: BackgroundTasks,
) -> MissionOut:
    return service.scan(session, client, mission_id, payload, background)


@router.post("/{mission_id}/pin")
def scan_pin(
    mission_id: uuid.UUID,
    payload: ScanRequest,
    client: CurrentClientDep,
    session: DbSession,
    background: BackgroundTasks,
) -> MissionOut:
    return service.scan_pin(session, client, mission_id, payload, background)
