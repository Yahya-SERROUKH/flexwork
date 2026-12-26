from datetime import UTC, date, datetime, time
from zoneinfo import ZoneInfo

from app.core.config import get_settings


def utc_now() -> datetime:
    return datetime.now(UTC)


def local_datetime(day: date, moment: time) -> datetime:
    """Date et heure saisies par un utilisateur, dans le fuseau de la plateforme."""
    return datetime.combine(day, moment, tzinfo=ZoneInfo(get_settings().timezone))


def as_utc(value: datetime) -> datetime:
    """Les dates sont stockées en UTC ; certaines bases les relisent sans fuseau."""
    return value.replace(tzinfo=UTC) if value.tzinfo is None else value.astimezone(UTC)


def minutes_of(moment: time) -> int:
    return moment.hour * 60 + moment.minute


def format_hour(moment: time) -> str:
    return f"{moment.hour}h{moment.minute:02d}" if moment.minute else f"{moment.hour}h"
