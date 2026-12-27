from sqlalchemy import func, select

from app.models import Mission, User
from app.seed import seed


def test_seed_can_run_again_and_keeps_other_accounts(session, factory) -> None:
    other = factory.user("client", email="vrai@compte.ma")
    seed(session)
    missions = session.scalar(select(func.count()).select_from(Mission))
    seed(session)
    assert session.scalar(select(func.count()).select_from(Mission)) == missions
    assert session.get(User, other.id) is not None
