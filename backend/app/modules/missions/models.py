import uuid
from datetime import date, datetime, time
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Numeric,
    String,
    Text,
    Time,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.shared.enums import ApplicationStatus, MissionMode, MissionStatus
from app.shared.mixins import TimestampMixin, uuid_pk


class Mission(Base, TimestampMixin):
    __tablename__ = "missions"

    id: Mapped[uuid.UUID] = uuid_pk()
    client_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("client_profiles.id", ondelete="CASCADE"), index=True
    )
    scheduled_date: Mapped[date | None] = mapped_column(Date)
    start_time: Mapped[time | None] = mapped_column(Time)
    end_time: Mapped[time | None] = mapped_column(Time)
    assigned_talent_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("talent_profiles.id"), index=True
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    work_mode: Mapped[MissionMode] = mapped_column(
        Enum(
            MissionMode,
            name="mission_mode",
            create_constraint=True,
            values_callable=lambda enum_cls: [member.value for member in enum_cls],
        ),
        nullable=False,
    )
    location_or_link: Mapped[str | None] = mapped_column(String(500))
    zone: Mapped[str | None] = mapped_column(String(150))
    mission_date: Mapped[date] = mapped_column(Date, nullable=False)
    start_time: Mapped[time] = mapped_column(Time(timezone=False), nullable=False)
    end_time: Mapped[time] = mapped_column(Time(timezone=False), nullable=False)
    hourly_rate: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    estimated_amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    is_flash: Mapped[bool] = mapped_column(Boolean, default=False)
    status: Mapped[MissionStatus] = mapped_column(
        Enum(
            MissionStatus,
            name="mission_status",
            create_constraint=True,
            values_callable=lambda enum_cls: [member.value for member in enum_cls],
        ),
        default=MissionStatus.OPEN,
    )
    cancelled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # Voir CancellationKind : qui est à l'origine de l'annulation.
    cancellation_kind: Mapped[str | None] = mapped_column(String(30))

    client: Mapped["ClientProfile"] = relationship("ClientProfile", back_populates="missions")
    assigned_talent: Mapped["TalentProfile | None"] = relationship("TalentProfile")
    applications: Mapped[list["Application"]] = relationship(
        "Application", back_populates="mission", cascade="all, delete-orphan"
    )
    check_in: Mapped["CheckIn | None"] = relationship(
        "CheckIn", back_populates="mission", uselist=False, cascade="all, delete-orphan"
    )
    reviews: Mapped[list["Review"]] = relationship(
        "Review", back_populates="mission", cascade="all, delete-orphan"
    )
    required_skills: Mapped[list["MissionSkill"]] = relationship(
        "MissionSkill", back_populates="mission", cascade="all, delete-orphan"
    )
    notifications: Mapped[list["Notification"]] = relationship(
        "Notification", back_populates="mission"
    )
    time_slots: Mapped[list["TimeSlot"]] = relationship("TimeSlot", back_populates="mission")

    __table_args__ = (
        CheckConstraint("hourly_rate >= 0", name="ck_mission_hourly_rate"),
        CheckConstraint("estimated_amount >= 0", name="ck_mission_amount"),
        CheckConstraint("start_time < end_time", name="ck_mission_time_range"),
        Index("ix_missions_talent_date", "assigned_talent_id", "mission_date"),
    )


class MissionSkill(Base):
    __tablename__ = "mission_skills"

    mission_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("missions.id", ondelete="CASCADE"), primary_key=True
    )
    skill_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("skills.id", ondelete="CASCADE"), primary_key=True
    )

    mission: Mapped[Mission] = relationship("Mission", back_populates="required_skills")
    skill: Mapped["Skill"] = relationship("Skill", back_populates="required_by_missions")


class Application(Base):
    __tablename__ = "applications"

    mission_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("missions.id", ondelete="CASCADE"), primary_key=True
    )
    talent_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("talent_profiles.id", ondelete="CASCADE"), primary_key=True
    )
    recommendation_message: Mapped[str | None] = mapped_column(Text)
    applied_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=datetime.utcnow, nullable=False
    )
    status: Mapped[ApplicationStatus] = mapped_column(
        Enum(
            ApplicationStatus,
            name="application_status",
            create_constraint=True,
            values_callable=lambda enum_cls: [member.value for member in enum_cls],
        ),
        default=ApplicationStatus.SENT,
    )

    mission: Mapped[Mission] = relationship("Mission", back_populates="applications")
    talent: Mapped["TalentProfile"] = relationship("TalentProfile")
