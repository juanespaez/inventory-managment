from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from services.auth import CurrentUser
from services.db import get_db

router = APIRouter()


@router.get("")
def list_recipes(user: CurrentUser, db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT
            r.id::text,
            r.name,
            r.portions,
            COALESCE(r.cost_per_plate, 0)          AS cost_per_plate,
            rc.name                                 AS category,
            COALESCE(COUNT(ri.id), 0)::int          AS ingredient_count,
            COALESCE(
                MIN(FLOOR(
                    COALESCE(i.vault_quantity, 0) / NULLIF(ri.quantity, 0)
                )), 0
            )::int AS vault_portions,
            COALESCE(
                MIN(FLOOR(
                    COALESCE(i.process_quantity, 0) / NULLIF(ri.quantity, 0)
                )), 0
            )::int AS process_portions,
            COALESCE(
                MIN(FLOOR(
                    (COALESCE(i.vault_quantity, 0) + COALESCE(i.process_quantity, 0))
                    / NULLIF(ri.quantity, 0)
                )), 0
            )::int AS total_portions
        FROM recipes r
        LEFT JOIN restaurant_categories rc ON rc.id = r.category_id
        LEFT JOIN recipe_ingredients ri    ON ri.recipe_id = r.id
        LEFT JOIN inventory i
               ON i.product_id    = ri.product_id
              AND i.restaurant_id = r.restaurant_id
        WHERE r.restaurant_id = :rid
        GROUP BY r.id, r.name, r.portions, r.cost_per_plate, rc.name
        ORDER BY r.name
    """), {"rid": user.restaurant_id}).mappings().all()
    return [dict(r) for r in rows]
