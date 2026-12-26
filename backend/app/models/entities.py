import enum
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
    Integer,
    Numeric,
    String,
    Text,
    Time,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def uuid_pk() -> Mapped[uuid.UUID]:
    return mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow
    )


class UserRole(str, enum.Enum):
    TALENT = "talent"
    CLIENT = "client"
    ADMIN = "admin"


class User(Base, TimestampMixin):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = uuid_pk()
    first_name: Mapped[str] = mapped_column(String(100), nullable=False)
    last_name: Mapped[str] = mapped_column(String(100), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    phone_number: Mapped[str | None] = mapped_column(String(30))
    profile_picture: Mapped[str | None] = mapped_column(String(500))
    role: Mapped[UserRole] = mapped_column(
        Enum(
            UserRole,
            name="user_role",
            create_constraint=True,
            values_callable=lambda enum_cls: [member.value for member in enum_cls],
        ),
        nullable=False,
    )
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    email_verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    phone_verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    consent_accepted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    talent_profile: Mapped["TalentProfile | None"] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    client_profile: Mapped["ClientProfile | None"] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    notifications: Mapped[list["Notification"]] = relationship(back_populates="recipient")
    reports_submitted: Mapped[list["Report"]] = relationship(
        foreign_keys="Report.reporter_id", back_populates="reporter"
    )
    reports_received: Mapped[list["Report"]] = relationship(
        foreign_keys="Report.reported_user_id", back_populates="reported_user"
    )
    reports_handled: Mapped[list["Report"]] = relationship(
        foreign_keys="Report.handled_by_id", back_populates="handler"
    )


class Skill(Base, TimestampMixin):
    __tablename__ = "skills"

    id: Mapped[uuid.UUID] = uuid_pk()
    name: Mapped[str] = mapped_column(String(150), unique=True, nullable=False)
    category: Mapped[str] = mapped_column(String(100), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)

    required_by_missions: Mapped[list["MissionSkill"]] = relationship(
        back_populates="skill", cascade="all, delete-orphan"
    )


class SkillLevel(str, enum.Enum):
    BEGINNER = "debutant"
    INTERMEDIATE = "intermediaire"
    EXPERT = "expert"


class ClientProfile(Base, TimestampMixin):
    __tablename__ = "client_profiles"

    id: Mapped[uuid.UUID] = uuid_pk()
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), unique=True
    )
    company_name: Mapped[str | None] = mapped_column(String(255))
    sector: Mapped[str | None] = mapped_column(String(100))
    address: Mapped[str | None] = mapped_column(Text)
    zone: Mapped[str | None] = mapped_column(String(150))

    user: Mapped[User] = relationship(back_populates="client_profile")
    missions: Mapped[list["Mission"]] = relationship(back_populates="client")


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

    user: Mapped[User] = relationship(back_populates="talent_profile")
    talent_skills: Mapped[list["TalentSkill"]] = relationship(
        back_populates="talent", cascade="all, delete-orphan"
    )
    time_slots: Mapped[list["TimeSlot"]] = relationship(
        back_populates="talent", cascade="all, delete-orphan"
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

    talent: Mapped[TalentProfile] = relationship(back_populates="talent_skills")
    skill: Mapped[Skill] = relationship()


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

    talent: Mapped[TalentProfile] = relationship(back_populates="time_slots")
    mission: Mapped["Mission | None"] = relationship(back_populates="time_slots")

    __table_args__ = (
        CheckConstraint("day_of_week BETWEEN 0 AND 6", name="ck_timeslot_day_of_week"),
        CheckConstraint("start_time < end_time", name="ck_timeslot_range"),
    )


class MissionStatus(str, enum.Enum):
    OPEN = "ouverte"
    ASSIGNED = "attribuee"
    IN_PROGRESS = "en_cours"
    COMPLETED = "terminee"
    CANCELLED = "annulee"


class MissionMode(str, enum.Enum):
    ONSITE = "presentiel"
    REMOTE = "distance"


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

    client: Mapped[ClientProfile] = relationship(back_populates="missions")
    assigned_talent: Mapped[TalentProfile | None] = relationship()
    applications: Mapped[list["Application"]] = relationship(
        back_populates="mission", cascade="all, delete-orphan"
    )
    check_in: Mapped["CheckIn | None"] = relationship(
        back_populates="mission", uselist=False, cascade="all, delete-orphan"
    )
    reviews: Mapped[list["Review"]] = relationship(
        back_populates="mission", cascade="all, delete-orphan"
    )
    required_skills: Mapped[list["MissionSkill"]] = relationship(
        back_populates="mission", cascade="all, delete-orphan"
    )
    notifications: Mapped[list["Notification"]] = relationship(back_populates="mission")
    time_slots: Mapped[list[TimeSlot]] = relationship(back_populates="mission")

    __table_args__ = (
        CheckConstraint("hourly_rate >= 0", name="ck_mission_hourly_rate"),
        CheckConstraint("estimated_amount >= 0", name="ck_mission_amount"),
    )


class MissionSkill(Base):
    __tablename__ = "mission_skills"

    mission_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("missions.id", ondelete="CASCADE"), primary_key=True
    )
    skill_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("skills.id", ondelete="CASCADE"), primary_key=True
    )

    mission: Mapped[Mission] = relationship(back_populates="required_skills")
    skill: Mapped[Skill] = relationship(back_populates="required_by_missions")


