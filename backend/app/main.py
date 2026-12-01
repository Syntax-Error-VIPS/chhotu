import os
import time
import uuid
from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

load_dotenv(os.path.join(os.path.dirname(__file__), "..", "..", ".env"))

from app.api.api_v1 import api_router
from app.core.config import settings, validate_production_readiness
from app.core.logging_config import logger
from app.core.security import get_redis_client
from app.db.supabase_client import get_supabase

if settings.SENTRY_DSN:
    try:
        import sentry_sdk  # type: ignore
        sentry_sdk.init(dsn=settings.SENTRY_DSN, environment=settings.APP_ENV, traces_sample_rate=0.1)
    except Exception as exc:
        logger.warning("Sentry initialization skipped: %s", exc)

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
    "allow_headers": ["Authorization", "Content-Type", "X-Idempotency-Key", "X-Request-ID"],
}
if settings.ALLOWED_ORIGIN_REGEX.strip():
    cors_kwargs["allow_origin_regex"] = settings.ALLOWED_ORIGIN_REGEX.strip()

app.add_middleware(CORSMiddleware, **cors_kwargs)


@app.on_event("startup")
async def on_startup() -> None:
    validate_production_readiness(settings)
    logger.info("Chhotu POS API starting (env=%s, version=%s)", settings.APP_ENV, settings.VERSION)


@app.middleware("http")
async def observability_and_security_headers(request: Request, call_next) -> Response:
    req_id = request.headers.get("X-Request-ID") or uuid.uuid4().hex[:12]
    start = time.perf_counter()
    response = await call_next(request)
    elapsed_ms = round((time.perf_counter() - start) * 1000, 2)

    response.headers["X-Request-ID"] = req_id
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(self), microphone=(self)"
    if settings.APP_ENV.lower() == "production":
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"

    logger.info(
        "%s %s -> %s (%.2fms)",
        request.method,
        request.url.path,
        response.status_code,
        elapsed_ms,
        extra={
            "request_id": req_id,
            "method": request.method,
            "path": request.url.path,
            "status_code": response.status_code,
            "duration_ms": elapsed_ms,
        },
    )
    return response


@app.get("/health")
async def health_check(response: Response):
    db_status = "local_store"
    supabase = None
    try:
        supabase = get_supabase()
    except Exception:
        supabase = None

    if supabase is not None:
        try:
            supabase.table("users").select("id").limit(1).execute()
            db_status = "connected"
        except Exception as exc:
            db_status = "error"
            logger.error("Health check DB error: %s", exc)
            if settings.STRICT_DB_MODE:
                response.status_code = 503

    redis_status = "disabled"
    if settings.REDIS_URL:
        redis_status = "connected" if get_redis_client() is not None else "error"

    return {
        "status": "degraded" if db_status == "error" else "healthy",
        "project": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "env": settings.APP_ENV,
        "database": db_status,
        "redis": redis_status,
    }


app.include_router(api_router, prefix="/api")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
