from sqlalchemy.orm import Session

from app.core.rate_limit import FailureLimiter
from app.core.security import create_access_token, verify_password
from app.modules.auth import repository
from app.modules.auth.schemas import CurrentUser
from app.modules.users.models import User
from app.shared.exceptions import TooManyRequestsError, UnauthorizedError

login_limiter = FailureLimiter(max_failures=5, window_seconds=15 * 60)


def login(session: Session, email: str, password: str, client_ip: str) -> tuple[User, str]:
    """Vérifie les identifiants et renvoie l'utilisateur avec son jeton d'accès."""
    key = f"{client_ip}|{email.strip().lower()}"
    if login_limiter.is_blocked(key):
        raise TooManyRequestsError("Trop de tentatives. Réessayez dans 15 minutes.")

    user = repository.get_user_by_email(session, email)
    valid = verify_password(password, user.password_hash if user else None)
    if user is None or not valid or not user.is_active:
        login_limiter.record_failure(key)
        raise UnauthorizedError("E-mail ou mot de passe incorrect.")

    login_limiter.reset(key)
    return user, create_access_token(user.id)


def describe_user(user: User) -> CurrentUser:
    client, talent = user.client_profile, user.talent_profile
    full_name = f"{user.first_name} {user.last_name}"
    return CurrentUser(
        id=user.id,
        first_name=user.first_name,
        last_name=user.last_name,
        role=user.role,
        display_name=(client.company_name if client else None) or full_name,
        zone=(client.zone if client else None) or (talent.zone if talent else None),
    )
