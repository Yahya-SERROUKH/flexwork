import uuid

import pytest
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.modules.admin.models import AdminActionLog, Zone
from app.modules.users.models import User


def test_zone_is_active_by_default(db: Session) -> None:
    zone = Zone(name="Maârif")
    db.add(zone)
    db.commit()

    assert zone.is_active is True
    assert zone.created_at is not None


def test_zone_name_is_unique_ignoring_case(db: Session) -> None:
    db.add(Zone(name="Gauthier"))
    db.commit()
    db.add(Zone(name="GAUTHIER"))

    with pytest.raises(IntegrityError):
        db.commit()


def test_action_log_records_who_what_when_and_target(db: Session, admin: User) -> None:
    target_id = uuid.uuid4()
    log = AdminActionLog(
        admin_id=admin.id, action="zone.create", target_type="zone", target_id=target_id
    )
    db.add(log)
    db.commit()

    assert (log.admin_id, log.target_id) == (admin.id, target_id)
    assert log.created_at is not None


def test_action_log_has_no_free_text_column() -> None:
    assert set(AdminActionLog.__table__.columns.keys()) == {
        "id",
        "admin_id",
        "action",
        "target_type",
        "target_id",
        "created_at",
    }
