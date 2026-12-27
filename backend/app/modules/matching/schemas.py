import enum
import uuid
from datetime import date, time
from decimal import Decimal

from pydantic import BaseModel, Field

from app.shared.enums import MissionMode


class SortOrder(str, enum.Enum):
    COMPATIBILITY = "compatibilite"
    RATE = "tarif"


class SearchCriteria(BaseModel):
    mission_date: date
    start_time: time
    end_time: time
    skill_id: uuid.UUID | None = None
    mode: MissionMode | None = None
    zone: str | None = Field(default=None, max_length=150)
    max_rate: Decimal | None = Field(default=None, gt=0, max_digits=8)
    name: str | None = Field(default=None, max_length=100)
    sort: SortOrder = SortOrder.COMPATIBILITY
    limit: int = Field(default=12, ge=1, le=60)
    offset: int = Field(default=0, ge=0)


class TalentMatch(BaseModel):
    id: uuid.UUID
    first_name: str
    last_name: str
    profile_picture: str | None
    status_label: str
    zone: str | None
    hourly_rate: float
    reliability_score: float
    completed_missions: int
    is_verified: bool
    is_favorite: bool
    skills: list[str]
    free_from: time
    free_until: time
    compatibility: int


class SearchResults(BaseModel):
    items: list[TalentMatch]
    total: int


class SkillOption(BaseModel):
    id: uuid.UUID
    name: str
    category: str


class SearchOptions(BaseModel):
    skills: list[SkillOption]
    zones: list[str]
