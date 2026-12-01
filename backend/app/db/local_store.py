"""Lightweight SQLite persistence for local/non-Supabase deployments so data survives server restarts."""

import json
import os
from pathlib import Path
import sqlite3
import threading
from typing import Any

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


def _get_conn() -> sqlite3.Connection:
    global _MEM_CONN
    db_path = _resolve_db_path()
    if db_path == ":memory:":
        if _MEM_CONN is None:
            _MEM_CONN = sqlite3.connect(":memory:", check_same_thread=False)
            _MEM_CONN.execute("CREATE TABLE IF NOT EXISTS kv_state (scope TEXT PRIMARY KEY, payload TEXT NOT NULL)")
        return _MEM_CONN
    conn = sqlite3.connect(db_path, check_same_thread=False)
    conn.execute("CREATE TABLE IF NOT EXISTS kv_state (scope TEXT PRIMARY KEY, payload TEXT NOT NULL)")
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
    except Exception:
        pass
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
    except Exception:
        pass
