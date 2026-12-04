"""Per-shop SQLite persistence with WAL mode for local/non-Supabase deployments."""

import json
import os
from pathlib import Path
import sqlite3
import threading
from typing import Any
from app.core.logging_config import logger

_LOCK = threading.Lock()
_MEM_CONN: sqlite3.Connection | None = None


def _resolve_db_path() -> str:
    override = os.getenv("LOCAL_DB_PATH", "").strip()
    if override:
        return override
    root_dir = Path(__file__).resolve().parents[3]
    data_dir = root_dir / "data"
    try:
        data_dir.mkdir(parents=True, exist_ok=True)
        return str(data_dir / "chhotu_local.db")
    except OSError:
        tmp_dir = Path("/tmp")
        tmp_dir.mkdir(parents=True, exist_ok=True)
        return str(tmp_dir / "chhotu_local.db")


def _init_schema(conn: sqlite3.Connection) -> None:
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA busy_timeout=5000")
    conn.execute("CREATE TABLE IF NOT EXISTS kv_state (scope TEXT PRIMARY KEY, payload TEXT NOT NULL)")


def _get_conn() -> sqlite3.Connection:
    global _MEM_CONN
    db_path = _resolve_db_path()
    if db_path == ":memory:":
        if _MEM_CONN is None:
            _MEM_CONN = sqlite3.connect(":memory:", check_same_thread=False)
            _init_schema(_MEM_CONN)
        return _MEM_CONN
    conn = sqlite3.connect(db_path, check_same_thread=False)
    _init_schema(conn)
    return conn


def load_scope(scope: str, default: Any) -> Any:
    try:
        with _LOCK:
            conn = _get_conn()
            cur = conn.execute("SELECT payload FROM kv_state WHERE scope = ?", (scope,))
            row = cur.fetchone()
            if _resolve_db_path() != ":memory:":
                conn.close()
            if row and row[0]:
                return json.loads(row[0])
    except Exception as exc:
        logger.warning("local_store load_scope(%s) failed: %s", scope, exc)
    return default


def save_scope(scope: str, value: Any) -> None:
    try:
        serialized = json.dumps(value, default=str)
        with _LOCK:
            conn = _get_conn()
            conn.execute(
                "INSERT INTO kv_state (scope, payload) VALUES (?, ?) "
                "ON CONFLICT(scope) DO UPDATE SET payload = excluded.payload",
                (scope, serialized),
            )
            conn.commit()
            if _resolve_db_path() != ":memory:":
                conn.close()
    except Exception as exc:
        logger.warning("local_store save_scope(%s) failed: %s", scope, exc)


def load_shop_scope(shop_id: str, default: Any = None) -> Any:
    """Load an individual tenant store shard (migrating legacy shared `stores` blob if present)."""
    sharded = load_scope(f"shop:{shop_id}", None)
    if sharded is not None:
        return sharded
    legacy = load_scope("stores", {})
    if isinstance(legacy, dict) and shop_id in legacy:
        return legacy[shop_id]
    return default


def save_shop_scope(shop_id: str, store_data: Any) -> None:
    """Persist only the single affected tenant store shard."""
    save_scope(f"shop:{shop_id}", store_data)
