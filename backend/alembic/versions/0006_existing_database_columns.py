"""Bring older local databases up to the current auth and availability schema.

Revision ID: 0006_existing_database_columns
Revises: 0005_admin_totp
"""

import sqlalchemy as sa
from alembic import op

revision = "0006_existing_database_columns"
down_revision = "0005_admin_totp"
branch_labels = None
depends_on = None


def _add_missing_columns(table_name: str, columns: dict[str, sa.types.TypeEngine]) -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if not inspector.has_table(table_name):
        return

    existing = {column["name"] for column in inspector.get_columns(table_name)}
    for name, column_type in columns.items():
        if name not in existing:
            op.add_column(table_name, sa.Column(name, column_type, nullable=True))


def upgrade() -> None:
    _add_missing_columns(
        "users",
        {
            "phone_number": sa.String(30),
            "profile_picture": sa.String(500),
            "email_verified_at": sa.DateTime(timezone=True),
            "phone_verified_at": sa.DateTime(timezone=True),
            "consent_accepted_at": sa.DateTime(timezone=True),
        },
    )

    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if inspector.has_table("time_slots"):
        existing = {column["name"] for column in inspector.get_columns("time_slots")}
        if "day_of_week" not in existing:
            op.add_column(
                "time_slots",
                sa.Column(
                    "day_of_week", sa.Integer(), nullable=False, server_default=sa.text("0")
                ),
            )


def downgrade() -> None:
    # Compatibility migration: some columns may already have existed before
    # this revision, so dropping them could remove valid user data.
    pass
