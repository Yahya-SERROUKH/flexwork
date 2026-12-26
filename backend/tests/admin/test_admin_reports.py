import uuid
from collections.abc import Callable
from datetime import UTC, datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.admin.models import AdminActionLog, Report
from app.modules.clients.models import ClientProfile
from app.modules.users.models import User
from app.shared.enums import UserRole

MakeUser = Callable[..., User]


@pytest.fixture
def talent(make_user: MakeUser) -> User:
    return make_user(UserRole.TALENT, first_name="Adil", last_name="Moussaoui")


@pytest.fixture
def company(make_user: MakeUser, db: Session) -> User:
    user = make_user(UserRole.CLIENT)
    db.add(ClientProfile(user_id=user.id, company_name="Café Tilila"))
    db.commit()
    return user


@pytest.fixture
def report(db: Session, talent: User, company: User) -> Report:
    report = Report(
        reporter_id=company.id,
        reported_user_id=talent.id,
        reason="Absence sans prévenir",
        created_at=datetime(2026, 11, 2, tzinfo=UTC),
    )
    db.add(report)
    db.commit()
    return report


def test_list_reports(
    admin_client: TestClient, report: Report, talent: User, company: User
) -> None:
    response = admin_client.get("/admin/reports")

    assert response.status_code == 200
    body = response.json()
    assert body["total"] == 1
    item = body["items"][0]
    assert item.pop("created_at").startswith("2026-11-02")
    assert item == {
        "id": str(report.id),
        "reporter": {"id": str(company.id), "name": "Café Tilila"},
        "reported_user": {"id": str(talent.id), "name": "Adil Moussaoui"},
        "reason": "Absence sans prévenir",
        "status": "en_attente",
        "admin_note": None,
        "handled_by": None,
        "resolved_at": None,
    }
    assert "not-a-real-hash" not in response.text


def test_reports_are_oldest_first_filtered_and_paginated(
    admin_client: TestClient, db: Session, talent: User, company: User
) -> None:
    for day, status in ((3, "en_attente"), (1, "en_attente"), (2, "traite")):
        db.add(
            Report(
                reporter_id=company.id,
                reported_user_id=talent.id,
                reason=f"Jour {day}",
                status=status,
                created_at=datetime(2026, 11, day, tzinfo=UTC),
            )
        )
    db.commit()

    def reasons(**params: object) -> list[str]:
        body = admin_client.get("/admin/reports", params=params).json()
        return [item["reason"] for item in body["items"]]

    def total(**params: object) -> int:
        return admin_client.get("/admin/reports", params=params).json()["total"]

    assert (total(), total(status="en_attente"), total(page_size=1)) == (3, 2, 3)
    assert reasons() == ["Jour 1", "Jour 2", "Jour 3"]
    assert reasons(status="en_attente") == ["Jour 1", "Jour 3"]
    assert reasons(status="rejete") == []
    assert reasons(page=2, page_size=2) == ["Jour 3"]


def test_invalid_status_filter_returns_422(admin_client: TestClient) -> None:
    assert admin_client.get("/admin/reports", params={"status": "x"}).status_code == 422


@pytest.mark.parametrize(
    ("status", "action"), [("traite", "report.resolve"), ("rejete", "report.reject")]
)
def test_close_report(
    admin_client: TestClient,
    admin: User,
    talent: User,
    report: Report,
    db: Session,
    status: str,
    action: str,
) -> None:
    response = admin_client.patch(
        f"/admin/reports/{report.id}", json={"status": status, "admin_note": "  Vu avec lui. "}
    )

    assert response.status_code == 200
    body = response.json()
    assert (body["status"], body["admin_note"]) == (status, "Vu avec lui.")
    assert body["handled_by"] == {"id": str(admin.id), "name": "Test admin"}
    db.refresh(report)
    assert (report.status, report.handled_by_id) == (status, admin.id)
    assert report.resolved_at is not None
    log = db.scalars(select(AdminActionLog)).one()
    assert (log.action, log.admin_id, log.target_type, log.target_id) == (
        action,
        admin.id,
        "report",
        report.id,
    )
    # Clore un signalement ne suspend jamais le compte.
    db.refresh(talent)
    assert talent.is_active is True


def test_closed_report_cannot_be_changed(
    admin_client: TestClient, report: Report, db: Session
) -> None:
    url = f"/admin/reports/{report.id}"
    admin_client.patch(url, json={"status": "traite", "admin_note": "Première"})

    response = admin_client.patch(url, json={"status": "rejete", "admin_note": "Seconde"})

    assert response.status_code == 409
    db.refresh(report)
    assert (report.status, report.admin_note) == ("traite", "Première")
    assert len(db.scalars(select(AdminActionLog)).all()) == 1


def test_admin_cannot_close_report_about_self(
    admin_client: TestClient, admin: User, report: Report, db: Session
) -> None:
    report.reported_user_id = admin.id
    db.commit()

    response = admin_client.patch(
        f"/admin/reports/{report.id}", json={"status": "rejete", "admin_note": "Non"}
    )

    assert response.status_code == 409
    db.refresh(report)
    assert report.status == "en_attente"


@pytest.mark.parametrize(
    "payload",
    [
        {},
        {"status": "traite"},
        {"status": "traite", "admin_note": "   "},
        {"status": "traite", "admin_note": "x" * 1001},
        {"status": "en_attente", "admin_note": "Note"},
        {"status": "autre", "admin_note": "Note"},
        {"status": "traite", "admin_note": "Note", "handled_by_id": str(uuid.uuid4())},
    ],
)
def test_invalid_close_returns_422(
    admin_client: TestClient, report: Report, payload: dict[str, str]
) -> None:
    assert admin_client.patch(f"/admin/reports/{report.id}", json=payload).status_code == 422


def test_unknown_report_returns_404(admin_client: TestClient) -> None:
    response = admin_client.patch(
        f"/admin/reports/{uuid.uuid4()}", json={"status": "traite", "admin_note": "Note"}
    )

    assert response.status_code == 404
