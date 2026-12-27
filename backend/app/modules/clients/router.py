import uuid

from fastapi import APIRouter, status
from pydantic import BaseModel

from app.modules.auth.dependencies import CurrentClientDep, DbSession
from app.modules.clients import service
from app.modules.talents.schemas import TalentPublicProfile

router = APIRouter(prefix="/clients", tags=["clients"])


class FavoriteList(BaseModel):
    items: list[TalentPublicProfile]


@router.get("/me/favorites", response_model=FavoriteList)
def list_favorites(client: CurrentClientDep, session: DbSession):
    return FavoriteList(items=service.list_favorites(session, client))


@router.put("/me/favorites/{talent_id}", status_code=status.HTTP_204_NO_CONTENT)
def add_favorite(talent_id: uuid.UUID, client: CurrentClientDep, session: DbSession) -> None:
    service.add_favorite(session, client, talent_id)


@router.delete("/me/favorites/{talent_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_favorite(talent_id: uuid.UUID, client: CurrentClientDep, session: DbSession) -> None:
    service.remove_favorite(session, client, talent_id)
