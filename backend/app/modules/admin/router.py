import uuid
from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.modules.admin import service
from app.modules.admin.dependencies import require_admin
from app.modules.admin.models import Zone
from app.modules.admin.schemas import (
    AccountOut,
    AccountParams,
    AccountUpdate,
    ActivityOut,
    BadgeOut,
    BadgeParams,
    BadgeReview,
    EmailTemplateOut,
    Page,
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
    ZoneCreate,
    ZoneOut,
    ZoneUpdate,
)
from app.modules.talents.models import Skill
from app.modules.users.models import User

# require_admin est posé sur tout le router : aucune route ne peut être oubliée.
router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(require_admin)])

Db = Annotated[Session, Depends(get_db)]
CurrentAdmin = Annotated[User, Depends(require_admin)]
Params = Annotated[SearchParams, Query()]


@router.get("/skills")
def list_skills(db: Db, params: Params) -> Page[SkillOut]:
    return service.list_skills(db, params)


@router.post("/skills", response_model=SkillOut, status_code=status.HTTP_201_CREATED)
def create_skill(db: Db, admin: CurrentAdmin, data: SkillCreate) -> Skill:
    return service.create_skill(db, admin, data)


@router.patch("/skills/{skill_id}", response_model=SkillOut)
def update_skill(db: Db, admin: CurrentAdmin, skill_id: uuid.UUID, data: SkillUpdate) -> Skill:
    return service.update_skill(db, admin, skill_id, data)


@router.delete("/skills/{skill_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_skill(db: Db, admin: CurrentAdmin, skill_id: uuid.UUID) -> None:
    service.delete_skill(db, admin, skill_id)


@router.get("/zones")
def list_zones(db: Db, params: Params) -> Page[ZoneOut]:
    return service.list_zones(db, params)


@router.post("/zones", response_model=ZoneOut, status_code=status.HTTP_201_CREATED)
def create_zone(db: Db, admin: CurrentAdmin, data: ZoneCreate) -> Zone:
    return service.create_zone(db, admin, data)


@router.patch("/zones/{zone_id}", response_model=ZoneOut)
def update_zone(db: Db, admin: CurrentAdmin, zone_id: uuid.UUID, data: ZoneUpdate) -> Zone:
    return service.update_zone(db, admin, zone_id, data)


@router.get("/users")
def list_accounts(db: Db, params: Annotated[AccountParams, Query()]) -> Page[AccountOut]:
    return service.list_accounts(db, params)


@router.patch("/users/{user_id}")
def update_account(
    db: Db, admin: CurrentAdmin, user_id: uuid.UUID, data: AccountUpdate
) -> AccountOut:
    return service.update_account(db, admin, user_id, data)


@router.get("/reports")
def list_reports(db: Db, params: Annotated[ReportParams, Query()]) -> Page[ReportOut]:
    return service.list_reports(db, params)


@router.patch("/reports/{report_id}")
def close_report(db: Db, admin: CurrentAdmin, report_id: uuid.UUID, data: ReportClose) -> ReportOut:
    return service.close_report(db, admin, report_id, data)


@router.get("/badges")
def list_badges(db: Db, params: Annotated[BadgeParams, Query()]) -> Page[BadgeOut]:
    return service.list_badges(db, params)


@router.patch("/badges/{badge_id}")
def review_badge(db: Db, admin: CurrentAdmin, badge_id: uuid.UUID, data: BadgeReview) -> BadgeOut:
    return service.review_badge(db, admin, badge_id, data)


@router.get("/activity")
def get_activity(db: Db) -> ActivityOut:
    return service.get_activity(db, datetime.now(UTC))


# Pas de pagination : la liste des modèles est fixe.
@router.get("/email-templates")
def list_email_templates() -> list[EmailTemplateOut]:
    return service.list_email_templates()


# « me » : le compte vient toujours du token, jamais de l'adresse ou du corps de la requête.
@router.get("/me")
def get_profile(db: Db, admin: CurrentAdmin) -> ProfileOut:
    return service.get_profile(db, admin)


@router.patch("/me")
def update_profile(db: Db, admin: CurrentAdmin, data: ProfileUpdate) -> ProfileOut:
    return service.update_profile(db, admin, data)


@router.patch("/me/preferences")
def update_preferences(db: Db, admin: CurrentAdmin, data: PreferencesUpdate) -> ProfileOut:
    return service.update_preferences(db, admin, data)
