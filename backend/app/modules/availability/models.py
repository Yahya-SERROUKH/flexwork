import uuid
from datetime import time
from decimal import Decimal

from sqlalchemy import CheckConstraint, ForeignKey, Integer, Numeric, String, Time
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.shared.mixins import uuid_pk


class TimeSlot(Base):
    __tablename__ = "time_slots"

    id: Mapped[uuid.UUID] = uuid_pk()
    talent_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("talent_profiles.id", ondelete="CASCADE"), index=True
    )
    category: Mapped[str | None] = mapped_column(String(100))
    hourly_rate: Mapped[Decimal | None] = mapped_column(Numeric(10, 2))
    day_of_week: Mapped[int] = mapped_column(Integer, nullable=False)
    mission_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("missions.id", ondelete="SET NULL"), index=True
    )
    start_time: Mapped[time] = mapped_column(Time(timezone=False), nullable=False)
    end_time: Mapped[time] = mapped_column(Time(timezone=False), nullable=False)

    talent: Mapped["TalentProfile"] = relationship("TalentProfile", back_populates="time_slots")
    mission: Mapped["Mission | None"] = relationship("Mission", back_populates="time_slots")

    __table_args__ = (
        CheckConstraint("day_of_week BETWEEN 0 AND 6", name="ck_timeslot_day_of_week"),
        CheckConstraint("start_time < end_time", name="ck_timeslot_range"),
    )
