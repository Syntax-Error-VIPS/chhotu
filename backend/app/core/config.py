import os
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    PROJECT_NAME: str = "Chhotu Kirana Voice POS"
    VERSION: str = "2.0.0"
    API_V1_STR: str = "/api/v1"

    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")

    # Path to data - corrected for Render environment
    # In Render, your Root Directory is 'backend', so '..' is the root.
    BASE_DIR: str = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    DATA_DIR: str = os.path.join(BASE_DIR, "data")
    DATABASE_URL: str = os.getenv("DATABASE_URL", f"sqlite:///{os.path.join(DATA_DIR, 'chhotu.db')}")

    class Config:
        case_sensitive = True

settings = Settings()
