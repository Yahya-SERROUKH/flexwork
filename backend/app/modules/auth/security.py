from datetime import UTC, datetime, timedelta
from uuid import UUID

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerificationError, VerifyMismatchError

from app.core.config import Settings, get_settings

COOKIE_NAME = "access_token"
MFA_TOKEN_MINUTES = 5

_password_hasher = PasswordHasher()


def hash_password(password: str) -> str:
    """Hash a password with Argon2id (salt is generated automatically)."""
    return _password_hasher.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    """Return True when the password matches the stored Argon2id hash."""
    try:
        return _password_hasher.verify(password_hash, password)
    except (VerifyMismatchError, VerificationError):
        return False


def create_access_token(user_id: UUID, role: str, settings: Settings | None = None) -> str:
    """Sign a short-lived JWT carrying the user identifier and role."""
    config = settings or get_settings()
    now = datetime.now(UTC)
    payload = {
        "sub": str(user_id),
        "email_step": True,
        "role": role,
        "iat": now,
        "exp": now + timedelta(minutes=config.jwt_expire_minutes),
    }
    return jwt.encode(payload, config.jwt_secret_key, algorithm=config.jwt_algorithm)


def decode_access_token(token: str, settings: Settings | None = None) -> dict | None:
    """Decode and validate a JWT; return None for any invalid or expired token."""
    config = settings or get_settings()
    try:
        return jwt.decode(token, config.jwt_secret_key, algorithms=[config.jwt_algorithm])
    except jwt.PyJWTError:
        return None


def create_mfa_token(user_id: UUID, totp_enrolled: bool, settings: Settings | None = None) -> str:
    """Sign a short-lived step token; it can never be used as a session cookie.

    It deliberately lacks the ``email_step`` claim required by
    ``dependencies.get_current_user`` and carries ``mfa_step`` instead.
    """
    config = settings or get_settings()
    now = datetime.now(UTC)
    payload = {
        "sub": str(user_id),
        "mfa_step": True,
        "totp_enrolled": totp_enrolled,
        "iat": now,
        "exp": now + timedelta(minutes=MFA_TOKEN_MINUTES),
    }
    return jwt.encode(payload, config.jwt_secret_key, algorithm=config.jwt_algorithm)
