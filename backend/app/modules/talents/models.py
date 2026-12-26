import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    Enum,
    ForeignKey,
    Numeric,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.shared.enums import SkillLevel
from app.shared.mixins import TimestampMixin, uuid_pk


class Skill(Base, TimestampMixin):
    __tablename__ = "skills"

    id: Mapped[uuid.UUID] = uuid_pk()
    name: Mapped[str] = mapped_column(String(150), unique=True, nullable=False)
    category: Mapped[str] = mapped_column(String(100), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)

    required_by_missions: Mapped[list["MissionSkill"]] = relationship(
        "MissionSkill", back_populates="skill", cascade="all, delete-orphan"
    )


class TalentProfile(Base, TimestampMixin):
    __tablename__ = "talent_profiles"

    id: Mapped[uuid.UUID] = uuid_pk()
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), unique=True
    )
    status_label: Mapped[str] = mapped_column(String(30), default="disponible")
    bio: Mapped[str | None] = mapped_column(Text)
    zone: Mapped[str | None] = mapped_column(String(150))
    hourly_rate: Mapped[Decimal | None] = mapped_column(Numeric(10, 2))
    weekly_hour_limit: Mapped[Decimal] = mapped_column(Numeric(5, 2), default=Decimal("40"))
    flash_active: Mapped[bool] = mapped_column(Boolean, default=False)
    reliability_score: Mapped[Decimal] = mapped_column(Numeric(3, 2), default=Decimal("0"))
    is_paused: Mapped[bool] = mapped_column(Boolean, default=False)
    pause_start_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    pause_end_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    user: Mapped["User"] = relationship("User", back_populates="talent_profile")
    talent_skills: Mapped[list["TalentSkill"]] = relationship(
        "TalentSkill", back_populates="talent", cascade="all, delete-orphan"
    )
    time_slots: Mapped[list["TimeSlot"]] = relationship(
        "TimeSlot", back_populates="talent", cascade="all, delete-orphan"
    )

    __table_args__ = (
        CheckConstraint(
            "reliability_score >= 0 AND reliability_score <= 5", name="ck_talent_reliability"
        ),
        CheckConstraint("hourly_rate IS NULL OR hourly_rate >= 0", name="ck_talent_hourly_rate"),
    )


class TalentSkill(Base):
    __tablename__ = "talent_skills"

    talent_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("talent_profiles.id", ondelete="CASCADE"), primary_key=True
    )
    skill_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("skills.id", ondelete="CASCADE"), primary_key=True
    )
    level: Mapped[SkillLevel] = mapped_column(
        Enum(
            SkillLevel,
            name="skill_level",
            create_constraint=True,
            values_callable=lambda enum_cls: [member.value for member in enum_cls],
        ),
        nullable=False,
    )
    work_mode: Mapped[str] = mapped_column(String(30), nullable=False)
    hourly_rate: Mapped[Decimal | None] = mapped_column(Numeric(10, 2))
    description: Mapped[str | None] = mapped_column(Text)

    talent: Mapped[TalentProfile] = relationship("TalentProfile", back_populates="talent_skills")
    skill: Mapped[Skill] = relationship("Skill")
