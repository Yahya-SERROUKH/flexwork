import app.models.entities  # noqa: F401
from app.core.database import Base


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
