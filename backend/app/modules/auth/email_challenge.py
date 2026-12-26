import logging
import secrets
import smtplib
import ssl
import time
import uuid
from datetime import UTC, datetime
from email.message import EmailMessage

from fastapi import HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.modules.auth.security import hash_password, verify_password
from app.modules.users.models import LoginChallenge, User


class ChallengeAnswer(BaseModel):
    challenge_id: uuid.UUID
    code: str = Field(pattern=r"^[0-9]{6}$")


def send_email(recipient: str, subject: str, body: str):
    cfg = get_settings()
    if not cfg.smtp_host or not cfg.smtp_sender:
        raise HTTPException(503, "L’envoi des codes par e-mail est indisponible.")
    message = EmailMessage()
    message["From"] = cfg.smtp_sender
    message["To"] = recipient
    message["Subject"] = subject
    message.set_content(body)
    local_capture = (
        cfg.smtp_allow_plaintext
        and cfg.smtp_host in {"mailpit", "127.0.0.1", "localhost"}
        and not cfg.smtp_username
        and not cfg.smtp_password
    )
    context = ssl.create_default_context()
    try:
        transport = (
            smtplib.SMTP_SSL(cfg.smtp_host, cfg.smtp_port, timeout=8, context=context)
            if cfg.smtp_implicit_tls
            else smtplib.SMTP(cfg.smtp_host, cfg.smtp_port, timeout=8)
        )
        with transport as smtp:
            if not cfg.smtp_implicit_tls and not local_capture:
                smtp.starttls(context=context)
            if cfg.smtp_username:
                smtp.login(cfg.smtp_username, cfg.smtp_password)
            smtp.send_message(message)
    except (OSError, smtplib.SMTPException) as exc:
        raise HTTPException(503, "Envoi impossible. Réessayez dans un instant.") from exc


def send_code(recipient: str, code: str):
    send_email(
        recipient,
        "Votre code de confirmation Waggle",
        f"Votre code Waggle est {code}. Il expire dans 10 minutes. Ne le partagez pas.",
    )


def notify_signup(role: str):
    recipient = get_settings().signup_notify_email
    if recipient:
        try:
            send_email(
                recipient,
                "Nouvelle inscription sur Waggle",
                f"Un nouveau compte {role} vient d’être créé sur Waggle.",
            )
        except HTTPException:
            logging.getLogger(__name__).warning("Notification d’inscription non remise.")


def issue(db: Session, user: User):
    db.refresh(user, with_for_update=True)
    now = int(time.time())
    row = db.get(LoginChallenge, user.id, with_for_update=True)
    if row and now - row.issued_at < 60:
        raise HTTPException(429, "Un code a déjà été envoyé. Réessayez après une minute.")
    if row is None:
        row = LoginChallenge(user_id=user.id)
        db.add(row)
    code = f"{secrets.randbelow(1_000_000):06d}"
    row.challenge_id = uuid.uuid4()
    row.code_hash = hash_password(code)
    row.issued_at = now
    row.attempts = 0
    db.flush()
    send_code(user.email, code)
    db.commit()
    return {"challenge_id": row.challenge_id}


def consume(db: Session, answer: ChallengeAnswer):
    row = db.scalar(
        select(LoginChallenge)
        .where(LoginChallenge.challenge_id == answer.challenge_id)
        .with_for_update()
    )
    invalid = HTTPException(401, "Code incorrect ou expiré.")
    if not row or row.attempts >= 5 or int(time.time()) >= row.issued_at + 600:
        raise invalid
    if not verify_password(answer.code, row.code_hash):
        row.attempts += 1
        db.commit()
        raise invalid
    user = db.get(User, row.user_id)
    if not user.is_active:
        raise HTTPException(403, "Compte suspendu")
    if user.email_verified_at is None:
        user.email_verified_at = datetime.now(UTC)
    db.delete(row)
    db.commit()
    return user
