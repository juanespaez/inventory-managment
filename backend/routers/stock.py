from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from services.auth import CurrentUser, require_roles
from services.db import get_db

router = APIRouter(dependencies=[Depends(require_roles("manager"))])


@router.get("/summary")
def stock_summary(user: CurrentUser, db: Session = Depends(get_db)):
    in_stock = db.execute(text("""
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
          AND i.type = 'consumable'
        ORDER BY p.name
    """), {"rid": user.restaurant_id}).mappings().all()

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
        "in_stock": [dict(r) for r in in_stock],
        "sold_today": [dict(r) for r in sold_today],
    }
