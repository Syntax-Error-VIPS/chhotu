from datetime import datetime, timezone
import time
from fastapi import APIRouter, Depends, HTTPException
from app.api.endpoints.auth import hash_password, verify_password
from app.core.config import settings
from app.core.logging_config import logger
from app.core.security import create_access_token, get_current_user, rate_limit, require_roles
from app.db.local_store import load_scope, save_scope
from app.db.supabase_client import get_supabase
from app.schemas.inventory import (
    CashMovementCreate,
    ShiftCloseRequest,
    ShiftOpenRequest,
    StaffCreate,
    StaffPinSwitch,
)

router = APIRouter()

_LOCAL_AUDIT: dict[str, list[dict]] = load_scope("audit", {})
_LOCAL_STAFF: dict[str, list[dict]] = load_scope("staff", {})
_LOCAL_SHIFTS: dict[str, list[dict]] = load_scope("shifts", {})
_LOCAL_CASH_MOVEMENTS: dict[str, list[dict]] = load_scope("cash_movements", {})
_OP_SEQ = int(time.time() * 1000)


def _next_op_id() -> int:
    global _OP_SEQ
    _OP_SEQ += 1
    return _OP_SEQ


def _get_client():
    try:
        return get_supabase()
    except Exception as exc:
        logger.error("Supabase connection failed in operations: %s", exc)
        if settings.STRICT_DB_MODE:
            raise HTTPException(status_code=503, detail="Database connection unavailable")
        return None


def _handle_db_error(exc: Exception, action: str) -> None:
    logger.error("Operations DB failure during %s: %s", action, exc)
    if settings.STRICT_DB_MODE:
        raise HTTPException(status_code=503, detail=f"Database error during {action}")


def record_audit_log(
    shop_id: str,
    actor_name: str,
    actor_role: str,
    action: str,
    entity_type: str,
    entity_id: str = "",
    details: dict | None = None,
) -> None:
    entry = {
        "shop_id": shop_id,
        "actor_name": actor_name or "Owner",
        "actor_role": actor_role or "owner",
        "action": action,
        "entity_type": entity_type,
        "entity_id": str(entity_id or ""),
        "details": details or {},
    }
    supabase = None
    try:
        supabase = get_supabase()
    except Exception:
        supabase = None
    if supabase:
        try:
            supabase.table("audit_logs").insert(entry).execute()
            return
        except Exception as exc:
            logger.warning("Audit log DB write failed (%s): %s", action, exc)
    _LOCAL_AUDIT.setdefault(shop_id, []).insert(0, {
        "id": _next_op_id(),
        **entry,
        "created_at": datetime.now(timezone.utc).isoformat(),
    })
    _LOCAL_AUDIT[shop_id] = _LOCAL_AUDIT[shop_id][:200]
    save_scope("audit", _LOCAL_AUDIT)
    try:
        from app.api.endpoints.inventory import save_local_stores
        save_local_stores()
    except Exception:
        pass


@router.get("/audit-logs")
async def list_audit_logs(
    limit: int = 100,
    current_user: dict = Depends(require_roles("owner", "manager")),
):
    shop_id = current_user["shopId"]
    capped = min(500, max(1, limit))
    supabase = _get_client()
    if supabase:
        try:
            res = supabase.table("audit_logs").select("*").eq("shop_id", shop_id).order("created_at", desc=True).limit(capped).execute()
            return res.data or []
        except Exception as exc:
            _handle_db_error(exc, "list_audit_logs")
    return _LOCAL_AUDIT.get(shop_id, [])[:capped]


@router.get("/staff")
async def list_staff(current_user: dict = Depends(get_current_user)):
    shop_id = current_user["shopId"]
    supabase = _get_client()
    if supabase:
        try:
            res = supabase.table("staff_members").select("id,name,role,active,created_at").eq("shop_id", shop_id).execute()
            return res.data or []
        except Exception as exc:
            _handle_db_error(exc, "list_staff")
    return [
        {"id": s["id"], "name": s["name"], "role": s["role"], "active": s["active"], "created_at": s["created_at"]}
        for s in _LOCAL_STAFF.get(shop_id, [])
    ]


