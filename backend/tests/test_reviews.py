import pytest

from app.models import Review
from app.shared.enums import MissionStatus

from .conftest import log_in

REVIEW = {"rating": 4, "punctuality": 3, "comment": "  Très bon service.  "}


@pytest.fixture
def mission(factory, cafe):
    return factory.mission(cafe, factory.talent(), status=MissionStatus.COMPLETED)


def test_review_a_talent(api, mission, session, sent_emails) -> None:
    response = api.post(f"/missions/{mission.id}/review", json=REVIEW)
    assert response.status_code == 201, response.text
    review = response.json()["review"]
    assert (review["rating"], review["punctuality"]) == (4, 3)
    assert review["comment"] == "Très bon service."

    talent = mission.assigned_talent
    session.refresh(talent)
    assert talent.reliability_score == 4
    assert [to for to, _ in sent_emails] == [talent.user.email]

    shown = api.get(f"/talents/{talent.id}").json()["reviews"]
    assert [(item["author"], item["rating"]) for item in shown] == [("Café Tilila", 4)]


def test_only_one_review_per_mission(api, mission, session) -> None:
    assert api.post(f"/missions/{mission.id}/review", json=REVIEW).status_code == 201
    again = api.post(f"/missions/{mission.id}/review", json=REVIEW | {"rating": 1})
    assert again.status_code == 409
    assert [review.rating for review in session.query(Review)] == [4]


@pytest.mark.parametrize("status", [s for s in MissionStatus if s != MissionStatus.COMPLETED])
def test_only_a_completed_mission_can_be_reviewed(api, factory, cafe, status) -> None:
    talent = None if status == MissionStatus.OPEN else factory.talent()
    mission = factory.mission(cafe, talent, status=status)
    assert api.post(f"/missions/{mission.id}/review", json=REVIEW).status_code == 409


@pytest.mark.parametrize(
    "values",
    [
        {"rating": 0},
        {"rating": 6},
        {"rating": 4.5},
        {"rating": None},
        {"punctuality": 0},
        {"punctuality": 4},
        {"comment": "x" * 1001},
        {"comment": "a\x00b"},
    ],
)
def test_invalid_reviews_are_refused(api, mission, session, values: dict) -> None:
    assert api.post(f"/missions/{mission.id}/review", json=REVIEW | values).status_code == 422
    assert session.query(Review).count() == 0


def test_an_empty_comment_is_allowed(api, mission) -> None:
    review = api.post(f"/missions/{mission.id}/review", json=REVIEW | {"comment": "   "}).json()
    assert review["review"]["comment"] is None


def test_a_client_cannot_review_for_another(anonymous, factory, mission) -> None:
    log_in(anonymous, factory.client("Boutique Nejma").user)
    assert anonymous.post(f"/missions/{mission.id}/review", json=REVIEW).status_code == 404


def test_the_talents_own_review_is_not_mistaken_for_the_clients(api, mission, session) -> None:
    talent_user, client_user = mission.assigned_talent.user, mission.client.user
    session.add(
        Review(mission_id=mission.id, author_id=talent_user.id, target_id=client_user.id, rating=2)
    )
    session.commit()
    assert api.get(f"/missions/{mission.id}").json()["review"] is None
    assert api.post(f"/missions/{mission.id}/review", json=REVIEW).status_code == 201


def test_filter_missions_by_review(api, factory, cafe, mission) -> None:
    other = factory.mission(cafe, mission.assigned_talent, status=MissionStatus.COMPLETED)
    api.post(f"/missions/{mission.id}/review", json=REVIEW)

    def ids(reviewed: str) -> list[str]:
        page = api.get(f"/missions?status=terminee&reviewed={reviewed}").json()
        assert page["total"] == len(page["items"])
        return [item["id"] for item in page["items"]]

    assert ids("true") == [str(mission.id)]
    assert ids("false") == [str(other.id)]
