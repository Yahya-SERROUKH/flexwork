"""Make legacy required columns compatible with current ORM inserts.

Revision ID: 0008_legacy_defaults
Revises: 0007_align_schema
"""

import sqlalchemy as sa
from alembic import op

revision = "0008_legacy_defaults"
down_revision = "0007_align_schema"
branch_labels = None
depends_on = None


def _has_column(table_name: str, column_name: str) -> bool:
    inspector = sa.inspect(op.get_bind())
    return inspector.has_table(table_name) and column_name in {
        column["name"] for column in inspector.get_columns(table_name)
    }


def upgrade() -> None:
    # The old schema kept these fields as NOT NULL although the current ORM
    # writes their replacements (status_label and work_mode).
    if _has_column("talent_profiles", "status"):
        op.alter_column("talent_profiles", "status", server_default="disponible")
    if _has_column("missions", "mode"):
        op.alter_column(
            "missions", "mode", server_default=sa.text("'presentiel'::mission_mode")
        )

    # Current mission scheduling uses scheduled_date/start_time/end_time.
    for column_name in ("start_at", "end_at"):
        if _has_column("missions", column_name):
            op.alter_column("missions", column_name, nullable=True)

    # Old tables have extra required IDs/timestamps absent from current ORM
    # models. Server defaults let those models insert without discarding data.
    for table_name in ("applications", "favorites", "reviews", "talent_skills"):
        if _has_column(table_name, "id"):
            op.alter_column(
                table_name,
                "id",
                server_default=sa.text("gen_random_uuid()"),
            )
        for column_name in ("created_at", "updated_at"):
            if _has_column(table_name, column_name):
                op.alter_column(
                    table_name,
                    column_name,
                    server_default=sa.func.now(),
                )

    if _has_column("time_slots", "is_recurring"):
        op.alter_column("time_slots", "is_recurring", server_default=sa.false())


def downgrade() -> None:
    # Defaults and nullable compatibility are retained to avoid breaking
    # records created while this migration was active.
    pass
