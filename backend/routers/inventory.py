from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from services.auth import CurrentUser, require_roles
from services.audit import log as audit_log
from services.db import get_db

router = APIRouter(dependencies=[Depends(require_roles("manager"))])


class QuantityUpdate(BaseModel):
    quantity: float


class MinStockUpdate(BaseModel):
    min_stock: float


class LotUpdate(BaseModel):
    quantity_remaining: float
    location: str | None = None  # 'vault' or 'process'


class NewInventoryProduct(BaseModel):
    name: str
    subcategory: str | None = None       # stored as product category
    unit: str = "g"                       # display only (g/ml/un)
    initial_quantity: float = 0
    min_stock: float = 0
    inventory_type: str = "consumable"   # consumable | tool | equipment
    provider_name: str | None = None
    condition: str | None = None


@router.get("")
def list_inventory(
    user: CurrentUser,
    db: Session = Depends(get_db),
    limit: int | None = Query(None, ge=1, le=200),
    offset: int = Query(0, ge=0),
    search: str | None = Query(None),
    type_filter: str | None = Query(None),
):
    params: dict = {"rid": user.restaurant_id}
    extra = ""
    if search:
        params["search_like"] = f"%{search.lower()}%"
        extra += " AND lower(p.name) LIKE :search_like"
    if type_filter:
        params["type_filter"] = type_filter
        extra += " AND i.type = :type_filter"

    main_sql = f"""
        SELECT
            i.id::text,
            p.id::text AS product_id,
            p.name,
            COALESCE(SUM(CASE WHEN il.location = 'vault'   THEN il.quantity_remaining ELSE 0 END), 0) AS vault_quantity,
            COALESCE(SUM(CASE WHEN il.location = 'process' THEN il.quantity_remaining ELSE 0 END), 0) AS process_quantity,
            COALESCE(SUM(il.quantity_remaining), 0) AS quantity,
            CASE WHEN SUM(il.quantity_remaining) > 0
                 THEN SUM(il.quantity_remaining * il.unit_cost) / SUM(il.quantity_remaining)
                 ELSE 0 END AS weighted_avg_cost,
            i.min_stock,
            i.type,
            i.condition,
            CASE WHEN COALESCE(SUM(il.quantity_remaining), 0) < i.min_stock THEN 'Low' ELSE 'OK' END AS status
        FROM inventory i
        JOIN products p ON p.id = i.product_id
        LEFT JOIN inventory_lots il
               ON il.product_id    = i.product_id
              AND il.restaurant_id = i.restaurant_id
              AND il.quantity_remaining > 0
        WHERE i.restaurant_id = :rid {extra}
        GROUP BY i.id, p.id, p.name, i.min_stock, i.type, i.condition
        ORDER BY i.type, p.name
    """

    if limit is not None:
        total = db.execute(text(f"""
            SELECT COUNT(*) FROM inventory i
            JOIN products p ON p.id = i.product_id
            WHERE i.restaurant_id = :rid {extra}
        """), params).scalar()
        rows = db.execute(
            text(main_sql + " LIMIT :limit OFFSET :offset"),
            {**params, "limit": limit, "offset": offset},
        ).mappings().all()
        return {"items": [dict(r) for r in rows], "total": total}

    rows = db.execute(text(main_sql), params).mappings().all()
    return [dict(r) for r in rows]


