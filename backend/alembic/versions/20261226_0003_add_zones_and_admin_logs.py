"""Add the zones catalogue and the admin action log.

Revision ID: 20261226_0003
Revises: 20261225_0002
Create Date: 2026-12-26
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy import inspect
from sqlalchemy.dialects import postgresql

revision = "20261226_0003"
down_revision = "20261225_0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # The initial revision creates tables from live metadata: on a fresh
    # database these tables already exist, on an existing one they do not.
    inspector = inspect(op.get_bind())

    if not inspector.has_table("zones"):
        op.create_table(
            "zones",
            sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
            sa.Column("name", sa.String(length=150), nullable=False),
            sa.Column("is_active", sa.Boolean(), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("uq_zones_name_lower", "zones", [sa.text("lower(name)")], unique=True)

    if not inspector.has_table("admin_action_logs"):
        op.create_table(
            "admin_action_logs",
            sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
            sa.Column("admin_id", postgresql.UUID(as_uuid=True), nullable=True),
            sa.Column("action", sa.String(length=50), nullable=False),
            sa.Column("target_type", sa.String(length=50), nullable=False),
            sa.Column("target_id", postgresql.UUID(as_uuid=True), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.ForeignKeyConstraint(["admin_id"], ["users.id"], ondelete="SET NULL"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_admin_action_logs_admin_id", "admin_action_logs", ["admin_id"])
        op.create_index("ix_admin_action_logs_created_at", "admin_action_logs", ["created_at"])


def downgrade() -> None:
    inspector = inspect(op.get_bind())
    if inspector.has_table("admin_action_logs"):
        op.drop_table("admin_action_logs")
    if inspector.has_table("zones"):
        op.drop_table("zones")
