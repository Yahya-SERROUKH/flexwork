import uuid

from pydantic import BaseModel, Field

from app.shared.enums import UserRole


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=255)
    # La limite haute évite de faire hacher des mégaoctets au serveur.
    password: str = Field(min_length=1, max_length=128)


class CurrentUser(BaseModel):
    id: uuid.UUID
    first_name: str
    last_name: str
    role: UserRole
    display_name: str
    zone: str | None
