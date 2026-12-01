from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import sys
import os

sys.path.append(os.path.join(os.path.dirname(__file__), "..", "backend"))

from app.api.api_v1 import api_router
from app.core.config import settings

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    openapi_url=f"{settings.API_V1_STR}/openapi.json"
)

allowed_origins = [o.strip() for o in settings.ALLOWED_ORIGINS.split(",") if o.strip()]
cors_kwargs = {
    "allow_origins": allowed_origins,
    "allow_credentials": True,
    "allow_methods": ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    "allow_headers": ["Authorization", "Content-Type"],
}
if settings.ALLOWED_ORIGIN_REGEX.strip():
    cors_kwargs["allow_origin_regex"] = settings.ALLOWED_ORIGIN_REGEX.strip()

app.add_middleware(CORSMiddleware, **cors_kwargs)


@app.get("/api/health")
async def health_check():
    return {"status": "healthy"}


app.include_router(api_router, prefix="/api")