@router.post("/staff")
async def add_staff_member(
    payload: StaffCreate,
    current_user: dict = Depends(require_roles("owner", "manager")),
):
    shop_id = current_user["shopId"]
    pin_hash = hash_password(payload.pin)
    row = {
        "shop_id": shop_id,
        "name": payload.name.strip(),
        "role": payload.role,
        "pin_hash": pin_hash,
        "active": True,
    }
    supabase = _get_client()
    if supabase:
        try:
            res = supabase.table("staff_members").insert(row).execute()
            if res.data:
                created = res.data[0]
                record_audit_log(shop_id, current_user.get("name", "Owner"), current_user.get("role", "owner"), "staff_added", "staff", str(created["id"]), {"staff_name": row["name"], "role": row["role"]})
                return {"id": created["id"], "name": created["name"], "role": created["role"], "active": True}
        except Exception as exc:
            _handle_db_error(exc, "add_staff_member")

    created = {"id": _next_op_id(), **row, "created_at": datetime.now(timezone.utc).isoformat()}
    _LOCAL_STAFF.setdefault(shop_id, []).append(created)
    save_scope("staff", _LOCAL_STAFF)
    record_audit_log(shop_id, current_user.get("name", "Owner"), current_user.get("role", "owner"), "staff_added", "staff", str(created["id"]), {"staff_name": row["name"], "role": row["role"]})
    return {"id": created["id"], "name": created["name"], "role": created["role"], "active": True}


@router.post("/staff/switch-pin", dependencies=[Depends(rate_limit("staff_pin", 8, 60))])
async def switch_staff_pin(
    payload: StaffPinSwitch,
    current_user: dict = Depends(get_current_user),
):
    shop_id = current_user["shopId"]
    matched = None
    supabase = _get_client()
    if supabase:
        try:
            res = supabase.table("staff_members").select("*").eq("shop_id", shop_id).eq("active", True).execute()
            for s in (res.data or []):
                if verify_password(payload.pin, s.get("pin_hash", "")):
                    matched = s
                    break
        except Exception as exc:
            _handle_db_error(exc, "switch_staff_pin")

    if not matched:
        for s in _LOCAL_STAFF.get(shop_id, []):
            if s.get("active") and verify_password(payload.pin, s.get("pin_hash", "")):
                matched = s
                break

    if not matched:
        raise HTTPException(status_code=401, detail="Invalid staff PIN")

    staff_claims = {
        "sub": f"staff:{matched['id']}",
        "shopId": shop_id,
        "name": matched["name"],
        "role": matched["role"],
        "email": current_user.get("email", ""),
    }
    token = create_access_token(staff_claims, expires_in_seconds=3600, token_type="access")
    refresh_token = create_access_token(staff_claims, expires_in_seconds=7 * 86400, token_type="refresh")
    record_audit_log(shop_id, matched["name"], matched["role"], "cashier_switch", "staff", str(matched["id"]))
    return {
        "staff": {"id": matched["id"], "name": matched["name"], "role": matched["role"]},
        "token": token,
        "refreshToken": refresh_token,
    }


def _compute_expected_cash(shop_id: str, opening_float: float, opened_at_iso: str) -> float:
    from app.api.endpoints.inventory import get_shop_store

    cash_sales = 0.0
    net_movements = 0.0
    supabase = None
    try:
        supabase = get_supabase()
    except Exception:
        supabase = None

    if supabase:
        try:
            res = supabase.table("bills").select("total,paid_amount,payment_mode,is_return,created_at").eq("shop_id", shop_id).gte("created_at", opened_at_iso).execute()
            for b in (res.data or []):
                if b.get("is_return"):
                    cash_sales -= float(b.get("paid_amount") or b.get("total") or 0)
                elif b.get("payment_mode") == "cash":
                    cash_sales += float(b.get("total") or 0)
                elif b.get("payment_mode") == "split":
                    cash_sales += float(b.get("paid_amount") or 0)

            mres = supabase.table("cash_movements").select("movement_type,amount,created_at").eq("shop_id", shop_id).gte("created_at", opened_at_iso).execute()
            for m in (mres.data or []):
                amt = float(m.get("amount") or 0)
                net_movements += amt if m.get("movement_type") == "cash_in" else -amt
            return round(opening_float + cash_sales + net_movements, 2)
        except Exception as exc:
            _handle_db_error(exc, "compute_expected_cash")

    store = get_shop_store(shop_id)
    for b in store["bills"]:
        created = b.get("date") or b.get("created_at") or opened_at_iso
        if created < opened_at_iso:
            continue
        if b.get("is_return"):
            cash_sales -= float(b.get("paid_amount") or b.get("total") or 0)
        elif b.get("payment_mode") == "cash":
            cash_sales += float(b.get("total") or 0)
        elif b.get("payment_mode") == "split":
            cash_sales += float(b.get("paid_amount") or 0)

    for m in _LOCAL_CASH_MOVEMENTS.get(shop_id, []):
        if (m.get("created_at") or opened_at_iso) < opened_at_iso:
            continue
        amt = float(m.get("amount") or 0)
        net_movements += amt if m.get("movement_type") == "cash_in" else -amt

    return round(opening_float + cash_sales + net_movements, 2)


