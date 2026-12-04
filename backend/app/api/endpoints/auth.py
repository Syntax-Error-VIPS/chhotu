import hashlib
import hmac
import json
import re
import secrets
import time
from fastapi import APIRouter, Depends, Header, HTTPException
import httpx
from app.core.config import settings
from app.core.logging_config import logger
from app.core.security import (
    bump_user_token_version,
    create_access_token,
    get_current_user,
    get_redis_client,
    get_user_token_version,
    rate_limit,
    revoke_token,
    verify_access_token,
)
from app.db.local_store import load_scope, save_scope
from app.db.supabase_client import get_supabase
from app.schemas.inventory import (
    AuthLogin,
    AuthRegister,
    OtpRequest,
    PasswordReset,
    ProfileUpdate,
    RefreshRequest,
)

router = APIRouter()


def hash_password(password: str, salt: str | None = None) -> str:
    salt_hex = salt or secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt_hex.encode("utf-8"), 100_000)
    return f"pbkdf2_sha256${salt_hex}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    if not stored_hash or "$" not in stored_hash:
        return hmac.compare_digest(password, stored_hash or "")
    parts = stored_hash.split("$")
    if len(parts) != 3 or parts[0] != "pbkdf2_sha256":
        return False
    _, salt_hex, expected_hex = parts
    candidate = hash_password(password, salt_hex).split("$")[2]
    return hmac.compare_digest(candidate, expected_hex)


def derive_shop_id(shop_name: str, phone: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "_", (shop_name or "shop").lower()).strip("_")
    suffix = (phone or "01")[-4:]
    return f"{slug or 'shop'}_{suffix}"


_DEFAULT_RAMESH_USER = {
    "id": 1,
    "name": "Ramesh Kumar",
    "shopName": "Ramesh Kirana Store",
    "email": "ramesh@kirana.com",
    "phone": "9876543210",
    "password_hash": hash_password("password123"),
    "role": "owner",
    "gstin": "07AAAAA0000A1Z5",
    "state_code": "07",
    "upiId": "rameshkirana@upi",
    "address": "Main Market, Shop #01",
    "shopId": "shop_01",
    "token_version": 1,
}

_LOCAL_USERS: list[dict] = load_scope("users", [])
if not any(u.get("shopId") == "shop_01" or u.get("phone") == "9876543210" for u in _LOCAL_USERS):
    _LOCAL_USERS.insert(0, dict(_DEFAULT_RAMESH_USER))
_OTP_STORE: dict[str, dict] = {}
_OTP_TTL_SECONDS = 600
_OTP_MAX_ATTEMPTS = 5


def _get_client():
    try:
        return get_supabase()
    except Exception as exc:
        logger.error("Supabase client error: %s", exc)
        if settings.STRICT_DB_MODE:
            raise HTTPException(status_code=503, detail="Database connection unavailable")
        return None


def _handle_db_error(exc: Exception, action: str) -> None:
    logger.error("Database failure during %s: %s", action, exc)
    if settings.STRICT_DB_MODE:
        raise HTTPException(status_code=503, detail=f"Database error during {action}")


def _state_code_from_gstin(gstin: str, fallback: str = "07") -> str:
    clean = (gstin or "").strip()
    if len(clean) >= 2 and clean[:2].isdigit():
        return clean[:2]
    return fallback


def _public_user(user: dict) -> dict:
    gstin = user.get("gstin") or ""
    return {
        "id": user.get("id"),
        "name": user.get("name"),
        "shopName": user.get("shopName") or user.get("shop_name"),
        "email": user.get("email"),
        "phone": user.get("phone"),
        "role": user.get("role") or "owner",
        "gstin": gstin,
        "stateCode": user.get("stateCode") or user.get("state_code") or _state_code_from_gstin(gstin),
        "upiId": user.get("upiId") or user.get("upi_id") or "",
        "address": user.get("address") or "",
        "logoUrl": user.get("logoUrl") or user.get("logo_url") or "",
        "shopId": user.get("shopId") or user.get("shop_id") or "shop_01",
        "tokenVersion": int(user.get("token_version") or user.get("tokenVersion") or 1),
    }


