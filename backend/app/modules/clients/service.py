import uuid

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.modules.clients import repository
from app.modules.clients.models import ClientProfile, Favorite
from app.modules.talents.service import get_active_talent_or_404


def add_favorite(session: Session, client: ClientProfile, talent_id: uuid.UUID) -> None:
    get_active_talent_or_404(session, talent_id)
    if repository.get_favorite(session, client.id, talent_id):
        return
    session.add(Favorite(client_id=client.id, talent_id=talent_id))
    try:
        session.commit()
    except IntegrityError:
        # Double clic : l'autre requête l'a déjà ajouté.
        session.rollback()


def remove_favorite(session: Session, client: ClientProfile, talent_id: uuid.UUID) -> None:
    favorite = repository.get_favorite(session, client.id, talent_id)
    if favorite:
        session.delete(favorite)
        session.commit()
