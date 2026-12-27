"""Add the mission schedule, the direct proposal statuses and cancellation tracking.

Revision ID: 20261225_0003
Revises: 0008_legacy_defaults
Create Date: 2026-12-25
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy import inspect

revision = "20261225_0003"
down_revision = "0008_legacy_defaults"
branch_labels = None
depends_on = None

CHECK_NAME = "ck_mission_time_range"
INDEX_NAME = "ix_missions_talent_date"


def _new_columns() -> list[sa.Column]:
    return [
        sa.Column("mission_date", sa.Date(), nullable=False),
        sa.Column("start_time", sa.Time(), nullable=False),
        sa.Column("end_time", sa.Time(), nullable=False),
        sa.Column("cancelled_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("cancellation_kind", sa.String(30), nullable=True),
    ]


def upgrade() -> None:
    op.execute("ALTER TYPE mission_status ADD VALUE IF NOT EXISTS 'proposee'")
    op.execute("ALTER TYPE mission_status ADD VALUE IF NOT EXISTS 'refusee'")

    # The initial revision creates tables from live metadata: on a fresh
    # database everything below already exists.
    inspector = inspect(op.get_bind())
    existing = {column["name"] for column in inspector.get_columns("missions")}
    checks = {check["name"] for check in inspector.get_check_constraints("missions")}
    indexes = {index["name"] for index in inspector.get_indexes("missions")}

    for column in _new_columns():
        if column.name not in existing:
            op.add_column("missions", column)
    if CHECK_NAME not in checks:
        op.create_check_constraint(CHECK_NAME, "missions", "start_time < end_time")
    if INDEX_NAME not in indexes:
        op.create_index(INDEX_NAME, "missions", ["assigned_talent_id", "mission_date"])


def downgrade() -> None:
    # PostgreSQL cannot remove enum values: 'proposee' and 'refusee' are kept.
    op.drop_index(INDEX_NAME, table_name="missions")
    op.drop_constraint(CHECK_NAME, "missions", type_="check")
    for column in reversed(_new_columns()):
        op.drop_column("missions", column.name)