def _issue_session(user_dict: dict) -> dict:
    pub = _public_user(user_dict)
    sub = str(pub.get("id") or pub.get("phone") or pub["shopId"])
    tv = max(int(pub.get("tokenVersion") or 1), get_user_token_version(pub["shopId"], sub))
    claims = {
        "sub": sub,
        "name": pub.get("name") or "Owner",
        "shopId": pub["shopId"],
        "email": pub.get("email") or "",
        "role": pub.get("role") or "owner",
        "tv": tv,
    }
    token = create_access_token(claims, expires_in_seconds=3600, token_type="access")
    refresh = create_access_token(claims, expires_in_seconds=7 * 86400, token_type="refresh")
    return {"user": pub, "token": token, "refreshToken": refresh}


def _save_otp(ident: str, otp_hash: str) -> None:
    payload = {"hash": otp_hash, "exp": time.time() + _OTP_TTL_SECONDS, "attempts": 0}
    r = get_redis_client()
    if r is not None:
        try:
            r.setex(f"otp:{ident}", _OTP_TTL_SECONDS, json.dumps(payload))
            return
        except Exception as exc:
            logger.warning("Redis OTP save failed: %s", exc)
    _OTP_STORE[ident] = payload


def _load_otp(ident: str) -> dict | None:
    r = get_redis_client()
    if r is not None:
        try:
            raw = r.get(f"otp:{ident}")
            if raw:
                return json.loads(raw)
        except Exception:
            pass
    return _OTP_STORE.get(ident)


def _increment_otp_attempt(ident: str, entry: dict) -> None:
    entry["attempts"] = int(entry.get("attempts", 0)) + 1
    r = get_redis_client()
    if r is not None:
        try:
            ttl = max(30, int(entry["exp"] - time.time()))
            r.setex(f"otp:{ident}", ttl, json.dumps(entry))
            return
        except Exception:
            pass
    _OTP_STORE[ident] = entry


def _clear_otp(ident: str) -> None:
    r = get_redis_client()
    if r is not None:
        try:
            r.delete(f"otp:{ident}")
        except Exception:
            pass
    _OTP_STORE.pop(ident, None)


async def _dispatch_otp_sms(target_ident: str, otp_code: str) -> None:
    if not settings.SMS_PROVIDER_KEY:
        return
    # Supports webhook endpoint URL in SMS_PROVIDER_KEY (https://...) or bearer provider notification
    if settings.SMS_PROVIDER_KEY.startswith("http://") or settings.SMS_PROVIDER_KEY.startswith("https://"):
        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                await client.post(
                    settings.SMS_PROVIDER_KEY,
                    json={"to": target_ident, "otp": otp_code, "template": "chhotu_reset"},
                )
        except Exception as exc:
            logger.error("SMS webhook dispatch failed: %s", exc)


def _find_supabase_user(supabase, phone: str = "", email: str = "", identifier: str = "") -> dict | None:
    if phone:
        res = supabase.table("users").select("*").eq("phone", phone.strip()).execute()
        if res.data:
            return res.data[0]
    if email:
        res = supabase.table("users").select("*").eq("email", email.strip().lower()).execute()
        if res.data:
            return res.data[0]
    if identifier:
        raw = identifier.strip()
        res_p = supabase.table("users").select("*").eq("phone", raw).execute()
        if res_p.data:
            return res_p.data[0]
        res_e = supabase.table("users").select("*").eq("email", raw.lower()).execute()
        if res_e.data:
            return res_e.data[0]
    return None


@router.post("/register", dependencies=[Depends(rate_limit("auth_register", 20, 60))])
async def register(payload: AuthRegister):
    shop_id = derive_shop_id(payload.shopName, payload.phone)
    pw_hash = hash_password(payload.password)
    gstin = (payload.gstin or "").strip()
    state_code = _state_code_from_gstin(gstin)
    user_record = {
        "name": payload.name.strip(),
        "shopName": payload.shopName.strip(),
        "email": payload.email.strip().lower(),
        "phone": payload.phone.strip(),
        "password_hash": pw_hash,
        "role": "owner",
        "gstin": gstin,
        "state_code": state_code,
        "upiId": (payload.upiId or f"{payload.phone.strip()}@upi").strip(),
        "address": (payload.address or "").strip(),
        "shopId": shop_id,
        "token_version": 1,
    }

    supabase = _get_client()
    if supabase:
        try:
            existing = _find_supabase_user(
                supabase,
                phone=user_record["phone"],
                email=user_record["email"],
            )
            if existing:
                raise HTTPException(status_code=409, detail="Account already exists")
            res = supabase.table("users").insert({
                "name": user_record["name"],
                "shop_name": user_record["shopName"],
                "email": user_record["email"],
                "phone": user_record["phone"],
                "password_hash": pw_hash,
                "role": "owner",
                "gstin": user_record["gstin"],
                "state_code": state_code,
                "upi_id": user_record["upiId"],
                "address": user_record["address"],
                "shop_id": shop_id,
                "token_version": 1,
            }).execute()
            if res.data:
                return _issue_session(res.data[0])
        except HTTPException:
            raise
        except Exception as exc:
            _handle_db_error(exc, "register")

    for u in _LOCAL_USERS:
        if u["phone"] == user_record["phone"] or u["email"] == user_record["email"]:
            raise HTTPException(status_code=409, detail="Account already exists")
    user_record["id"] = len(_LOCAL_USERS) + 1
    _LOCAL_USERS.append(user_record)
    save_scope("users", _LOCAL_USERS)
    return _issue_session(user_record)


