import os
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    PROJECT_NAME: str = "Chhotu Kirana Voice POS"
    VERSION: str = "2.0.0"
    API_V1_STR: str = "/api/v1"

    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")

    # Path to data
    # We'll use a relative path that works both locally and on Render
    # On Render, Root Directory is 'backend', so 'app/core/config.py'
    # to 'data' needs to go up two levels to root, then into data.

    CURRENT_FILE_PATH: str = os.path.abspath(__file__)
    CORE_DIR: str = os.path.dirname(CURRENT_FILE_PATH)
    APP_DIR: str = os.path.dirname(CORE_DIR)
    BACKEND_DIR: str = os.path.dirname(APP_DIR)
    PROJECT_ROOT: str = os.path.dirname(BACKEND_DIR)

    DATA_DIR: str = os.path.join(PROJECT_ROOT, "data")
    PRODUCTS_SEED_PATH: str = os.path.join(DATA_DIR, "products_seed.json")

    # SQLite fallback
    DATABASE_URL: str = os.getenv("DATABASE_URL", f"sqlite:///{os.path.join(DATA_DIR, 'chhotu.db')}")

    class Config:
        case_sensitive = True

settings = Settings()
