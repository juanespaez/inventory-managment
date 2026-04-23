from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from services.auth import CurrentUser
from services.db import get_db

router = APIRouter()


class QuantityUpdate(BaseModel):
    quantity: float


@router.get("")
def list_inventory(user: CurrentUser, db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT
            i.id::text,
            p.name,
            i.quantity,
            i.vault_quantity,
            i.process_quantity,
            i.min_stock,
            i.type,
            i.condition,
            CASE WHEN i.quantity < i.min_stock THEN 'Low' ELSE 'OK' END AS status
        FROM inventory i
        JOIN products p ON p.id = i.product_id
        WHERE i.restaurant_id = :rid
        ORDER BY i.type, p.name
    """), {"rid": user.restaurant_id}).mappings().all()
    return [dict(r) for r in rows]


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
