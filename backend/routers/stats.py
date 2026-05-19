from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from services.auth import CurrentUser, require_roles
from services.db import get_db

router = APIRouter(dependencies=[Depends(require_roles("manager"))])


@router.get("/sales")
def sales_stats(user: CurrentUser, months: int = 7, db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT
            TO_CHAR(DATE_TRUNC('month', o.created_at), 'Mon') AS mes,
            DATE_TRUNC('month', o.created_at) AS month_start,
            COALESCE(SUM(COALESCE(oi.special_price, m.price) * oi.qty), 0) AS ventas
        FROM order_items oi
        JOIN orders o ON o.id = oi.order_id
        JOIN menu_items m ON m.id = oi.menu_item_id
        WHERE oi.restaurant_id = :rid
          AND o.created_at >= NOW() - (:months || ' months')::INTERVAL
          AND o.closed_at IS NOT NULL
        GROUP BY DATE_TRUNC('month', o.created_at)
        ORDER BY DATE_TRUNC('month', o.created_at)
    """), {"rid": user.restaurant_id, "months": months}).mappings().all()
    return [{"mes": r["mes"], "ventas": float(r["ventas"])} for r in rows]


@router.get("/waste")
def waste_stats(user: CurrentUser, db: Session = Depends(get_db)):
    """Inventory items below min_stock — used as a proxy for waste/shrinkage."""
    rows = db.execute(text("""
        SELECT
            rc.name AS categoria,
            COUNT(*) AS items_below_min,
            COALESCE(SUM((i.min_stock - i.quantity) * COALESCE(p.price_per_unit, 0)), 0) AS valor
        FROM inventory i
        JOIN products p ON p.id = i.product_id
        LEFT JOIN restaurant_categories rc ON rc.id = p.category_id
        WHERE i.restaurant_id = :rid
          AND i.quantity < i.min_stock
          AND i.type = 'consumable'
        GROUP BY rc.name
        ORDER BY valor DESC
    """), {"rid": user.restaurant_id}).mappings().all()
    return [{"categoria": r["categoria"] or "Sin categoría", "valor": float(r["valor"])} for r in rows]


@router.get("/provider-spend")
def provider_spend(user: CurrentUser, db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT prov.name, SUM(pu.total) AS value
        FROM purchases pu
        JOIN providers prov ON prov.id = pu.provider_id
        WHERE pu.restaurant_id = :rid
        GROUP BY prov.name
        ORDER BY value DESC
    """), {"rid": user.restaurant_id}).mappings().all()
    return [{"name": r["name"], "value": float(r["value"])} for r in rows]
