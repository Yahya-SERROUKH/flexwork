"""Align legacy local tables with the modular SQLAlchemy models.

Revision ID: 0007_align_schema
Revises: 0006_existing_database_columns
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0007_align_schema"
down_revision = "0006_existing_database_columns"
branch_labels = None
depends_on = None


def _existing_columns(table_name: str) -> set[str]:
    inspector = sa.inspect(op.get_bind())
    if not inspector.has_table(table_name):
        return set()
    return {column["name"] for column in inspector.get_columns(table_name)}


def _add_nullable_columns(table_name: str, definitions: dict[str, sa.types.TypeEngine]) -> None:
    existing = _existing_columns(table_name)
    for name, column_type in definitions.items():
        if name not in existing:
            op.add_column(table_name, sa.Column(name, column_type, nullable=True))


def upgrade() -> None:
    _add_nullable_columns("reports", {"admin_note": sa.Text()})
    _add_nullable_columns("client_profiles", {"zone": sa.String(150)})
    _add_nullable_columns(
        "missions",
        {
            "zone": sa.String(150),
            "work_mode": postgresql.ENUM(
                "presentiel", "distance", name="mission_mode", create_type=False
            ),
        },
    )

    mission_columns = _existing_columns("missions")
    if "work_mode" in mission_columns and "mode" in mission_columns:
        op.execute("UPDATE missions SET work_mode = mode WHERE work_mode IS NULL")
    if "work_mode" in mission_columns:
        op.execute(
            "UPDATE missions SET work_mode = 'presentiel'::mission_mode "
            "WHERE work_mode IS NULL"
        )
        op.alter_column("missions", "work_mode", nullable=False)

    _add_nullable_columns(
        "applications",
        {
            "recommendation_message": sa.Text(),
            "applied_at": sa.DateTime(timezone=True),
        },
    )
    if "applied_at" in _existing_columns("applications"):
        op.execute("UPDATE applications SET applied_at = now() WHERE applied_at IS NULL")
        op.alter_column("applications", "applied_at", nullable=False)

    _add_nullable_columns(
        "talent_profiles",
        {
            "status_label": sa.String(30),
            "zone": sa.String(150),
            "pause_start_date": sa.DateTime(timezone=True),
            "pause_end_date": sa.DateTime(timezone=True),
        },
    )
    profile_columns = _existing_columns("talent_profiles")
    if "status_label" in profile_columns and "status" in profile_columns:
        op.execute(
            "UPDATE talent_profiles SET status_label = status::text "
            "WHERE status_label IS NULL"
        )
    op.execute(
        "UPDATE talent_profiles SET status_label = 'disponible' "
        "WHERE status_label IS NULL"
    )
    op.alter_column("talent_profiles", "status_label", nullable=False)

    _add_nullable_columns(
        "talent_skills",
        {
            "description": sa.Text(),
            "hourly_rate": sa.Numeric(10, 2),
            "work_mode": sa.String(30),
        },
    )
    op.execute(
        "UPDATE talent_skills SET work_mode = 'presentiel' WHERE work_mode IS NULL"
    )
    op.alter_column("talent_skills", "work_mode", nullable=False)

    time_slot_columns = _existing_columns("time_slots")
    if "mission_id" not in time_slot_columns:
        op.add_column(
            "time_slots",
            sa.Column(
                "mission_id",
                postgresql.UUID(as_uuid=True),
                sa.ForeignKey("missions.id", ondelete="SET NULL"),
                nullable=True,
            ),
        )

    from app.modules.checkin.models import CheckIn

    CheckIn.__table__.create(bind=op.get_bind(), checkfirst=True)


def downgrade() -> None:
    # The revision fills gaps in an existing database; it does not own those
    # tables and therefore must not remove columns or user data on downgrade.
    pass
