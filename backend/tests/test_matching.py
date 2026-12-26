from datetime import UTC, datetime
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient

from app.modules.matching.service import compatibility_score
from app.shared.enums import MissionStatus, TalentWorkMode

from .conftest import TODAY, local

SLOT = {"mission_date": "2030-01-19", "start_time": "10:00", "end_time": "14:00"}


def search(api: TestClient, **criteria: object) -> dict:
    response = api.get("/matching/talents", params=SLOT | criteria)
    assert response.status_code == 200, response.text
    return response.json()


def names(results: dict) -> list[str]:
    return [item["first_name"] for item in results["items"]]


def test_only_talents_free_on_the_whole_slot_are_listed(api, factory) -> None:
    factory.talent(first_name="Libre", hours=((9, 20),))
    factory.talent(first_name="Exact", hours=((10, 14),))
    factory.talent(first_name="Contigu", hours=((8, 12), (12, 15)))
    factory.talent(first_name="TropCourt", hours=((10, 13),))
    factory.talent(first_name="Trou", hours=((8, 11), (12, 15)))
    results = search(api)
    assert sorted(names(results)) == ["Contigu", "Exact", "Libre"]
    assert results["total"] == 3


@pytest.mark.parametrize(
    ("status", "is_listed"),
    [
        (MissionStatus.ASSIGNED, False),
        (MissionStatus.IN_PROGRESS, False),
        (MissionStatus.PROPOSED, True),
        (MissionStatus.CANCELLED, True),
        (MissionStatus.REFUSED, True),
    ],
)
def test_only_confirmed_missions_block_the_slot(api, factory, cafe, status, is_listed) -> None:
    factory.mission(cafe, factory.talent(), status=status, hours=(13, 16))
    assert search(api)["total"] == int(is_listed)


def test_back_to_back_missions_do_not_conflict(api, factory, cafe) -> None:
    factory.mission(cafe, factory.talent(), status=MissionStatus.ASSIGNED, hours=(14, 18))
    item = search(api)["items"][0]
    assert (item["free_from"], item["free_until"]) == ("09:00:00", "14:00:00")


def test_paused_disabled_and_priceless_talents_are_hidden(api, factory) -> None:
    factory.talent(is_paused=True)
    factory.talent(is_active=False)
    factory.talent(rate=None)
    assert search(api)["total"] == 0


def test_filters(api, factory) -> None:
    factory.talent(first_name="Inès", skill="Traduction", work_mode=TalentWorkMode.REMOTE, rate=140)
    factory.talent(first_name="Omar", zone="Gauthier", rate=80)
    factory.talent(first_name="Nadia", work_mode=TalentWorkMode.BOTH, rate=85)
    translation = str(factory.skill("Traduction").id)

    assert names(search(api, skill_id=translation)) == ["Inès"]
    assert sorted(names(search(api, mode="distance"))) == ["Inès", "Nadia"]
    assert sorted(names(search(api, mode="presentiel"))) == ["Nadia", "Omar"]
    assert names(search(api, zone="Gauthier")) == ["Omar"]
    assert sorted(names(search(api, max_rate=85))) == ["Nadia", "Omar"]
    assert names(search(api, name="  INES ")) == ["Inès"]
    assert names(search(api, name="%")) == []
    assert names(search(api, sort="tarif")) == ["Omar", "Nadia", "Inès"]


def test_pagination(api, factory) -> None:
    for number in range(3):
        factory.talent(first_name=f"T{number}", rate=70 + number)
    first = search(api, sort="tarif", limit=2)
    second = search(api, sort="tarif", limit=2, offset=2)
    assert (names(first), names(second)) == (["T0", "T1"], ["T2"])
    assert first["total"] == second["total"] == 3


def test_ranking_prefers_reliable_nearby_verified_talents(api, factory, session) -> None:
    factory.talent(first_name="Loin", zone="Anfa", reliability_score=Decimal(3))
    best = factory.talent(first_name="Proche", zone="Gauthier", reliability_score=Decimal(5))
    best.user.email_verified_at = datetime.now(UTC)
    session.commit()

    items = search(api)["items"]
    assert [item["first_name"] for item in items] == ["Proche", "Loin"]
    assert [item["is_verified"] for item in items] == [True, False]
    # 40 + 25 + 20 + 15/3, puis 40×3/5 + 25×0,4 + 20.
    assert [item["compatibility"] for item in items] == [90, 54]


def test_compatibility_weights() -> None:
    zero = {"reliability": 0, "proximity": 0, "rate_fit": 0, "badges": 0}
    assert compatibility_score(**zero | {"reliability": 1}) == 40
    assert compatibility_score(**zero | {"proximity": 1}) == 25
    assert compatibility_score(**zero | {"rate_fit": 1}) == 20
    assert compatibility_score(**zero | {"badges": 5}) == 15


@pytest.mark.parametrize(
    "slot",
    [
        {"start_time": "14:00", "end_time": "10:00"},
        {"start_time": "10:00", "end_time": "10:00"},
        {"mission_date": "2030-01-16"},
        {"start_time": "10:00Z"},
        {"max_rate": "-5"},
        {"mission_date": "demain"},
    ],
)
def test_invalid_slots_are_refused(api, slot: dict) -> None:
    assert api.get("/matching/talents", params=SLOT | slot).status_code == 422


def test_todays_slot_must_not_have_started(api, set_now) -> None:
    today = SLOT | {"mission_date": TODAY.isoformat()}
    assert api.get("/matching/talents", params=today).status_code == 200
    set_now(local(TODAY, 10, 1))
    assert api.get("/matching/talents", params=today).status_code == 422


def test_search_options(api, factory) -> None:
    factory.talent(zone="Maârif", skill="Caisse")
    factory.talent(zone="Anfa", skill="Accueil")
    options = api.get("/matching/options").json()
    assert [skill["name"] for skill in options["skills"]] == ["Accueil", "Caisse"]
    assert options["zones"] == ["Anfa", "Maârif"]
