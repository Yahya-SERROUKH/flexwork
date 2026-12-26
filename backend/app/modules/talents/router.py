from datetime import time
from decimal import Decimal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, model_validator
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.modules.auth.dependencies import require_roles
from app.modules.availability.models import TimeSlot
from app.modules.talents.models import TalentProfile
from app.modules.users.models import User
from app.shared.enums import UserRole

router = APIRouter(prefix="/talents", tags=["talents"])
talent_only = require_roles(UserRole.TALENT)


class Hours(BaseModel):
    start_time: time
    end_time: time

    @model_validator(mode="after")
    def validate_hours(self):
        if any(t.tzinfo or t.second or t.microsecond for t in (self.start_time, self.end_time)):
            raise ValueError("Utilisez des horaires locaux à la minute.")
        if self.start_time >= self.end_time:
            raise ValueError("La fin doit être après le début.")
        return self


class Availability(Hours):
    day_of_week: int = Field(ge=0, le=6)
    category: str = Field(min_length=1, max_length=100, pattern=r"\S")
    hourly_rate: Decimal = Field(gt=0, max_digits=10, decimal_places=2)


def serialize(slot):
    profile = slot.talent
    return dict(
        id=slot.id,
        name=f"{profile.user.first_name} {profile.user.last_name}",
        category=slot.category or "Autre",
        zone=profile.zone,
        hourlyRate=slot.hourly_rate or profile.hourly_rate,
        day=slot.day_of_week,
        start=slot.start_time.strftime("%H:%M"),
        end=slot.end_time.strftime("%H:%M"),
    )


@router.get("/availability")
def agenda(db: Session = Depends(get_db)):
    slots = db.scalars(
        select(TimeSlot)
        .join(TimeSlot.talent)
        .join(TalentProfile.user)
        .where(User.is_active, ~TalentProfile.is_paused, TimeSlot.mission_id.is_(None))
        .order_by(TimeSlot.day_of_week, TimeSlot.start_time)
    )
    return [serialize(slot) for slot in slots]


@router.get("/me/availability")
def own_slots(user: User = Depends(talent_only)):
    return [serialize(slot) for slot in user.talent_profile.time_slots if slot.mission_id is None]


def save(data, db, user, slot_id=None):
    profile = db.scalar(
        select(TalentProfile).where(TalentProfile.user_id == user.id).with_for_update()
    )
    slot = TimeSlot(talent_id=profile.id)
    existing = db.scalars(select(TimeSlot).where(TimeSlot.talent_id == profile.id)).all()
    if slot_id:
        slot = next((s for s in existing if s.id == slot_id and s.mission_id is None), None)
        if slot is None:
            raise HTTPException(404, "Créneau introuvable")
    if any(
        s.id != slot_id
        and s.day_of_week == data.day_of_week
        and s.start_time < data.end_time
        and data.start_time < s.end_time
        for s in existing
    ):
        raise HTTPException(409, "Ce créneau chevauche un autre horaire.")
    for key, value in data.model_dump().items():
        setattr(slot, key, value)
    db.add(slot)
    db.commit()
    return serialize(slot)


@router.post("/me/availability", status_code=201)
def create(data: Availability, db: Session = Depends(get_db), user: User = Depends(talent_only)):
    return save(data, db, user)


@router.put("/me/availability/{slot_id}")
def edit(
    slot_id: UUID,
    data: Availability,
    db: Session = Depends(get_db),
    user: User = Depends(talent_only),
):
    return save(data, db, user, slot_id)


@router.delete("/me/availability/{slot_id}", status_code=204)
def remove(slot_id: UUID, db: Session = Depends(get_db), user: User = Depends(talent_only)):
    slot = db.scalar(
        select(TimeSlot)
        .where(
            TimeSlot.id == slot_id,
            TimeSlot.talent_id == user.talent_profile.id,
            TimeSlot.mission_id.is_(None),
        )
        .with_for_update()
    )
    if slot is None:
        raise HTTPException(404, "Créneau introuvable")
    db.delete(slot)
    db.commit()
