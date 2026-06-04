from fastapi import APIRouter, Depends, Query
from sqlalchemy import text
from sqlalchemy.orm import Session

from services.auth import CurrentUser, require_roles
from services.db import get_db

router = APIRouter(dependencies=[Depends(require_roles("manager"))])


@router.get("/summary")
def stock_summary(
    user: CurrentUser,
    db: Session = Depends(get_db),
    search: str | None = Query(None),
    limit: int | None = Query(None, ge=1, le=200),
    offset: int = Query(0, ge=0),
):
    params: dict = {"rid": user.restaurant_id}
    search_clause = ""
    if search:
        params["search_like"] = f"%{search.lower()}%"
        search_clause = "AND lower(p.name) LIKE :search_like"

    in_stock_sql = f"""
        SELECT
            i.id::text AS inventory_id,
            p.name,
            i.quantity,
            i.min_stock,
            COALESCE(p.price_per_unit * i.quantity, 0) AS value
        FROM inventory i
        JOIN products p ON p.id = i.product_id
        WHERE i.restaurant_id = :rid
          AND i.quantity > 0
          AND i.type = 'consumable' {search_clause}
        ORDER BY p.name
    """

    if limit is not None:
        total = db.execute(text(f"""
            SELECT COUNT(*) FROM inventory i
            JOIN products p ON p.id = i.product_id
            WHERE i.restaurant_id = :rid AND i.quantity > 0 AND i.type = 'consumable' {search_clause}
        """), params).scalar()
        rows = db.execute(
            text(in_stock_sql + " LIMIT :limit OFFSET :offset"),
            {**params, "limit": limit, "offset": offset},
        ).mappings().all()
        in_stock_result = {"items": [dict(r) for r in rows], "total": total}
    else:
        rows = db.execute(text(in_stock_sql), params).mappings().all()
        in_stock_result = [dict(r) for r in rows]

    sold_today = db.execute(text("""
        SELECT
            m.name,
            SUM(oi.qty) AS qty,
            SUM(COALESCE(oi.special_price, m.price) * oi.qty) AS revenue
        FROM order_items oi
        JOIN orders o ON o.id = oi.order_id
        JOIN menu_items m ON m.id = oi.menu_item_id
        WHERE oi.restaurant_id = :rid
          AND DATE(o.created_at) = CURRENT_DATE
          AND o.closed_at IS NOT NULL
        GROUP BY m.name
        ORDER BY qty DESC
    """), {"rid": user.restaurant_id}).mappings().all()

    return {
        "in_stock": in_stock_result,
        "sold_today": [dict(r) for r in sold_today],
    }
