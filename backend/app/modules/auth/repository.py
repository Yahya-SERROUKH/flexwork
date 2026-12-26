import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.modules.users.models import User


def get_user_by_email(session: Session, email: str) -> User | None:
    return session.scalar(select(User).where(func.lower(User.email) == email.strip().lower()))


def get_user_with_profiles(session: Session, user_id: uuid.UUID) -> User | None:
    return session.scalar(
        select(User)
        .where(User.id == user_id)
        .options(selectinload(User.client_profile), selectinload(User.talent_profile))
    )
