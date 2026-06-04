from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from services.auth import CurrentUser, require_roles
from services.audit import log as audit_log
from services.db import get_db

router = APIRouter(dependencies=[Depends(require_roles("manager"))])


class ProductIn(BaseModel):
    name: str
    category: str | None = None
    price_per_unit: float = 0
    price_per_gram: float = 0
    quantity_purchased_kg: float = 0
    status: str = "active"


def _resolve_category(db: Session, restaurant_id: str, name: str | None, entity_type: str) -> str | None:
    if not name:
        return None
    cat = db.execute(text("""
        SELECT id FROM restaurant_categories
        WHERE restaurant_id = :rid AND lower(name) = lower(:name) AND entity_type = :et
        LIMIT 1
    """), {"rid": restaurant_id, "name": name, "et": entity_type}).first()
    return str(cat[0]) if cat else None


@router.get("")
def list_products(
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
        search_clause = "AND lower(p.name) LIKE :search_like"

    main_sql = f"""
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
        WHERE p.restaurant_id = :rid AND p.status != 'inactive' {search_clause}
        GROUP BY p.id, p.name, rc.name, ru.name, ru.abbreviation,
                 p.price_per_unit, p.price_per_gram, p.quantity_purchased_kg,
                 i.min_stock, p.status
        ORDER BY p.name
    """

    if limit is not None:
        total = db.execute(text(f"""
            SELECT COUNT(*) FROM products p
            WHERE p.restaurant_id = :rid AND p.status != 'inactive' {search_clause}
        """), params).scalar()
        rows = db.execute(
            text(main_sql + " LIMIT :limit OFFSET :offset"),
            {**params, "limit": limit, "offset": offset},
        ).mappings().all()
        return {"items": [dict(r) for r in rows], "total": total}

    rows = db.execute(text(main_sql), params).mappings().all()
    return [dict(r) for r in rows]


@router.post("", status_code=201)
def create_product(body: ProductIn, user: CurrentUser, db: Session = Depends(get_db)):
    cat_id = _resolve_category(db, user.restaurant_id, body.category, "product")
    row = db.execute(text("""
        INSERT INTO products (restaurant_id, name, category_id, price_per_unit, price_per_gram, quantity_purchased_kg, status)
        VALUES (:rid, :name, :cat, :ppu, :ppg, :qpkg, :status)
        RETURNING id::text
    """), {
        "rid": user.restaurant_id, "name": body.name, "cat": cat_id,
        "ppu": body.price_per_unit, "ppg": body.price_per_gram,
        "qpkg": body.quantity_purchased_kg, "status": body.status,
    }).first()
    db.commit()
    return {"id": row[0]}


@router.patch("/{product_id}")
def update_product(product_id: str, body: ProductIn, user: CurrentUser, db: Session = Depends(get_db)):
    cat_id = _resolve_category(db, user.restaurant_id, body.category, "product")
    row = db.execute(text("""
        UPDATE products
        SET name = :name, category_id = :cat, price_per_unit = :ppu,
            price_per_gram = :ppg, quantity_purchased_kg = :qpkg, status = :status
        WHERE id = :id AND restaurant_id = :rid
        RETURNING id::text
    """), {
        "id": product_id, "rid": user.restaurant_id, "name": body.name, "cat": cat_id,
        "ppu": body.price_per_unit, "ppg": body.price_per_gram,
        "qpkg": body.quantity_purchased_kg, "status": body.status,
    }).first()
    if not row:
        raise HTTPException(status_code=404, detail="Producto no encontrado")
    db.commit()
    return {"id": row[0]}


@router.delete("/{product_id}", status_code=204)
def deactivate_product(product_id: str, user: CurrentUser, db: Session = Depends(get_db)):
    label_row = db.execute(text("""
        SELECT name FROM products WHERE id = :id AND restaurant_id = :rid
    """), {"id": product_id, "rid": user.restaurant_id}).first()
    label = label_row[0] if label_row else product_id

    db.execute(text("""
        UPDATE products SET status = 'inactive' WHERE id = :id AND restaurant_id = :rid
    """), {"id": product_id, "rid": user.restaurant_id})
    db.commit()
    audit_log(db, user, action="DEACTIVATE", entity_type="product", entity_id=product_id, label=label)
