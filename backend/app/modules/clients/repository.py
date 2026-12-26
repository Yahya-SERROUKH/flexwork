import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.clients.models import Favorite


def list_favorite_ids(session: Session, client_id: uuid.UUID) -> set[uuid.UUID]:
    return set(session.scalars(select(Favorite.talent_id).where(Favorite.client_id == client_id)))


def get_favorite(session: Session, client_id: uuid.UUID, talent_id: uuid.UUID) -> Favorite | None:
    return session.get(Favorite, (client_id, talent_id))
