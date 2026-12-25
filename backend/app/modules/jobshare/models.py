import uuid

from sqlalchemy import CheckConstraint, Enum, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.shared.enums import JobShareStatus
from app.shared.mixins import TimestampMixin, uuid_pk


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

    __table_args__ = (
        CheckConstraint("talent_a_id != talent_b_id", name="ck_jobshare_distinct"),
    )