from collections.abc import Callable
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.modules.admin import service
from app.modules.admin.models import Report
from app.modules.checkin.models import CheckIn
from app.modules.clients.models import ClientProfile
from app.modules.missions.models import Application, Mission
from app.modules.reviews.models import Review
from app.modules.talents.models import TalentProfile
from app.modules.users.models import User, VerificationBadge
from app.shared.enums import ApplicationStatus, MissionMode, MissionStatus, UserRole

MakeUser = Callable[..., User]
MakeMission = Callable[..., Mission]

# Samedi. La semaine en cours commence le lundi 21 décembre 2026.
NOW = datetime(2026, 12, 26, 12, tzinfo=UTC)
LONG_AGO = datetime(2026, 1, 5, tzinfo=UTC)


def local(year: int, month: int, day: int, hour: int = 0) -> datetime:
    """Heure du Maroc, convertie en UTC comme en base."""
    return datetime(year, month, day, hour, tzinfo=service.LOCAL_TIMEZONE).astimezone(UTC)


@pytest.fixture
def client_profile(db: Session, make_user: MakeUser) -> ClientProfile:
    profile = ClientProfile(user_id=make_user(UserRole.CLIENT).id)
    db.add(profile)
    db.commit()
    return profile


@pytest.fixture
def make_talent(db: Session, make_user: MakeUser) -> Callable[[], TalentProfile]:
    def _make_talent() -> TalentProfile:
        profile = TalentProfile(user_id=make_user(UserRole.TALENT).id)
        db.add(profile)
        db.commit()
        return profile

    return _make_talent


@pytest.fixture
def make_mission(db: Session, client_profile: ClientProfile) -> MakeMission:
    def _make_mission(
        status: MissionStatus = MissionStatus.COMPLETED,
        check_out: datetime | None = None,
        **fields: object,
    ) -> Mission:
        defaults = {"created_at": LONG_AGO, "updated_at": LONG_AGO}
        mission = Mission(
            client_id=client_profile.id,
            title="Service",
            description="Service du midi",
            work_mode=MissionMode.ONSITE,
            hourly_rate=Decimal("60"),
            estimated_amount=Decimal("240"),
            status=status,
            **(defaults | fields),
        )
        db.add(mission)
        db.flush()
        if check_out:
            db.add(
                CheckIn(
                    mission_id=mission.id,
                    check_in_at=check_out - timedelta(hours=4),
                    check_out_at=check_out,
                )
            )
        db.commit()
        return mission

    return _make_mission


def test_empty_database(admin_client: TestClient) -> None:
    response = admin_client.get("/admin/activity")

    assert response.status_code == 200
    body = response.json()
    weeks = body.pop("missions_by_week")
    assert body == {
        "missions_this_month": 0,
        "acceptance_rate": None,
        "active_users_this_week": 0,
        "pending_badges": 0,
        "pending_badge_types": [],
        "reported_accounts": 0,
    }
    assert [week["count"] for week in weeks] == [0] * 6
    starts = [date.fromisoformat(week["week_start"]) for week in weeks]
    assert all(start.weekday() == 0 for start in starts)
    assert {later - earlier for earlier, later in zip(starts, starts[1:], strict=False)} == {
        timedelta(weeks=1)
    }


def test_missions_are_grouped_by_local_week(db: Session, make_mission: MakeMission) -> None:
    second = timedelta(seconds=1)
    monday = local(2026, 12, 21)
    first_monday = local(2026, 11, 16)
    for check_out in (
        monday,
        monday - second,
        first_monday,
        first_monday - second,  # Trop ancienne pour le graphique.
    ):
        make_mission(check_out=check_out)

    weeks = service.get_activity(db, NOW).missions_by_week

    assert [(week.week_start.isoformat(), week.count) for week in weeks] == [
        ("2026-11-16", 1),
        ("2026-11-23", 0),
        ("2026-11-30", 0),
        ("2026-12-07", 0),
        ("2026-12-14", 1),
        ("2026-12-21", 1),
    ]


def test_missions_this_month_follow_local_month(db: Session, make_mission: MakeMission) -> None:
    make_mission(check_out=local(2026, 12, 1))
    make_mission(check_out=local(2026, 12, 1) - timedelta(seconds=1))

    assert service.get_activity(db, NOW).missions_this_month == 1
    # Le passage à l'année suivante ne pose pas de problème.
    assert service.get_activity(db, local(2027, 1, 1)).missions_this_month == 0


