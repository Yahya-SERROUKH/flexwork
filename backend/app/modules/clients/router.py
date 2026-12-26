import uuid

from fastapi import APIRouter, status

from app.modules.auth.dependencies import CurrentClientDep, DbSession
from app.modules.clients import service

router = APIRouter(prefix="/clients", tags=["clients"])


@router.put("/me/favorites/{talent_id}", status_code=status.HTTP_204_NO_CONTENT)
def add_favorite(talent_id: uuid.UUID, client: CurrentClientDep, session: DbSession) -> None:
    service.add_favorite(session, client, talent_id)


@router.delete("/me/favorites/{talent_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_favorite(talent_id: uuid.UUID, client: CurrentClientDep, session: DbSession) -> None:
    service.remove_favorite(session, client, talent_id)
