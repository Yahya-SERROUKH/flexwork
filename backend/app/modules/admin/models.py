import enum
import uuid
from datetime import UTC, datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, Index, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.shared.mixins import TimestampMixin, uuid_pk


class ReportStatus(str, enum.Enum):
    PENDING = "en_attente"
    RESOLVED = "traite"
    REJECTED = "rejete"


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

    reporter: Mapped["User"] = relationship(
        "User", foreign_keys=[reporter_id], back_populates="reports_submitted"
    )
    reported_user: Mapped["User"] = relationship(
        "User", foreign_keys=[reported_user_id], back_populates="reports_received"
    )
    handler: Mapped["User | None"] = relationship(
        "User", foreign_keys=[handled_by_id], back_populates="reports_handled"
    )


class Zone(Base, TimestampMixin):
    """Zone du catalogue. Elle est désactivée, jamais supprimée."""

    __tablename__ = "zones"

    id: Mapped[uuid.UUID] = uuid_pk()
    name: Mapped[str] = mapped_column(String(150), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    # « Maârif » et « maârif » désignent la même zone.
    __table_args__ = (Index("uq_zones_name_lower", func.lower(name), unique=True),)


class AdminActionLog(Base):
    """Journal des actions d'administration, sans donnée sensible (loi 09-08)."""

    __tablename__ = "admin_action_logs"

    id: Mapped[uuid.UUID] = uuid_pk()
    admin_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), index=True
    )
    action: Mapped[str] = mapped_column(String(50), nullable=False)
    target_type: Mapped[str] = mapped_column(String(50), nullable=False)
    # Pas de clé étrangère : la trace doit rester après la suppression de la cible.
    target_id: Mapped[uuid.UUID] = mapped_column(nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(UTC), index=True
    )


class AdminPreferences(Base, TimestampMixin):
    """Notifications choisies par un admin. Sans ligne, tout est activé."""

    __tablename__ = "admin_preferences"

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    notify_badges: Mapped[bool] = mapped_column(Boolean, default=True)
    notify_reports: Mapped[bool] = mapped_column(Boolean, default=True)
