from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from services.auth import CurrentUser, require_roles
from services.db import get_db

router = APIRouter(dependencies=[Depends(require_roles("manager"))])


@router.get("")
def list_audit(
    user: CurrentUser,
    limit: int = 100,
    entity_type: str | None = None,
    db: Session = Depends(get_db),
):
    limit = max(1, min(limit, 500))
    sql = """
        SELECT
            id::text,
            username,
            user_role,
            action,
            entity_type,
            entity_id,
            label,
            created_at::text
        FROM audit_log
        WHERE restaurant_id = :rid
    """
    params = {"rid": user.restaurant_id, "lim": limit}
    if entity_type:
        sql += " AND entity_type = :etype"
        params["etype"] = entity_type
    sql += " ORDER BY created_at DESC LIMIT :lim"
    rows = db.execute(text(sql), params).mappings().all()
    return [dict(r) for r in rows]
