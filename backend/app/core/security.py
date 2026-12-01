"""Signed access/refresh tokens, RBAC guards, Redis-backed revocation/token versioning, and rate limiting."""

import base64
from collections import defaultdict, deque
import hashlib
import hmac
import json
import secrets
import time
from typing import Any, Optional
from fastapi import Depends, Header, HTTPException, Request
from app.core.config import settings
from app.core.logging_config import logger

_REVOKED_JTIS: set[str] = set()
_TOKEN_VERSIONS: dict[str, int] = {}
_REDIS_CLIENT: Any = None
_REDIS_CHECKED = False


def get_redis_client() -> Any:
    """Return a shared optional Redis client when REDIS_URL is configured."""
    global _REDIS_CLIENT, _REDIS_CHECKED
    if _REDIS_CHECKED:
        return _REDIS_CLIENT
    _REDIS_CHECKED = True
    if settings.REDIS_URL:
        try:
            import redis  # type: ignore
            client = redis.from_url(settings.REDIS_URL, decode_responses=True)
            client.ping()
            _REDIS_CLIENT = client
        except Exception as exc:
            logger.warning("Redis unavailable, falling back to local memory: %s", exc)
            _REDIS_CLIENT = None
    return _REDIS_CLIENT


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64url_decode(val: str) -> bytes:
    padding = "=" * ((4 - len(val) % 4) % 4)
    return base64.urlsafe_b64decode(val + padding)


def get_user_token_version(shop_id: str, sub: str) -> int:
    key = f"tv:{shop_id}:{sub}"
    r = get_redis_client()
    if r is not None:
        try:
            val = r.get(key)
            if val is not None:
                return int(val)
        except Exception:
            pass
    return _TOKEN_VERSIONS.get(key, 1)


def bump_user_token_version(shop_id: str, sub: str) -> int:
    """Invalidate all existing access and refresh tokens issued before this call."""
    key = f"tv:{shop_id}:{sub}"
    r = get_redis_client()
    if r is not None:
        try:
            next_v = int(r.incr(key))
            if next_v == 1:
                next_v = int(r.incr(key))
            return next_v
        except Exception:
            pass
    next_v = _TOKEN_VERSIONS.get(key, 1) + 1
    _TOKEN_VERSIONS[key] = next_v
    return next_v


def is_jti_revoked(jti: str) -> bool:
    if not jti:
        return False
    r = get_redis_client()
    if r is not None:
        try:
            if r.exists(f"revoked:{jti}"):
                return True
        except Exception:
            pass
    return jti in _REVOKED_JTIS


