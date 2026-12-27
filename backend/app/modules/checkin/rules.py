"""Règles du pointage, sans accès à la base."""

import hmac
import secrets
from datetime import datetime, timedelta

from app.modules.checkin.models import CheckIn
from app.modules.missions.models import Mission
from app.modules.missions.rules import ends_at, starts_at
from app.shared.enums import MissionMode
from app.shared.time import as_utc

CHECK_IN_MARGIN = timedelta(minutes=30)

# Sans 0/O ni 1/I : le code peut aussi être recopié à la main.
_CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"
_CODE_GROUPS = 4
_CODE_GROUP_LENGTH = 4


def generate_qr_token() -> str:
    """Code de 80 bits, par exemple « 7KQ2-M9XB-4TRA-WZ83 »."""
    return "-".join(
        "".join(secrets.choice(_CODE_ALPHABET) for _ in range(_CODE_GROUP_LENGTH))
        for _ in range(_CODE_GROUPS)
    )


def new_check_in(work_mode: MissionMode = MissionMode.ONSITE) -> CheckIn:
    """Codes secrets créés uniquement quand un talent accepte une mission."""
    if work_mode == MissionMode.REMOTE:
        return CheckIn(
            pin_code_in=f"{secrets.randbelow(1_000_000):06d}",
            pin_code_out=f"{secrets.randbelow(1_000_000):06d}",
        )
    return CheckIn(qr_token=generate_qr_token())


def matches_token(code: str, token: str) -> bool:
    def normalize(value: str) -> bytes:
        return "".join(char for char in value.upper() if char.isalnum()).encode()

    return hmac.compare_digest(normalize(code), normalize(token))


def check_in_opens_at(mission: Mission) -> datetime:
    return as_utc(starts_at(mission) - CHECK_IN_MARGIN)


def is_check_in_open(mission: Mission, moment: datetime) -> bool:
    return check_in_opens_at(mission) <= as_utc(moment) <= ends_at(mission)
