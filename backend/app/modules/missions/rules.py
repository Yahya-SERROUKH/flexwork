"""Règles de gestion des missions, sans accès à la base."""

from datetime import datetime, time, timedelta
from decimal import ROUND_HALF_UP, Decimal

from app.modules.missions.models import Mission
from app.shared.enums import MissionStatus
from app.shared.time import as_utc, local_datetime, minutes_of

LATE_CANCELLATION_DELAY = timedelta(hours=12)
CANCELLABLE_STATUSES = (MissionStatus.OPEN, MissionStatus.PROPOSED, MissionStatus.ASSIGNED)


def starts_at(mission: Mission) -> datetime:
    return local_datetime(mission.mission_date, mission.start_time)


def ends_at(mission: Mission) -> datetime:
    return local_datetime(mission.mission_date, mission.end_time)


def estimate_amount(start: time, end: time, hourly_rate: Decimal) -> Decimal:
    hours = Decimal(minutes_of(end) - minutes_of(start)) / 60
    return (hours * hourly_rate).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def can_cancel(mission: Mission) -> bool:
    return mission.status in CANCELLABLE_STATUSES


def is_late_cancellation(mission: Mission, moment: datetime) -> bool:
    return as_utc(moment) > starts_at(mission) - LATE_CANCELLATION_DELAY


def can_report_absence(mission: Mission, moment: datetime) -> bool:
    return mission.status == MissionStatus.ASSIGNED and as_utc(moment) >= starts_at(mission)
