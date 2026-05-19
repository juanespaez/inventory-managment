from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from services.auth import CurrentUser, require_roles
from services.db import get_db

router = APIRouter(dependencies=[Depends(require_roles("manager"))])


class QuantityUpdate(BaseModel):
    quantity: float


class LotUpdate(BaseModel):
    quantity_remaining: float
    location: str | None = None  # 'vault' or 'process'


@router.get("")
def list_inventory(user: CurrentUser, db: Session = Depends(get_db)):
    rows = db.execute(text("""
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
        WHERE i.restaurant_id = :rid
        GROUP BY i.id, p.id, p.name, i.min_stock, i.type, i.condition
        ORDER BY i.type, p.name
    """), {"rid": user.restaurant_id}).mappings().all()
    return [dict(r) for r in rows]


@router.get("/lots")
def list_lots(user: CurrentUser, db: Session = Depends(get_db)):
    rows = db.execute(text("""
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
          AND il.quantity_remaining > 0
        ORDER BY p.name, il.received_at ASC
    """), {"rid": user.restaurant_id}).mappings().all()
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
