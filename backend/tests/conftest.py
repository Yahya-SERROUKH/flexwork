import os
from collections.abc import Callable, Iterator
from datetime import date, datetime, time
from decimal import Decimal
from itertools import count
from zoneinfo import ZoneInfo

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import get_settings
from app.core.database import Base, get_db
from app.core.security import hash_password
from app.main import app
from app.models import (
    CheckIn,
    ClientProfile,
    Mission,
    MissionSkill,
    Skill,
    TalentProfile,
    TalentSkill,
    TimeSlot,
    User,
)
from app.modules.auth.service import login_limiter
from app.shared.enums import MissionMode, MissionStatus, SkillLevel, TalentWorkMode, UserRole

PASSWORD = "mot-de-passe-de-test"
PASSWORD_HASH = hash_password(PASSWORD)

# Jeudi 17 janvier 2030, 9h à Casablanca : les tests ne dépendent pas de l'heure réelle.
TODAY = date(2030, 1, 17)
SATURDAY = date(2030, 1, 19)
QR_TOKEN = "ABCD-EFGH-JKLM-NPQR"

MODULES_USING_CLOCK = (
    "app.modules.availability.service",
    "app.modules.missions.service",
    "app.modules.checkin.service",
    "app.modules.reviews.service",
    "app.modules.notifications.service",
)


def local(day: date, hour: int, minute: int = 0) -> datetime:
    return datetime.combine(day, time(hour, minute), tzinfo=ZoneInfo(get_settings().timezone))


@pytest.fixture(autouse=True)
def set_now(monkeypatch: pytest.MonkeyPatch) -> Callable[[datetime], None]:
    """Fixe l'heure courante ; un test peut la déplacer en rappelant la fonction."""

    def move_to(moment: datetime) -> None:
        for module in MODULES_USING_CLOCK:
            monkeypatch.setattr(f"{module}.utc_now", lambda: moment)

    move_to(local(TODAY, 9))
    return move_to


@pytest.fixture(autouse=True)
def sent_emails(monkeypatch: pytest.MonkeyPatch) -> list[tuple[str, str]]:
    emails: list[tuple[str, str]] = []
    monkeypatch.setattr(
        "app.modules.notifications.service.send_email",
        lambda to, subject, body: emails.append((to, subject)),
    )
    return emails


@pytest.fixture
def session_factory() -> Iterator[sessionmaker[Session]]:
    """SQLite en mémoire, ou la base PostgreSQL de TEST_DATABASE_URL (vidée à chaque test)."""
    url = os.getenv("TEST_DATABASE_URL")
    if url:
        engine = create_engine(url)
    else:
        engine = create_engine(
            "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
        )
        event.listen(
            engine, "connect", lambda connection, _: connection.execute("PRAGMA foreign_keys=ON")
        )
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    yield sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    Base.metadata.drop_all(engine)
    engine.dispose()


@pytest.fixture
def session(session_factory: sessionmaker[Session]) -> Iterator[Session]:
    with session_factory() as session:
        yield session


@pytest.fixture
def anonymous(session_factory: sessionmaker[Session]) -> Iterator[TestClient]:
    def override_get_db() -> Iterator[Session]:
        with session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db
    login_limiter.clear()
    with TestClient(app) as http:
        yield http
    app.dependency_overrides.clear()


class Factory:
    """Crée des données valides ; chaque test ne précise que ce qui l'intéresse."""

    def __init__(self, session: Session) -> None:
        self.session = session
        self._numbers = count(1)

    def user(self, role: UserRole, **values: object) -> User:
        number = next(self._numbers)
        defaults: dict[str, object] = {
            "first_name": f"Prénom{number}",
            "last_name": f"Nom{number}",
            "email": f"compte{number}@waggle.test",
        }
        return self._save(User(role=role, password_hash=PASSWORD_HASH, **(defaults | values)))

    def client(self, company_name: str = "Café Tilila", zone: str = "Gauthier") -> ClientProfile:
        user = self.user(UserRole.CLIENT)
        return self._save(ClientProfile(user=user, company_name=company_name, zone=zone))

    def skill(self, name: str = "Service en salle") -> Skill:
        existing = self.session.query(Skill).filter_by(name=name).one_or_none()
        return existing or self._save(Skill(name=name, category="Restauration"))

    def talent(
        self,
        *,
        first_name: str = "Yassine",
        skill: str = "Service en salle",
        work_mode: TalentWorkMode = TalentWorkMode.ONSITE,
        rate: int | None = 75,
        hours: tuple[tuple[int, int], ...] = ((9, 20),),
        zone: str = "Maârif",
        is_active: bool = True,
        **values: object,
    ) -> TalentProfile:
        user = self.user(UserRole.TALENT, first_name=first_name, is_active=is_active)
        return self._save(
            TalentProfile(
                user=user,
                zone=zone,
                hourly_rate=None if rate is None else Decimal(rate),
                talent_skills=[
                    TalentSkill(
                        skill=self.skill(skill),
                        level=SkillLevel.EXPERT,
                        work_mode=work_mode.value,
                    )
                ],
                time_slots=[
                    TimeSlot(day_of_week=day, start_time=time(start), end_time=time(end))
                    for day in range(7)
                    for start, end in hours
                ],
                **values,
            )
        )

    def mission(
        self,
        client: ClientProfile,
        talent: TalentProfile | None,
        *,
        status: MissionStatus = MissionStatus.PROPOSED,
        day: date = SATURDAY,
        hours: tuple[int, int] = (10, 14),
        mode: MissionMode = MissionMode.ONSITE,
        check_in: CheckIn | None = None,
        **values: object,
    ) -> Mission:
        start, end = hours
        return self._save(
            Mission(
                client_id=client.id,
                assigned_talent_id=talent.id if talent else None,
                title="Service du brunch",
                description="Service en salle pour le brunch.",
                work_mode=mode,
                mission_date=day,
                start_time=time(start),
                end_time=time(end),
                hourly_rate=Decimal(75),
                estimated_amount=Decimal(75 * (end - start)),
                status=status,
                required_skills=[MissionSkill(skill=self.skill())],
                check_in=check_in,
                **values,
            )
        )

    def _save[T](self, item: T) -> T:
        self.session.add(item)
        self.session.commit()
        return item


@pytest.fixture
def factory(session: Session) -> Factory:
    return Factory(session)


@pytest.fixture
def cafe(factory: Factory) -> ClientProfile:
    return factory.client()


def log_in(http: TestClient, user: User) -> None:
    response = http.post("/auth/login", json={"email": user.email, "password": PASSWORD})
    assert response.status_code == 200, response.text


@pytest.fixture
def api(anonymous: TestClient, cafe: ClientProfile) -> TestClient:
    """Client HTTP connecté avec le compte du Café Tilila."""
    log_in(anonymous, cafe.user)
    return anonymous
