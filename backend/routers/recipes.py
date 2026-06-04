from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from services.auth import CurrentUser, require_roles
from services.audit import log as audit_log
from services.db import get_db

router = APIRouter(dependencies=[Depends(require_roles("manager"))])


class RecipeIn(BaseModel):
    name: str
    portions: int = 1
    cost_per_plate: float = 0
    category: str | None = None


class RecipeIngredientIn(BaseModel):
    product_id: str
    quantity: float  # grams (or unit) — UI uses grams


class IngredientQtyIn(BaseModel):
    quantity: float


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
def list_recipes(
    user: CurrentUser,
    db: Session = Depends(get_db),
    limit: int | None = Query(None, ge=1, le=200),
    offset: int = Query(0, ge=0),
    search: str | None = Query(None),
):
    params: dict = {"rid": user.restaurant_id}
    search_clause = ""
    if search:
        params["search_like"] = f"%{search.lower()}%"
        search_clause = "AND lower(r.name) LIKE :search_like"

    main_sql = f"""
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
        WHERE r.restaurant_id = :rid {search_clause}
        GROUP BY r.id, r.name, r.portions, r.cost_per_plate, rc.name
        ORDER BY r.name
    """

    if limit is not None:
        total = db.execute(text(f"""
            SELECT COUNT(*) FROM recipes r
            WHERE r.restaurant_id = :rid {search_clause}
        """), params).scalar()
        rows = db.execute(
            text(main_sql + " LIMIT :limit OFFSET :offset"),
            {**params, "limit": limit, "offset": offset},
        ).mappings().all()
        return {"items": [dict(r) for r in rows], "total": total}

    rows = db.execute(text(main_sql), params).mappings().all()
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
    label_row = db.execute(text("""
        SELECT name FROM recipes WHERE id = :id AND restaurant_id = :rid
    """), {"id": recipe_id, "rid": user.restaurant_id}).first()
    label = label_row[0] if label_row else recipe_id

    # Drop ingredients first so the FK doesn't block the recipe delete
    db.execute(text("""
        DELETE FROM recipe_ingredients
        WHERE recipe_id = :id AND restaurant_id = :rid
    """), {"id": recipe_id, "rid": user.restaurant_id})
    db.execute(text("""
        DELETE FROM recipes WHERE id = :id AND restaurant_id = :rid
    """), {"id": recipe_id, "rid": user.restaurant_id})
    db.commit()
    audit_log(db, user, action="DELETE", entity_type="recipe", entity_id=recipe_id, label=label)


@router.get("/{recipe_id}")
def get_recipe(recipe_id: str, user: CurrentUser, db: Session = Depends(get_db)):
    head = db.execute(text("""
        SELECT
            r.id::text,
            r.name,
            r.portions,
            COALESCE(r.cost_per_plate, 0) AS cost_per_plate,
            rc.name AS category
        FROM recipes r
        LEFT JOIN restaurant_categories rc ON rc.id = r.category_id
        WHERE r.id = :id AND r.restaurant_id = :rid
    """), {"id": recipe_id, "rid": user.restaurant_id}).mappings().first()
    if not head:
        raise HTTPException(status_code=404, detail="Receta no encontrada")

    ingredients = db.execute(text("""
        SELECT
            ri.id::text,
            ri.product_id::text,
            p.name AS product_name,
            ri.quantity
        FROM recipe_ingredients ri
        JOIN products p ON p.id = ri.product_id
        WHERE ri.recipe_id = :id AND ri.restaurant_id = :rid
        ORDER BY p.name
    """), {"id": recipe_id, "rid": user.restaurant_id}).mappings().all()

    return {**dict(head), "ingredients": [dict(r) for r in ingredients]}


@router.post("/{recipe_id}/ingredients", status_code=201)
def add_ingredient(recipe_id: str, body: RecipeIngredientIn, user: CurrentUser, db: Session = Depends(get_db)):
    # Verify recipe ownership
    owns = db.execute(text("""
        SELECT 1 FROM recipes WHERE id = :id AND restaurant_id = :rid
    """), {"id": recipe_id, "rid": user.restaurant_id}).first()
    if not owns:
        raise HTTPException(status_code=404, detail="Receta no encontrada")

    row = db.execute(text("""
        INSERT INTO recipe_ingredients (restaurant_id, recipe_id, product_id, quantity)
        VALUES (:rid, :recipe, :prod, :qty)
        RETURNING id::text
    """), {
        "rid": user.restaurant_id, "recipe": recipe_id,
        "prod": body.product_id, "qty": body.quantity,
    }).first()
    db.commit()
    return {"id": row[0]}


@router.patch("/{recipe_id}/ingredients/{ingredient_id}")
def update_ingredient(recipe_id: str, ingredient_id: str, body: IngredientQtyIn, user: CurrentUser, db: Session = Depends(get_db)):
    row = db.execute(text("""
        UPDATE recipe_ingredients
        SET quantity = :qty
        WHERE id = :id AND recipe_id = :rid_recipe AND restaurant_id = :rid
        RETURNING id::text
    """), {"qty": body.quantity, "id": ingredient_id, "rid_recipe": recipe_id, "rid": user.restaurant_id}).first()
    if not row:
        raise HTTPException(status_code=404, detail="Ingrediente no encontrado")
    db.commit()
    return {"id": row[0]}


@router.delete("/{recipe_id}/ingredients/{ingredient_id}", status_code=204)
def remove_ingredient(recipe_id: str, ingredient_id: str, user: CurrentUser, db: Session = Depends(get_db)):
    label_row = db.execute(text("""
        SELECT p.name
        FROM recipe_ingredients ri
        JOIN products p ON p.id = ri.product_id
        WHERE ri.id = :id AND ri.restaurant_id = :rid
    """), {"id": ingredient_id, "rid": user.restaurant_id}).first()
    label = f"Ingrediente: {label_row[0]}" if label_row else ingredient_id

    db.execute(text("""
        DELETE FROM recipe_ingredients
        WHERE id = :id AND recipe_id = :rid_recipe AND restaurant_id = :rid
    """), {"id": ingredient_id, "rid_recipe": recipe_id, "rid": user.restaurant_id})
    db.commit()
    audit_log(db, user, action="DELETE", entity_type="recipe_ingredient", entity_id=ingredient_id, label=label)
