from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import decode_access_token
from app.modules.auth.repository import get_user_with_profiles
from app.modules.clients.models import ClientProfile
from app.modules.users.models import User
from app.shared.enums import UserRole
from app.shared.exceptions import ForbiddenError, UnauthorizedError

ACCESS_COOKIE = "access_token"

DbSession = Annotated[Session, Depends(get_db)]


def get_current_user(request: Request, session: DbSession) -> User:
    token = request.cookies.get(ACCESS_COOKIE)
    user_id = decode_access_token(token) if token else None
    user = get_user_with_profiles(session, user_id) if user_id else None
    if user is None or not user.is_active:
        raise UnauthorizedError("Connectez-vous pour continuer.")
    return user


CurrentUserDep = Annotated[User, Depends(get_current_user)]


def get_current_client(user: CurrentUserDep) -> ClientProfile:
    """Réserve une route aux comptes client et fournit leur profil."""
    if user.role != UserRole.CLIENT or user.client_profile is None:
        raise ForbiddenError("Cet espace est réservé aux comptes client.")
    return user.client_profile


CurrentClientDep = Annotated[ClientProfile, Depends(get_current_client)]
