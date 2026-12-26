import uuid

from fastapi import APIRouter

from app.modules.auth.dependencies import CurrentClientDep, DbSession
from app.modules.talents import service
from app.modules.talents.schemas import TalentPublicProfile

router = APIRouter(prefix="/talents", tags=["talents"])


@router.get("/{talent_id}")
def get_talent(
    talent_id: uuid.UUID, client: CurrentClientDep, session: DbSession
) -> TalentPublicProfile:
    return service.get_public_profile(session, client, talent_id)
