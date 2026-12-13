"""Application configuration loaded from environment variables."""

from functools import lru_cache
from typing import List
from urllib.parse import quote_plus

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Strongly typed configuration for the ANNA-SETU backend."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_name: str = "ANNA-SETU API"
    app_version: str = "0.1.0"
    environment: str = "development"
    debug: bool = False
    api_v1_prefix: str = "/api/v1"

    host: str = "0.0.0.0"
    port: int = 8000

    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # MySQL 8 connection components
    db_host: str = "localhost"
    db_port: int = 3306
    db_user: str = "anna_setu_user"
    db_password: str = ""
    db_name: str = "anna_setu_db"
    database_url: str | None = Field(default=None)

    # Security & AI
    secret_key: str = "change-me-in-env"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    gemini_timeout_seconds: int = 25
    gemini_max_output_tokens: int = 1024
    redis_url: str = ""

    @model_validator(mode="after")
    def validate_production_secrets(self) -> "Settings":
        """Reject insecure default secrets when running in production."""
        if self.environment.lower() == "production":
            if not self.secret_key or self.secret_key == "change-me-in-env" or len(self.secret_key) < 32:
                raise ValueError("Production SECRET_KEY must be set to a strong key (>= 32 chars).")
        return self

    @property
    def cors_origins_list(self) -> List[str]:
        """Return sanitized list of allowed CORS origins."""
        return [
            origin.strip()
            for origin in self.cors_origins.split(",")
            if origin.strip()
        ]

    @property
    def sqlalchemy_database_url(self) -> str:
        """Build the SQLAlchemy MySQL 8 connection URI without exposing secrets."""
        if self.database_url:
            return self.database_url
        encoded_user = quote_plus(self.db_user)
        encoded_password = quote_plus(self.db_password)
        return (
            f"mysql+pymysql://{encoded_user}:{encoded_password}"
            f"@{self.db_host}:{self.db_port}/{self.db_name}?charset=utf8mb4"
        )


@lru_cache
def get_settings() -> Settings:
    """Cached settings instance."""
    return Settings()
