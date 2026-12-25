from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str = "postgresql+psycopg://flexwork:flexwork_dev_password@db:5432/flexwork_db"
    cors_origins: str = "http://localhost:5173"


settings = Settings()
