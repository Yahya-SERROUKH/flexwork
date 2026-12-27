import uuid
from datetime import timedelta

import pytest

from app.models import CheckIn, Review
from app.modules.missions.rules import starts_at
from app.modules.talents.service import Reliability, compute_reliability
from app.shared.enums import CancellationKind, MissionStatus

from .conftest import TODAY


def test_public_profile_hides_contact_details(api, factory) -> None:
    talent = factory.talent()
    response = api.get(f"/talents/{talent.id}")
    assert response.status_code == 200
    body = response.json()
    assert body["skills"][0]["name"] == "Service en salle"
    assert body["skills"][0]["hourly_rate"] == 75
    assert len(body["weekly_slots"]) == 7
    assert body["reliability"]["score"] is None
    assert talent.user.email not in response.text
    assert "phone" not in response.text and "password" not in response.text


def test_unknown_or_disabled_talent_is_not_found(api, factory) -> None:
    assert api.get(f"/talents/{uuid.uuid4()}").status_code == 404
    assert api.get(f"/talents/{factory.talent(is_active=False).id}").status_code == 404


def test_favorites_are_idempotent_and_private(api, factory) -> None:
    talent = factory.talent()
    url = f"/clients/me/favorites/{talent.id}"
    for _ in range(2):
        assert api.put(url).status_code == 204
        assert api.get(f"/talents/{talent.id}").json()["is_favorite"] is True
    for _ in range(2):
        assert api.delete(url).status_code == 204
        assert api.get(f"/talents/{talent.id}").json()["is_favorite"] is False
    assert api.put(f"/clients/me/favorites/{uuid.uuid4()}").status_code == 404


def test_reliability_score_weights() -> None:
    assert Reliability(1, 1, 1).score == pytest.approx(5)
    assert Reliability(0.8, 0.5, 1).score == pytest.approx(5 * (0.4 + 0.15 + 0.2))
    assert Reliability(None, 1, 0.5).score == pytest.approx(5 * (0.3 + 0.1) / 0.5)
    assert Reliability(None, None, None).score is None


def test_reliability_uses_reviews_punctuality_and_kept_missions(session, factory, cafe) -> None:
    talent = factory.talent()

    def past_mission(week: int, minutes_late: int):
        mission = factory.mission(
            cafe, talent, status=MissionStatus.COMPLETED, day=TODAY - timedelta(weeks=week)
        )
        arrival = starts_at(mission) + timedelta(minutes=minutes_late)
        session.add(
            CheckIn(
                mission_id=mission.id,
                check_in_at=arrival,
                check_out_at=arrival + timedelta(hours=4),
            )
        )
        return mission

    reviewed = past_mission(1, minutes_late=5)
    past_mission(2, minutes_late=20)
    session.add(
        Review(mission_id=reviewed.id, author_id=cafe.user_id, target_id=talent.user_id, rating=4)
    )
    for kind, notice in (
        (CancellationKind.TALENT, timedelta(hours=2)),  # tardive : pénalise
        (CancellationKind.TALENT, timedelta(hours=48)),  # à temps : sans effet
        (CancellationKind.CLIENT, timedelta(hours=2)),  # le talent n'y est pour rien
    ):
        cancelled = factory.mission(cafe, talent, status=MissionStatus.CANCELLED)
        cancelled.cancelled_at = starts_at(cancelled) - notice
        cancelled.cancellation_kind = kind.value
    session.commit()

    reliability = compute_reliability(session, talent)
    assert reliability.client_rating == pytest.approx(0.8)
    assert reliability.punctuality == pytest.approx(0.5)
    assert reliability.honored == pytest.approx(2 / 3)
