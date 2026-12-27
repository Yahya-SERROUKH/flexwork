import uuid
from datetime import UTC, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.core.database import get_db
from app.modules.admin.models import Report
from app.modules.auth.dependencies import require_roles
from app.modules.clients.models import ClientProfile
from app.modules.missions.models import Application, Mission, MissionSkill
from app.modules.notifications.models import Notification
from app.modules.talents.models import Skill, TalentProfile, TalentSkill
from app.modules.users.models import User, VerificationBadge
from app.shared.enums import ApplicationStatus, MissionStatus, UserRole
from app.shared.time import utc_now

router = APIRouter(prefix="/admin", tags=["admin"])
admin_only = require_roles(UserRole.ADMIN)


class BadgeDecision(BaseModel):
    approved: bool
    note: str | None = Field(default=None, max_length=1000)


class AccountState(BaseModel):
    active: bool


class ReportDecision(BaseModel):
    note: str | None = Field(default=None, max_length=2000)


class SkillCreate(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    category: str = Field(min_length=2, max_length=100)
    description: str | None = Field(default=None, max_length=2000)


@router.get("/overview")
def overview(_: User = Depends(admin_only), db: Session = Depends(get_db)):
    now = utc_now()
    start = now - timedelta(weeks=8)
    missions = list(
        db.execute(
            select(Mission.created_at, Mission.status).where(Mission.created_at >= start)
        ).all()
    )
    current_monday = now.date() - timedelta(days=now.weekday())
    week_starts = [current_monday - timedelta(weeks=offset) for offset in range(7, -1, -1)]
    weeks = [{"week": week_start.strftime("%d/%m"), "count": 0} for week_start in week_starts]
    for created_at, _ in missions:
        day = created_at.astimezone(UTC).date()
        monday = day - timedelta(days=day.weekday())
        for index, week_start in enumerate(week_starts):
            if week_start == monday:
                weeks[index]["count"] += 1
                break
    total_users = db.scalar(select(func.count()).select_from(User)) or 0
    talents = (
        db.scalar(select(func.count()).select_from(User).where(User.role == UserRole.TALENT)) or 0
    )
    clients = (
        db.scalar(select(func.count()).select_from(User).where(User.role == UserRole.CLIENT)) or 0
    )
    completed = sum(status == MissionStatus.COMPLETED for _, status in missions)
    canceled = sum(status == MissionStatus.CANCELLED for _, status in missions)
    total_apps = db.scalar(select(func.count()).select_from(Application)) or 0
    selected_apps = (
        db.scalar(
            select(func.count())
            .select_from(Application)
            .where(Application.status == ApplicationStatus.SELECTED)
        )
        or 0
    )
    badge_queue = (
        db.scalar(
            select(func.count())
            .select_from(VerificationBadge)
            .where(VerificationBadge.status == "en_attente")
        )
        or 0
    )
    report_queue = (
        db.scalar(select(func.count()).select_from(Report).where(Report.status == "en_attente"))
        or 0
    )
    skill_rows = db.execute(
        select(Skill.name, func.count(MissionSkill.mission_id))
        .join(MissionSkill, MissionSkill.skill_id == Skill.id)
        .group_by(Skill.id)
        .order_by(func.count(MissionSkill.mission_id).desc())
        .limit(6)
    ).all()
    return {
        "total_users": total_users,
        "talents": talents,
        "clients": clients,
        "missions_total": db.scalar(select(func.count()).select_from(Mission)) or 0,
        "missions_completed": completed,
        "cancellation_rate": round(canceled * 100 / len(missions)) if missions else 0,
        "acceptance_rate": round(selected_apps * 100 / total_apps) if total_apps else 0,
        "weeks": weeks,
        "top_skills": [{"name": name, "count": count} for name, count in skill_rows],
        "badge_queue": badge_queue,
        "report_queue": report_queue,
    }


@router.get("/badges")
def list_badges(_: User = Depends(admin_only), db: Session = Depends(get_db)):
    rows = db.scalars(
        select(VerificationBadge)
        .where(VerificationBadge.status == "en_attente")
        .options(selectinload(VerificationBadge.user))
        .order_by(VerificationBadge.requested_at)
    )
    return [
        {
            "id": row.id,
            "user_id": row.user_id,
            "name": f"{row.user.first_name} {row.user.last_name}",
            "role": row.user.role.value,
            "email": row.user.email,
            "type": row.badge_type,
            "proof_url": row.proof_url,
            "requested_at": row.requested_at,
        }
        for row in rows
    ]


@router.post("/badges/{badge_id}/decision")
def decide_badge(
    badge_id: uuid.UUID,
    payload: BadgeDecision,
    admin: User = Depends(admin_only),
    db: Session = Depends(get_db),
):
    badge = db.scalar(
        select(VerificationBadge).where(VerificationBadge.id == badge_id).with_for_update()
    )
    if badge is None or badge.status != "en_attente":
        raise HTTPException(404, "Demande de badge introuvable ou déjà traitée.")
    badge.status = "valide" if payload.approved else "refuse"
    badge.reviewed_by_id = admin.id
    badge.reviewed_at = utc_now()
    db.commit()
    return {"id": str(badge.id), "status": badge.status, "note": payload.note}


@router.get("/accounts")
def list_accounts(
    q: str | None = Query(default=None, max_length=120),
    state: str = "tous",
    _: User = Depends(admin_only),
    db: Session = Depends(get_db),
):
    query = (
        select(User)
        .options(selectinload(User.reports_received))
        .order_by(User.created_at.desc())
        .limit(300)
    )
    if q:
        query = query.where(
            (User.first_name.ilike(f"%{q}%"))
            | (User.last_name.ilike(f"%{q}%"))
            | (User.email.ilike(f"%{q}%"))
        )
    if state == "actifs":
        query = query.where(User.is_active)
    elif state == "suspendus":
        query = query.where(~User.is_active)
    elif state == "signales":
        query = query.where(User.reports_received.any(Report.status == "en_attente"))
    elif state != "tous":
        raise HTTPException(422, "Filtre de compte invalide.")
    return [
        {
            "id": user.id,
            "name": f"{user.first_name} {user.last_name}",
            "email": user.email,
            "role": user.role.value,
            "active": user.is_active,
            "pending_reports": sum(
                report.status == "en_attente" for report in user.reports_received
            ),
        }
        for user in db.scalars(query)
    ]


@router.patch("/accounts/{user_id}")
def set_account_state(
    user_id: uuid.UUID,
    payload: AccountState,
    admin: User = Depends(admin_only),
    db: Session = Depends(get_db),
):
    user = db.scalar(select(User).where(User.id == user_id).with_for_update())
    if user is None:
        raise HTTPException(404, "Compte introuvable.")
    if user.id == admin.id and not payload.active:
        raise HTTPException(409, "Vous ne pouvez pas suspendre votre propre compte.")
    user.is_active = payload.active
    db.commit()
    return {"id": str(user.id), "active": user.is_active}


@router.get("/reports")
def list_reports(_: User = Depends(admin_only), db: Session = Depends(get_db)):
    rows = db.scalars(
        select(Report)
        .where(Report.status == "en_attente")
        .options(selectinload(Report.reporter), selectinload(Report.reported_user))
        .order_by(Report.created_at.desc())
    )
    return [
        {
            "id": row.id,
            "reason": row.reason,
            "created_at": row.created_at,
            "reporter": f"{row.reporter.first_name} {row.reporter.last_name}",
            "reported_user_id": row.reported_user_id,
            "reported_user": f"{row.reported_user.first_name} {row.reported_user.last_name}",
        }
        for row in rows
    ]


@router.post("/reports/{report_id}/resolve")
def resolve_report(
    report_id: uuid.UUID,
    payload: ReportDecision,
    admin: User = Depends(admin_only),
    db: Session = Depends(get_db),
):
    report = db.scalar(select(Report).where(Report.id == report_id).with_for_update())
    if report is None or report.status != "en_attente":
        raise HTTPException(404, "Signalement introuvable ou déjà traité.")
    report.status = "traite"
    report.admin_note = payload.note
    report.handled_by_id = admin.id
    report.resolved_at = utc_now()
    db.commit()
    return {"id": str(report.id), "status": report.status}


@router.get("/catalog")
def catalog(_: User = Depends(admin_only), db: Session = Depends(get_db)):
    skills = db.scalars(select(Skill).order_by(Skill.category, Skill.name))
    zones = db.scalars(
        select(TalentProfile.zone)
        .where(TalentProfile.zone.is_not(None))
        .distinct()
        .order_by(TalentProfile.zone)
    )
    client_zones = db.scalars(
        select(ClientProfile.zone).where(ClientProfile.zone.is_not(None)).distinct()
    )
    return {
        "skills": [
            {
                "id": item.id,
                "name": item.name,
                "category": item.category,
                "description": item.description,
            }
            for item in skills
        ],
        "zones": sorted(set(zones).union(client_zones)),
    }


@router.post("/catalog/skills", status_code=201)
def create_skill(
    payload: SkillCreate, _: User = Depends(admin_only), db: Session = Depends(get_db)
):
    skill = Skill(
        name=payload.name.strip(),
        category=payload.category.strip(),
        description=payload.description,
    )
    db.add(skill)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(409, "Cette compétence existe déjà.") from exc
    return {
        "id": str(skill.id),
        "name": skill.name,
        "category": skill.category,
        "description": skill.description,
    }


@router.delete("/catalog/skills/{skill_id}")
def delete_skill(skill_id: uuid.UUID, _: User = Depends(admin_only), db: Session = Depends(get_db)):
    skill = db.get(Skill, skill_id)
    if skill is None:
        raise HTTPException(404, "Compétence introuvable.")
    if db.scalar(
        select(func.count()).select_from(TalentSkill).where(TalentSkill.skill_id == skill_id)
    ) or db.scalar(
        select(func.count()).select_from(MissionSkill).where(MissionSkill.skill_id == skill_id)
    ):
        raise HTTPException(409, "Cette compétence est déjà utilisée par un profil ou une mission.")
    db.delete(skill)
    db.commit()
    return {"deleted": True}


@router.get("/emails")
def email_activity(_: User = Depends(admin_only), db: Session = Depends(get_db)):
    rows = db.scalars(
        select(Notification)
        .options(selectinload(Notification.recipient))
        .order_by(Notification.created_at.desc())
        .limit(200)
    )
    return [
        {
            "id": row.id,
            "recipient": row.recipient.email,
            "name": f"{row.recipient.first_name} {row.recipient.last_name}",
            "title": row.title,
            "message": row.message,
            "type": row.type,
            "created_at": row.created_at,
            "is_read": row.is_read,
        }
        for row in rows
    ]