def test_only_completed_missions_are_counted(db: Session, make_mission: MakeMission) -> None:
    for status in MissionStatus:
        make_mission(status=status, check_out=local(2026, 12, 22, 10))

    activity = service.get_activity(db, NOW)

    assert activity.missions_this_month == 1
    assert activity.missions_by_week[-1].count == 1


def test_mission_without_check_out_uses_last_update(db: Session, make_mission: MakeMission) -> None:
    make_mission(updated_at=local(2026, 12, 15, 10))
    # Le pointage de sortie passe avant la dernière modification.
    make_mission(check_out=local(2026, 12, 8, 10), updated_at=local(2026, 12, 22, 10))

    counts = [week.count for week in service.get_activity(db, NOW).missions_by_week]

    assert counts == [0, 0, 0, 1, 1, 0]


def test_acceptance_rate_ignores_undecided_applications(
    db: Session, make_mission: MakeMission, make_talent: Callable[[], TalentProfile]
) -> None:
    mission = make_mission(status=MissionStatus.OPEN)
    for status in (
        ApplicationStatus.SELECTED,
        ApplicationStatus.SELECTED,
        ApplicationStatus.NOT_SELECTED,
        ApplicationStatus.SENT,
        ApplicationStatus.WITHDRAWN,
    ):
        db.add(
            Application(
                mission_id=mission.id,
                talent_id=make_talent().id,
                status=status,
                applied_at=LONG_AGO,
            )
        )
    db.commit()

    assert service.get_activity(db, NOW).acceptance_rate == 67


def test_each_kind_of_action_makes_a_user_active(
    db: Session,
    make_mission: MakeMission,
    make_talent: Callable[[], TalentProfile],
    client_profile: ClientProfile,
) -> None:
    this_week = local(2026, 12, 21)
    applicant, worker, reviewer, _idle = (make_talent() for _ in range(4))

    def active_users() -> int:
        return service.get_activity(db, NOW).active_users_this_week

    mission = make_mission(created_at=this_week - timedelta(seconds=1))
    assert active_users() == 0

    db.add(Application(mission_id=mission.id, talent_id=applicant.id, applied_at=this_week))
    db.commit()
    assert active_users() == 1

    make_mission(created_at=this_week)
    assert active_users() == 2

    make_mission(assigned_talent_id=worker.id, check_out=this_week + timedelta(hours=5))
    assert active_users() == 3

    db.add(
        Review(
            mission_id=mission.id,
            author_id=reviewer.user_id,
            target_id=client_profile.user_id,
            rating=5,
            created_at=this_week,
        )
    )
    db.commit()
    assert active_users() == 4


def test_active_user_is_counted_once(
    db: Session, make_mission: MakeMission, make_talent: Callable[[], TalentProfile]
) -> None:
    talent = make_talent()
    for _ in range(3):
        mission = make_mission(status=MissionStatus.OPEN)
        db.add(
            Application(mission_id=mission.id, talent_id=talent.id, applied_at=local(2026, 12, 22))
        )
    db.commit()

    assert service.get_activity(db, NOW).active_users_this_week == 1


def test_pending_work(db: Session, admin: User, make_user: MakeUser) -> None:
    first = make_user(UserRole.TALENT)
    suspended = make_user(UserRole.TALENT, is_active=False)
    handled = make_user(UserRole.TALENT)
    for user, badge_type, status in (
        (first, "Téléphone", "en_attente"),
        (first, "Étudiant", "valide"),
        (suspended, "Téléphone", "en_attente"),
        (handled, "E-mail", "en_attente"),
    ):
        db.add(VerificationBadge(user_id=user.id, badge_type=badge_type, status=status))
    # Deux signalements du même compte comptent pour un seul compte signalé.
    for user, status in (
        (first, "en_attente"),
        (first, "en_attente"),
        (suspended, "en_attente"),
        (handled, "traite"),
    ):
        db.add(Report(reporter_id=admin.id, reported_user_id=user.id, reason="Test", status=status))
    db.commit()

    activity = service.get_activity(db, NOW)

    assert activity.pending_badges == 3
    assert activity.pending_badge_types == ["E-mail", "Téléphone"]
    assert activity.reported_accounts == 2
