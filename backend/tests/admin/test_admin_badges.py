import uuid
from collections.abc import Callable
from datetime import UTC, datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.admin.models import AdminActionLog
from app.modules.users.models import User, VerificationBadge
from app.shared.enums import UserRole

PROOF = "https://files.example.com/carte.pdf"


@pytest.fixture
def talent(make_user: Callable[..., User]) -> User:
    return make_user(UserRole.TALENT, first_name="Sara", last_name="Idrissi")


@pytest.fixture
def badge(db: Session, talent: User) -> VerificationBadge:
    badge = VerificationBadge(
        user_id=talent.id,
        badge_type="Étudiant",
        proof_url=PROOF,
        requested_at=datetime(2026, 11, 2, tzinfo=UTC),
    )
    db.add(badge)
    db.commit()
    return badge


def test_list_badges(admin_client: TestClient, badge: VerificationBadge, talent: User) -> None:
    response = admin_client.get("/admin/badges")

    assert response.status_code == 200
    body = response.json()
    assert body["total"] == 1
    item = body["items"][0]
    assert item.pop("requested_at").startswith("2026-11-02")
    assert item == {
        "id": str(badge.id),
        "user": {"id": str(talent.id), "name": "Sara Idrissi"},
        "badge_type": "Étudiant",
        "proof_url": PROOF,
        "proof_blocked": False,
        "status": "en_attente",
        "reviewed_by": None,
        "reviewed_at": None,
    }
    assert "not-a-real-hash" not in response.text
    assert talent.email not in response.text


def test_badges_are_oldest_first_filtered_and_paginated(
    admin_client: TestClient, db: Session, talent: User
) -> None:
    for day, status in ((3, "en_attente"), (1, "en_attente"), (2, "valide")):
        db.add(
            VerificationBadge(
                user_id=talent.id,
                badge_type=f"Badge {day}",
                status=status,
                requested_at=datetime(2026, 11, day, tzinfo=UTC),
            )
        )
    db.commit()

    def types(**params: object) -> list[str]:
        body = admin_client.get("/admin/badges", params=params).json()
        return [item["badge_type"] for item in body["items"]]

    def total(**params: object) -> int:
        return admin_client.get("/admin/badges", params=params).json()["total"]

    assert (total(), total(status="en_attente"), total(page_size=1)) == (3, 2, 3)
    assert types() == ["Badge 1", "Badge 2", "Badge 3"]
    assert types(status="en_attente") == ["Badge 1", "Badge 3"]
    assert types(status="refuse") == []
    assert types(page=2, page_size=2) == ["Badge 3"]


def test_invalid_status_filter_returns_422(admin_client: TestClient) -> None:
    assert admin_client.get("/admin/badges", params={"status": "x"}).status_code == 422


@pytest.mark.parametrize(
    ("url", "is_returned", "is_blocked"),
    [
        ("https://files.example.com/a.pdf", True, False),
        ("HTTP://files.example.com/a.pdf", True, False),
        (None, False, False),
        ("", False, False),
        ("javascript:alert(1)", False, True),
        (" java\nscript:alert(1)", False, True),
        ("data:text/html,<script>alert(1)</script>", False, True),
        ("file:///etc/passwd", False, True),
        ("//files.example.com/a.pdf", False, True),
        ("https:", False, True),
        ("https://[invalid", False, True),
    ],
)
def test_only_safe_proof_links_are_returned(
    admin_client: TestClient,
    db: Session,
    badge: VerificationBadge,
    url: str | None,
    is_returned: bool,
    is_blocked: bool,
) -> None:
    badge.proof_url = url
    db.commit()

    item = admin_client.get("/admin/badges").json()["items"][0]

    assert item["proof_url"] == (url if is_returned else None)
    assert item["proof_blocked"] is is_blocked


@pytest.mark.parametrize(
    ("status", "action"), [("valide", "badge.approve"), ("refuse", "badge.reject")]
)
def test_review_badge(
    admin_client: TestClient,
    admin: User,
    talent: User,
    badge: VerificationBadge,
    db: Session,
    status: str,
    action: str,
) -> None:
    response = admin_client.patch(f"/admin/badges/{badge.id}", json={"status": status})

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == status
    assert body["reviewed_by"] == {"id": str(admin.id), "name": "Test admin"}
    db.refresh(badge)
    assert (badge.status, badge.reviewed_by_id) == (status, admin.id)
    assert badge.reviewed_at is not None
    log = db.scalars(select(AdminActionLog)).one()
    assert (log.action, log.admin_id, log.target_type, log.target_id) == (
        action,
        admin.id,
        "badge",
        badge.id,
    )


@pytest.mark.parametrize("badge_type", ["E-mail", "Téléphone"])
def test_approval_does_not_verify_email_or_phone(
    admin_client: TestClient, talent: User, badge: VerificationBadge, db: Session, badge_type: str
) -> None:
    badge.badge_type = badge_type
    db.commit()

    admin_client.patch(f"/admin/badges/{badge.id}", json={"status": "valide"})

    db.refresh(talent)
    assert (talent.email_verified_at, talent.phone_verified_at) == (None, None)


def test_reviewed_badge_cannot_be_changed(
    admin_client: TestClient, badge: VerificationBadge, db: Session
) -> None:
    url = f"/admin/badges/{badge.id}"
    admin_client.patch(url, json={"status": "refuse"})

    response = admin_client.patch(url, json={"status": "valide"})

    assert response.status_code == 409
    db.refresh(badge)
    assert badge.status == "refuse"
    assert len(db.scalars(select(AdminActionLog)).all()) == 1


def test_admin_cannot_review_own_badge(
    admin_client: TestClient, admin: User, badge: VerificationBadge, db: Session
) -> None:
    badge.user_id = admin.id
    db.commit()

    response = admin_client.patch(f"/admin/badges/{badge.id}", json={"status": "valide"})

    assert response.status_code == 409
    db.refresh(badge)
    assert badge.status == "en_attente"
    assert db.scalar(select(AdminActionLog)) is None


@pytest.mark.parametrize(
    "payload",
    [
        {},
        {"status": None},
        {"status": "en_attente"},
        {"status": "autre"},
        {"status": "valide", "reviewed_by_id": str(uuid.uuid4())},
    ],
)
def test_invalid_review_returns_422(
    admin_client: TestClient, badge: VerificationBadge, payload: dict[str, object]
) -> None:
    assert admin_client.patch(f"/admin/badges/{badge.id}", json=payload).status_code == 422


def test_unknown_badge_returns_404(admin_client: TestClient) -> None:
    response = admin_client.patch(f"/admin/badges/{uuid.uuid4()}", json={"status": "valide"})

    assert response.status_code == 404
