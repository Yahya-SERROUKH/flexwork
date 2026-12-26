from fastapi import APIRouter, BackgroundTasks, Depends, Response, status
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.modules.auth import email_challenge
from app.modules.auth.dependencies import get_current_user
from app.modules.auth.schemas import AuthResponse, LoginRequest, RegisterRequest, UserRead
from app.modules.auth.security import COOKIE_NAME, create_access_token
from app.modules.auth.service import authenticate_user, register_user
from app.modules.users.models import User

router = APIRouter(prefix="/auth", tags=["auth"])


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
    user = authenticate_user(db, payload.email, payload.password)
    return email_challenge.issue(db, user)


@router.post("/login/verify", response_model=AuthResponse)
def verify(payload: email_challenge.ChallengeAnswer, db: Session = Depends(get_db)) -> Response:
    user = email_challenge.consume(db, payload)
    settings = get_settings()
    token = create_access_token(user.id, user.role.value, settings)

    auth_response = AuthResponse(message="Connexion réussie", user=UserRead.model_validate(user))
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


@router.get("/me", response_model=UserRead)
def me(current_user: User = Depends(get_current_user)) -> UserRead:
    """Return the authenticated user's profile."""
    return UserRead.model_validate(current_user)
