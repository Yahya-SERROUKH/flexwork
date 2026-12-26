import uuid
from datetime import datetime

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    Enum,
    ForeignKey,
    Integer,
    String,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.shared.enums import UserRole
from app.shared.mixins import TimestampMixin, uuid_pk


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
    totp_enabled: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    totp_secret_encrypted: Mapped[str | None] = mapped_column(String(512))
    totp_pending_secret_encrypted: Mapped[str | None] = mapped_column(String(512))
    totp_last_step: Mapped[int | None] = mapped_column(Integer)
    totp_attempts: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    totp_backup_code_hashes: Mapped[list[str] | None] = mapped_column(JSON)
    email_verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    phone_verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    consent_accepted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    talent_profile: Mapped["TalentProfile | None"] = relationship(
        "TalentProfile", back_populates="user", cascade="all, delete-orphan"
    )
    client_profile: Mapped["ClientProfile | None"] = relationship(
        "ClientProfile", back_populates="user", cascade="all, delete-orphan"
    )
    notifications: Mapped[list["Notification"]] = relationship(
        "Notification", back_populates="recipient"
    )
    reports_submitted: Mapped[list["Report"]] = relationship(
        "Report", foreign_keys="Report.reporter_id", back_populates="reporter"
    )
    reports_received: Mapped[list["Report"]] = relationship(
        "Report", foreign_keys="Report.reported_user_id", back_populates="reported_user"
    )
    reports_handled: Mapped[list["Report"]] = relationship(
        "Report", foreign_keys="Report.handled_by_id", back_populates="handler"
    )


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

    user: Mapped[User] = relationship("User", foreign_keys=[user_id])
    reviewer: Mapped[User | None] = relationship("User", foreign_keys=[reviewed_by_id])


class LoginChallenge(Base):
    """Single pending email code per user (see modules.auth.email_challenge)."""

    __tablename__ = "login_challenges"

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    challenge_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), unique=True, nullable=False)
    code_hash: Mapped[str] = mapped_column(String(255))
    issued_at: Mapped[int] = mapped_column(Integer)
    attempts: Mapped[int] = mapped_column(Integer)
