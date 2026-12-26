"""Données de démonstration pour le développement local.

Usage : python -m app.seed
Relancer la commande recrée les comptes de démonstration à la date du jour.
Seuls les comptes en @waggle.test sont supprimés.
"""

from datetime import date, datetime, time, timedelta
from decimal import Decimal
from typing import NamedTuple
from zoneinfo import ZoneInfo

from sqlalchemy import delete, or_, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models import (
    CheckIn,
    ClientProfile,
    Favorite,
    Mission,
    MissionSkill,
    Review,
    Skill,
    TalentProfile,
    TalentSkill,
    TimeSlot,
    User,
    VerificationBadge,
)
from app.modules.checkin.rules import new_check_in
from app.modules.missions.rules import ends_at, estimate_amount, starts_at
from app.modules.talents.service import refresh_reliability
from app.shared.enums import (
    BadgeStatus,
    CancellationKind,
    MissionMode,
    MissionStatus,
    SkillLevel,
    TalentWorkMode,
    UserRole,
)
from app.shared.time import utc_now

DEMO_DOMAIN = "waggle.test"
DEMO_PASSWORD = "waggle-demo-2026"
CLIENT_EMAIL = f"cafe.tilila@{DEMO_DOMAIN}"

SKILLS = {
    "Service en salle": "Restauration",
    "Barista": "Restauration",
    "Caisse": "Commerce",
    "Accueil": "Événementiel",
    "Traduction": "Langues",
    "Design graphique": "Création",
    "Soutien scolaire": "Enseignement",
}


class DemoTalent(NamedTuple):
    first_name: str
    last_name: str
    status: str
    zone: str
    rate: int
    hours: tuple[int, int]
    skills: dict[str, tuple[SkillLevel, TalentWorkMode]]
    ratings: tuple[int, ...]
    is_student: bool
    bio: str


ONSITE, REMOTE, BOTH = TalentWorkMode.ONSITE, TalentWorkMode.REMOTE, TalentWorkMode.BOTH
BEGINNER, INTERMEDIATE, EXPERT = SkillLevel.BEGINNER, SkillLevel.INTERMEDIATE, SkillLevel.EXPERT

TALENTS = (
    DemoTalent(
        "Yassine",
        "Amrani",
        "Étudiant",
        "Maârif",
        75,
        (9, 20),
        {
            "Service en salle": (EXPERT, ONSITE),
            "Caisse": (INTERMEDIATE, ONSITE),
            "Design graphique": (BEGINNER, REMOTE),
        },
        (5, 5, 5, 4, 5),
        True,
        "Étudiant en école de commerce, trois ans de service en café et en brasserie. "
        "À l’aise avec les heures de pointe.",
    ),
    DemoTalent(
        "Lina",
        "Cherkaoui",
        "Étudiante",
        "Anfa",
        70,
        (8, 14),
        {"Service en salle": (INTERMEDIATE, ONSITE), "Barista": (EXPERT, ONSITE)},
        (5, 4, 5, 5),
        True,
        "Barista passionnée, disponible surtout le matin.",
    ),
    DemoTalent(
        "Omar",
        "Tazi",
        "Salarié",
        "Gauthier",
        80,
        (8, 22),
        {"Service en salle": (EXPERT, ONSITE), "Accueil": (INTERMEDIATE, ONSITE)},
        (5, 4, 5),
        False,
        "Dix ans d’expérience en salle et en accueil d’événements.",
    ),
    DemoTalent(
        "Sara",
        "Idrissi",
        "Étudiante",
        "Maârif",
        65,
        (9, 17),
        {"Service en salle": (BEGINNER, ONSITE), "Accueil": (INTERMEDIATE, ONSITE)},
        (5, 4),
        False,
        "Souriante et organisée, je débute en salle et j’apprends vite.",
    ),
    DemoTalent(
        "Nadia",
        "El Fassi",
        "Retraitée active",
        "Gauthier",
        85,
        (8, 18),
        {"Service en salle": (INTERMEDIATE, ONSITE), "Soutien scolaire": (EXPERT, BOTH)},
        (5, 5, 4, 5),
        False,
        "Ancienne professeure de mathématiques, toujours active.",
    ),
    DemoTalent(
        "Adil",
        "Moussaoui",
        "Salarié",
        "Sidi Maârouf",
        95,
        (9, 22),
        {"Service en salle": (INTERMEDIATE, ONSITE), "Caisse": (EXPERT, ONSITE)},
        (4, 4, 3),
        False,
        "Disponible en soirée et le week-end pour vos événements.",
    ),
    DemoTalent(
        "Inès",
        "Belkadi",
        "Indépendante",
        "Anfa",
        140,
        (8, 20),
        {"Traduction": (EXPERT, REMOTE), "Design graphique": (INTERMEDIATE, REMOTE)},
        (5, 5, 5),
        False,
        "Traductrice français, arabe et anglais pour la restauration et le tourisme.",
    ),
)


