import uuid
from collections.abc import Collection
from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.availability.models import TimeSlot
from app.modules.missions.models import Mission
from app.shared.enums import MissionStatus

# Une mission seulement proposée ne bloque pas encore le créneau du talent.
BLOCKING_STATUSES = (MissionStatus.ASSIGNED, MissionStatus.IN_PROGRESS)


def list_weekday_slots(
    session: Session, talent_ids: Collection[uuid.UUID], day_of_week: int
) -> list[TimeSlot]:
    return list(
        session.scalars(
            select(TimeSlot).where(
                TimeSlot.talent_id.in_(talent_ids),
                TimeSlot.day_of_week == day_of_week,
                # Un créneau rattaché à une mission est déjà pris.
                TimeSlot.mission_id.is_(None),
            )
        )
    )


def list_blocking_missions(
    session: Session, talent_ids: Collection[uuid.UUID], day: date
) -> list[Mission]:
    return list(
        session.scalars(
            select(Mission).where(
                Mission.assigned_talent_id.in_(talent_ids),
                Mission.mission_date == day,
                Mission.status.in_(BLOCKING_STATUSES),
            )
        )
    )
