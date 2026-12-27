from typing import Annotated

from fastapi import APIRouter, Query

from app.modules.auth.dependencies import CurrentClientDep, DbSession
from app.modules.matching import service
from app.modules.matching.schemas import SearchCriteria, SearchOptions, SearchResults

router = APIRouter(prefix="/matching", tags=["matching"])


@router.get("/options")
def get_search_options(_: CurrentClientDep, session: DbSession) -> SearchOptions:
    return service.get_search_options(session)


@router.get("/talents")
def search_talents(
    criteria: Annotated[SearchCriteria, Query()], client: CurrentClientDep, session: DbSession
) -> SearchResults:
    return service.search_talents(session, client, criteria)
