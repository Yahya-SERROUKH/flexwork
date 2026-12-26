import html as html_escape
import logging
import secrets
import smtplib
import ssl
import time
import uuid
from datetime import UTC, datetime
from email.message import EmailMessage
from email.utils import formataddr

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


def _render_html_email(heading: str, intro: str, code: str | None = None) -> str:
    """Waggle-branded HTML body (inline CSS only, email-client safe)."""
    spaced_code = " ".join(code) if code else ""
    code_block = (
        f'<div style="background:#1C2E6B;border-radius:12px;padding:20px 12px;'
        f'text-align:center;margin:24px 0;">'
        f'<span style="color:#FFFFFF;font-family:ui-monospace,Menlo,Consolas,monospace;'
        f'font-size:34px;font-weight:700;letter-spacing:10px;">{html_escape.escape(spaced_code)}</span>'
        f"</div>"
        if code
        else ""
    )
    return (
        "<!DOCTYPE html><html><body"
        ' style="margin:0;padding:24px;background:#F7EAD8;'
        'font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;">'
        '<div style="max-width:560px;margin:0 auto;background:#FFFFFF;border-radius:16px;'
        'padding:32px 28px;color:#1C2E6B;">'
        '<p style="margin:0 0 20px;font-size:20px;font-weight:700;">'
        '<span style="display:inline-block;width:12px;height:12px;border-radius:50%;'
        'background:#E85B3C;margin-right:8px;"></span>Waggle</p>'
        f'<h1 style="margin:0 0 12px;font-size:24px;line-height:1.25;">'
        f"{html_escape.escape(heading)}</h1>"
        f'<p style="margin:0;font-size:15px;line-height:1.6;color:#4B5563;">'
        f"{html_escape.escape(intro)}</p>"
        f"{code_block}"
        '<p style="margin:16px 0 0;font-size:13px;line-height:1.6;color:#6B7280;">'
        "Si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail : "
        "personne ne pourra se connecter sans ce code.</p>"
        '<p style="margin:24px 0 0;padding-top:16px;border-top:1px solid #EDE6DA;'
        'font-size:12px;color:#9CA3AF;">Waggle — Missions de proximité '
        "· Données personnelles : loi 09-08</p>"
        "</div></body></html>"
    )


def send_email(recipient: str, subject: str, body: str, html_body: str | None = None):
    cfg = get_settings()
    if not cfg.smtp_host or not cfg.smtp_sender:
        raise HTTPException(503, "L’envoi des codes par e-mail est indisponible.")
    message = EmailMessage()
    message["From"] = formataddr(("Waggle", cfg.smtp_sender))
    message["To"] = recipient
    message["Subject"] = subject
    message.set_content(body)
    if html_body:
        message.add_alternative(html_body, subtype="html")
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


def _login_email_html(code: str) -> str:
    return f"""<!doctype html>
<html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Votre code de connexion Waggle</title></head>
<body style="margin:0;background:#f6f2eb;color:#1c2e6b;font-family:Arial,Helvetica,sans-serif;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#f6f2eb">
<tr><td align="center" style="padding:28px 12px;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"
 style="max-width:500px;background:#fffdfa;border:1px solid #dfdcd5;border-radius:18px;">
<tr><td bgcolor="#1c2e6b" style="padding:20px 26px;border-radius:17px 17px 0 0;">
<strong style="font-size:24px;letter-spacing:-1px;
color:#ffffff;">Waggle<span style="color:#ffae8b;">.</span></strong>
</td></tr>
<tr><td style="padding:30px 26px 24px;">
<h1 style="margin:0 0 10px;font-size:26px;line-height:1.2;color:#1c2e6b;">
Confirmez votre connexion</h1>
<p style="margin:0 0 22px;font-size:16px;line-height:1.5;color:#475569;">
Saisissez ce code dans Waggle pour accéder à votre espace.</p>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0">
<tr><td align="center" bgcolor="#fff0e7"
style="padding:20px 8px;border:1px solid #f3d2bf;border-radius:12px;">
<code dir="ltr" style="display:inline-block;white-space:nowrap;user-select:all;
-webkit-user-select:all;font-family:Consolas,monospace;font-weight:700;
font-size:32px;letter-spacing:4px;color:#1c2e6b;">{html_escape.escape(code)}</code>
<p style="margin:8px 0 0;font-size:14px;color:#704c3c;">Valable 10 minutes</p>
</td></tr></table>
<p style="margin:22px 0 0;font-size:14px;line-height:1.6;color:#475569;">Gardez ce code pour vous.
Si vous n’avez pas demandé cette connexion, vous pouvez ignorer ce message.</p>
</td></tr></table>
</td></tr></table></body></html>"""


def send_code(recipient: str, code: str):
    text = (
        f"Votre code de connexion Waggle\n\n{code}\n\nValable 10 minutes. Gardez ce code pour vous."
    )
    html_body = _login_email_html(code)
    send_email(recipient, "Votre code de confirmation Waggle", text, html_body)


def notify_signup(role: str):
    recipient = get_settings().signup_notify_email
    if recipient:
        try:
            text = f"Un nouveau compte {role} vient d’être créé sur Waggle."
            html_body = _render_html_email(
                heading="Nouvelle inscription sur Waggle",
                intro=text,
            )
            send_email(recipient, "Nouvelle inscription sur Waggle", text, html_body)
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