def create_access_token(
    claims: dict[str, Any],
    expires_in_seconds: int = 3600,
    token_type: str = "access",
) -> str:
    """Create an HMAC-SHA256 signed JWT carrying shop, actor role, token version, and jti."""
    header = _b64url_encode(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode("utf-8"))
    now = int(time.time())
    shop_id = str(claims.get("shopId") or "")
    sub = str(claims.get("sub") or shop_id)
    tv = int(claims.get("tv") or get_user_token_version(shop_id, sub))
    body = {
        **claims,
        "role": claims.get("role", "owner"),
        "tv": tv,
        "typ": token_type,
        "jti": secrets.token_hex(12),
        "iat": now,
        "exp": now + expires_in_seconds,
    }
    payload = _b64url_encode(json.dumps(body, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{header}.{payload}".encode("ascii")
    sig = hmac.new(settings.AUTH_SECRET.encode("utf-8"), signing_input, hashlib.sha256).digest()
    return f"{header}.{payload}.{_b64url_encode(sig)}"


def verify_access_token(token: str, expected_type: Optional[str] = "access") -> Optional[dict[str, Any]]:
    """Verify HMAC signature, expiration, token type, revocation status, and token version."""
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
        if is_jti_revoked(str(claims.get("jti") or "")):
            return None
        if expected_type and claims.get("typ", "access") != expected_type:
            return None
        current_tv = get_user_token_version(str(claims["shopId"]), str(claims.get("sub") or claims["shopId"]))
        if int(claims.get("tv", 1)) < current_tv:
            return None
        return claims
    except Exception:
        return None


def revoke_token(token: str) -> None:
    claims = verify_access_token(token, expected_type=None)
    if claims and claims.get("jti"):
        jti = str(claims["jti"])
        ttl = max(60, int(claims.get("exp", int(time.time()) + 3600)) - int(time.time()))
        r = get_redis_client()
        if r is not None:
            try:
                r.setex(f"revoked:{jti}", ttl, "1")
                return
            except Exception:
                pass
        _REVOKED_JTIS.add(jti)


def _extract_bearer(authorization: Optional[str]) -> Optional[str]:
    if not authorization:
        return None
    parts = authorization.split(" ", 1)
    if len(parts) != 2 or parts[0].lower() != "bearer":
        return None
    return parts[1].strip()


async def get_current_user(authorization: Optional[str] = Header(default=None)) -> dict[str, Any]:
    """Require a valid Bearer access token on protected routes."""
    token = _extract_bearer(authorization)
    if not token:
        raise HTTPException(status_code=401, detail="Authentication required")
    claims = verify_access_token(token, expected_type="access")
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
    claims = verify_access_token(token, expected_type="access")
    if not claims:
        raise HTTPException(status_code=401, detail="Invalid or expired session token")
    return claims


def require_roles(*allowed_roles: str):
    """Enforce role-based access control (owner / manager / cashier)."""

    async def _guard(current_user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
        role = current_user.get("role", "owner")
        if role not in allowed_roles:
            raise HTTPException(status_code=403, detail=f"Requires role: {', '.join(allowed_roles)}")
        return current_user

    return _guard


class SlidingRateLimiter:
    """Sliding-window rate limiter supporting optional Redis backing with local fallback."""

    def __init__(self) -> None:
        self._hits: dict[tuple[str, str], deque[float]] = defaultdict(deque)

    def check(self, scope: str, client_key: str, max_requests: int, window_seconds: int) -> None:
        r = get_redis_client()
        if r is not None:
            try:
                key = f"rl:{scope}:{client_key}"
                now_ms = int(time.time() * 1000)
                pipe = r.pipeline()
                pipe.zremrangebyscore(key, 0, now_ms - window_seconds * 1000)
                pipe.zadd(key, {f"{now_ms}-{secrets.token_hex(4)}": now_ms})
                pipe.zcard(key)
                pipe.expire(key, window_seconds + 1)
                _, _, count, _ = pipe.execute()
                if int(count) > max_requests:
                    raise HTTPException(status_code=429, detail=f"Rate limit exceeded for {scope}.")
                return
            except HTTPException:
                raise
            except Exception:
                pass

        now = time.monotonic()
        bucket = self._hits[(scope, client_key)]
        cutoff = now - window_seconds
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= max_requests:
            raise HTTPException(
                status_code=429,
                detail=f"Rate limit exceeded for {scope}. Please retry shortly.",
            )
        bucket.append(now)

    def reset(self) -> None:
        self._hits.clear()


rate_limiter = SlidingRateLimiter()


def extract_client_ip(request: Request) -> str:
    peer_ip = request.client.host if request.client else "unknown"
    trusted = {p.strip() for p in settings.TRUSTED_PROXIES.split(",") if p.strip()}
    forwarded = request.headers.get("x-forwarded-for", "")
    if forwarded and (peer_ip in trusted or "*" in trusted):
        return forwarded.split(",")[0].strip() or peer_ip
    return peer_ip


def rate_limit(scope: str, max_requests: int, window_seconds: int = 60):
    async def _dependency(request: Request) -> None:
        rate_limiter.check(scope, extract_client_ip(request), max_requests, window_seconds)

    return _dependency
