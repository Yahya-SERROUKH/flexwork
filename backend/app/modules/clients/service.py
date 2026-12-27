import uuid

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.modules.clients import repository
from app.modules.clients.models import ClientProfile, Favorite
from app.modules.talents.models import TalentProfile
from app.modules.talents.schemas import TalentPublicProfile
from app.modules.talents.service import get_active_talent_or_404, get_public_profile
from app.modules.users.models import User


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


def list_favorites(session: Session, client: ClientProfile) -> list[TalentPublicProfile]:
    ids = session.scalars(
        select(Favorite.talent_id)
        .join(TalentProfile, TalentProfile.id == Favorite.talent_id)
        .join(TalentProfile.user)
        .where(Favorite.client_id == client.id, User.is_active)
    ).all()
    return [get_public_profile(session, client, talent_id) for talent_id in ids]
