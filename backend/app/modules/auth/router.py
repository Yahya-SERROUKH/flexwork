from fastapi import APIRouter, Request, Response, status

from app.core.config import get_settings
from app.modules.auth import service
from app.modules.auth.dependencies import ACCESS_COOKIE, CurrentUserDep, DbSession
from app.modules.auth.schemas import CurrentUser, LoginRequest

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login")
def login(
    payload: LoginRequest, request: Request, response: Response, session: DbSession
) -> CurrentUser:
    client_ip = request.client.host if request.client else "inconnue"
    user, token = service.login(session, payload.email, payload.password, client_ip)

    settings = get_settings()
    # HttpOnly : le jeton est hors de portée du JavaScript (XSS).
    # SameSite=Lax : il n'est pas joint aux requêtes POST d'autres sites (CSRF).
    response.set_cookie(
        ACCESS_COOKIE,
        token,
        max_age=settings.jwt_expire_minutes * 60,
        httponly=True,
        secure=settings.is_production,
        samesite="lax",
    )
    return service.describe_user(user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(response: Response) -> None:
    response.delete_cookie(
        ACCESS_COOKIE, httponly=True, secure=get_settings().is_production, samesite="lax"
    )


@router.get("/me")
def me(user: CurrentUserDep) -> CurrentUser:
    return service.describe_user(user)
