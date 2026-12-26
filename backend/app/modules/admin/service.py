import uuid
from dataclasses import asdict
from datetime import UTC, date, datetime, time, timedelta
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.modules.admin import email_templates, repository
from app.modules.admin.models import AdminPreferences, Report, ReportStatus, Zone
from app.modules.admin.schemas import (
    AccountOut,
    AccountParams,
    AccountStatus,
    AccountUpdate,
    ActivityOut,
    BadgeOut,
    BadgeParams,
    BadgeReview,
    BadgeStatus,
    EmailTemplateOut,
    Page,
    PersonOut,
    PreferencesOut,
    PreferencesUpdate,
    ProfileOut,
    ProfileUpdate,
    ReportClose,
    ReportOut,
    ReportParams,
    SearchParams,
    SkillCreate,
    SkillOut,
    SkillUpdate,
    WeekCount,
    ZoneCreate,
    ZoneOut,
    ZoneUpdate,
)
from app.modules.talents.models import Skill
from app.modules.users.models import User, VerificationBadge
from app.shared.enums import UserRole

SKILL_EXISTS = "Cette compétence existe déjà."
ZONE_EXISTS = "Cette zone existe déjà."

# Les semaines et les mois du tableau de bord commencent à minuit, heure du Maroc.
LOCAL_TIMEZONE = ZoneInfo("Africa/Casablanca")
ACTIVITY_WEEKS = 6
MAX_BADGE_TYPES = 5


def _conflict(message: str) -> HTTPException:
    return HTTPException(status.HTTP_409_CONFLICT, message)


def _flush_or_conflict(db: Session, message: str) -> None:
    # Deux requêtes simultanées peuvent passer la vérification du nom : la base tranche.
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise _conflict(message) from None


def _apply_changes(
    item: Skill | Zone | User | AdminPreferences, values: dict[str, object]
) -> set[str]:
    changed = {field for field, value in values.items() if getattr(item, field) != value}
    for field in changed:
        setattr(item, field, values[field])
    return changed


def list_skills(db: Session, params: SearchParams) -> Page[SkillOut]:
    items, total = repository.list_by_name(
        db, Skill, params.search, params.page_size, params.offset
    )
    return Page(
        items=[SkillOut.model_validate(item) for item in items],
        total=total,
        page=params.page,
        page_size=params.page_size,
    )


def _get_skill(db: Session, skill_id: uuid.UUID) -> Skill:
    skill = repository.get_for_update(db, Skill, skill_id)
    if skill is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Compétence introuvable.")
    return skill


def create_skill(db: Session, admin: User, data: SkillCreate) -> Skill:
    if repository.find_by_name(db, Skill, data.name):
        raise _conflict(SKILL_EXISTS)
    skill = Skill(**data.model_dump())
    db.add(skill)
    _flush_or_conflict(db, SKILL_EXISTS)
    repository.add_action_log(db, admin.id, "skill.create", "skill", skill.id)
    db.commit()
    return skill


def update_skill(db: Session, admin: User, skill_id: uuid.UUID, data: SkillUpdate) -> Skill:
    skill = _get_skill(db, skill_id)
    values = data.model_dump(exclude_unset=True)
    if "name" in values:
        existing = repository.find_by_name(db, Skill, values["name"])
        if existing and existing.id != skill.id:
            raise _conflict(SKILL_EXISTS)
    if _apply_changes(skill, values):
        _flush_or_conflict(db, SKILL_EXISTS)
        repository.add_action_log(db, admin.id, "skill.update", "skill", skill.id)
        db.commit()
    return skill


def delete_skill(db: Session, admin: User, skill_id: uuid.UUID) -> None:
    # Le verrou pris par _get_skill empêche une attribution entre le contrôle et la suppression.
    skill = _get_skill(db, skill_id)
    if repository.is_skill_used(db, skill.id):
        raise _conflict("Cette compétence est utilisée par un talent ou une mission.")
    db.delete(skill)
    repository.add_action_log(db, admin.id, "skill.delete", "skill", skill.id)
    db.commit()


def list_zones(db: Session, params: SearchParams) -> Page[ZoneOut]:
    items, total = repository.list_by_name(db, Zone, params.search, params.page_size, params.offset)
    return Page(
        items=[ZoneOut.model_validate(item) for item in items],
        total=total,
        page=params.page,
        page_size=params.page_size,
    )


def create_zone(db: Session, admin: User, data: ZoneCreate) -> Zone:
    existing = repository.find_by_name(db, Zone, data.name)
    if existing:
        raise _conflict(
            ZONE_EXISTS
            if existing.is_active
            else "Cette zone existe déjà mais elle est désactivée : réactivez-la."
        )
    zone = Zone(name=data.name)
    db.add(zone)
    _flush_or_conflict(db, ZONE_EXISTS)
    repository.add_action_log(db, admin.id, "zone.create", "zone", zone.id)
    db.commit()
    return zone


