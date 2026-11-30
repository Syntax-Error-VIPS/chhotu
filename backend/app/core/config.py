import os
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    PROJECT_NAME: str = "Chhotu Kirana Voice POS"
    VERSION: str = "2.0.0"
    API_V1_STR: str = "/api/v1"

    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")

    # Path to data
    BASE_DIR: str = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    DATA_DIR: str = os.path.join(BASE_DIR, "data")
    PRODUCTS_SEED_PATH: str = os.path.join(DATA_DIR, "products_seed.json")

    class Config:
        case_sensitive = True

settings = Settings()
