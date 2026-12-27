import uuid

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Response, status
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.modules.auth import email_challenge, totp
from app.modules.auth.dependencies import get_current_user
from app.modules.auth.schemas import (
    AuthResponse,
    CurrentUser,
    LoginRequest,
    RegisterRequest,
    TotpActivateResponse,
    UserRead,
)
from app.modules.auth.security import (
    COOKIE_NAME,
    create_access_token,
    create_mfa_token,
    decode_access_token,
)
from app.modules.auth.service import authenticate_user, describe_user, register_user
from app.modules.users.models import User
from app.shared.enums import UserRole

router = APIRouter(prefix="/auth", tags=["auth"])

MFA_EXPIRED_MESSAGE = "Vérification expirée. Reconnectez-vous."
MFA_CODE_MESSAGE = "Code incorrect."
MFA_MAX_ATTEMPTS = 5


def _session_response(user: User, message: str, settings: Settings) -> Response:
    token = create_access_token(user.id, user.role.value, settings)
    auth_response = AuthResponse(message=message, user=UserRead.model_validate(user))
    response = JSONResponse(content=auth_response.model_dump(mode="json"))
    response.set_cookie(
        key=COOKIE_NAME,
        value=token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        max_age=settings.jwt_expire_minutes * 60,
        path="/",
    )
    return response


def _set_cookie_on(response: Response, user: User, settings: Settings) -> None:
    token = create_access_token(user.id, user.role.value, settings)
    response.set_cookie(
        key=COOKIE_NAME,
        value=token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        max_age=settings.jwt_expire_minutes * 60,
        path="/",
    )


def _user_from_mfa_token(mfa_token: str, db: Session) -> User:
    payload = decode_access_token(mfa_token)
    if payload is None or payload.get("mfa_step") is not True:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=MFA_EXPIRED_MESSAGE)
    try:
        user_id = uuid.UUID(str(payload.get("sub")))
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail=MFA_EXPIRED_MESSAGE
        ) from exc
    user = db.get(User, user_id)
    if user is None or not user.is_active or user.role != UserRole.ADMIN:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=MFA_EXPIRED_MESSAGE)
    if (user.totp_attempts or 0) >= MFA_MAX_ATTEMPTS:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=MFA_EXPIRED_MESSAGE)
    return user


def _register_failed_attempt(db: Session, user: User) -> None:
    user.totp_attempts = (user.totp_attempts or 0) + 1
    db.commit()
    raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=MFA_CODE_MESSAGE)


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(
    payload: RegisterRequest, background_tasks: BackgroundTasks, db: Session = Depends(get_db)
) -> AuthResponse:
    """Create a Talent or Client account with its profile in one transaction."""
    user = register_user(db, payload)
    background_tasks.add_task(email_challenge.notify_signup, user.role.value)
    return AuthResponse(message="Compte créé", user=UserRead.model_validate(user))


@router.post("/login", status_code=202)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    """Password step. Admins then prove TOTP; other roles receive an email code."""
    user = authenticate_user(db, payload.email, payload.password)

    if user.role != UserRole.ADMIN:
        return email_challenge.issue(db, user)

    user.totp_attempts = 0
    enrolled = bool(user.totp_enabled)
    setup = None
    if not enrolled:
        secret = totp.generate_secret()
        user.totp_pending_secret_encrypted = totp.encrypt_secret(secret)
        uri = totp.provisioning_uri(secret, user.email)
        setup = {
            "secret": secret,
            "provisioning_uri": uri,
            "qr_code_data_uri": totp.qr_code_data_uri(uri),
        }
    db.commit()

    return {
        "mfa_token": create_mfa_token(user.id, enrolled),
        "totp_enrolled": enrolled,
        "totp_setup": setup,
    }


@router.post("/login/verify", response_model=AuthResponse)
def verify(payload: email_challenge.ChallengeAnswer, db: Session = Depends(get_db)) -> Response:
    user = email_challenge.consume(db, payload)
    return _session_response(user, "Connexion réussie", get_settings())


@router.post("/mfa/totp/activate")
def activate(payload: totp.TotpCodeRequest, db: Session = Depends(get_db)) -> Response:
    """First admin login: bind Google Authenticator and issue recovery codes."""
    user = _user_from_mfa_token(payload.mfa_token, db)
    if user.totp_enabled:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Google Authenticator est déjà activé."
        )
    if not user.totp_pending_secret_encrypted:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=MFA_EXPIRED_MESSAGE)

    secret = totp.decrypt_secret(user.totp_pending_secret_encrypted)
    step = totp.match_step(secret, payload.code, user.totp_last_step)
    if step is None:
        _register_failed_attempt(db, user)

    backup_codes = totp.generate_backup_codes()
    user.totp_secret_encrypted = user.totp_pending_secret_encrypted
    user.totp_pending_secret_encrypted = None
    user.totp_enabled = True
    user.totp_last_step = step
    user.totp_attempts = 0
    user.totp_backup_code_hashes = totp.hash_backup_codes(backup_codes)
    db.commit()
    db.refresh(user)

    settings = get_settings()
    auth_response = TotpActivateResponse(
        message="Google Authenticator activé",
        user=UserRead.model_validate(user),
        backup_codes=backup_codes,
    )
    response = JSONResponse(content=auth_response.model_dump(mode="json"))
    _set_cookie_on(response, user, settings)
    return response


@router.post("/mfa/totp/verify", response_model=AuthResponse)
def verify_totp(payload: totp.TotpCodeRequest, db: Session = Depends(get_db)) -> Response:
    """Admin TOTP step: authenticator code, or a single-use recovery code."""
    user = _user_from_mfa_token(payload.mfa_token, db)
    if not user.totp_enabled or not user.totp_secret_encrypted:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Activez d'abord Google Authenticator.",
        )

    secret = totp.decrypt_secret(user.totp_secret_encrypted)
    step = totp.match_step(secret, payload.code, user.totp_last_step)
    if step is not None:
        user.totp_last_step = step
        user.totp_attempts = 0
        db.commit()
        return _session_response(user, "Connexion réussie", get_settings())

    hashes = user.totp_backup_code_hashes or []
    index = totp.consume_backup_code(payload.code, hashes)
    if index is not None:
        hashes.pop(index)
        user.totp_backup_code_hashes = hashes
        user.totp_attempts = 0
        db.commit()
        return _session_response(user, "Connexion réussie", get_settings())

    _register_failed_attempt(db, user)
    raise AssertionError("unreachable")  # pragma: no cover


@router.post("/logout")
def logout() -> Response:
    """Clear the authentication cookie."""
    settings = get_settings()
    response = JSONResponse(content={"message": "Déconnexion réussie"})
    response.delete_cookie(
        key=COOKIE_NAME,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        path="/",
    )
    return response


@router.get("/me", response_model=CurrentUser)
def me(current_user: User = Depends(get_current_user)) -> CurrentUser:
    """Return the authenticated user's profile."""
    return describe_user(current_user)
