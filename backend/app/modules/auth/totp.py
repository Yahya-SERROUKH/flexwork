"""Google Authenticator (TOTP) helpers for administrator accounts.

The TOTP secret is encrypted at rest with a Fernet key derived from
JWT_SECRET_KEY. Rotating that key invalidates every stored secret, so
enrolled users would have to re-enroll; keep the production key stable.
"""

import base64
import hashlib
import io
import secrets
import time

import pyotp
import qrcode
from cryptography.fernet import Fernet
from pydantic import BaseModel, Field
from qrcode.image.svg import SvgImage

from app.core.config import get_settings
from app.modules.auth.security import hash_password, verify_password

ISSUER_NAME = "Waggle"
STEP_SECONDS = 30
ACCEPTED_WINDOW = 1
BACKUP_CODE_COUNT = 8
_BACKUP_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"


class TotpCodeRequest(BaseModel):
    mfa_token: str
    code: str = Field(min_length=6, max_length=16)


def _fernet() -> Fernet:
    digest = hashlib.sha256(get_settings().jwt_secret_key.encode()).digest()
    return Fernet(base64.urlsafe_b64encode(digest))


def encrypt_secret(secret: str) -> str:
    return _fernet().encrypt(secret.encode()).decode()


def decrypt_secret(encrypted: str) -> str:
    return _fernet().decrypt(encrypted.encode()).decode()


def generate_secret() -> str:
    return pyotp.random_base32()


def provisioning_uri(secret: str, email: str) -> str:
    return pyotp.TOTP(secret).provisioning_uri(name=email, issuer_name=ISSUER_NAME)


def qr_code_data_uri(uri: str) -> str:
    qr = qrcode.QRCode(image_factory=SvgImage, box_size=8, border=2)
    qr.add_data(uri)
    qr.make(fit=True)
    buffer = io.BytesIO()
    qr.make_image().save(buffer)
    encoded = base64.b64encode(buffer.getvalue()).decode()
    return f"data:image/svg+xml;base64,{encoded}"


def match_step(secret: str, code: str, last_step: int | None) -> int | None:
    """Return the matched 30s step, enforcing anti-replay against last_step."""
    cleaned = code.replace(" ", "")
    if not (cleaned.isdigit() and len(cleaned) == 6):
        return None
    totp = pyotp.TOTP(secret)
    current_step = int(time.time()) // STEP_SECONDS
    for step in range(current_step - ACCEPTED_WINDOW, current_step + ACCEPTED_WINDOW + 1):
        if last_step is not None and step <= last_step:
            continue
        if secrets.compare_digest(totp.at(step * STEP_SECONDS), cleaned):
            return step
    return None


def generate_backup_codes(count: int = BACKUP_CODE_COUNT) -> list[str]:
    codes = []
    for _ in range(count):
        left = "".join(secrets.choice(_BACKUP_ALPHABET) for _ in range(4))
        right = "".join(secrets.choice(_BACKUP_ALPHABET) for _ in range(4))
        codes.append(f"{left}-{right}")
    return codes


def hash_backup_codes(codes: list[str]) -> list[str]:
    return [hash_password(code) for code in codes]


def consume_backup_code(code: str, hashes: list[str]) -> int | None:
    """Return the index of the matching backup code hash, or None."""
    normalized = code.replace("-", "").replace(" ", "").upper()
    if len(normalized) != 8:
        return None
    candidate = f"{normalized[:4]}-{normalized[4:]}"
    for index, code_hash in enumerate(hashes):
        if verify_password(candidate, code_hash):
            return index
    return None