@router.post("/login", dependencies=[Depends(rate_limit("auth_login", 20, 60))])
async def login(payload: AuthLogin):
    raw_ident = payload.identifier.strip()
    ident = raw_ident.lower()
    supabase = _get_client()
    if supabase:
        try:
            db_user = _find_supabase_user(supabase, identifier=raw_ident)
            if db_user:
                if not verify_password(payload.password, db_user.get("password_hash", "")):
                    raise HTTPException(status_code=401, detail="Invalid credentials")
                return _issue_session(db_user)
        except HTTPException:
            raise
        except Exception as exc:
            _handle_db_error(exc, "login")

    for u in _LOCAL_USERS:
        if u["phone"] == raw_ident or u["email"].lower() == ident:
            if verify_password(payload.password, u.get("password_hash", "")):
                return _issue_session(u)
            raise HTTPException(status_code=401, detail="Invalid credentials")

    raise HTTPException(status_code=401, detail="Invalid credentials")


@router.post("/refresh", dependencies=[Depends(rate_limit("auth_refresh", 30, 60))])
async def refresh_session(payload: RefreshRequest):
    claims = verify_access_token(payload.refreshToken, expected_type="refresh")
    if not claims:
        raise HTTPException(status_code=401, detail="Invalid or expired refresh token")
    revoke_token(payload.refreshToken)
    next_claims = {
        "sub": claims["sub"],
        "name": claims.get("name", "Owner"),
        "shopId": claims["shopId"],
        "email": claims.get("email", ""),
        "role": claims.get("role", "owner"),
        "tv": claims.get("tv", 1),
    }
    new_token = create_access_token(next_claims, expires_in_seconds=3600, token_type="access")
    new_refresh = create_access_token(next_claims, expires_in_seconds=7 * 86400, token_type="refresh")
    return {"token": new_token, "refreshToken": new_refresh}


@router.post("/logout")
async def logout(authorization: str | None = Header(default=None)):
    if authorization and authorization.lower().startswith("bearer "):
        revoke_token(authorization.split(" ", 1)[1])
    return {"status": "signed_out"}


@router.post("/logout-all")
async def logout_all_devices(current_user: dict = Depends(get_current_user)):
    """Revoke every active session & refresh token for the current shop user globally."""
    shop_id = current_user["shopId"]
    sub = str(current_user.get("sub") or shop_id)
    next_version = bump_user_token_version(shop_id, sub)

    supabase = _get_client()
    if supabase:
        try:
            supabase.table("users").update({"token_version": next_version}).eq("shop_id", shop_id).execute()
        except Exception as exc:
            _handle_db_error(exc, "logout_all")

    for u in _LOCAL_USERS:
        if u.get("shopId") == shop_id:
            u["token_version"] = next_version
    save_scope("users", _LOCAL_USERS)

    return {"status": "all_devices_signed_out", "tokenVersion": next_version}


