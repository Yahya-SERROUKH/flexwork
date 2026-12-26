"""Persist mission dates and availability offers."""
import sqlalchemy as sa
from alembic import op

revision = "0003_schedule"
down_revision = "20261225_0002"
branch_labels = None
depends_on = None

columns = {
    "time_slots": {"category": sa.String(100), "hourly_rate": sa.Numeric(10, 2)},
    "missions": {"scheduled_date": sa.Date(), "start_time": sa.Time(), "end_time": sa.Time()},
}


def upgrade():
    inspector = sa.inspect(op.get_bind())
    for table, definitions in columns.items():
        existing = {column["name"] for column in inspector.get_columns(table)}
        for name, column_type in definitions.items():
            if name not in existing:
                op.add_column(table, sa.Column(name, column_type, nullable=True))


def downgrade():
    for table, definitions in columns.items():
        for name in definitions:
            op.drop_column(table, name)
