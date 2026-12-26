import secrets
from functools import lru_cache
from typing import Literal, Self

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

MIN_JWT_SECRET_LENGTH = 32


class Settings(BaseSettings):
    environment: Literal["development", "production"] = "development"
    database_url: str = (
        "postgresql+psycopg://flexwork:flexwork_dev_password@localhost:5432/flexwork_db"
    )
    cors_origins: str = "http://localhost:5173"
    timezone: str = "Africa/Casablanca"

    # Sans valeur configurée, un secret aléatoire est généré à chaque démarrage :
    # aucun secret connu n'est jamais utilisé par défaut.
    jwt_secret_key: str = Field(default_factory=lambda: secrets.token_urlsafe(48))
    jwt_algorithm: Literal["HS256", "HS384", "HS512"] = "HS256"
    jwt_expire_minutes: int = Field(default=60, gt=0)

    # Envoi d'e-mails : désactivé tant que SMTP_HOST est vide.
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from: str = "Waggle <no-reply@waggle.test>"

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def is_production(self) -> bool:
        return self.environment == "production"

    @model_validator(mode="after")
    def reject_weak_secret_in_production(self) -> Self:
        weak = (
            len(self.jwt_secret_key) < MIN_JWT_SECRET_LENGTH
            or self.jwt_secret_key.startswith("change_me")
            or "jwt_secret_key" not in self.model_fields_set
        )
        if self.is_production and weak:
            raise ValueError("JWT_SECRET_KEY doit être un secret long et aléatoire en production")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
