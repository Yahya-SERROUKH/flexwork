from datetime import UTC, datetime

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.modules.auth.schemas import RegisterRequest
from app.modules.auth.security import hash_password, verify_password
from app.modules.clients.models import ClientProfile
from app.modules.talents.models import TalentProfile
from app.modules.users.models import User
from app.shared.enums import UserRole

DUPLICATE_EMAIL_MESSAGE = "Cette adresse e-mail est déjà utilisée"
INVALID_CREDENTIALS_MESSAGE = "Identifiants incorrects"
SUSPENDED_ACCOUNT_MESSAGE = "Compte suspendu"


def get_user_by_email(db: Session, email: str) -> User | None:
    return db.execute(select(User).where(User.email == email)).scalar_one_or_none()


def register_user(db: Session, payload: RegisterRequest) -> User:
    """Create the account and its role profile atomically (FLEX-1 / FLEX-2)."""
    if get_user_by_email(db, payload.email) is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=DUPLICATE_EMAIL_MESSAGE)

    user = User(
        first_name=payload.first_name,
        last_name=payload.last_name,
        email=payload.email,
        password_hash=hash_password(payload.password),
        phone_number=payload.phone_number,
        role=payload.role,
        consent_accepted_at=datetime.now(UTC) if payload.consent_accepted else None,
    )
    db.add(user)

    if payload.role == UserRole.CLIENT:
        profile = ClientProfile(
            user=user,
            company_name=payload.company_name,
            sector=payload.sector,
            address=payload.address,
            zone=payload.zone,
        )
    else:
        profile = TalentProfile(user=user, status_label="disponible")

    db.add(profile)

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail=DUPLICATE_EMAIL_MESSAGE
        ) from exc

    db.refresh(user)
    return user


def authenticate_user(db: Session, email: str, password: str) -> User:
    """Verify credentials with Argon2id and reject suspended accounts (FLEX-3)."""
    user = get_user_by_email(db, email)
    if user is None or not verify_password(password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail=INVALID_CREDENTIALS_MESSAGE
        )

    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=SUSPENDED_ACCOUNT_MESSAGE)

    return user
