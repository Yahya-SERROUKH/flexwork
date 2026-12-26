"""create initial FlexWork database schema

Revision ID: 0001_initial
Revises:
Create Date: 2026-12-25
"""

from alembic import op

revision = "0001_initial"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    from app.core.database import Base
    from app.modules.admin import models as admin_models
    from app.modules.availability import models as availability_models
    from app.modules.checkin import models as checkin_models
    from app.modules.clients import models as clients_models
    from app.modules.jobshare import models as jobshare_models
    from app.modules.missions import models as missions_models
    from app.modules.notifications import models as notifications_models
    from app.modules.reviews import models as reviews_models
    from app.modules.talents import models as talents_models
    from app.modules.users import models as users_models

    bind = op.get_bind()
    Base.metadata.create_all(bind=bind)



def downgrade() -> None:
    from app.core.database import Base
    from app.modules.admin import models as admin_models
    from app.modules.availability import models as availability_models
    from app.modules.checkin import models as checkin_models
    from app.modules.clients import models as clients_models
    from app.modules.jobshare import models as jobshare_models
    from app.modules.missions import models as missions_models
    from app.modules.notifications import models as notifications_models
    from app.modules.reviews import models as reviews_models
    from app.modules.talents import models as talents_models
    from app.modules.users import models as users_models

    Base.metadata.drop_all(bind=op.get_bind())
