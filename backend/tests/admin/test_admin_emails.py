import re
from dataclasses import asdict

import pytest
from fastapi.testclient import TestClient

from app.modules.admin.email_templates import (
    APP_NAME,
    EMAIL_TEMPLATES,
    EXAMPLE,
    EmailTemplate,
    preview,
    render,
)

TEMPLATE_IDS = [template.key for template in EMAIL_TEMPLATES]


def test_list_the_eight_templates_in_order(admin_client: TestClient) -> None:
    response = admin_client.get("/admin/email-templates")

    assert response.status_code == 200
    assert [(item["name"], item["recipient"]) for item in response.json()] == [
        ("Nouvelle mission compatible", "Talent"),
        ("Nouvelle candidature reçue", "Client"),
        ("Candidature retenue", "Talent"),
        ("Candidature non retenue", "Talent"),
        ("Alerte Remplacement Flash", "Talent"),
        ("Rappel avant la mission", "Talent et client"),
        ("Annulation de la mission", "Talent et client"),
        ("Invitation à laisser un avis", "Talent et client"),
    ]


def test_preview_is_filled_with_examples(admin_client: TestClient) -> None:
    first = admin_client.get("/admin/email-templates").json()[0]

    assert first == {
        "key": "mission_compatible",
        "name": "Nouvelle mission compatible",
        "sender": "FlexWork",
        "recipient": "Talent",
        "subject": "Une mission correspond à vos disponibilités",
        "body": (
            "Café Tilila recherche un talent pour « Service du brunch », samedi 23 janvier "
            "de 10h à 14h, à Maârif. Montant estimé : 300 DH."
        ),
        "action": "Voir la mission",
        "footer": "Vous recevez cet e-mail car vous avez un compte FlexWork.",
    }


def test_validated_messages(admin_client: TestClient) -> None:
    bodies = {
        item["key"]: item["body"] for item in admin_client.get("/admin/email-templates").json()
    }

    # Phrase neutre : « vous a choisi » supposerait que le talent est un homme.
    assert bodies["candidature_retenue"] == (
        "Café Tilila a retenu votre candidature pour « Service du brunch », "
        "samedi 23 janvier de 10h à 14h, à Maârif. La mission est confirmée."
    )
    assert bodies["rappel_mission"] == (
        "La mission « Service du brunch » a lieu samedi 23 janvier de 10h à 14h, à Maârif."
    )
    assert bodies["mission_annulee"] == (
        "La mission prévue samedi 23 janvier de 10h à 14h est annulée."
    )
    assert bodies["invitation_avis"] == (
        "La mission « Service du brunch » est terminée. "
        "Votre avis aide toute la communauté FlexWork."
    )


def test_flash_preview_is_for_the_same_day() -> None:
    flash = next(item for item in EMAIL_TEMPLATES if item.key == "remplacement_flash")

    assert preview(flash).subject == "Remplacement urgent aujourd'hui à Maârif"
    assert "aujourd'hui de 18h à 22h" in preview(flash).body


def test_keys_are_unique() -> None:
    assert len(set(TEMPLATE_IDS)) == 8


@pytest.mark.parametrize("template", EMAIL_TEMPLATES, ids=TEMPLATE_IDS)
def test_preview_has_no_empty_text_or_forgotten_field(template: EmailTemplate) -> None:
    for text in asdict(preview(template)).values():
        assert text.strip()
        assert not re.search(r"[{}]", text)


@pytest.mark.parametrize("template", EMAIL_TEMPLATES, ids=TEMPLATE_IDS)
def test_product_name_is_written_in_one_place(template: EmailTemplate) -> None:
    for text in asdict(template).values():
        assert APP_NAME not in text
        assert "Waggle" not in text


@pytest.mark.parametrize("template", EMAIL_TEMPLATES, ids=TEMPLATE_IDS)
def test_texts_follow_the_application_process(template: EmailTemplate) -> None:
    # Le client publie et le talent postule : il n'y a pas de « proposition » à accepter.
    text = " ".join(asdict(template).values()).lower()

    assert "proposition" not in text
    assert "vous propose" not in text


def test_missing_value_is_an_error() -> None:
    values = {name: value for name, value in EXAMPLE.items() if name != "client"}

    with pytest.raises(KeyError):
        render(EMAIL_TEMPLATES[0], values)


def test_user_value_is_never_interpreted_as_a_field() -> None:
    values = {**EXAMPLE, "client": "{talent} {0.__class__}"}

    assert "{talent} {0.__class__}" in render(EMAIL_TEMPLATES[0], values).body


def test_templates_are_read_only(admin_client: TestClient) -> None:
    for method in ("POST", "PUT", "PATCH", "DELETE"):
        assert admin_client.request(method, "/admin/email-templates").status_code == 405
