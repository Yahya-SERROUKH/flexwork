from datetime import date, time

import pytest

from app.models import TalentProfile
from app.modules.availability.service import (
    Window,
    is_paused_on,
    merge_windows,
    subtract_windows,
)

from .conftest import local


def window(start: int, end: int) -> Window:
    return Window(time(start), time(end))


def test_touching_and_overlapping_windows_are_merged() -> None:
    assert merge_windows([window(12, 14), window(8, 12), window(13, 15), window(18, 20)]) == [
        window(8, 15),
        window(18, 20),
    ]


@pytest.mark.parametrize(
    ("busy", "expected"),
    [
        (window(10, 12), [window(8, 10), window(12, 18)]),
        (window(8, 10), [window(10, 18)]),
        (window(16, 20), [window(8, 16)]),
        (window(7, 19), []),
        (window(18, 20), [window(8, 18)]),
    ],
)
def test_busy_windows_are_removed(busy: Window, expected: list[Window]) -> None:
    assert subtract_windows([window(8, 18)], [busy]) == expected


def test_pause_applies_only_between_its_dates() -> None:
    talent = TalentProfile(
        is_paused=True,
        pause_start_date=local(date(2030, 1, 20), 0),
        pause_end_date=local(date(2030, 1, 25), 0),
    )
    assert not is_paused_on(talent, date(2030, 1, 19))
    assert is_paused_on(talent, date(2030, 1, 20))
    assert is_paused_on(talent, date(2030, 1, 25))
    assert not is_paused_on(talent, date(2030, 1, 26))


def test_pause_without_dates_is_open_ended() -> None:
    assert is_paused_on(TalentProfile(is_paused=True), date(2030, 1, 19))
    assert not is_paused_on(TalentProfile(is_paused=False), date(2030, 1, 19))
