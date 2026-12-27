import uuid

from fastapi import APIRouter, BackgroundTasks, status

from app.modules.auth.dependencies import CurrentClientDep, CurrentTalentDep, DbSession
from app.modules.missions.schemas import MissionOut
from app.modules.reviews import service
from app.modules.reviews.schemas import ReviewCreate, TalentReviewCreate

router = APIRouter(prefix="/missions", tags=["reviews"])


@router.post("/{mission_id}/review", status_code=status.HTTP_201_CREATED)
def review_talent(
    mission_id: uuid.UUID,
    payload: ReviewCreate,
    client: CurrentClientDep,
    session: DbSession,
    background: BackgroundTasks,
) -> MissionOut:
    return service.review_talent(session, client, mission_id, payload, background)


@router.post("/{mission_id}/talent-review", status_code=status.HTTP_201_CREATED)
def review_client(
    mission_id: uuid.UUID,
    payload: TalentReviewCreate,
    talent: CurrentTalentDep,
    session: DbSession,
    background: BackgroundTasks,
):
    return service.review_client(session, talent, mission_id, payload, background)
