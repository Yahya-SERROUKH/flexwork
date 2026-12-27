from datetime import datetime
from enum import IntEnum
from typing import Annotated

from pydantic import BaseModel, Field, StringConstraints


class Punctuality(IntEnum):
    """Ressenti du client. Le score de fiabilité, lui, utilise l'heure du pointage."""

    LATE = 1
    SLIGHTLY_LATE = 2
    ON_TIME = 3


class ReviewCreate(BaseModel):
    rating: int = Field(ge=1, le=5)
    punctuality: Punctuality
    comment: Annotated[
        str, StringConstraints(strip_whitespace=True, max_length=1000, pattern=r"^[^\x00]*$")
    ] = ""


class TalentReviewCreate(BaseModel):
    rating: int = Field(ge=1, le=5)
    comment: Annotated[
        str, StringConstraints(strip_whitespace=True, max_length=1000, pattern=r"^[^\x00]*$")
    ] = ""


class MissionReviewOut(BaseModel):
    rating: int
    punctuality: Punctuality | None
    comment: str | None
    created_at: datetime
