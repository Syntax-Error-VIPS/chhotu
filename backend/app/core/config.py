import hashlib
import os
import socket
from pydantic_settings import BaseSettings


def _default_auth_secret() -> str:
    env_secret = os.getenv("AUTH_SECRET", "").strip()
    if env_secret:
        return env_secret
    return hashlib.sha256(f"{socket.gethostname()}-chhotu-local-signing".encode("utf-8")).hexdigest()


class Settings(BaseSettings):
    PROJECT_NAME: str = "Chhotu POS - Retail Operations & Billing"
    VERSION: str = "3.1.0"
    API_V1_STR: str = "/api/v1"
    APP_ENV: str = os.getenv("APP_ENV", "development")
    LOG_LEVEL: str = os.getenv("LOG_LEVEL", "INFO")

    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    SUPABASE_URL: str = os.getenv("SUPABASE_URL", "")
    SUPABASE_KEY: str = os.getenv("SUPABASE_KEY", "")
    REDIS_URL: str = os.getenv("REDIS_URL", "")
    SMS_PROVIDER_KEY: str = os.getenv("SMS_PROVIDER_KEY", "")
    SENTRY_DSN: str = os.getenv("SENTRY_DSN", "")
    TRUSTED_PROXIES: str = os.getenv("TRUSTED_PROXIES", "127.0.0.1,::1")
    AUTH_SECRET: str = _default_auth_secret()
    STRICT_DB_MODE: bool = os.getenv("STRICT_DB_MODE", "false").lower() == "true" or os.getenv("APP_ENV", "development").lower() == "production"
    ALLOWED_ORIGINS: str = os.getenv(
        "ALLOWED_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173"
    )
    ALLOWED_ORIGIN_REGEX: str = os.getenv("ALLOWED_ORIGIN_REGEX", "")

    class Config:
        case_sensitive = True


def validate_production_readiness(cfg: Settings | None = None) -> list[str]:
    """Fail fast in production when mandatory security or database credentials are missing."""
    target = cfg or settings
    if target.APP_ENV.lower() != "production":
        return []
    errors: list[str] = []
    if len(os.getenv("AUTH_SECRET", "").strip()) < 32:
        errors.append("AUTH_SECRET env var must be set (>= 32 characters) in production.")
    if not target.SUPABASE_URL.strip() or not target.SUPABASE_KEY.strip():
        errors.append("SUPABASE_URL and SUPABASE_KEY are required in production.")
    if errors:
        raise RuntimeError("Production startup check failed: " + " | ".join(errors))
    return []


settings = Settings()
