import uuid
from collections import defaultdict
from collections.abc import Iterable
from datetime import date, time
from typing import NamedTuple

from sqlalchemy.orm import Session

from app.modules.availability import repository
from app.modules.talents.models import TalentProfile
from app.shared.exceptions import InvalidRequestError
from app.shared.time import as_utc, local_datetime, utc_now


class Window(NamedTuple):
    start: time
    end: time

    def covers(self, start: time, end: time) -> bool:
        return self.start <= start and end <= self.end


def ensure_valid_slot(day: date, start: time, end: time) -> None:
    if start.tzinfo or end.tzinfo:
        raise InvalidRequestError("Indiquez les heures sans fuseau horaire.")
    if start >= end:
        raise InvalidRequestError("L’heure de fin doit être après l’heure de début.")
    if local_datetime(day, start) <= utc_now():
        raise InvalidRequestError("Ce créneau est déjà passé. Choisissez une date à venir.")


def merge_windows(windows: Iterable[Window]) -> list[Window]:
    """Réunit les créneaux qui se touchent : 8h-12h et 12h-14h couvrent 8h-14h."""
    merged: list[Window] = []
    for window in sorted(windows):
        if merged and window.start <= merged[-1].end:
            merged[-1] = Window(merged[-1].start, max(merged[-1].end, window.end))
        else:
            merged.append(window)
    return merged


def subtract_windows(free: list[Window], busy: Iterable[Window]) -> list[Window]:
    for taken in busy:
        remaining: list[Window] = []
        for window in free:
            if taken.end <= window.start or window.end <= taken.start:
                remaining.append(window)
                continue
            if window.start < taken.start:
                remaining.append(Window(window.start, taken.start))
            if taken.end < window.end:
                remaining.append(Window(taken.end, window.end))
        free = remaining
    return free


def is_paused_on(talent: TalentProfile, day: date) -> bool:
    """Mode Pause / Examens. Une borne absente laisse la pause ouverte de ce côté."""
    if not talent.is_paused:
        return False
    zone = local_datetime(day, time.min).tzinfo
    starts, ends = talent.pause_start_date, talent.pause_end_date
    if starts and day < as_utc(starts).astimezone(zone).date():
        return False
    return not (ends and day > as_utc(ends).astimezone(zone).date())


def find_free_windows(
    session: Session, talents: Iterable[TalentProfile], day: date
) -> dict[uuid.UUID, list[Window]]:
    """Heures libres de chaque talent ce jour-là, missions acceptées déduites."""
    talent_ids = [talent.id for talent in talents if not is_paused_on(talent, day)]
    if not talent_ids:
        return {}

    slots: dict[uuid.UUID, list[Window]] = defaultdict(list)
    # day_of_week : 0 = lundi, comme date.weekday().
    for slot in repository.list_weekday_slots(session, talent_ids, day.weekday()):
        slots[slot.talent_id].append(Window(slot.start_time, slot.end_time))

    busy: dict[uuid.UUID, list[Window]] = defaultdict(list)
    for mission in repository.list_blocking_missions(session, talent_ids, day):
        busy[mission.assigned_talent_id].append(Window(mission.start_time, mission.end_time))

    return {
        talent_id: subtract_windows(merge_windows(windows), busy[talent_id])
        for talent_id, windows in slots.items()
    }
