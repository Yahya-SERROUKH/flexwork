import uuid
from collections.abc import Callable
from typing import Annotated

from fastapi import Cookie, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.database import get_db
from app.modules.auth.security import COOKIE_NAME, decode_access_token
from app.modules.clients.models import ClientProfile
from app.modules.talents.models import TalentProfile
from app.modules.users.models import User
from app.shared.enums import UserRole

UNAUTHORIZED_MESSAGE = "Authentification requise"
DbSession = Annotated[Session, Depends(get_db)]


def get_user_by_id(db: Session, user_id: uuid.UUID) -> User | None:
    return db.scalar(
        select(User)
        .where(User.id == user_id)
        .options(selectinload(User.client_profile), selectinload(User.talent_profile))
    )


def get_current_user(
    access_token: str | None = Cookie(default=None, alias=COOKIE_NAME),
    db: Session = Depends(get_db),
) -> User:
    if not access_token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=UNAUTHORIZED_MESSAGE)
    payload = decode_access_token(access_token)
    if not payload or payload.get("email_step") is not True:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=UNAUTHORIZED_MESSAGE)
    try:
        user_id = uuid.UUID(str(payload.get("sub")))
    except (ValueError, TypeError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail=UNAUTHORIZED_MESSAGE
        ) from exc
    user = get_user_by_id(db, user_id)
    if user is None or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=UNAUTHORIZED_MESSAGE)
    return user


CurrentUserDep = Annotated[User, Depends(get_current_user)]


def get_current_client(user: CurrentUserDep) -> ClientProfile:
    if user.role != UserRole.CLIENT or user.client_profile is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Cet espace est réservé aux comptes client.",
        )
    return user.client_profile


CurrentClientDep = Annotated[ClientProfile, Depends(get_current_client)]


def get_current_talent(user: CurrentUserDep):
    if user.role != UserRole.TALENT or user.talent_profile is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Cet espace est réservé aux talents."
        )
    return user.talent_profile


CurrentTalentDep = Annotated[TalentProfile, Depends(get_current_talent)]


def require_roles(*roles: UserRole) -> Callable[..., User]:
    def check_roles(user: CurrentUserDep) -> User:
        if user.role not in roles:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Accès refusé")
        return user

    return check_roles
