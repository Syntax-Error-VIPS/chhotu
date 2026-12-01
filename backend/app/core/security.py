"""Signed session tokens and sliding-window request rate limiting."""

import base64
from collections import defaultdict, deque
import hashlib
import hmac
import json
import time
from typing import Any, Optional
from fastapi import Header, HTTPException, Request
from app.core.config import settings


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64url_decode(val: str) -> bytes:
    padding = "=" * ((4 - len(val) % 4) % 4)
    return base64.urlsafe_b64decode(val + padding)


def create_access_token(claims: dict[str, Any], expires_in_seconds: int = 7 * 86400) -> str:
    """Create an HMAC-SHA256 signed token containing shop and user claims."""
    header = _b64url_encode(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode("utf-8"))
    now = int(time.time())
    body = {
        **claims,
        "iat": now,
        "exp": now + expires_in_seconds,
    }
    payload = _b64url_encode(json.dumps(body, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{header}.{payload}".encode("ascii")
    sig = hmac.new(settings.AUTH_SECRET.encode("utf-8"), signing_input, hashlib.sha256).digest()
    return f"{header}.{payload}.{_b64url_encode(sig)}"


def verify_access_token(token: str) -> Optional[dict[str, Any]]:
    """Verify HMAC signature and expiration; returns claims dict or None."""
    try:
        parts = token.strip().split(".")
        if len(parts) != 3:
            return None
        header_b64, payload_b64, sig_b64 = parts
        signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
        expected_sig = hmac.new(settings.AUTH_SECRET.encode("utf-8"), signing_input, hashlib.sha256).digest()
        actual_sig = _b64url_decode(sig_b64)
        if not hmac.compare_digest(expected_sig, actual_sig):
            return None
        claims = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
        if int(claims.get("exp", 0)) < int(time.time()):
            return None
        if not claims.get("shopId"):
            return None
        return claims
    except Exception:
        return None


def _extract_bearer(authorization: Optional[str]) -> Optional[str]:
    if not authorization:
        return None
    parts = authorization.split(" ", 1)
    if len(parts) != 2 or parts[0].lower() != "bearer":
        return None
    return parts[1].strip()


async def get_current_user(authorization: Optional[str] = Header(default=None)) -> dict[str, Any]:
    """Require a valid Bearer token on protected routes."""
    token = _extract_bearer(authorization)
    if not token:
        raise HTTPException(status_code=401, detail="Authentication required")
    claims = verify_access_token(token)
    if not claims:
        raise HTTPException(status_code=401, detail="Invalid or expired session token")
    return claims


async def get_optional_user(authorization: Optional[str] = Header(default=None)) -> Optional[dict[str, Any]]:
    """Return verified claims if Authorization header is supplied; allow anonymous access otherwise."""
    if not authorization:
        return None
    token = _extract_bearer(authorization)
    if not token:
        raise HTTPException(status_code=401, detail="Invalid Authorization header format")
    claims = verify_access_token(token)
    if not claims:
        raise HTTPException(status_code=401, detail="Invalid or expired session token")
    return claims


class SlidingRateLimiter:
    """Thread-safe-enough single-process sliding window limiter per client IP and scope."""

    def __init__(self) -> None:
        self._hits: dict[tuple[str, str], deque[float]] = defaultdict(deque)

    def check(self, scope: str, client_key: str, max_requests: int, window_seconds: int) -> None:
        now = time.monotonic()
        bucket = self._hits[(scope, client_key)]
        cutoff = now - window_seconds
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= max_requests:
            raise HTTPException(
                status_code=429,
                detail=f"Rate limit exceeded for {scope}. Please retry in a few seconds.",
            )
        bucket.append(now)

    def reset(self) -> None:
        self._hits.clear()


rate_limiter = SlidingRateLimiter()


def rate_limit(scope: str, max_requests: int, window_seconds: int = 60):
    """FastAPI dependency factory enforcing per-IP request limits."""

    async def _dependency(request: Request) -> None:
        forwarded = request.headers.get("x-forwarded-for", "")
        client_ip = forwarded.split(",")[0].strip() if forwarded else (
            request.client.host if request.client else "unknown"
        )
        rate_limiter.check(scope, client_ip, max_requests, window_seconds)

    return _dependency
