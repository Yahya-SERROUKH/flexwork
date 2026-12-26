"""Add administrator TOTP (Google Authenticator) columns to users."""

import sqlalchemy as sa
from alembic import op

revision = "0005_admin_totp"
down_revision = "0004_login_challenges"
branch_labels = None
depends_on = None

COLUMNS = {
    "totp_enabled": sa.Boolean(),
    "totp_secret_encrypted": sa.String(512),
    "totp_pending_secret_encrypted": sa.String(512),
    "totp_last_step": sa.Integer(),
    "totp_attempts": sa.Integer(),
    "totp_backup_code_hashes": sa.JSON(),
}
SERVER_DEFAULTS = {"totp_enabled": sa.false(), "totp_attempts": sa.text("0")}


def upgrade() -> None:
    inspector = sa.inspect(op.get_bind())
    existing = {column["name"] for column in inspector.get_columns("users")}
    for name, column_type in COLUMNS.items():
        if name not in existing:
            op.add_column(
                "users",
                sa.Column(
                    name,
                    column_type,
                    nullable=name not in SERVER_DEFAULTS,
                    server_default=SERVER_DEFAULTS.get(name),
                ),
            )


def downgrade() -> None:
    for name in COLUMNS:
        op.drop_column("users", name)
