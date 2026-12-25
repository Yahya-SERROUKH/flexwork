"""Add the mission skill requirement join table.

Revision ID: 20261225_0002
Revises: 6343be37e302
Create Date: 2026-12-25
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql
from sqlalchemy import inspect

revision = "20261225_0002"
down_revision = "6343be37e302"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # The original initial revision creates tables from live metadata. A fresh
    # database may already have this table, while an existing one may not.
    if not inspect(op.get_bind()).has_table("mission_skills"):
        op.create_table(
            "mission_skills",
            sa.Column("mission_id", postgresql.UUID(as_uuid=True), nullable=False),
            sa.Column("skill_id", postgresql.UUID(as_uuid=True), nullable=False),
            sa.ForeignKeyConstraint(["mission_id"], ["missions.id"], ondelete="CASCADE"),
            sa.ForeignKeyConstraint(["skill_id"], ["skills.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("mission_id", "skill_id"),
        )


def downgrade() -> None:
    if inspect(op.get_bind()).has_table("mission_skills"):
        op.drop_table("mission_skills")
