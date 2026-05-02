from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from services.auth import CurrentUser
from services.db import get_db

router = APIRouter()


@router.get("")
def list_products(user: CurrentUser, db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT
            p.id::text,
            p.name,
            rc.name                                  AS category,
            ru.name                                  AS unit_name,
            ru.abbreviation                          AS unit_abbr,
            COALESCE(p.price_per_unit, 0)            AS price_per_unit,
            COALESCE(p.price_per_gram, 0)            AS price_per_gram,
            COALESCE(p.quantity_purchased_kg, 0)     AS quantity_purchased_kg,
            COALESCE(SUM(il.quantity_remaining), 0)  AS current_stock,
            i.min_stock,
            p.status,
            CASE
                WHEN COALESCE(SUM(il.quantity_remaining), 0) = 0          THEN 'Out of Stock'
                WHEN COALESCE(SUM(il.quantity_remaining), 0) < i.min_stock THEN 'Low Stock'
                ELSE 'In Stock'
            END AS stock_status
        FROM products p
        LEFT JOIN restaurant_categories rc ON rc.id = p.category_id
        LEFT JOIN restaurant_units ru      ON ru.id = p.unit_id
        LEFT JOIN inventory i              ON i.product_id = p.id AND i.restaurant_id = p.restaurant_id
        LEFT JOIN inventory_lots il
               ON il.product_id    = p.id
              AND il.restaurant_id = p.restaurant_id
              AND il.quantity_remaining > 0
        WHERE p.restaurant_id = :rid
        GROUP BY p.id, p.name, rc.name, ru.name, ru.abbreviation,
                 p.price_per_unit, p.price_per_gram, p.quantity_purchased_kg,
                 i.min_stock, p.status
        ORDER BY p.name
    """), {"rid": user.restaurant_id}).mappings().all()
    return [dict(r) for r in rows]
