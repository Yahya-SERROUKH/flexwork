import enum
import uuid
from datetime import date, datetime, time
from typing import Annotated, Self

from pydantic import BaseModel, Field, HttpUrl, StringConstraints, TypeAdapter, model_validator

from app.modules.reviews.schemas import MissionReviewOut
from app.shared.enums import MissionMode, MissionStatus

_http_url = TypeAdapter(HttpUrl)


def _single_line(max_length: int) -> StringConstraints:
    # Sans caractère de contrôle : le titre sert aussi d'objet d'e-mail.
    return StringConstraints(
        strip_whitespace=True, min_length=3, max_length=max_length, pattern=r"^[^\x00-\x1f\x7f]+$"
    )


class MissionCreate(BaseModel):
    talent_id: uuid.UUID
    skill_id: uuid.UUID
    title: Annotated[str, _single_line(120)]
    description: Annotated[
        str,
        StringConstraints(
            strip_whitespace=True, min_length=10, max_length=1000, pattern=r"^[^\x00]+$"
        ),
    ]
    work_mode: MissionMode
    location_or_link: Annotated[str, _single_line(500)]
    mission_date: date
    start_time: time
    end_time: time

    @model_validator(mode="after")
    def remote_missions_need_a_web_link(self) -> Self:
        # Refuse notamment les liens « javascript: », que le talent pourrait ouvrir.
        if self.work_mode == MissionMode.REMOTE:
            try:
                _http_url.validate_python(self.location_or_link)
            except ValueError:
                raise ValueError("Pour une mission à distance, indiquez un lien https://") from None
        return self


class OpenMissionCreate(BaseModel):
    skill_id: uuid.UUID
    title: Annotated[str, _single_line(120)]
    description: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=10, max_length=1000)
    ]
    work_mode: MissionMode
    location_or_link: Annotated[str, _single_line(500)]
    mission_date: date
    start_time: time
    end_time: time
    hourly_rate: float = Field(gt=0, le=10000)
    is_flash: bool = False

    @model_validator(mode="after")
    def remote_missions_need_a_web_link(self) -> Self:
        if self.work_mode == MissionMode.REMOTE:
            try:
                _http_url.validate_python(self.location_or_link)
            except ValueError:
                raise ValueError("Pour une mission à distance, indiquez un lien https://") from None
        return self


class MissionTalentOut(BaseModel):
    id: uuid.UUID
    first_name: str
    last_name: str
    profile_picture: str | None
    reliability_score: float


class MissionOut(BaseModel):
    id: uuid.UUID
    title: str
    description: str
    status: MissionStatus
    work_mode: MissionMode
    location_or_link: str | None
    mission_date: date
    start_time: time
    end_time: time
    hourly_rate: float
    estimated_amount: float
    is_flash: bool
    skills: list[str]
    talent: MissionTalentOut | None
    check_in_at: datetime | None
    check_out_at: datetime | None
    check_in_opens_at: datetime
    can_cancel: bool
    is_late_cancellation: bool
    can_report_absence: bool
    # Avis laissé par le client, None tant qu'il n'a rien publié.
    review: MissionReviewOut | None


class MissionPage(BaseModel):
    items: list[MissionOut]
    total: int


class MissionOrder(str, enum.Enum):
    LATEST_FIRST = "recentes"
    SOONEST_FIRST = "prochaines"


class MissionFilters(BaseModel):
    status: list[MissionStatus] = Field(default_factory=list)
    # True : avis du client déjà publié. False : avis encore attendu.
    reviewed: bool | None = None
    order: MissionOrder = MissionOrder.LATEST_FIRST
    limit: int = Field(default=20, ge=1, le=100)
    offset: int = Field(default=0, ge=0)
