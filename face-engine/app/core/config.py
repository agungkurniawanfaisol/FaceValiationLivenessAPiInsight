from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    database_url: str = (
        "postgresql+psycopg2://attendance:attendance@postgres:5432/attendance"
    )
    max_workers: int = 4
    match_threshold: float = 0.42
    model_name: str = "buffalo_s"
    log_level: str = "INFO"


@lru_cache
def get_settings() -> Settings:
    return Settings()
