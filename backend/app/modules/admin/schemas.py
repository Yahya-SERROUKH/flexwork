import enum
import uuid
from datetime import date, datetime
from typing import Annotated, Literal, Self

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

from app.modules.admin.models import ReportStatus
from app.shared.enums import UserRole

# Les caractères de contrôle sont refusés : PostgreSQL rejette notamment \x00.
SINGLE_LINE = r"^[^\x00-\x1f\x7f]*$"
MULTI_LINE = r"^[^\x00]*$"

Name = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=150, pattern=SINGLE_LINE),
]
Category = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=100, pattern=SINGLE_LINE),
]
PersonName = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=100, pattern=SINGLE_LINE),
]
Description = Annotated[
    str, StringConstraints(strip_whitespace=True, max_length=1000, pattern=MULTI_LINE)
]
Search = Annotated[
    str, StringConstraints(strip_whitespace=True, max_length=150, pattern=SINGLE_LINE)
]
AdminNote = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=1000, pattern=MULTI_LINE),
]


class InputModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class UpdateModel(InputModel):
    @model_validator(mode="after")
    def require_one_field(self) -> Self:
        if not self.model_fields_set:
            raise ValueError("Au moins un champ est obligatoire.")
        return self


class PageParams(BaseModel):
    page: int = Field(default=1, ge=1, le=10_000)
    page_size: int = Field(default=20, ge=1, le=100)

    @property
    def offset(self) -> int:
        return (self.page - 1) * self.page_size


class SearchParams(PageParams):
    search: Search = ""


class Page[T](BaseModel):
    items: list[T]
    total: int
    page: int
    page_size: int


class SkillCreate(InputModel):
    name: Name
    category: Category
    description: Description | None = None


class SkillUpdate(UpdateModel):
    # Un champ peut être absent, mais name et category ne peuvent pas valoir null.
    name: Name = Field(default=None)
    category: Category = Field(default=None)
    description: Description | None = None


class SkillOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    category: str
    description: str | None


class ZoneCreate(InputModel):
    name: Name


class ZoneUpdate(UpdateModel):
    name: Name = Field(default=None)
    is_active: bool = Field(default=None)


class ZoneOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    is_active: bool


class AccountStatus(str, enum.Enum):
    """Statut affiché, calculé à partir de is_active et des signalements en attente."""

    ACTIVE = "actif"
    REPORTED = "signale"
    SUSPENDED = "suspendu"


class AccountParams(SearchParams):
    role: UserRole | None = None
    status: AccountStatus | None = None


class AccountUpdate(InputModel):
    is_active: bool


class AccountOut(BaseModel):
    # Données volontairement limitées : ni e-mail, ni téléphone, ni password_hash.
    id: uuid.UUID
    name: str
    role: UserRole
    created_at: datetime
    status: AccountStatus


class ReportParams(PageParams):
    status: ReportStatus | None = None


class ReportClose(InputModel):
    status: Literal[ReportStatus.RESOLVED, ReportStatus.REJECTED]
    admin_note: AdminNote


class PersonOut(BaseModel):
    id: uuid.UUID
    name: str


class ReportOut(BaseModel):
    id: uuid.UUID
    reporter: PersonOut
    reported_user: PersonOut
    reason: str
    status: str
    admin_note: str | None
    handled_by: PersonOut | None
    created_at: datetime
    resolved_at: datetime | None


class BadgeStatus(str, enum.Enum):
    PENDING = "en_attente"
    APPROVED = "valide"
    REJECTED = "refuse"


class BadgeParams(PageParams):
    status: BadgeStatus | None = None


class BadgeReview(InputModel):
    status: Literal[BadgeStatus.APPROVED, BadgeStatus.REJECTED]


class BadgeOut(BaseModel):
    id: uuid.UUID
    user: PersonOut
    badge_type: str
    proof_url: str | None
    # Vrai si un justificatif existe mais que son lien n'est pas sûr : il n'est pas renvoyé.
    proof_blocked: bool
    status: str
    requested_at: datetime
    reviewed_by: PersonOut | None
    reviewed_at: datetime | None


class WeekCount(BaseModel):
    # Lundi de la semaine.
    week_start: date
    count: int


class ActivityOut(BaseModel):
    missions_this_month: int
    # En pourcentage. Vaut null tant qu'aucune candidature n'a reçu de décision.
    acceptance_rate: int | None
    active_users_this_week: int
    # De la plus ancienne semaine à la semaine en cours.
    missions_by_week: list[WeekCount]
    pending_badges: int
    pending_badge_types: list[str]
    reported_accounts: int


class EmailTemplateOut(BaseModel):
    """Aperçu d'un e-mail, rempli avec des données fictives."""

    key: str
    name: str
    sender: str
    recipient: str
    subject: str
    body: str
    action: str
    footer: str


class ProfileUpdate(UpdateModel):
    # Ni e-mail, ni rôle, ni mot de passe : ils dépendent du module auth.
    first_name: PersonName = Field(default=None)
    last_name: PersonName = Field(default=None)


class PreferencesUpdate(UpdateModel):
    notify_badges: bool = Field(default=None)
    notify_reports: bool = Field(default=None)


class PreferencesOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    notify_badges: bool
    notify_reports: bool


class ProfileOut(BaseModel):
    first_name: str
    last_name: str
    email: str
    preferences: PreferencesOut
