from fastapi import BackgroundTasks
from sqlalchemy.orm import Session

from app.core.email import send_email
from app.modules.missions.models import Mission
from app.modules.notifications import repository
from app.modules.notifications.models import Notification
from app.modules.notifications.schemas import NotificationList, NotificationOut
from app.modules.users.models import User
from app.shared.time import as_utc, utc_now


def notify(
    session: Session,
    background: BackgroundTasks,
    *,
    recipient: User,
    mission: Mission,
    kind: str,
    title: str,
    message: str,
) -> None:
    """Enregistre la notification et prévoit l'e-mail, envoyé après la réponse HTTP."""
    session.add(
        Notification(
            recipient_id=recipient.id,
            mission_id=mission.id,
            type=kind,
            title=title[:255],
            message=message,
            created_at=utc_now(),
        )
    )
    background.add_task(send_email, recipient.email, title, message)


def list_notifications(session: Session, user: User) -> NotificationList:
    items = [
        NotificationOut.model_validate(item) for item in repository.list_recent(session, user.id)
    ]
    for item in items:
        item.created_at = as_utc(item.created_at)
    return NotificationList(items=items, unread_count=repository.count_unread(session, user.id))


def mark_all_read(session: Session, user: User) -> None:
    repository.mark_all_read(session, user.id)
    session.commit()
