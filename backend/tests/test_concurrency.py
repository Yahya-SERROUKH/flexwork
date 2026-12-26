"""Deux requêtes au même instant. Seul PostgreSQL verrouille les lignes, comme en production.

TEST_DATABASE_URL=postgresql+psycopg://... python -m pytest tests/test_concurrency.py
"""

import os
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

import pytest

from app.models import CheckIn, Mission, Review
from app.shared.enums import MissionStatus

from .conftest import QR_TOKEN, SATURDAY, local

pytestmark = pytest.mark.skipif(
    not os.getenv("TEST_DATABASE_URL"), reason="nécessite PostgreSQL (TEST_DATABASE_URL)"
)

REQUESTS = 6


def send_together(send: Callable[[], int]) -> list[int]:
    barrier = Barrier(REQUESTS)

    def run(_: int) -> int:
        barrier.wait()
        return send()

    with ThreadPoolExecutor(REQUESTS) as pool:
        return sorted(pool.map(run, range(REQUESTS)))


def test_a_double_click_sends_one_proposal(api, factory, session) -> None:
    talent = factory.talent()
    body = {
        "talent_id": str(talent.id),
        "skill_id": str(talent.talent_skills[0].skill_id),
        "title": "Service du brunch",
        "description": "Service en salle, tenue noire.",
        "work_mode": "presentiel",
        "location_or_link": "Café Tilila, Gauthier",
        "mission_date": SATURDAY.isoformat(),
        "start_time": "10:00",
        "end_time": "14:00",
    }
    statuses = send_together(lambda: api.post("/missions", json=body).status_code)
    assert statuses == [201] + [409] * (REQUESTS - 1)
    assert session.query(Mission).count() == 1


def test_a_double_scan_starts_the_mission_once(api, factory, cafe, set_now, sent_emails) -> None:
    mission = factory.mission(
        cafe,
        factory.talent(),
        status=MissionStatus.ASSIGNED,
        check_in=CheckIn(qr_token=QR_TOKEN),
    )
    url = f"/checkin/{mission.id}/scan"
    for step, hour in (("debut", 10), ("fin", 14)):
        set_now(local(SATURDAY, hour))
        body = {"code": QR_TOKEN, "step": step}
        statuses = send_together(lambda body=body: api.post(url, json=body).status_code)
        assert statuses == [200] + [409] * (REQUESTS - 1)
    # Une seule invitation à laisser un avis pour chacun.
    assert len(sent_emails) == 2


def test_a_double_click_publishes_one_review(api, factory, cafe, session) -> None:
    mission = factory.mission(cafe, factory.talent(), status=MissionStatus.COMPLETED)
    body = {"rating": 5, "punctuality": 3}
    url = f"/missions/{mission.id}/review"
    statuses = send_together(lambda: api.post(url, json=body).status_code)
    assert statuses == [201] + [409] * (REQUESTS - 1)
    assert session.query(Review).count() == 1


def test_cancelling_and_starting_cannot_both_succeed(api, factory, cafe, set_now, session) -> None:
    set_now(local(SATURDAY, 10))
    mission = factory.mission(
        cafe,
        factory.talent(),
        status=MissionStatus.ASSIGNED,
        check_in=CheckIn(qr_token=QR_TOKEN),
    )
    calls = [
        lambda: api.post(f"/missions/{mission.id}/cancel"),
        lambda: api.post(f"/checkin/{mission.id}/scan", json={"code": QR_TOKEN, "step": "debut"}),
    ] * (REQUESTS // 2)
    statuses = send_together(lambda: calls.pop()().status_code)
    assert statuses == [200] + [409] * (REQUESTS - 1)
    session.refresh(mission)
    assert (mission.status == MissionStatus.CANCELLED) == (mission.check_in.check_in_at is None)
