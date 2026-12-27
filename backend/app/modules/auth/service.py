from datetime import UTC, datetime

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.modules.auth.schemas import CurrentUser, RegisterRequest
from app.modules.auth.security import hash_password, verify_password
from app.modules.clients.models import ClientProfile
from app.modules.talents.models import TalentProfile
from app.modules.users.models import User
from app.shared.enums import UserRole

DUPLICATE_EMAIL_MESSAGE = "Cette adresse e-mail est déjà utilisée"
INVALID_CREDENTIALS_MESSAGE = "Identifiants incorrects"
SUSPENDED_ACCOUNT_MESSAGE = "Compte suspendu"


def get_user_by_email(db: Session, email: str) -> User | None:
    return db.scalar(select(User).where(User.email == email.strip().lower()))


def register_user(db: Session, payload: RegisterRequest) -> User:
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
        profile = TalentProfile(user=user, status_label="disponible", zone=payload.zone)
    db.add(profile)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        original = exc.orig
        constraint = getattr(getattr(original, "diag", None), "constraint_name", "") or ""
        if getattr(original, "sqlstate", None) == "23505" and "email" in constraint.lower():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT, detail=DUPLICATE_EMAIL_MESSAGE
            ) from exc
        raise
    db.refresh(user)
    return user


def authenticate_user(db: Session, email: str, password: str) -> User:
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
    user = get_user_by_email(db, email)
    if user is None:
        raise LookupError(f"Aucun compte pour {email}")
    user.role = UserRole.ADMIN
    user.is_active = True
    db.commit()
    db.refresh(user)
    return user


def describe_user(user: User) -> CurrentUser:
    client, talent = user.client_profile, user.talent_profile
    full_name = f"{user.first_name} {user.last_name}"
    return CurrentUser(
        id=user.id,
        first_name=user.first_name,
        last_name=user.last_name,
        email=user.email,
        role=user.role,
        is_active=user.is_active,
        totp_enabled=user.totp_enabled,
        created_at=user.created_at,
        display_name=(client.company_name if client else None) or full_name,
        zone=(client.zone if client else None) or (talent.zone if talent else None),
    )