def main() -> None:
    if get_settings().is_production:
        raise SystemExit("Les données de démonstration sont interdites en production.")
    with SessionLocal() as session:
        qr_token = seed(session)
    print(f"Compte client : {CLIENT_EMAIL} / {DEMO_PASSWORD}")
    print(f"Code du QR de la mission du jour « Service en salle du jour » : {qr_token}")


def seed(session: Session) -> str:
    """Crée les données et renvoie le code du QR de la mission acceptée du jour."""
    _delete_demo_data(session)
    skills = _get_or_create_skills(session)
    password_hash = hash_password(DEMO_PASSWORD)
    cafe = _add_client(session, password_hash, "Salma", "Bennis", "Café Tilila", "cafe.tilila")
    shop = _add_client(session, password_hash, "Karim", "Alaoui", "Boutique Nejma", "nejma")
    talents = {
        demo.first_name: _add_talent(session, password_hash, demo, skills) for demo in TALENTS
    }
    session.flush()

    today = datetime.now(ZoneInfo(get_settings().timezone))
    for demo in TALENTS:
        _add_history(session, shop, talents[demo.first_name], demo, skills, today.date())
    qr_token = _add_cafe_missions(session, cafe, talents, skills, today)

    session.add_all(
        Favorite(client_id=cafe.id, talent_id=talents[name].id) for name in ("Lina", "Omar")
    )
    for talent in talents.values():
        refresh_reliability(session, talent)
    session.commit()
    return qr_token


def _delete_demo_data(session: Session) -> None:
    users = select(User.id).where(User.email.like(f"%@{DEMO_DOMAIN}"))
    clients = select(ClientProfile.id).where(ClientProfile.user_id.in_(users))
    talents = select(TalentProfile.id).where(TalentProfile.user_id.in_(users))
    session.execute(
        delete(Mission)
        .where(or_(Mission.client_id.in_(clients), Mission.assigned_talent_id.in_(talents)))
        .execution_options(synchronize_session=False)
    )
    session.execute(
        delete(User)
        .where(User.email.like(f"%@{DEMO_DOMAIN}"))
        .execution_options(synchronize_session=False)
    )


def _get_or_create_skills(session: Session) -> dict[str, Skill]:
    skills = {skill.name: skill for skill in session.scalars(select(Skill))}
    for name, category in SKILLS.items():
        if name not in skills:
            skills[name] = Skill(name=name, category=category)
            session.add(skills[name])
    return skills


def _add_client(
    session: Session, password_hash: str, first_name: str, last_name: str, company: str, slug: str
) -> ClientProfile:
    user = User(
        first_name=first_name,
        last_name=last_name,
        email=f"{slug}@{DEMO_DOMAIN}",
        password_hash=password_hash,
        role=UserRole.CLIENT,
        email_verified_at=utc_now(),
    )
    client = ClientProfile(user=user, company_name=company, sector="Restauration", zone="Gauthier")
    session.add(client)
    return client


def _add_talent(
    session: Session, password_hash: str, demo: DemoTalent, skills: dict[str, Skill]
) -> TalentProfile:
    user = User(
        first_name=demo.first_name,
        last_name=demo.last_name,
        email=f"{demo.first_name.lower()}@{DEMO_DOMAIN}",
        password_hash=password_hash,
        role=UserRole.TALENT,
        email_verified_at=utc_now(),
        phone_verified_at=utc_now() if len(demo.ratings) > 2 else None,
    )
    start, end = demo.hours
    talent = TalentProfile(
        user=user,
        status_label=demo.status,
        bio=demo.bio,
        zone=demo.zone,
        hourly_rate=Decimal(demo.rate),
        weekly_hour_limit=Decimal(20),
        flash_active=True,
        talent_skills=[
            TalentSkill(skill=skills[name], level=level, work_mode=mode.value)
            for name, (level, mode) in demo.skills.items()
        ],
        time_slots=[
            TimeSlot(day_of_week=day, start_time=time(start), end_time=time(end))
            for day in range(7)
        ],
    )
    session.add(talent)
    if demo.is_student:
        session.add(
            VerificationBadge(user=user, badge_type="etudiant", status=BadgeStatus.APPROVED.value)
        )
    return talent


