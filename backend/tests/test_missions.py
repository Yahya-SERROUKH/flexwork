import uuid
from datetime import time
from decimal import Decimal

import pytest

from app.models import Mission
from app.modules.missions.rules import estimate_amount
from app.shared.enums import CancellationKind, MissionMode, MissionStatus, TalentWorkMode

from .conftest import SATURDAY, TODAY, local


def proposal(talent, **values: object) -> dict:
    return {
        "talent_id": str(talent.id),
        "skill_id": str(talent.talent_skills[0].skill_id),
        "title": "Service du brunch",
        "description": "Service en salle, tenue noire.",
        "work_mode": "presentiel",
        "location_or_link": "Café Tilila, Gauthier",
        "mission_date": SATURDAY.isoformat(),
        "start_time": "10:00",
        "end_time": "14:00",
    } | values


def test_estimated_amount() -> None:
    assert estimate_amount(time(10), time(14), Decimal(75)) == Decimal("300.00")
    assert estimate_amount(time(10), time(11, 20), Decimal(70)) == Decimal("93.33")


def test_propose_a_mission(api, factory, cafe, sent_emails) -> None:
    talent = factory.talent()
    # Un montant envoyé par le navigateur est ignoré.
    response = api.post("/missions", json=proposal(talent, hourly_rate=1, estimated_amount=1))
    assert response.status_code == 201, response.text
    mission = response.json()
    assert mission["status"] == "proposee"
    assert mission["hourly_rate"] == 75
    assert mission["estimated_amount"] == 300
    assert mission["skills"] == ["Service en salle"]
    assert mission["talent"]["first_name"] == "Yassine"

    listed = api.get("/missions").json()
    assert [item["id"] for item in listed["items"]] == [mission["id"]]
    assert {to for to, _ in sent_emails} == {talent.user.email, cafe.user.email}
    notifications = api.get("/notifications").json()
    assert notifications["unread_count"] == 1
    assert notifications["items"][0]["type"] == "proposition_envoyee"


def test_notifications_can_be_marked_as_read(api, factory) -> None:
    api.post("/missions", json=proposal(factory.talent()))
    assert api.post("/notifications/read").status_code == 204
    notifications = api.get("/notifications").json()
    assert notifications["unread_count"] == 0
    assert notifications["items"][0]["is_read"] is True


def test_skill_rate_wins_over_the_general_rate(api, factory, session) -> None:
    talent = factory.talent(rate=75)
    talent.talent_skills[0].hourly_rate = Decimal("90.50")
    session.commit()
    mission = api.post("/missions", json=proposal(talent)).json()
    assert (mission["hourly_rate"], mission["estimated_amount"]) == (90.5, 362)


def test_a_busy_or_paused_talent_cannot_be_booked(api, factory, cafe) -> None:
    busy = factory.talent()
    factory.mission(cafe, busy, status=MissionStatus.ASSIGNED, hours=(12, 16))
    paused = factory.talent(is_paused=True)
    for talent in (busy, paused):
        assert api.post("/missions", json=proposal(talent)).status_code == 409
    outside_hours = proposal(factory.talent(hours=((9, 13),)))
    assert api.post("/missions", json=outside_hours).status_code == 409


def test_the_same_proposal_is_not_sent_twice(api, factory) -> None:
    talent = factory.talent()
    assert api.post("/missions", json=proposal(talent)).status_code == 201
    assert api.post("/missions", json=proposal(talent)).status_code == 409
    later = proposal(talent, start_time="14:00", end_time="16:00")
    assert api.post("/missions", json=later).status_code == 201


@pytest.mark.parametrize(
    "values",
    [
        {"title": "  a "},
        {"title": "Service\r\nBcc: pirate@example.com"},
        {"title": "x" * 121},
        {"description": "court"},
        {"location_or_link": "  "},
        {"start_time": "14:00", "end_time": "10:00"},
        {"mission_date": "2030-01-10"},
        {"work_mode": "distance"},
        {"skill_id": str(uuid.uuid4())},
    ],
)
def test_invalid_proposals_are_refused(api, factory, session, values: dict) -> None:
    assert api.post("/missions", json=proposal(factory.talent(), **values)).status_code == 422
    assert session.query(Mission).count() == 0


@pytest.mark.parametrize(
    ("link", "status"),
    [
        ("https://meet.example.com/abc", 201),
        ("javascript:alert(1)", 422),
        ("Café Tilila", 422),
    ],
)
def test_remote_missions_need_a_web_link(api, factory, link: str, status: int) -> None:
    talent = factory.talent(work_mode=TalentWorkMode.BOTH)
    body = proposal(talent, work_mode="distance", location_or_link=link)
    assert api.post("/missions", json=body).status_code == status


