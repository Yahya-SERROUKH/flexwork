"""Keep the original revision chain compatible with the MCD schema.

Revision ID: 6343be37e302
Revises: 0001_initial

The initial migration creates the complete schema from the current metadata.
This revision is intentionally empty so a fresh database does not try to add
columns that are already present.
"""

from alembic import op

revision = "6343be37e302"
down_revision = "0001_initial"
branch_labels = None
depends_on = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
