import logging
import smtplib
from email.message import EmailMessage

from app.core.config import get_settings

logger = logging.getLogger(__name__)

SMTP_TIMEOUT_SECONDS = 10


def send_email(to: str, subject: str, body: str) -> None:
    """Envoie un e-mail. Appelée en tâche de fond : un échec est journalisé, jamais propagé."""
    settings = get_settings()
    if not settings.smtp_host:
        logger.info("SMTP non configuré, e-mail non envoyé : %s", subject)
        return

    message = EmailMessage()
    message["From"] = settings.smtp_from
    message["To"] = to
    message["Subject"] = subject
    message.set_content(body)

    try:
        with smtplib.SMTP(
            settings.smtp_host, settings.smtp_port, timeout=SMTP_TIMEOUT_SECONDS
        ) as smtp:
            # Les identifiants ne partent jamais sur une connexion en clair.
            if settings.smtp_user:
                smtp.starttls()
                smtp.login(settings.smtp_user, settings.smtp_password)
            smtp.send_message(message)
    except (OSError, smtplib.SMTPException):
        logger.exception("Échec de l'envoi de l'e-mail : %s", subject)