def test_propose_to_an_unknown_talent(api, factory) -> None:
    body = proposal(factory.talent(), talent_id=str(uuid.uuid4()))
    assert api.post("/missions", json=body).status_code == 404


def test_missions_are_filtered_sorted_and_paginated(api, factory, cafe) -> None:
    talent = factory.talent()
    old = factory.mission(cafe, talent, status=MissionStatus.COMPLETED, day=TODAY)
    new = factory.mission(cafe, talent, status=MissionStatus.PROPOSED)
    factory.mission(cafe, None, status=MissionStatus.OPEN, day=TODAY, hours=(8, 9))

    everything = api.get("/missions").json()
    assert everything["total"] == 3
    assert [item["id"] for item in everything["items"]][:2] == [str(new.id), str(old.id)]
    chosen = api.get("/missions", params={"status": ["terminee", "annulee"]}).json()
    assert [item["id"] for item in chosen["items"]] == [str(old.id)]
    assert len(api.get("/missions", params={"limit": 2, "offset": 2}).json()["items"]) == 1
    assert api.get("/missions", params={"status": "inconnu"}).status_code == 422


def test_another_clients_mission_is_invisible(api, factory, session) -> None:
    stranger = factory.client(company_name="Boutique Nejma")
    mission = factory.mission(stranger, factory.talent(), status=MissionStatus.ASSIGNED)
    url = f"/missions/{mission.id}"
    assert api.get("/missions").json()["total"] == 0
    assert api.get(url).status_code == 404
    assert api.post(f"{url}/cancel").status_code == 404
    assert api.post(f"{url}/absence").status_code == 404
    scan = {"code": "peu importe", "step": "debut"}
    assert api.post(f"/checkin/{mission.id}/scan", json=scan).status_code == 404
    session.refresh(mission)
    assert mission.status == MissionStatus.ASSIGNED


@pytest.mark.parametrize("status", [MissionStatus.PROPOSED, MissionStatus.ASSIGNED])
def test_cancel_before_the_start(api, factory, cafe, session, sent_emails, status) -> None:
    talent = factory.talent()
    mission = factory.mission(cafe, talent, status=status)
    response = api.post(f"/missions/{mission.id}/cancel")
    assert response.status_code == 200
    assert response.json()["status"] == "annulee"
    session.refresh(mission)
    assert mission.cancellation_kind == CancellationKind.CLIENT
    assert mission.cancelled_at is not None
    assert [to for to, _ in sent_emails] == [talent.user.email]
    assert api.post(f"/missions/{mission.id}/cancel").status_code == 409


@pytest.mark.parametrize(
    "status", [MissionStatus.IN_PROGRESS, MissionStatus.COMPLETED, MissionStatus.REFUSED]
)
def test_a_started_or_closed_mission_cannot_be_cancelled(api, factory, cafe, status) -> None:
    mission = factory.mission(cafe, factory.talent(), status=status)
    assert api.get(f"/missions/{mission.id}").json()["can_cancel"] is False
    assert api.post(f"/missions/{mission.id}/cancel").status_code == 409


def test_late_cancellation_flag(api, factory, cafe, set_now) -> None:
    mission = factory.mission(cafe, factory.talent(), status=MissionStatus.ASSIGNED)
    url = f"/missions/{mission.id}"
    set_now(local(SATURDAY.replace(day=18), 22))  # 12 h pile avant 10h
    assert api.get(url).json()["is_late_cancellation"] is False
    set_now(local(SATURDAY.replace(day=18), 22, 1))
    assert api.get(url).json()["is_late_cancellation"] is True


def test_report_an_absence(api, factory, cafe, session, set_now) -> None:
    talent = factory.talent(reliability_score=Decimal(5))
    mission = factory.mission(cafe, talent, status=MissionStatus.ASSIGNED, mode=MissionMode.REMOTE)
    url = f"/missions/{mission.id}/absence"
    assert api.post(url).status_code == 409

    set_now(local(SATURDAY, 10, 0))
    assert api.get(f"/missions/{mission.id}").json()["can_report_absence"] is True
    response = api.post(url)
    assert response.status_code == 200
    assert response.json()["status"] == "annulee"
    session.refresh(talent)
    assert talent.reliability_score == 0
    assert api.post(url).status_code == 409
