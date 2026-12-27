"""Parcours complet d'un client, de la recherche à l'avis, à travers la seule API."""

import uuid

from app.models import Mission
from app.modules.checkin.rules import new_check_in
from app.shared.enums import MissionStatus

from .conftest import SATURDAY, local

SLOT = {"mission_date": SATURDAY.isoformat(), "start_time": "10:00", "end_time": "14:00"}


def test_from_search_to_review(api, factory, session, set_now) -> None:
    factory.talent()

    # 1. Le client trouve le talent et le met en favori.
    found = api.get("/matching/talents", params=SLOT).json()["items"][0]
    assert found["completed_missions"] == 0
    assert api.put(f"/clients/me/favorites/{found['id']}").status_code == 204
    profile = api.get(f"/talents/{found['id']}").json()
    assert profile["is_favorite"] is True
    assert profile["reliability"]["score"] is None

    # 2. Il propose une mission.
    skill = profile["skills"][0]
    proposal = SLOT | {
        "talent_id": found["id"],
        "skill_id": skill["id"],
        "title": "Service du brunch",
        "description": "Service en salle, tenue noire.",
        "work_mode": "presentiel",
        "location_or_link": "Café Tilila, Gauthier",
    }
    mission_id = api.post("/missions", json=proposal).json()["id"]

    # 3. Le talent accepte (écran du côté talent, pas encore développé).
    mission = session.get(Mission, uuid.UUID(mission_id))
    mission.status = MissionStatus.ASSIGNED
    mission.check_in = new_check_in()
    session.commit()
    code = mission.check_in.qr_token
    assert api.get("/matching/talents", params=SLOT).json()["total"] == 0

    # 4. Début et fin validés avec le QR code.
    set_now(local(SATURDAY, 10))
    start = {"code": code, "step": "debut"}
    assert api.post(f"/checkin/{mission_id}/scan", json=start).json()["status"] == "en_cours"
    assert api.post(f"/missions/{mission_id}/cancel").status_code == 409
    set_now(local(SATURDAY, 14))
    end = {"code": code, "step": "fin"}
    assert api.post(f"/checkin/{mission_id}/scan", json=end).json()["status"] == "terminee"

    # 5. L'avis change la fiche publique du talent.
    review = {"rating": 4, "punctuality": 3, "comment": "Très bien."}
    assert api.post(f"/missions/{mission_id}/review", json=review).status_code == 201
    profile = api.get(f"/talents/{found['id']}").json()
    assert profile["completed_missions"] == 1
    # 50 % de 4/5, 30 % de ponctualité et 20 % de missions honorées : 4,5 sur 5.
    assert profile["reliability"]["score"] == 4.5
    assert profile["reviews"][0]["comment"] == "Très bien."

    kinds = [item["type"] for item in api.get("/notifications").json()["items"]]
    assert set(kinds) == {"proposition_envoyee", "invitation_avis"}