@router.post("/request-otp", dependencies=[Depends(rate_limit("auth_otp", 10, 60))])
async def request_otp(payload: OtpRequest):
    ident = payload.identifier.strip().lower()
    matched = any(u["phone"] == payload.identifier.strip() or u["email"].lower() == ident for u in _LOCAL_USERS)
    supabase = _get_client()
    if not matched and supabase:
        try:
            matched = _find_supabase_user(supabase, identifier=payload.identifier.strip()) is not None
        except Exception as exc:
            _handle_db_error(exc, "request_otp")
            matched = False

    if not matched:
        raise HTTPException(status_code=404, detail="No registered account found for that phone or email")

    otp_code = f"{secrets.randbelow(900000) + 100000}"
    _save_otp(ident, hash_password(otp_code))
    await _dispatch_otp_sms(payload.identifier.strip(), otp_code)

    res_body = {
        "status": "sent",
        "message": "6-digit verification code sent to your registered contact.",
        "expiresInSeconds": _OTP_TTL_SECONDS,
    }
    if settings.APP_ENV.lower() != "production" and not settings.SMS_PROVIDER_KEY:
        res_body["devVerificationCode"] = otp_code
    return res_body


@router.post("/reset-password", dependencies=[Depends(rate_limit("auth_reset", 10, 60))])
async def reset_password(payload: PasswordReset):
    ident = payload.identifier.strip().lower()
    entry = _load_otp(ident)
    if not entry:
        raise HTTPException(status_code=400, detail="Please request a verification code first")
    if time.time() > float(entry.get("exp", 0)):
        _clear_otp(ident)
        raise HTTPException(status_code=400, detail="Verification code expired. Please request a new one")
    if int(entry.get("attempts", 0)) >= _OTP_MAX_ATTEMPTS:
        _clear_otp(ident)
        raise HTTPException(status_code=429, detail="Too many wrong OTP attempts. Request a new verification code.")
    if not verify_password(payload.otp.strip(), entry.get("hash", "")):
        _increment_otp_attempt(ident, entry)
        remaining = max(0, _OTP_MAX_ATTEMPTS - int(entry.get("attempts", 0)))
        if remaining == 0:
            _clear_otp(ident)
            raise HTTPException(status_code=429, detail="Too many wrong OTP attempts. Request a new verification code.")
        raise HTTPException(status_code=401, detail=f"Invalid verification code ({remaining} attempts remaining)")

    new_hash = hash_password(payload.new_password)
    _clear_otp(ident)

    updated = False
    supabase = _get_client()
    if supabase:
        try:
            db_user = _find_supabase_user(supabase, identifier=payload.identifier.strip())
            if db_user:
                supabase.table("users").update({"password_hash": new_hash}).eq("id", db_user["id"]).execute()
                updated = True
        except Exception as exc:
            _handle_db_error(exc, "reset_password")

    for u in _LOCAL_USERS:
        if u["phone"] == payload.identifier.strip() or u["email"].lower() == ident:
            u["password_hash"] = new_hash
            updated = True
    if updated:
        save_scope("users", _LOCAL_USERS)

    if not updated:
        raise HTTPException(status_code=404, detail="Account not found")
    return {"status": "reset", "message": "Password updated. You can now sign in."}


@router.put("/profile/{shop_id}")
async def update_profile(
    shop_id: str,
    payload: ProfileUpdate,
    current_user: dict = Depends(get_current_user),
):
    if current_user.get("shopId") != shop_id:
        raise HTTPException(status_code=403, detail="Forbidden for this shop")
    if current_user.get("role", "owner") not in ("owner", "manager"):
        raise HTTPException(status_code=403, detail="Only shop owner or manager can edit store profile")

    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    if "gstin" in updates and updates["gstin"]:
        updates.setdefault("state_code", _state_code_from_gstin(updates["gstin"]))

    supabase = _get_client()
    if supabase and updates:
        try:
            db_updates = {}
            field_map = {
                "name": "name",
                "shopName": "shop_name",
                "email": "email",
                "phone": "phone",
                "gstin": "gstin",
                "upiId": "upi_id",
                "address": "address",
                "state_code": "state_code",
                "logoUrl": "logo_url",
            }
            for src_key, dst_key in field_map.items():
                if src_key in updates:
                    db_updates[dst_key] = updates[src_key]
            res = supabase.table("users").update(db_updates).eq("shop_id", shop_id).execute()
            if res.data:
                return {"user": _public_user(res.data[0])}
        except Exception as exc:
            _handle_db_error(exc, "update_profile")

    for u in _LOCAL_USERS:
        if u.get("shopId") == shop_id:
            u.update(updates)
            save_scope("users", _LOCAL_USERS)
            return {"user": _public_user(u)}
    return {"status": "updated", "shopId": shop_id, **updates}
