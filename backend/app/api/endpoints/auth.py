import hashlib
import hmac
import os
import re
import secrets
from fastapi import APIRouter, HTTPException
from app.schemas.inventory import AuthRegister, AuthLogin, ProfileUpdate
from app.db.supabase_client import get_supabase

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


@router.post("/register")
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
            existing = supabase.table("users").select("*").or_(
                f"phone.eq.{user_record['phone']},email.eq.{user_record['email']}"
            ).execute()
            if existing.data:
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
                return {"user": _public_user(res.data[0]), "token": secrets.token_urlsafe(24)}
        except HTTPException:
            raise
        except Exception:
            pass

    for u in _LOCAL_USERS:
        if u["phone"] == user_record["phone"] or u["email"] == user_record["email"]:
            raise HTTPException(status_code=409, detail="Account already exists")
    user_record["id"] = len(_LOCAL_USERS) + 1
    _LOCAL_USERS.append(user_record)
    return {"user": _public_user(user_record), "token": secrets.token_urlsafe(24)}


@router.post("/login")
async def login(payload: AuthLogin):
    ident = payload.identifier.strip().lower()
    supabase = _get_client()
    if supabase:
        try:
            res = supabase.table("users").select("*").or_(
                f"phone.eq.{payload.identifier.strip()},email.eq.{ident}"
            ).execute()
            if res.data:
                db_user = res.data[0]
                if not verify_password(payload.password, db_user.get("password_hash", "")):
                    raise HTTPException(status_code=401, detail="Invalid credentials")
                return {"user": _public_user(db_user), "token": secrets.token_urlsafe(24)}
        except HTTPException:
            raise
        except Exception:
            pass

    for u in _LOCAL_USERS:
        if u["phone"] == payload.identifier.strip() or u["email"].lower() == ident:
            if verify_password(payload.password, u.get("password_hash", "")):
                return {"user": _public_user(u), "token": secrets.token_urlsafe(24)}
            raise HTTPException(status_code=401, detail="Invalid credentials")

    raise HTTPException(status_code=401, detail="Invalid credentials")


@router.put("/profile/{shop_id}")
async def update_profile(shop_id: str, payload: ProfileUpdate):
    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    for u in _LOCAL_USERS:
        if u.get("shopId") == shop_id:
            u.update(updates)
            return {"user": _public_user(u)}
    return {"status": "updated", "shopId": shop_id, **updates}
