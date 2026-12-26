import uuid
from collections.abc import Sequence
from datetime import datetime

from sqlalchemy import ColumnElement, Select, exists, func, or_, select, union
from sqlalchemy.orm import Session, joinedload

from app.modules.admin.models import AdminActionLog, Report, ReportStatus, Zone
from app.modules.admin.schemas import (
    AccountParams,
    AccountStatus,
    BadgeParams,
    BadgeStatus,
    ReportParams,
)
from app.modules.checkin.models import CheckIn
from app.modules.clients.models import ClientProfile
from app.modules.missions.models import Application, Mission, MissionSkill
from app.modules.reviews.models import Review
from app.modules.talents.models import Skill, TalentProfile, TalentSkill
from app.modules.users.models import User, VerificationBadge
from app.shared.enums import ApplicationStatus, MissionStatus, UserRole


def _count(db: Session, query: Select) -> int:
    return db.scalar(select(func.count()).select_from(query.subquery())) or 0


def list_by_name[T: (Skill, Zone)](
    db: Session, model: type[T], search: str, limit: int, offset: int
) -> tuple[list[T], int]:
    query = select(model)
    if search:
        query = query.where(model.name.icontains(search, autoescape=True))
    total = _count(db, query)
    items = db.scalars(
        query.order_by(func.lower(model.name), model.id).limit(limit).offset(offset)
    ).all()
    return list(items), total


def find_by_name[T: (Skill, Zone)](db: Session, model: type[T], name: str) -> T | None:
    return db.scalar(select(model).where(func.lower(model.name) == func.lower(name)).limit(1))


def get_for_update[T: (Skill, Zone, User, Report, VerificationBadge)](
    db: Session, model: type[T], item_id: uuid.UUID
) -> T | None:
    return db.get(model, item_id, with_for_update=True)


def is_skill_used(db: Session, skill_id: uuid.UUID) -> bool:
    used_by_talent = exists().where(TalentSkill.skill_id == skill_id)
    used_by_mission = exists().where(MissionSkill.skill_id == skill_id)
    return bool(db.scalar(select(used_by_talent | used_by_mission)))


def _has_pending_report() -> ColumnElement[bool]:
    return exists().where(
        Report.reported_user_id == User.id, Report.status == ReportStatus.PENDING.value
    )


def list_accounts(db: Session, params: AccountParams) -> tuple[list[tuple[User, bool]], int]:
    """Comptes de la page, chacun avec « a un signalement en attente »."""
    reported = _has_pending_report()
    query = select(User, reported).outerjoin(ClientProfile, ClientProfile.user_id == User.id)
    if params.search:
        full_name = User.first_name + " " + User.last_name
        columns = (full_name, User.email, ClientProfile.company_name)
        query = query.where(
            or_(*(column.icontains(params.search, autoescape=True) for column in columns))
        )
    if params.role:
        query = query.where(User.role == params.role)
    if params.status == AccountStatus.SUSPENDED:
        query = query.where(User.is_active.is_(False))
    elif params.status:
        is_reported = params.status == AccountStatus.REPORTED
        query = query.where(User.is_active.is_(True), reported if is_reported else ~reported)

    total = _count(db, query)
    rows = db.execute(
        query.options(joinedload(User.client_profile))
        .order_by(User.created_at.desc(), User.id)
        .limit(params.page_size)
        .offset(params.offset)
    )
    return [(user, is_reported) for user, is_reported in rows], total


def has_pending_report(db: Session, user_id: uuid.UUID) -> bool:
    return bool(db.scalar(select(_has_pending_report()).where(User.id == user_id)))


def list_reports(db: Session, params: ReportParams) -> tuple[list[Report], int]:
    query = select(Report)
    if params.status:
        query = query.where(Report.status == params.status.value)
    total = _count(db, query)
    people = (Report.reporter, Report.reported_user, Report.handler)
    reports = db.scalars(
        query.options(*(joinedload(person).joinedload(User.client_profile) for person in people))
        .order_by(Report.created_at, Report.id)
        .limit(params.page_size)
        .offset(params.offset)
    )
    return list(reports), total


