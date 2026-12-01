import hashlib
import hmac
import re
import secrets
import time
from fastapi import APIRouter, Depends, HTTPException
from app.core.security import create_access_token, get_current_user, rate_limit
from app.db.supabase_client import get_supabase
from app.schemas.inventory import AuthLogin, AuthRegister, OtpRequest, PasswordReset, ProfileUpdate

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


_LOCAL_USERS = [
    {
        "id": 1,
        "name": "Ramesh Kumar",
        "shopName": "Ramesh Kirana Store",
        "email": "ramesh@kirana.com",
        "phone": "9876543210",
        "password_hash": hash_password("password123"),
        "gstin": "07AAAAA0000A1Z5",
        "upiId": "rameshkirana@upi",
        "address": "Main Market, Shop #01",
        "shopId": "shop_01",
    }
]

# In-memory short-lived OTP store keyed by normalized identifier
_OTP_STORE: dict[str, tuple[str, float]] = {}


def _get_client():
    try:
        return get_supabase()
    except Exception:
        return None


def _public_user(user: dict) -> dict:
    return {
        "id": user.get("id"),
        "name": user.get("name"),
        "shopName": user.get("shopName") or user.get("shop_name"),
        "email": user.get("email"),
        "phone": user.get("phone"),
        "gstin": user.get("gstin") or "",
        "upiId": user.get("upiId") or user.get("upi_id") or "",
        "address": user.get("address") or "",
        "shopId": user.get("shopId") or user.get("shop_id") or "shop_01",
    }


def _issue_session(user_dict: dict) -> dict:
    pub = _public_user(user_dict)
    token = create_access_token({
        "sub": str(pub.get("id") or pub.get("phone") or pub["shopId"]),
        "shopId": pub["shopId"],
        "email": pub.get("email") or "",
    })
    return {"user": pub, "token": token}


def _find_supabase_user(supabase, phone: str = "", email: str = "", identifier: str = "") -> dict | None:
    """Parameterized lookups — avoids PostgREST .or_() string interpolation."""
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
    user_record = {
        "name": payload.name.strip(),
        "shopName": payload.shopName.strip(),
        "email": payload.email.strip().lower(),
        "phone": payload.phone.strip(),
        "password_hash": pw_hash,
        "gstin": (payload.gstin or "").strip(),
        "upiId": (payload.upiId or f"{payload.phone.strip()}@upi").strip(),
        "address": (payload.address or "").strip(),
        "shopId": shop_id,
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
                "gstin": user_record["gstin"],
                "upi_id": user_record["upiId"],
                "address": user_record["address"],
                "shop_id": shop_id,
            }).execute()
            if res.data:
                return _issue_session(res.data[0])
        except HTTPException:
            raise
        except Exception:
            pass

    for u in _LOCAL_USERS:
        if u["phone"] == user_record["phone"] or u["email"] == user_record["email"]:
            raise HTTPException(status_code=409, detail="Account already exists")
    user_record["id"] = len(_LOCAL_USERS) + 1
    _LOCAL_USERS.append(user_record)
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
        except Exception:
            pass

    for u in _LOCAL_USERS:
        if u["phone"] == raw_ident or u["email"].lower() == ident:
            if verify_password(payload.password, u.get("password_hash", "")):
                return _issue_session(u)
            raise HTTPException(status_code=401, detail="Invalid credentials")

    raise HTTPException(status_code=401, detail="Invalid credentials")


@router.post("/demo", dependencies=[Depends(rate_limit("auth_demo", 30, 60))])
async def demo_session():
    """Issue a signed demo session for the sandboxed demo kirana store."""
    return _issue_session(_LOCAL_USERS[0])


@router.post("/request-otp", dependencies=[Depends(rate_limit("auth_otp", 10, 60))])
async def request_otp(payload: OtpRequest):
    ident = payload.identifier.strip().lower()
    matched = any(u["phone"] == payload.identifier.strip() or u["email"].lower() == ident for u in _LOCAL_USERS)
    supabase = _get_client()
    if not matched and supabase:
        try:
            matched = _find_supabase_user(supabase, identifier=payload.identifier.strip()) is not None
        except Exception:
            matched = False

    if not matched:
        raise HTTPException(status_code=404, detail="No registered account found for that phone or email")

    otp_code = f"{secrets.randbelow(900000) + 100000}"
    _OTP_STORE[ident] = (hash_password(otp_code), time.time() + 600)
    return {
        "status": "sent",
        "message": "6-digit verification OTP generated (demo mode preview shown below).",
        "demoOtp": otp_code,
        "expiresInSeconds": 600,
    }


@router.post("/reset-password", dependencies=[Depends(rate_limit("auth_reset", 10, 60))])
async def reset_password(payload: PasswordReset):
    ident = payload.identifier.strip().lower()
    entry = _OTP_STORE.get(ident)
    if not entry:
        raise HTTPException(status_code=400, detail="Please request an OTP first")
    stored_hash, exp = entry
    if time.time() > exp:
        _OTP_STORE.pop(ident, None)
        raise HTTPException(status_code=400, detail="OTP expired. Please request a new one")
    if not verify_password(payload.otp.strip(), stored_hash):
        raise HTTPException(status_code=401, detail="Invalid OTP code")

    new_hash = hash_password(payload.new_password)
    _OTP_STORE.pop(ident, None)

    updated = False
    supabase = _get_client()
    if supabase:
        try:
            db_user = _find_supabase_user(supabase, identifier=payload.identifier.strip())
            if db_user:
                supabase.table("users").update({"password_hash": new_hash}).eq("id", db_user["id"]).execute()
                updated = True
        except Exception:
            pass

    for u in _LOCAL_USERS:
        if u["phone"] == payload.identifier.strip() or u["email"].lower() == ident:
            u["password_hash"] = new_hash
            updated = True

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

    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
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
            }
            for src_key, dst_key in field_map.items():
                if src_key in updates:
                    db_updates[dst_key] = updates[src_key]
            res = supabase.table("users").update(db_updates).eq("shop_id", shop_id).execute()
            if res.data:
                return {"user": _public_user(res.data[0])}
        except Exception:
            pass

    for u in _LOCAL_USERS:
        if u.get("shopId") == shop_id:
            u.update(updates)
            return {"user": _public_user(u)}
    return {"status": "updated", "shopId": shop_id, **updates}
