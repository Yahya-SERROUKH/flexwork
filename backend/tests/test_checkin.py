import pytest

from app.models import CheckIn
from app.modules.checkin.rules import generate_qr_token, matches_token
from app.shared.enums import MissionMode, MissionStatus

from .conftest import QR_TOKEN, SATURDAY, local


@pytest.fixture
def mission(factory, cafe):
    return factory.mission(
        cafe,
        factory.talent(),
        status=MissionStatus.ASSIGNED,
        check_in=CheckIn(qr_token=QR_TOKEN),
    )


def scan(api, mission, step: str, code: str = QR_TOKEN):
    return api.post(f"/checkin/{mission.id}/scan", json={"code": code, "step": step})


def test_full_onsite_check_in(api, mission, set_now, session, sent_emails) -> None:
    set_now(local(SATURDAY, 9, 58))
    started = scan(api, mission, "debut")
    assert started.status_code == 200, started.text
    assert started.json()["status"] == "en_cours"
    assert started.json()["check_in_at"] is not None

    # Un double scan ne termine pas la mission.
    assert scan(api, mission, "debut").status_code == 409

    set_now(local(SATURDAY, 14, 2))
    ended = scan(api, mission, "fin")
    assert ended.status_code == 200, ended.text
    assert ended.json()["status"] == "terminee"
    assert ended.json()["check_out_at"] is not None
    assert scan(api, mission, "fin").status_code == 409

    assert len(sent_emails) == 2
    talent = mission.assigned_talent
    session.refresh(talent)
    assert talent.reliability_score == 5
    assert api.get(f"/talents/{talent.id}").json()["completed_missions"] == 1


@pytest.mark.parametrize(
    ("hour", "minute", "status"), [(9, 29, 409), (9, 30, 200), (14, 0, 200), (14, 1, 409)]
)
def test_check_in_window(api, mission, set_now, hour: int, minute: int, status: int) -> None:
    set_now(local(SATURDAY, hour, minute))
    assert scan(api, mission, "debut").status_code == status


def test_wrong_code_changes_nothing(api, mission, set_now, session) -> None:
    set_now(local(SATURDAY, 10))
    for code in ("AUTRE-CODE", "é", "----"):
        assert scan(api, mission, "debut", code).status_code == 422
    session.refresh(mission)
    assert mission.status == MissionStatus.ASSIGNED


def test_the_end_requires_the_start(api, mission, set_now) -> None:
    set_now(local(SATURDAY, 13))
    assert scan(api, mission, "fin").status_code == 409


def test_unavailable_scans(api, factory, cafe, set_now) -> None:
    set_now(local(SATURDAY, 10))
    talent = factory.talent()
    remote = factory.mission(cafe, talent, status=MissionStatus.ASSIGNED, mode=MissionMode.REMOTE)
    without_code = factory.mission(cafe, talent, status=MissionStatus.ASSIGNED)
    proposed = factory.mission(cafe, talent, check_in=CheckIn(qr_token="PROP-OSED"))
    assert scan(api, remote, "debut").status_code == 409
    assert scan(api, without_code, "debut").status_code == 409
    assert scan(api, proposed, "debut", "PROP-OSED").status_code == 409


def test_the_code_is_never_sent_to_the_client(api, mission) -> None:
    # Sinon le client pourrait valider le début sans le talent.
    assert QR_TOKEN not in api.get("/missions").text
    assert QR_TOKEN not in api.get(f"/missions/{mission.id}").text


def test_codes_are_random_and_forgiving_to_type() -> None:
    token = generate_qr_token()
    assert len(token) == 19 and token != generate_qr_token()
    assert matches_token(token.lower().replace("-", " "), token)
    assert not matches_token(token[:-1], token)
