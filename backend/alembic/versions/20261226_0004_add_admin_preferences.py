"""Add the admin notification preferences.

Revision ID: 20261226_0004
Revises: 20261226_0003
Create Date: 2026-12-26
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy import inspect
from sqlalchemy.dialects import postgresql

revision = "20261226_0004"
down_revision = "20261226_0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # The initial revision creates tables from live metadata: on a fresh
    # database this table already exists, on an existing one it does not.
    if not inspect(op.get_bind()).has_table("admin_preferences"):
        op.create_table(
            "admin_preferences",
            sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
            sa.Column("notify_badges", sa.Boolean(), nullable=False),
            sa.Column("notify_reports", sa.Boolean(), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("user_id"),
        )


def downgrade() -> None:
    if inspect(op.get_bind()).has_table("admin_preferences"):
        op.drop_table("admin_preferences")
