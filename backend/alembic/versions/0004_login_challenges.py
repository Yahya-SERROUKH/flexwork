"""Single-use email login challenges."""
from alembic import op
from app.modules.users.models import LoginChallenge

revision = "0004_login_challenges"
down_revision = "0003_schedule"
branch_labels = None
depends_on = None


def upgrade():
    LoginChallenge.__table__.create(op.get_bind(), checkfirst=True)


def downgrade():
    LoginChallenge.__table__.drop(op.get_bind(), checkfirst=True)
