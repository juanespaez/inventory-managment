from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from services.auth import CurrentUser, require_roles
from services.db import get_db

router = APIRouter(dependencies=[Depends(require_roles("manager"))])


@router.get("")
def plate_calculator(user: CurrentUser, db: Session = Depends(get_db)):
    rows = db.execute(text("""
        WITH ingredient_stock AS (
            SELECT
                ri.recipe_id,
                ri.product_id,
                p.name AS product_name,
                ri.quantity AS needed,
                COALESCE(SUM(il.quantity_remaining), 0) AS available,
                CASE WHEN ri.quantity > 0
                     THEN FLOOR(COALESCE(SUM(il.quantity_remaining), 0) / ri.quantity)
                     ELSE 0
                END AS max_plates
            FROM recipe_ingredients ri
            JOIN products p ON p.id = ri.product_id
            LEFT JOIN inventory_lots il
                   ON il.product_id    = ri.product_id
                  AND il.restaurant_id = ri.restaurant_id
                  AND il.quantity_remaining > 0
            WHERE ri.restaurant_id = :rid
            GROUP BY ri.recipe_id, ri.product_id, p.name, ri.quantity
        ),
        limiting AS (
            SELECT DISTINCT ON (recipe_id)
                recipe_id,
                product_name,
                available,
                max_plates
            FROM ingredient_stock
            ORDER BY recipe_id, max_plates ASC, product_name
        )
        SELECT
            r.id::text,
            r.name AS recipe,
            COALESCE(l.max_plates, 0)::int AS available,
            COALESCE(l.product_name, '')   AS limiting_ingredient,
            COALESCE(l.available, 0)       AS limiting_stock,
            COALESCE(r.cost_per_plate, 0)  AS cost_per_plate
        FROM recipes r
        LEFT JOIN limiting l ON l.recipe_id = r.id
        WHERE r.restaurant_id = :rid
        ORDER BY r.name
    """), {"rid": user.restaurant_id}).mappings().all()
    return [dict(r) for r in rows]
