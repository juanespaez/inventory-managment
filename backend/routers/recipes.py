from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from services.auth import CurrentUser, require_roles
from services.db import get_db

router = APIRouter(dependencies=[Depends(require_roles("manager"))])


class RecipeIn(BaseModel):
    name: str
    portions: int = 1
    cost_per_plate: float = 0
    category: str | None = None


def _resolve_category(db: Session, restaurant_id: str, name: str | None) -> str | None:
    if not name:
        return None
    cat = db.execute(text("""
        SELECT id FROM restaurant_categories
        WHERE restaurant_id = :rid AND lower(name) = lower(:name) AND entity_type = 'recipe'
        LIMIT 1
    """), {"rid": restaurant_id, "name": name}).first()
    return str(cat[0]) if cat else None


@router.get("")
def list_recipes(user: CurrentUser, db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT
            r.id::text,
            r.name,
            r.portions,
            COALESCE(r.cost_per_plate, 0)         AS cost_per_plate,
            rc.name                                AS category,
            COALESCE(COUNT(ri.id), 0)::int         AS ingredient_count,
            COALESCE(
                MIN(FLOOR(
                    COALESCE(lots_vault.qty, 0) / NULLIF(ri.quantity, 0)
                )), 0
            )::int AS vault_portions,
            COALESCE(
                MIN(FLOOR(
                    COALESCE(lots_process.qty, 0) / NULLIF(ri.quantity, 0)
                )), 0
            )::int AS process_portions,
            COALESCE(
                MIN(FLOOR(
                    (COALESCE(lots_vault.qty, 0) + COALESCE(lots_process.qty, 0))
                    / NULLIF(ri.quantity, 0)
                )), 0
            )::int AS total_portions
        FROM recipes r
        LEFT JOIN restaurant_categories rc ON rc.id = r.category_id
        LEFT JOIN recipe_ingredients ri    ON ri.recipe_id = r.id
        LEFT JOIN LATERAL (
            SELECT COALESCE(SUM(il.quantity_remaining), 0) AS qty
            FROM inventory_lots il
            WHERE il.product_id    = ri.product_id
              AND il.restaurant_id = r.restaurant_id
              AND il.location      = 'vault'
              AND il.quantity_remaining > 0
        ) lots_vault   ON true
        LEFT JOIN LATERAL (
            SELECT COALESCE(SUM(il.quantity_remaining), 0) AS qty
            FROM inventory_lots il
            WHERE il.product_id    = ri.product_id
              AND il.restaurant_id = r.restaurant_id
              AND il.location      = 'process'
              AND il.quantity_remaining > 0
        ) lots_process ON true
        WHERE r.restaurant_id = :rid
        GROUP BY r.id, r.name, r.portions, r.cost_per_plate, rc.name
        ORDER BY r.name
    """), {"rid": user.restaurant_id}).mappings().all()
    return [dict(r) for r in rows]


@router.post("", status_code=201)
def create_recipe(body: RecipeIn, user: CurrentUser, db: Session = Depends(get_db)):
    cat_id = _resolve_category(db, user.restaurant_id, body.category)
    row = db.execute(text("""
        INSERT INTO recipes (restaurant_id, name, portions, cost_per_plate, category_id)
        VALUES (:rid, :name, :portions, :cost, :cat)
        RETURNING id::text
    """), {
        "rid": user.restaurant_id, "name": body.name,
        "portions": body.portions, "cost": body.cost_per_plate, "cat": cat_id,
    }).first()
    db.commit()
    return {"id": row[0]}


@router.patch("/{recipe_id}")
def update_recipe(recipe_id: str, body: RecipeIn, user: CurrentUser, db: Session = Depends(get_db)):
    cat_id = _resolve_category(db, user.restaurant_id, body.category)
    row = db.execute(text("""
        UPDATE recipes
        SET name = :name, portions = :portions, cost_per_plate = :cost, category_id = :cat
        WHERE id = :id AND restaurant_id = :rid
        RETURNING id::text
    """), {
        "id": recipe_id, "rid": user.restaurant_id, "name": body.name,
        "portions": body.portions, "cost": body.cost_per_plate, "cat": cat_id,
    }).first()
    if not row:
        raise HTTPException(status_code=404, detail="Receta no encontrada")
    db.commit()
    return {"id": row[0]}


@router.delete("/{recipe_id}", status_code=204)
def delete_recipe(recipe_id: str, user: CurrentUser, db: Session = Depends(get_db)):
    db.execute(text("""
        DELETE FROM recipes WHERE id = :id AND restaurant_id = :rid
    """), {"id": recipe_id, "rid": user.restaurant_id})
    db.commit()