def _new_mission(
    client: ClientProfile,
    talent: TalentProfile,
    skill: Skill,
    title: str,
    day: date,
    hours: tuple[time, time],
    status: MissionStatus,
    *,
    mode: MissionMode = MissionMode.ONSITE,
    location: str = "12, rue des Orangers, Gauthier",
) -> Mission:
    start, end = hours
    return Mission(
        client=client,
        assigned_talent=talent,
        title=title,
        description=f"{title} : merci d’arriver dix minutes avant le début.",
        work_mode=mode,
        location_or_link=location,
        zone=client.zone,
        mission_date=day,
        start_time=start,
        end_time=end,
        hourly_rate=talent.hourly_rate,
        estimated_amount=estimate_amount(start, end, talent.hourly_rate),
        status=status,
        required_skills=[MissionSkill(skill=skill)],
    )


def _complete(mission: Mission) -> Mission:
    mission.check_in = CheckIn(check_in_at=starts_at(mission), check_out_at=ends_at(mission))
    return mission


def _add_history(
    session: Session,
    client: ClientProfile,
    talent: TalentProfile,
    demo: DemoTalent,
    skills: dict[str, Skill],
    today: date,
) -> None:
    skill = skills[next(iter(demo.skills))]
    for weeks_ago, rating in enumerate(demo.ratings, start=2):
        mission = _complete(
            _new_mission(
                client,
                talent,
                skill,
                f"Renfort {skill.name.lower()}",
                today - timedelta(weeks=weeks_ago),
                (time(9), time(13)),
                MissionStatus.COMPLETED,
            )
        )
        session.add(mission)
        session.add(
            Review(
                mission=mission,
                author=client.user,
                target=talent.user,
                rating=rating,
                comment="Ponctuel et efficace." if rating == 5 else "Bon travail.",
                created_at=ends_at(mission),
            )
        )


def _add_cafe_missions(
    session: Session,
    cafe: ClientProfile,
    talents: dict[str, TalentProfile],
    skills: dict[str, Skill],
    now: datetime,
) -> str:
    today = now.date()
    service = skills["Service en salle"]
    # Toujours ouverte au pointage au moment où la commande est lancée.
    current_hours = (time(now.hour), time(now.hour + 4) if now.hour < 20 else time(23, 59))

    def days(count: int) -> date:
        return today + timedelta(days=count)

    current = _new_mission(
        cafe,
        talents["Yassine"],
        service,
        "Service en salle du jour",
        today,
        current_hours,
        MissionStatus.ASSIGNED,
    )
    current.check_in = new_check_in()
    upcoming = _new_mission(
        cafe,
        talents["Omar"],
        service,
        "Service du soir",
        days(2),
        (time(14), time(19)),
        MissionStatus.ASSIGNED,
    )
    upcoming.check_in = new_check_in()
    remote = _new_mission(
        cafe,
        talents["Inès"],
        skills["Traduction"],
        "Traduction de la carte",
        today,
        current_hours,
        MissionStatus.IN_PROGRESS,
        mode=MissionMode.REMOTE,
        location="https://meet.waggle.test/carte",
    )
    remote.check_in = CheckIn(check_in_at=starts_at(remote))
    cancelled = _new_mission(
        cafe,
        talents["Omar"],
        service,
        "Renfort du dimanche",
        days(-11),
        (time(10), time(15)),
        MissionStatus.CANCELLED,
    )
    cancelled.cancelled_at = starts_at(cancelled) - timedelta(days=2)
    cancelled.cancellation_kind = CancellationKind.CLIENT.value
    session.add_all(
        [
            _new_mission(
                cafe,
                talents["Lina"],
                service,
                "Petit-déjeuner de groupe",
                days(4),
                (time(8), time(12)),
                MissionStatus.PROPOSED,
            ),
            upcoming,
            current,
            remote,
            _complete(
                _new_mission(
                    cafe,
                    talents["Omar"],
                    service,
                    "Brunch du samedi",
                    days(-5),
                    (time(9), time(14)),
                    MissionStatus.COMPLETED,
                )
            ),
            cancelled,
            _new_mission(
                cafe,
                talents["Adil"],
                service,
                "Soirée concert",
                days(-12),
                (time(18), time(22)),
                MissionStatus.REFUSED,
            ),
        ]
    )
    return current.check_in.qr_token


if __name__ == "__main__":
    main()