def update_zone(db: Session, admin: User, zone_id: uuid.UUID, data: ZoneUpdate) -> Zone:
    zone = repository.get_for_update(db, Zone, zone_id)
    if zone is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Zone introuvable.")
    values = data.model_dump(exclude_unset=True)
    if "name" in values:
        existing = repository.find_by_name(db, Zone, values["name"])
        if existing and existing.id != zone.id:
            raise _conflict(ZONE_EXISTS)
    changed = _apply_changes(zone, values)
    if changed:
        _flush_or_conflict(db, ZONE_EXISTS)
        if "name" in changed:
            repository.add_action_log(db, admin.id, "zone.update", "zone", zone.id)
        if "is_active" in changed:
            action = "zone.activate" if zone.is_active else "zone.deactivate"
            repository.add_action_log(db, admin.id, action, "zone", zone.id)
        db.commit()
    return zone


def _display_name(user: User) -> str:
    company = user.client_profile.company_name if user.client_profile else None
    return company or f"{user.first_name} {user.last_name}"


def _account_out(user: User, is_reported: bool) -> AccountOut:
    if not user.is_active:
        account_status = AccountStatus.SUSPENDED
    else:
        account_status = AccountStatus.REPORTED if is_reported else AccountStatus.ACTIVE
    return AccountOut(
        id=user.id,
        name=_display_name(user),
        role=user.role,
        created_at=user.created_at,
        status=account_status,
    )


def list_accounts(db: Session, params: AccountParams) -> Page[AccountOut]:
    rows, total = repository.list_accounts(db, params)
    return Page(
        items=[_account_out(user, is_reported) for user, is_reported in rows],
        total=total,
        page=params.page,
        page_size=params.page_size,
    )


def update_account(db: Session, admin: User, user_id: uuid.UUID, data: AccountUpdate) -> AccountOut:
    user = repository.get_for_update(db, User, user_id)
    if user is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Compte introuvable.")
    if user.id == admin.id:
        raise _conflict("Vous ne pouvez pas modifier le statut de votre propre compte.")
    if user.role == UserRole.ADMIN:
        raise _conflict("Le statut d'un autre administrateur ne peut pas être modifié.")
    if _apply_changes(user, data.model_dump()):
        action = "user.reactivate" if user.is_active else "user.suspend"
        repository.add_action_log(db, admin.id, action, "user", user.id)
        db.commit()
    return _account_out(user, repository.has_pending_report(db, user.id))


def _person_out(user: User) -> PersonOut:
    return PersonOut(id=user.id, name=_display_name(user))


def _report_out(report: Report) -> ReportOut:
    return ReportOut(
        id=report.id,
        reporter=_person_out(report.reporter),
        reported_user=_person_out(report.reported_user),
        reason=report.reason,
        status=report.status,
        admin_note=report.admin_note,
        handled_by=_person_out(report.handler) if report.handler else None,
        created_at=report.created_at,
        resolved_at=report.resolved_at,
    )


def list_reports(db: Session, params: ReportParams) -> Page[ReportOut]:
    reports, total = repository.list_reports(db, params)
    return Page(
        items=[_report_out(report) for report in reports],
        total=total,
        page=params.page,
        page_size=params.page_size,
    )


def close_report(db: Session, admin: User, report_id: uuid.UUID, data: ReportClose) -> ReportOut:
    # Le verrou empêche deux admins de clore le même signalement en même temps.
    report = repository.get_for_update(db, Report, report_id)
    if report is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Signalement introuvable.")
    if report.reported_user_id == admin.id:
        raise _conflict("Vous ne pouvez pas traiter un signalement qui vous vise.")
    if report.status != ReportStatus.PENDING.value:
        raise _conflict("Ce signalement est déjà clos.")
    report.status = data.status.value
    report.admin_note = data.admin_note
    report.handler = admin
    report.resolved_at = datetime.now(UTC)
    action = "report.resolve" if data.status == ReportStatus.RESOLVED else "report.reject"
    repository.add_action_log(db, admin.id, action, "report", report.id)
    db.commit()
    return _report_out(report)


def _is_safe_link(url: str) -> bool:
    # Le lien vient de l'utilisateur : « javascript: », « data: », etc. sont refusés.
    try:
        parts = urlsplit(url)
    except ValueError:
        return False
    return parts.scheme in ("http", "https") and bool(parts.netloc)


