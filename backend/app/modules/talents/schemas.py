import uuid
from datetime import datetime, time

from pydantic import BaseModel

from app.shared.enums import SkillLevel, TalentWorkMode


class TalentSkillOut(BaseModel):
    id: uuid.UUID
    name: str
    level: SkillLevel
    work_mode: TalentWorkMode
    hourly_rate: float | None


class WeeklySlotOut(BaseModel):
    day_of_week: int
    start_time: time
    end_time: time


class ReviewOut(BaseModel):
    author: str
    rating: int
    comment: str | None
    created_at: datetime


class ReliabilityOut(BaseModel):
    """Score sur 5 et ses composantes en pourcentage (None : pas encore d'historique)."""

    score: float | None
    client_rating: int | None
    punctuality: int | None
    honored: int | None


class TalentPublicProfile(BaseModel):
    """Profil visible par un client : ni e-mail, ni téléphone (loi 09-08)."""

    id: uuid.UUID
    first_name: str
    last_name: str
    profile_picture: str | None
    status_label: str
    bio: str | None
    zone: str | None
    hourly_rate: float | None
    is_paused: bool
    badges: list[str]
    completed_missions: int
    is_favorite: bool
    reliability: ReliabilityOut
    skills: list[TalentSkillOut]
    weekly_slots: list[WeeklySlotOut]
    reviews: list[ReviewOut]
