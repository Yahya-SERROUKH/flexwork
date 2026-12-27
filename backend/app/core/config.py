import secrets
from functools import lru_cache
from typing import Literal, Self

from pydantic import AliasChoices, Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

MIN_JWT_SECRET_LENGTH = 32


class Settings(BaseSettings):
    environment: Literal["development", "production"] = "development"
    database_url: str = (
        "postgresql+psycopg://flexwork:flexwork_dev_password@localhost:5432/flexwork_db"
    )
    cors_origins: str = "http://localhost:5173"
    timezone: str = "Africa/Casablanca"
    jwt_secret_key: str = Field(default_factory=lambda: secrets.token_urlsafe(48))
    jwt_algorithm: Literal["HS256", "HS384", "HS512"] = "HS256"
    jwt_expire_minutes: int = Field(default=60, gt=0)
    cookie_secure: bool = False
    admin_email: str = ""
    admin_password: str = ""
    admin_extra_emails: str = ""
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_sender: str = Field(
        default="Waggle <no-reply@waggle.test>",
        validation_alias=AliasChoices("SMTP_SENDER", "SMTP_FROM_EMAIL", "SMTP_FROM", "smtp_sender"),
    )
    smtp_allow_plaintext: bool = False
    signup_notify_email: str = ""
    smtp_username: str = Field(
        default="", validation_alias=AliasChoices("SMTP_USERNAME", "SMTP_USER", "smtp_username")
    )
    smtp_password: str = ""
    smtp_implicit_tls: bool = False

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @field_validator("jwt_secret_key")
    @classmethod
    def signing_key(cls, value: str) -> str:
        if value in {
            "",
            "change_me_in_production_use_long_random_string",
            "dev_only_change_me_use_at_least_32_random_characters",
        }:
            return secrets.token_urlsafe(48)
        if len(value.encode()) < MIN_JWT_SECRET_LENGTH:
            raise ValueError("JWT_SECRET_KEY doit contenir au moins 32 octets.")
        return value

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def admin_extra_email_list(self) -> list[str]:
        return [
            email.strip().lower() for email in self.admin_extra_emails.split(",") if email.strip()
        ]

    @property
    def smtp_user(self) -> str:
        return self.smtp_username

    @property
    def smtp_from(self) -> str:
        return self.smtp_sender

    @property
    def is_production(self) -> bool:
        return self.environment == "production"

    @model_validator(mode="after")
    def reject_weak_secret_in_production(self) -> Self:
        if self.is_production and (
            len(self.jwt_secret_key) < MIN_JWT_SECRET_LENGTH
            or "jwt_secret_key" not in self.model_fields_set
        ):
            raise ValueError("JWT_SECRET_KEY doit être un secret long et aléatoire en production")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
