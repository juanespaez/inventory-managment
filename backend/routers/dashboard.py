from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from services.auth import CurrentUser, require_roles
from services.db import get_db

router = APIRouter(dependencies=[Depends(require_roles("manager"))])


@router.get("/stats")
def dashboard_stats(user: CurrentUser, db: Session = Depends(get_db)):
    today_revenue = db.execute(text("""
        SELECT COALESCE(SUM(COALESCE(oi.special_price, m.price) * oi.qty), 0) AS revenue
        FROM order_items oi
        JOIN orders o ON o.id = oi.order_id
        JOIN menu_items m ON m.id = oi.menu_item_id
        WHERE oi.restaurant_id = :rid
          AND DATE(o.created_at) = CURRENT_DATE
          AND o.closed_at IS NOT NULL
    """), {"rid": user.restaurant_id}).scalar()

    low_stock_count = db.execute(text("""
        SELECT COUNT(*) FROM inventory
        WHERE restaurant_id = :rid AND quantity < min_stock
    """), {"rid": user.restaurant_id}).scalar()

    total_products = db.execute(text("""
        SELECT COUNT(*) FROM products WHERE restaurant_id = :rid AND status = 'active'
    """), {"rid": user.restaurant_id}).scalar()

    pending_orders = db.execute(text("""
        SELECT COUNT(*) FROM orders
        WHERE restaurant_id = :rid AND closed_at IS NULL
    """), {"rid": user.restaurant_id}).scalar()

    return {
        "today_revenue": float(today_revenue or 0),
        "low_stock_count": int(low_stock_count or 0),
        "total_products": int(total_products or 0),
        "pending_orders": int(pending_orders or 0),
    }


@router.get("/activity")
def dashboard_activity(user: CurrentUser, db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT action, time FROM (
            (SELECT
                'Nueva orden' AS action,
                o.created_at AS time
             FROM orders o
             WHERE o.restaurant_id = :rid
             ORDER BY o.created_at DESC
             LIMIT 5)
            UNION ALL
            (SELECT
                'Orden cerrada' AS action,
                o.closed_at AS time
             FROM orders o
             WHERE o.restaurant_id = :rid AND o.closed_at IS NOT NULL
             ORDER BY o.closed_at DESC
             LIMIT 5)
        ) sub
        ORDER BY time DESC
        LIMIT 10
    """), {"rid": user.restaurant_id}).mappings().all()

    return [{"action": r["action"], "time": str(r["time"])} for r in rows]