class ApplicationStatus(str, enum.Enum):
    SENT = "envoyee"
    SELECTED = "retenue"
    NOT_SELECTED = "non_retenue"
    WITHDRAWN = "retiree"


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

    mission: Mapped[Mission] = relationship(back_populates="applications")
    talent: Mapped[TalentProfile] = relationship()


class Notification(Base, TimestampMixin):
    __tablename__ = "notifications"

    id: Mapped[uuid.UUID] = uuid_pk()
    recipient_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    mission_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("missions.id", ondelete="SET NULL"), index=True
    )
    type: Mapped[str] = mapped_column(String(100), nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    is_read: Mapped[bool] = mapped_column(Boolean, default=False)

    recipient: Mapped[User] = relationship(back_populates="notifications")
    mission: Mapped[Mission | None] = relationship(back_populates="notifications")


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

    mission: Mapped[Mission] = relationship(back_populates="check_in")

    __table_args__ = (
        CheckConstraint(
            "check_out_at IS NULL OR check_in_at IS NOT NULL", name="ck_checkout_after_checkin"
        ),
        CheckConstraint(
            "check_out_at IS NULL OR check_in_at IS NULL OR check_in_at < check_out_at",
            name="ck_check_times",
        ),
    )


class Review(Base):
    __tablename__ = "reviews"
    __table_args__ = (CheckConstraint("rating BETWEEN 1 AND 5", name="ck_review_rating"),)

    mission_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("missions.id", ondelete="CASCADE"), primary_key=True
    )
    author_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    target_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    rating: Mapped[int] = mapped_column(Integer, nullable=False)
    punctuality: Mapped[int | None] = mapped_column(Integer)
    comment: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=datetime.utcnow, nullable=False
    )

    mission: Mapped[Mission] = relationship(back_populates="reviews")
    author: Mapped[User] = relationship(foreign_keys=[author_id])
    target: Mapped[User] = relationship(foreign_keys=[target_id])


class VerificationBadge(Base, TimestampMixin):
    __tablename__ = "verification_badges"
    __table_args__ = (UniqueConstraint("user_id", "badge_type", name="uq_user_badge"),)

    id: Mapped[uuid.UUID] = uuid_pk()
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    reviewed_by_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    badge_type: Mapped[str] = mapped_column(String(100), nullable=False)
    proof_url: Mapped[str | None] = mapped_column(String(500))
    requested_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    status: Mapped[str] = mapped_column(String(30), default="en_attente")

    user: Mapped[User] = relationship(foreign_keys=[user_id])
    reviewer: Mapped[User | None] = relationship(foreign_keys=[reviewed_by_id])


class Favorite(Base):
    __tablename__ = "favorites"

    client_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("client_profiles.id", ondelete="CASCADE"), primary_key=True
    )
    talent_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("talent_profiles.id", ondelete="CASCADE"), primary_key=True
    )


class JobShareStatus(str, enum.Enum):
    PENDING = "en_attente"
    ACTIVE = "actif"
    REFUSED = "refuse"


class JobSharePair(Base, TimestampMixin):
    __tablename__ = "jobshare_pairs"

    id: Mapped[uuid.UUID] = uuid_pk()
    talent_a_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("talent_profiles.id", ondelete="CASCADE"), index=True
    )
    talent_b_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("talent_profiles.id", ondelete="CASCADE"), index=True
    )
    status: Mapped[JobShareStatus] = mapped_column(
        Enum(
            JobShareStatus,
            name="jobshare_status",
            create_constraint=True,
            values_callable=lambda enum_cls: [member.value for member in enum_cls],
        ),
        default=JobShareStatus.PENDING,
    )

    __table_args__ = (CheckConstraint("talent_a_id != talent_b_id", name="ck_jobshare_distinct"),)


class Report(Base, TimestampMixin):
    __tablename__ = "reports"

    id: Mapped[uuid.UUID] = uuid_pk()
    reporter_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    reported_user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="en_attente")
    admin_note: Mapped[str | None] = mapped_column(Text)
    handled_by_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    reporter: Mapped[User] = relationship(
        foreign_keys=[reporter_id], back_populates="reports_submitted"
    )
    reported_user: Mapped[User] = relationship(
        foreign_keys=[reported_user_id], back_populates="reports_received"
    )
    handler: Mapped[User | None] = relationship(
        foreign_keys=[handled_by_id], back_populates="reports_handled"
    )


class LoginChallenge(Base):
    __tablename__ = "login_challenges"
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    challenge_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), unique=True, nullable=False)
    code_hash: Mapped[str] = mapped_column(String(255))
    issued_at: Mapped[int] = mapped_column(Integer)
    attempts: Mapped[int] = mapped_column(Integer)