@router.get("/shifts/movements")
async def list_cash_movements(current_user: dict = Depends(get_current_user)):
    shop_id = current_user["shopId"]
    supabase = _get_client()
    if supabase:
        try:
            res = supabase.table("cash_movements").select("*").eq("shop_id", shop_id).order("created_at", desc=True).limit(50).execute()
            return res.data or []
        except Exception as exc:
            _handle_db_error(exc, "list_cash_movements")
    return _LOCAL_CASH_MOVEMENTS.get(shop_id, [])[:50]


@router.post("/shifts/movements")
async def record_cash_movement(
    payload: CashMovementCreate,
    current_user: dict = Depends(get_current_user),
):
    """Record petty cash paid-out, cash-in, or drawer expense linked to the open shift."""
    shop_id = current_user["shopId"]
    actor = current_user.get("name") or "Counter"
    amt = round(float(payload.amount), 2)
    supabase = _get_client()
    shift_id = None

    if supabase:
        try:
            sres = supabase.table("cash_shifts").select("id").eq("shop_id", shop_id).eq("status", "open").limit(1).execute()
            shift_id = sres.data[0]["id"] if sres.data else None
            row = {
                "shop_id": shop_id,
                "shift_id": shift_id,
                "movement_type": payload.movement_type,
                "amount": amt,
                "reason": payload.reason.strip(),
                "actor_name": actor,
            }
            res = supabase.table("cash_movements").insert(row).execute()
            if res.data:
                record_audit_log(shop_id, actor, current_user.get("role", "owner"), f"cash_{payload.movement_type}", "shift", str(res.data[0]["id"]), {"amount": amt, "reason": row["reason"]})
                return res.data[0]
        except Exception as exc:
            _handle_db_error(exc, "record_cash_movement")

    active = next((s for s in _LOCAL_SHIFTS.get(shop_id, []) if s.get("status") == "open"), None)
    shift_id = active["id"] if active else None
    entry = {
        "id": _next_op_id(),
        "shop_id": shop_id,
        "shift_id": shift_id,
        "movement_type": payload.movement_type,
        "amount": amt,
        "reason": payload.reason.strip(),
        "actor_name": actor,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    _LOCAL_CASH_MOVEMENTS.setdefault(shop_id, []).insert(0, entry)
    save_scope("cash_movements", _LOCAL_CASH_MOVEMENTS)
    record_audit_log(shop_id, actor, current_user.get("role", "owner"), f"cash_{payload.movement_type}", "shift", str(entry["id"]), {"amount": amt, "reason": entry["reason"]})
    return entry


@router.get("/shifts/current")
async def get_current_shift(current_user: dict = Depends(get_current_user)):
    shop_id = current_user["shopId"]
    supabase = _get_client()
    if supabase:
        try:
            res = supabase.table("cash_shifts").select("*").eq("shop_id", shop_id).order("opened_at", desc=True).limit(10).execute()
            shifts = res.data or []
            active = next((s for s in shifts if s.get("status") == "open"), None)
            if active:
                active["expected_cash"] = _compute_expected_cash(shop_id, float(active["opening_float"]), active["opened_at"])
            mres = supabase.table("cash_movements").select("*").eq("shop_id", shop_id).order("created_at", desc=True).limit(30).execute()
            return {"active": active, "history": shifts, "movements": mres.data or []}
        except Exception as exc:
            _handle_db_error(exc, "get_current_shift")

    shifts = _LOCAL_SHIFTS.get(shop_id, [])
    active = next((s for s in shifts if s.get("status") == "open"), None)
    if active:
        active["expected_cash"] = _compute_expected_cash(shop_id, float(active["opening_float"]), active["opened_at"])
    return {"active": active, "history": shifts[:10], "movements": _LOCAL_CASH_MOVEMENTS.get(shop_id, [])[:30]}


@router.post("/shifts/open")
async def open_shift(payload: ShiftOpenRequest, current_user: dict = Depends(get_current_user)):
    shop_id = current_user["shopId"]
    actor = current_user.get("name") or current_user.get("email") or "Counter Staff"
    opened_at = datetime.now(timezone.utc).isoformat()
    row = {
        "shop_id": shop_id,
        "opened_by": actor,
        "opening_float": round(float(payload.opening_float), 2),
        "expected_cash": round(float(payload.opening_float), 2),
        "status": "open",
        "notes": payload.notes or "",
        "opened_at": opened_at,
    }
    supabase = _get_client()
    if supabase:
        try:
            existing = supabase.table("cash_shifts").select("id").eq("shop_id", shop_id).eq("status", "open").execute()
            if existing.data:
                raise HTTPException(status_code=409, detail="A cash drawer shift is already open")
            res = supabase.table("cash_shifts").insert(row).execute()
            if res.data:
                record_audit_log(shop_id, actor, current_user.get("role", "owner"), "shift_opened", "shift", str(res.data[0]["id"]), {"opening_float": row["opening_float"]})
                return res.data[0]
        except HTTPException:
            raise
        except Exception as exc:
            _handle_db_error(exc, "open_shift")

    shifts = _LOCAL_SHIFTS.setdefault(shop_id, [])
    if any(s.get("status") == "open" for s in shifts):
        raise HTTPException(status_code=409, detail="A cash drawer shift is already open")
    created = {"id": _next_op_id(), **row}
    shifts.insert(0, created)
    save_scope("shifts", _LOCAL_SHIFTS)
    record_audit_log(shop_id, actor, current_user.get("role", "owner"), "shift_opened", "shift", str(created["id"]), {"opening_float": row["opening_float"]})
    return created


@router.post("/shifts/close")
async def close_shift(payload: ShiftCloseRequest, current_user: dict = Depends(get_current_user)):
    shop_id = current_user["shopId"]
    actor = current_user.get("name") or current_user.get("email") or "Counter Staff"
    closed_at = datetime.now(timezone.utc).isoformat()

    supabase = _get_client()
    if supabase:
        try:
            res = supabase.table("cash_shifts").select("*").eq("shop_id", shop_id).eq("status", "open").limit(1).execute()
            if not res.data:
                raise HTTPException(status_code=404, detail="No open cash shift found")
            shift = res.data[0]
            expected = _compute_expected_cash(shop_id, float(shift["opening_float"]), shift["opened_at"])
            counted = round(float(payload.counted_cash), 2)
            variance = round(counted - expected, 2)
            upd = supabase.table("cash_shifts").update({
                "status": "closed",
                "closed_by": actor,
                "expected_cash": expected,
                "counted_cash": counted,
                "variance": variance,
                "notes": payload.notes or shift.get("notes", ""),
                "closed_at": closed_at,
            }).eq("id", shift["id"]).eq("shop_id", shop_id).execute()
            if upd.data:
                record_audit_log(shop_id, actor, current_user.get("role", "owner"), "shift_closed", "shift", str(shift["id"]), {"expected": expected, "counted": counted, "variance": variance})
                return upd.data[0]
        except HTTPException:
            raise
        except Exception as exc:
            _handle_db_error(exc, "close_shift")

    shifts = _LOCAL_SHIFTS.get(shop_id, [])
    shift = next((s for s in shifts if s.get("status") == "open"), None)
    if not shift:
        raise HTTPException(status_code=404, detail="No open cash shift found")
    expected = _compute_expected_cash(shop_id, float(shift["opening_float"]), shift["opened_at"])
    counted = round(float(payload.counted_cash), 2)
    variance = round(counted - expected, 2)
    shift.update({
        "status": "closed",
        "closed_by": actor,
        "expected_cash": expected,
        "counted_cash": counted,
        "variance": variance,
        "notes": payload.notes or shift.get("notes", ""),
        "closed_at": closed_at,
    })
    save_scope("shifts", _LOCAL_SHIFTS)
    record_audit_log(shop_id, actor, current_user.get("role", "owner"), "shift_closed", "shift", str(shift["id"]), {"expected": expected, "counted": counted, "variance": variance})
    return shift