@router.get("/lots")
def list_lots(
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
            il.id::text,
            p.name AS product,
            il.quantity_remaining,
            il.unit_cost,
            il.location,
            il.received_at::text,
            il.source_purchase_id::text
        FROM inventory_lots il
        JOIN products p ON p.id = il.product_id
        WHERE il.restaurant_id = :rid
          AND il.quantity_remaining > 0 {search_clause}
        ORDER BY p.name, il.received_at ASC
    """

    if limit is not None:
        total = db.execute(text(f"""
            SELECT COUNT(*) FROM inventory_lots il
            JOIN products p ON p.id = il.product_id
            WHERE il.restaurant_id = :rid AND il.quantity_remaining > 0 {search_clause}
        """), params).scalar()
        rows = db.execute(
            text(main_sql + " LIMIT :limit OFFSET :offset"),
            {**params, "limit": limit, "offset": offset},
        ).mappings().all()
        return {"items": [dict(r) for r in rows], "total": total}

    rows = db.execute(text(main_sql), params).mappings().all()
    return [dict(r) for r in rows]


@router.patch("/lots/{lot_id}")
def update_lot(lot_id: str, body: LotUpdate, user: CurrentUser, db: Session = Depends(get_db)):
    sets = ["quantity_remaining = :qty"]
    params = {"qty": body.quantity_remaining, "id": lot_id, "rid": user.restaurant_id}
    if body.location is not None:
        sets.append("location = :loc")
        params["loc"] = body.location
    set_clause = ", ".join(sets)
    row = db.execute(text(f"""
        UPDATE inventory_lots
        SET {set_clause}
        WHERE id = :id AND restaurant_id = :rid
        RETURNING id::text, quantity_remaining, location
    """), params).mappings().first()
    if not row:
        raise HTTPException(status_code=404, detail="Lote no encontrado")
    db.commit()
    return dict(row)


@router.patch("/{inventory_id}")
def update_quantity(inventory_id: str, body: QuantityUpdate, user: CurrentUser, db: Session = Depends(get_db)):
    row = db.execute(text("""
        UPDATE inventory
        SET quantity = :qty, updated_at = NOW()
        WHERE id = :id AND restaurant_id = :rid
        RETURNING id::text, quantity
    """), {"qty": body.quantity, "id": inventory_id, "rid": user.restaurant_id}).mappings().first()
    if not row:
        raise HTTPException(status_code=404, detail="Inventario no encontrado")
    db.commit()
    return dict(row)


@router.patch("/{inventory_id}/min-stock")
def update_min_stock(inventory_id: str, body: MinStockUpdate, user: CurrentUser, db: Session = Depends(get_db)):
    row = db.execute(text("""
        UPDATE inventory
        SET min_stock = :ms, updated_at = NOW()
        WHERE id = :id AND restaurant_id = :rid
        RETURNING id::text, min_stock
    """), {"ms": body.min_stock, "id": inventory_id, "rid": user.restaurant_id}).mappings().first()
    if not row:
        raise HTTPException(status_code=404, detail="Inventario no encontrado")
    db.commit()
    return dict(row)


@router.delete("/{inventory_id}", status_code=204)
def delete_inventory(inventory_id: str, user: CurrentUser, db: Session = Depends(get_db)):
    # Best-effort cascade: clear lots tied to the same product, then drop the row
    row = db.execute(text("""
        SELECT i.product_id::text, p.name
        FROM inventory i
        JOIN products p ON p.id = i.product_id
        WHERE i.id = :id AND i.restaurant_id = :rid
    """), {"id": inventory_id, "rid": user.restaurant_id}).first()
    if not row:
        raise HTTPException(status_code=404, detail="Inventario no encontrado")
    product_id, product_name = row[0], row[1]
    db.execute(text("""
        DELETE FROM inventory_lots
        WHERE product_id = :pid AND restaurant_id = :rid
    """), {"pid": product_id, "rid": user.restaurant_id})
    db.execute(text("""
        DELETE FROM inventory
        WHERE id = :id AND restaurant_id = :rid
    """), {"id": inventory_id, "rid": user.restaurant_id})
    db.commit()
    audit_log(db, user, action="DELETE", entity_type="inventory", entity_id=inventory_id, label=product_name)


def _resolve_or_create_category(db: Session, restaurant_id: str, name: str | None, entity_type: str) -> str | None:
    if not name:
        return None
    existing = db.execute(text("""
        SELECT id FROM restaurant_categories
        WHERE restaurant_id = :rid AND lower(name) = lower(:name) AND entity_type = :et
        LIMIT 1
    """), {"rid": restaurant_id, "name": name, "et": entity_type}).first()
    if existing:
        return str(existing[0])
    created = db.execute(text("""
        INSERT INTO restaurant_categories (restaurant_id, name, entity_type)
        VALUES (:rid, :name, :et)
        RETURNING id::text
    """), {"rid": restaurant_id, "name": name, "et": entity_type}).first()
    return created[0] if created else None


@router.post("", status_code=201)
def create_inventory_product(body: NewInventoryProduct, user: CurrentUser, db: Session = Depends(get_db)):
    """Create a product and a matching inventory row in one shot — used by the
    'Agregar producto' button on the inventory page."""
    cat_id = _resolve_or_create_category(db, user.restaurant_id, body.subcategory, "product")
    prod = db.execute(text("""
        INSERT INTO products (restaurant_id, name, category_id, status)
        VALUES (:rid, :name, :cat, 'active')
        RETURNING id::text
    """), {"rid": user.restaurant_id, "name": body.name, "cat": cat_id}).first()
    if not prod:
        raise HTTPException(status_code=500, detail="No se pudo crear el producto")
    product_id = prod[0]

    inv = db.execute(text("""
        INSERT INTO inventory (restaurant_id, product_id, quantity, min_stock, type, condition)
        VALUES (:rid, :pid, :qty, :ms, :t, :cond)
        RETURNING id::text
    """), {
        "rid": user.restaurant_id, "pid": product_id,
        "qty": body.initial_quantity, "ms": body.min_stock,
        "t": body.inventory_type, "cond": body.condition,
    }).first()

    if body.initial_quantity > 0:
        db.execute(text("""
            INSERT INTO inventory_lots
              (restaurant_id, product_id, quantity_remaining, unit_cost, location)
            VALUES (:rid, :pid, :qty, 0, 'vault')
        """), {"rid": user.restaurant_id, "pid": product_id, "qty": body.initial_quantity})

    db.commit()
    return {"id": inv[0], "product_id": product_id}
