"""Règles vérifiées sur des centaines de cas tirés au hasard par Hypothesis."""

from datetime import time
from decimal import Decimal

from hypothesis import assume, given
from hypothesis import strategies as st

from app.modules.availability.service import Window, merge_windows, subtract_windows
from app.modules.checkin.rules import generate_qr_token, matches_token
from app.modules.matching.service import compatibility_score
from app.modules.missions.rules import estimate_amount
from app.modules.talents.service import Reliability

ratios = st.floats(min_value=0, max_value=1)
minutes = st.integers(min_value=0, max_value=24 * 60 - 1)
rates = st.decimals(min_value=1, max_value=1000, places=2)


def at(minute: int) -> time:
    return time(minute // 60, minute % 60)


@st.composite
def windows(draw: st.DrawFn) -> Window:
    start, end = sorted(draw(st.lists(minutes, min_size=2, max_size=2, unique=True)))
    return Window(at(start), at(end))


def is_inside(moment: time, among: list[Window]) -> bool:
    return any(window.start <= moment < window.end for window in among)


@given(free=st.lists(windows(), max_size=6), busy=st.lists(windows(), max_size=6), minute=minutes)
def test_a_minute_is_free_only_when_declared_and_not_booked(free, busy, minute) -> None:
    moment = at(minute)
    remaining = subtract_windows(merge_windows(free), busy)
    assert is_inside(moment, remaining) == (is_inside(moment, free) and not is_inside(moment, busy))


@given(st.lists(windows(), max_size=8))
def test_merged_windows_are_sorted_and_separate(free) -> None:
    merged = merge_windows(free)
    assert all(before.end < after.start for before, after in zip(merged, merged[1:], strict=False))
    assert merge_windows(merged) == merged


@given(ratios, ratios, ratios, st.integers(min_value=0, max_value=10))
def test_compatibility_stays_a_percentage(reliability, proximity, rate_fit, badges) -> None:
    score = compatibility_score(
        reliability=reliability, proximity=proximity, rate_fit=rate_fit, badges=badges
    )
    assert 0 <= score <= 100
    better = compatibility_score(
        reliability=1, proximity=proximity, rate_fit=rate_fit, badges=badges
    )
    assert better >= score


@given(windows(), minutes, rates)
def test_splitting_a_mission_does_not_change_its_price(window, cut, rate) -> None:
    middle = at(cut)
    assume(window.start < middle < window.end)
    whole = estimate_amount(window.start, window.end, rate)
    parts = estimate_amount(window.start, middle, rate) + estimate_amount(middle, window.end, rate)
    assert whole > 0 or window.end.minute - window.start.minute <= 1
    assert abs(whole - parts) <= Decimal("0.01")


@given(st.none() | ratios, st.none() | ratios, st.none() | ratios)
def test_reliability_is_between_its_worst_and_best_component(rating, punctuality, honored) -> None:
    score = Reliability(rating, punctuality, honored).score
    known = [value for value in (rating, punctuality, honored) if value is not None]
    if not known:
        assert score is None
    else:
        assert 5 * min(known) - 1e-9 <= score <= 5 * max(known) + 1e-9


@given(st.text(max_size=60))
def test_a_random_text_never_opens_a_mission(text) -> None:
    token = generate_qr_token()
    assume(text != token)
    assert not matches_token(text, token)
