import uuid

from sqlalchemy import ColumnElement, Select, exists, func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.modules.admin.models import AdminActionLog, Report, ReportStatus, Zone
from app.modules.admin.schemas import AccountParams, AccountStatus, BadgeParams, ReportParams
from app.modules.clients.models import ClientProfile
from app.modules.missions.models import MissionSkill
from app.modules.talents.models import Skill, TalentSkill
from app.modules.users.models import User, VerificationBadge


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


def add_action_log(
    db: Session, admin_id: uuid.UUID, action: str, target_type: str, target_id: uuid.UUID
) -> None:
    db.add(
        AdminActionLog(
            admin_id=admin_id, action=action, target_type=target_type, target_id=target_id
        )
    )