def list_badges(db: Session, params: BadgeParams) -> tuple[list[VerificationBadge], int]:
    query = select(VerificationBadge)
    if params.status:
        query = query.where(VerificationBadge.status == params.status.value)
    total = _count(db, query)
    people = (VerificationBadge.user, VerificationBadge.reviewer)
    badges = db.scalars(
        query.options(*(joinedload(person).joinedload(User.client_profile) for person in people))
        .order_by(VerificationBadge.requested_at, VerificationBadge.id)
        .limit(params.page_size)
        .offset(params.offset)
    )
    return list(badges), total


def count_completed_missions(
    db: Session, periods: Sequence[tuple[datetime, datetime]]
) -> list[int]:
    """Missions terminées dans chaque période [début, fin[, en UTC."""
    # TODO : utiliser une vraie date de fin quand le module missions l'enregistrera.
    completed_at = func.coalesce(CheckIn.check_out_at, Mission.updated_at)
    counts = (
        func.count().filter(completed_at >= start, completed_at < end) for start, end in periods
    )
    query = (
        select(*counts)
        .select_from(Mission)
        .outerjoin(CheckIn, CheckIn.mission_id == Mission.id)
        .where(Mission.status == MissionStatus.COMPLETED)
    )
    return list(db.execute(query).one())


def count_application_decisions(db: Session) -> tuple[int, int]:
    """Nombre de candidatures retenues et non retenues."""
    statuses = (ApplicationStatus.SELECTED, ApplicationStatus.NOT_SELECTED)
    counts = (func.count().filter(Application.status == status) for status in statuses)
    selected, not_selected = db.execute(select(*counts).select_from(Application)).one()
    return selected, not_selected


def count_active_users(db: Session, since: datetime) -> int:
    """Talents et clients ayant postulé, publié une mission, pointé ou laissé un avis."""
    # TODO : utiliser la date de dernière connexion quand le module auth l'enregistrera.
    applied = (
        select(TalentProfile.user_id)
        .join(Application, Application.talent_id == TalentProfile.id)
        .where(Application.applied_at >= since)
    )
    published = (
        select(ClientProfile.user_id)
        .join(Mission, Mission.client_id == ClientProfile.id)
        .where(Mission.created_at >= since)
    )
    checked_in = (
        select(TalentProfile.user_id)
        .join(Mission, Mission.assigned_talent_id == TalentProfile.id)
        .join(CheckIn, CheckIn.mission_id == Mission.id)
        .where(or_(CheckIn.check_in_at >= since, CheckIn.check_out_at >= since))
    )
    reviewed = select(Review.author_id).where(Review.created_at >= since)
    query = select(func.count(User.id)).where(
        User.id.in_(union(applied, published, checked_in, reviewed)),
        User.role.in_((UserRole.TALENT, UserRole.CLIENT)),
    )
    return db.scalar(query) or 0


def count_pending_badges(db: Session) -> int:
    query = select(func.count(VerificationBadge.id)).where(
        VerificationBadge.status == BadgeStatus.PENDING.value
    )
    return db.scalar(query) or 0


def list_pending_badge_types(db: Session, limit: int) -> list[str]:
    query = (
        select(VerificationBadge.badge_type)
        .where(VerificationBadge.status == BadgeStatus.PENDING.value)
        .distinct()
        .order_by(VerificationBadge.badge_type)
        .limit(limit)
    )
    return list(db.scalars(query))


def count_reported_accounts(db: Session) -> int:
    query = select(func.count(Report.reported_user_id.distinct())).where(
        Report.status == ReportStatus.PENDING.value
    )
    return db.scalar(query) or 0


def add_action_log(
    db: Session, admin_id: uuid.UUID, action: str, target_type: str, target_id: uuid.UUID
) -> None:
    db.add(
        AdminActionLog(
            admin_id=admin_id, action=action, target_type=target_type, target_id=target_id
        )
    )
