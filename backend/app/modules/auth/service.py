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
        original_error = exc.orig
        constraint_name = getattr(getattr(original_error, "diag", None), "constraint_name", "")
        sqlstate = getattr(original_error, "sqlstate", None)
        if sqlstate == "23505" and "email" in (constraint_name or "").lower():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT, detail=DUPLICATE_EMAIL_MESSAGE
            ) from exc
        raise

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


def ensure_admin(
    db: Session, email: str, password: str, reset_password: bool = False
) -> tuple[User, bool]:
    """Create the bootstrap administrator once, or promote an existing account.

    Idempotent: running it again never duplicates the account and never
    overwrites the password unless ``reset_password`` is explicitly set.
    Returns ``(user, created)``.
    """
    normalized = email.strip().lower()
    if len(password) < 10:
        raise ValueError("ADMIN_PASSWORD doit contenir au moins 10 caractères")

    user = get_user_by_email(db, normalized)
    if user is not None:
        user.role = UserRole.ADMIN
        user.is_active = True
        if reset_password:
            user.password_hash = hash_password(password)
        db.commit()
        db.refresh(user)
        return user, False

    user = User(
        first_name="Admin",
        last_name="Waggle",
        email=normalized,
        password_hash=hash_password(password),
        role=UserRole.ADMIN,
        is_active=True,
        totp_enabled=False,
        totp_attempts=0,
        consent_accepted_at=datetime.now(UTC),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user, True


def promote_existing_to_admin(db: Session, email: str) -> User:
    """Promote an already-registered account to administrator."""
    user = get_user_by_email(db, email.strip().lower())
    if user is None:
        raise LookupError(f"Aucun compte pour {email}")
    user.role = UserRole.ADMIN
    user.is_active = True
    db.commit()
    db.refresh(user)
    return user
