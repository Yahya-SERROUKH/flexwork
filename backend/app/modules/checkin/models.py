import uuid
from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.shared.mixins import TimestampMixin, uuid_pk


class CheckIn(Base, TimestampMixin):
    __tablename__ = "check_in_out"

    id: Mapped[uuid.UUID] = uuid_pk()
    mission_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("missions.id", ondelete="CASCADE"), unique=True
    )
    qr_token: Mapped[str | None] = mapped_column(String(255), unique=True)
    pin_code_in: Mapped[str | None] = mapped_column(String(255))
    pin_code_out: Mapped[str | None] = mapped_column(String(255))
    check_in_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    check_out_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    mission: Mapped["Mission"] = relationship("Mission", back_populates="check_in")

    __table_args__ = (
        CheckConstraint(
            "check_out_at IS NULL OR check_in_at IS NOT NULL",
            name="ck_checkout_after_checkin",
        ),
        CheckConstraint(
            "check_out_at IS NULL OR check_in_at IS NULL OR check_in_at < check_out_at",
            name="ck_check_times",
        ),
    )
