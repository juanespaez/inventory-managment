from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from services.auth import CurrentUser, require_roles
from services.db import get_db

router = APIRouter(dependencies=[Depends(require_roles("manager"))])


@router.get("")
def list_sales(user: CurrentUser, date: str | None = None, db: Session = Depends(get_db)):
    target_date = date if date else "CURRENT_DATE"
    params: dict = {"rid": user.restaurant_id}

    if date:
        params["d"] = date
        date_filter = "DATE(o.created_at) = :d"
    else:
        date_filter = "DATE(o.created_at) = CURRENT_DATE"

    rows = db.execute(text(f"""
        SELECT
            oi.id::text,
            m.name AS item,
            oi.qty,
            COALESCE(oi.special_price, m.price) AS unit_price,
            COALESCE(oi.special_price, m.price) * oi.qty AS total,
            o.created_at::text AS time
        FROM order_items oi
        JOIN orders o ON o.id = oi.order_id
        JOIN menu_items m ON m.id = oi.menu_item_id
        WHERE oi.restaurant_id = :rid
          AND {date_filter}
          AND o.closed_at IS NOT NULL
          AND oi.status = 'ENTREGADO'
        ORDER BY o.created_at DESC
    """), params).mappings().all()

    return [dict(r) for r in rows]
