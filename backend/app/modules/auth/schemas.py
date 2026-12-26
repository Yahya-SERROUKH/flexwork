import re
import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator

from app.shared.enums import UserRole

MIN_PASSWORD_LENGTH = 10
MAX_PASSWORD_LENGTH = 128
PHONE_DIGITS = re.compile(r"^\+?[0-9\s\-().]+$")


class RegisterRequest(BaseModel):
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)
    email: EmailStr
    password: str = Field(min_length=MIN_PASSWORD_LENGTH, max_length=MAX_PASSWORD_LENGTH)
    phone_number: str = Field(min_length=8, max_length=30)
    role: Literal[UserRole.TALENT, UserRole.CLIENT]
    consent_accepted: bool = False

    # Client profile fields, required when role == CLIENT (FLEX-2)
    company_name: str | None = Field(default=None, max_length=255)
    sector: str | None = Field(default=None, max_length=100)
    address: str | None = Field(default=None, max_length=500)
    zone: str | None = Field(default=None, max_length=150)

    @field_validator("first_name", "last_name", "company_name", "sector", "address", "zone")
    @classmethod
    def strip_text(cls, value: str | None) -> str | None:
        return value.strip() if value is not None else None

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()

    @field_validator("phone_number")
    @classmethod
    def validate_phone_number(cls, value: str) -> str:
        cleaned = value.strip()
        if not PHONE_DIGITS.fullmatch(cleaned):
            raise ValueError("Le numéro de téléphone contient des caractères invalides")
        digit_count = sum(char.isdigit() for char in cleaned)
        if not 8 <= digit_count <= 15:
            raise ValueError("Le numéro de téléphone doit contenir entre 8 et 15 chiffres")
        return cleaned

    @field_validator("consent_accepted")
    @classmethod
    def validate_consent(cls, value: bool) -> bool:
        if not value:
            raise ValueError("Vous devez accepter le traitement de vos données (loi 09-08)")
        return value

    @model_validator(mode="after")
    def validate_role_fields(self) -> "RegisterRequest":
        if self.role == UserRole.CLIENT:
            missing = [
                field
                for field in ("company_name", "sector", "address", "zone")
                if not getattr(self, field)
            ]
            if missing:
                raise ValueError(f"Champs requis pour un compte Client : {', '.join(missing)}")
        else:
            self.company_name = None
            self.sector = None
            self.address = None
            self.zone = None
        return self


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()


class UserRead(BaseModel):
    id: uuid.UUID
    first_name: str
    last_name: str
    email: EmailStr
    role: UserRole
    is_active: bool
    totp_enabled: bool = False
    created_at: datetime

    model_config = {"from_attributes": True}


class AuthResponse(BaseModel):
    message: str
    user: UserRead


class TotpActivateResponse(AuthResponse):
    """Returned once, at enrollment: recovery codes are shown a single time."""

    backup_codes: list[str]
