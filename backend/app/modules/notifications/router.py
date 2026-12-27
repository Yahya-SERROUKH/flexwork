from fastapi import APIRouter, status

from app.modules.auth.dependencies import CurrentUserDep, DbSession
from app.modules.notifications import service
from app.modules.notifications.schemas import NotificationList

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("")
def list_notifications(user: CurrentUserDep, session: DbSession) -> NotificationList:
    return service.list_notifications(session, user)


@router.post("/read", status_code=status.HTTP_204_NO_CONTENT)
def mark_all_read(user: CurrentUserDep, session: DbSession) -> None:
    service.mark_all_read(session, user)
