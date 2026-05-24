"""Lightweight audit log — records destructive actions (deletes, key updates).

The table is created on first import (idempotent CREATE TABLE IF NOT EXISTS) so
no separate migration step is needed. Every router that does a DELETE should
call `log` after committing, passing a short human-readable label.
"""

from sqlalchemy import text
from sqlalchemy.orm import Session

from services.auth import TokenData


_ENSURE_SQL = """
CREATE TABLE IF NOT EXISTS audit_log (
    id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID        NOT NULL,
    username      TEXT        NOT NULL,
    user_role     TEXT,
    action        TEXT        NOT NULL,
    entity_type   TEXT        NOT NULL,
    entity_id     TEXT,
    label         TEXT,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audit_log_rid ON audit_log(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_created ON audit_log(created_at DESC);
"""


def ensure_table(engine) -> None:
    """Run once at app startup. Safe to call repeatedly."""
    try:
        with engine.connect() as conn:
            conn.execute(text(_ENSURE_SQL))
            conn.commit()
    except Exception as e:
        # Don't crash the app if Supabase is paused or unreachable at boot;
        # the first audit insert will surface the error instead.
        print(f"[audit] could not ensure table: {e}")


def log(
    db: Session,
    user: TokenData,
    *,
    action: str,
    entity_type: str,
    entity_id: str | None = None,
    label: str | None = None,
) -> None:
    """Best-effort audit insert. Never raises — auditing must not break the
    actual operation."""
    try:
        db.execute(
            text("""
                INSERT INTO audit_log
                  (restaurant_id, username, user_role, action, entity_type, entity_id, label)
                VALUES (:rid, :u, :role, :action, :etype, :eid, :label)
            """),
            {
                "rid": user.restaurant_id,
                "u": user.username,
                "role": user.role,
                "action": action,
                "etype": entity_type,
                "eid": entity_id,
                "label": label,
            },
        )
        db.commit()
    except Exception as e:
        print(f"[audit] log failed: {e}")
        try:
            db.rollback()
        except Exception:
            pass
