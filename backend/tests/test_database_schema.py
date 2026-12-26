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


def test_flexwork_metadata_contains_core_tables() -> None:
    table_names = set(Base.metadata.tables)

    assert {
        "users",
        "talent_profiles",
        "client_profiles",
        "skills",
        "missions",
        "applications",
        "notifications",
        "check_in_out",
        "reviews",
    }.issubset(table_names)


def test_talent_profile_has_design_fields() -> None:
    talent_profiles = Base.metadata.tables["talent_profiles"]

    assert {"hourly_rate", "flash_active"}.issubset(talent_profiles.columns.keys())
