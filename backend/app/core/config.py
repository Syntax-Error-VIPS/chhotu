import hashlib
import os
import socket
from pydantic_settings import BaseSettings


def _default_auth_secret() -> str:
    env_secret = os.getenv("AUTH_SECRET", "").strip()
    if env_secret:
        return env_secret
    # Deterministic per-host dev fallback so zero-env Docker/serverless startup works without key prompts.
    return hashlib.sha256(f"{socket.gethostname()}-chhotu-dev-secret".encode("utf-8")).hexdigest()


class Settings(BaseSettings):
    PROJECT_NAME: str = "Chhotu - Kirana Voice Assistant"
    VERSION: str = "2.2.0"
    API_V1_STR: str = "/api/v1"

    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    SUPABASE_URL: str = os.getenv("SUPABASE_URL", "")
    SUPABASE_KEY: str = os.getenv("SUPABASE_KEY", "")
    AUTH_SECRET: str = _default_auth_secret()
    ALLOWED_ORIGINS: str = os.getenv(
        "ALLOWED_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173"
    )
    ALLOWED_ORIGIN_REGEX: str = os.getenv("ALLOWED_ORIGIN_REGEX", "")

    class Config:
        case_sensitive = True


settings = Settings()