def _badge_out(badge: VerificationBadge) -> BadgeOut:
    is_safe = bool(badge.proof_url) and _is_safe_link(badge.proof_url)
    return BadgeOut(
        id=badge.id,
        user=_person_out(badge.user),
        badge_type=badge.badge_type,
        proof_url=badge.proof_url if is_safe else None,
        proof_blocked=bool(badge.proof_url) and not is_safe,
        status=badge.status,
        requested_at=badge.requested_at,
        reviewed_by=_person_out(badge.reviewer) if badge.reviewer else None,
        reviewed_at=badge.reviewed_at,
    )


def list_badges(db: Session, params: BadgeParams) -> Page[BadgeOut]:
    badges, total = repository.list_badges(db, params)
    return Page(
        items=[_badge_out(badge) for badge in badges],
        total=total,
        page=params.page,
        page_size=params.page_size,
    )


def review_badge(db: Session, admin: User, badge_id: uuid.UUID, data: BadgeReview) -> BadgeOut:
    # Le verrou empêche deux admins de décider en même temps.
    badge = repository.get_for_update(db, VerificationBadge, badge_id)
    if badge is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Demande de badge introuvable.")
    if badge.user_id == admin.id:
        raise _conflict("Vous ne pouvez pas décider de votre propre demande de badge.")
    if badge.status != BadgeStatus.PENDING.value:
        raise _conflict("Cette demande de badge a déjà été traitée.")
    # email_verified_at et phone_verified_at ne changent pas : c'est le rôle du module auth.
    badge.status = data.status.value
    badge.reviewer = admin
    badge.reviewed_at = datetime.now(UTC)
    action = "badge.approve" if data.status == BadgeStatus.APPROVED else "badge.reject"
    repository.add_action_log(db, admin.id, action, "badge", badge.id)
    db.commit()
    return _badge_out(badge)


def _local_midnight(day: date) -> datetime:
    return datetime.combine(day, time.min, LOCAL_TIMEZONE).astimezone(UTC)


def get_activity(db: Session, now: datetime) -> ActivityOut:
    today = now.astimezone(LOCAL_TIMEZONE).date()
    month_start = today.replace(day=1)
    next_month = (month_start + timedelta(days=31)).replace(day=1)
    current_week = today - timedelta(days=today.weekday())
    weeks = [current_week - timedelta(weeks=n) for n in reversed(range(ACTIVITY_WEEKS))]

    days = [(month_start, next_month), *((week, week + timedelta(weeks=1)) for week in weeks)]
    missions_this_month, *missions_by_week = repository.count_completed_missions(
        db, [(_local_midnight(start), _local_midnight(end)) for start, end in days]
    )
    selected, not_selected = repository.count_application_decisions(db)
    decided = selected + not_selected
    return ActivityOut(
        missions_this_month=missions_this_month,
        acceptance_rate=round(100 * selected / decided) if decided else None,
        active_users_this_week=repository.count_active_users(db, _local_midnight(current_week)),
        missions_by_week=[
            WeekCount(week_start=week, count=count)
            for week, count in zip(weeks, missions_by_week, strict=True)
        ],
        pending_badges=repository.count_pending_badges(db),
        pending_badge_types=repository.list_pending_badge_types(db, MAX_BADGE_TYPES),
        reported_accounts=repository.count_reported_accounts(db),
    )


def list_email_templates() -> list[EmailTemplateOut]:
    previews = (email_templates.preview(item) for item in email_templates.EMAIL_TEMPLATES)
    return [
        EmailTemplateOut(sender=email_templates.APP_NAME, **asdict(preview)) for preview in previews
    ]


def _new_preferences(admin: User) -> AdminPreferences:
    return AdminPreferences(user_id=admin.id, notify_badges=True, notify_reports=True)


def get_profile(db: Session, admin: User) -> ProfileOut:
    preferences = db.get(AdminPreferences, admin.id) or _new_preferences(admin)
    return ProfileOut(
        first_name=admin.first_name,
        last_name=admin.last_name,
        email=admin.email,
        preferences=PreferencesOut.model_validate(preferences),
    )


def update_profile(db: Session, admin: User, data: ProfileUpdate) -> ProfileOut:
    if _apply_changes(admin, data.model_dump(exclude_unset=True)):
        repository.add_action_log(db, admin.id, "profile.update", "user", admin.id)
        db.commit()
    return get_profile(db, admin)


def update_preferences(db: Session, admin: User, data: PreferencesUpdate) -> ProfileOut:
    # Le verrou sur le compte évite de créer deux fois la ligne avec deux clics rapides.
    repository.get_for_update(db, User, admin.id)
    preferences = db.get(AdminPreferences, admin.id)
    if preferences is None:
        preferences = _new_preferences(admin)
        db.add(preferences)
    if _apply_changes(preferences, data.model_dump(exclude_unset=True)):
        repository.add_action_log(db, admin.id, "preferences.update", "user", admin.id)
        db.commit()
    return get_profile(db, admin)
