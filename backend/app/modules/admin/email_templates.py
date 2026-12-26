"""Textes des huit notifications par e-mail de la version 1.

TODO(notifications) : ces textes doivent appartenir au module notifications, qui les enverra.
Quand il sera prêt, y déplacer ce fichier et l'importer dans admin/service.py.

Parcours du cahier des charges : le client publie une mission, les talents postulent, le
client choisit. Les champs entre accolades sont remplis au moment de l'envoi.
"""

from collections.abc import Mapping
from dataclasses import dataclass, fields, replace
from types import MappingProxyType

# Nom du produit dans tous les e-mails : à changer seulement ici.
APP_NAME = "FlexWork"

FOOTER = "Vous recevez cet e-mail car vous avez un compte {app}."

TALENT = "Talent"
CLIENT = "Client"
EVERYONE = "Talent et client"

# Données fictives de l'aperçu.
EXAMPLE: Mapping[str, str] = MappingProxyType(
    {
        "app": APP_NAME,
        "client": "Café Tilila",
        "talent": "Yassine Amrani",
        "mission": "Service du brunch",
        "date": "samedi 23 janvier",
        "heures": "de 10h à 14h",
        "zone": "Maârif",
        "montant": "300 DH",
    }
)
FLASH_EXAMPLE: Mapping[str, str] = MappingProxyType(
    {**EXAMPLE, "mission": "Service du soir", "date": "aujourd'hui", "heures": "de 18h à 22h"}
)


@dataclass(frozen=True)
class EmailTemplate:
    key: str
    name: str
    recipient: str
    subject: str
    body: str
    action: str
    footer: str = FOOTER


EMAIL_TEMPLATES = (
    EmailTemplate(
        key="mission_compatible",
        name="Nouvelle mission compatible",
        recipient=TALENT,
        subject="Une mission correspond à vos disponibilités",
        body=(
            "{client} recherche un talent pour « {mission} », {date} {heures}, à {zone}. "
            "Montant estimé : {montant}."
        ),
        action="Voir la mission",
    ),
    EmailTemplate(
        key="candidature_recue",
        name="Nouvelle candidature reçue",
        recipient=CLIENT,
        subject="{talent} a postulé à votre mission",
        body=(
            "Vous avez reçu une candidature pour « {mission} », {date} {heures}. "
            "Consultez son profil avant de choisir."
        ),
        action="Voir la candidature",
    ),
    EmailTemplate(
        key="candidature_retenue",
        name="Candidature retenue",
        recipient=TALENT,
        subject="Votre candidature est retenue",
        body=(
            "{client} a retenu votre candidature pour « {mission} », {date} {heures}, à {zone}. "
            "La mission est confirmée."
        ),
        action="Voir la mission",
    ),
    EmailTemplate(
        key="candidature_non_retenue",
        name="Candidature non retenue",
        recipient=TALENT,
        subject="Votre candidature n'a pas été retenue",
        body=(
            "{client} a choisi un autre talent pour « {mission} », {date}. "
            "D'autres missions vous attendent."
        ),
        action="Voir les missions",
    ),
    EmailTemplate(
        key="remplacement_flash",
        name="Alerte Remplacement Flash",
        recipient=TALENT,
        subject="Remplacement urgent {date} à {zone}",
        body=(
            "{client} cherche un remplaçant pour « {mission} », {date} {heures}. "
            "Montant estimé : {montant}. Postulez vite si vous êtes disponible."
        ),
        action="Postuler",
    ),
    EmailTemplate(
        key="rappel_mission",
        name="Rappel avant la mission",
        recipient=EVERYONE,
        subject="Rappel : votre mission approche",
        body="La mission « {mission} » a lieu {date} {heures}, à {zone}.",
        action="Voir la mission",
    ),
    EmailTemplate(
        key="mission_annulee",
        name="Annulation de la mission",
        recipient=EVERYONE,
        subject="Mission annulée : {mission}",
        body="La mission prévue {date} {heures} est annulée.",
        action="Voir mes missions",
    ),
    EmailTemplate(
        key="invitation_avis",
        name="Invitation à laisser un avis",
        recipient=EVERYONE,
        subject="Comment s'est passée votre mission ?",
        body="La mission « {mission} » est terminée. Votre avis aide toute la communauté {app}.",
        action="Laisser un avis",
    ),
)


def render(template: EmailTemplate, values: Mapping[str, str]) -> EmailTemplate:
    """Remplit les champs. Une valeur manquante lève KeyError plutôt que de partir vide."""
    texts = {
        field.name: getattr(template, field.name).format_map(values) for field in fields(template)
    }
    return replace(template, **texts)


def preview(template: EmailTemplate) -> EmailTemplate:
    is_flash = template.key == "remplacement_flash"
    return render(template, FLASH_EXAMPLE if is_flash else EXAMPLE)
