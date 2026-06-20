from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from services.auth import CurrentUser, WaiterOrManager
from services.db import get_db

router = APIRouter()


# ── Output schemas ────────────────────────────────────────────────────────────

class OrderItemOut(BaseModel):
    id: str
    menu_item_id: str
    name: str
    qty: int
    price: float
    status: str
    special_price: float | None = None
    special_price_reason: str | None = None
    picky_note: str | None = None
    allergy_note: str | None = None


class OrderOut(BaseModel):
    id: str
    table_id: str
    created_at: str
    items: list[OrderItemOut]


# ── Input schemas ─────────────────────────────────────────────────────────────

class NewOrderItem(BaseModel):
    menu_item_id: str
    qty: int
    special_price: float | None = None
    special_price_reason: str | None = None
    picky_note: str | None = None
    allergy_note: str | None = None


class CreateOrderRequest(BaseModel):
    table_id: str
    items: list[NewOrderItem]


class UpdateItemStatusRequest(BaseModel):
    status: str


# ── Routes ────────────────────────────────────────────────────────────────────

@router.get("", response_model=list[OrderOut])
def list_active_orders(user: CurrentUser, db: Session = Depends(get_db)):
    orders = db.execute(
        text("""
            SELECT o.id::text, o.table_id::text, o.created_at::text
            FROM orders o
            WHERE o.restaurant_id = :rid AND o.closed_at IS NULL
            ORDER BY o.created_at
        """),
        {"rid": user.restaurant_id},
    ).mappings().all()

    result = []
    for o in orders:
        items = db.execute(
            text("""
                SELECT oi.id::text, oi.menu_item_id::text, m.name, oi.qty,
                       COALESCE(oi.special_price, m.price) AS price,
                       oi.status, oi.special_price, oi.special_price_reason,
                       oi.picky_note, oi.allergy_note
                FROM order_items oi
                JOIN menu_items m ON m.id = oi.menu_item_id
                WHERE oi.order_id = :oid
            """),
            {"oid": o["id"]},
        ).mappings().all()
        result.append({**dict(o), "items": [dict(i) for i in items]})
    return result


@router.post("", response_model=OrderOut, status_code=201)
def create_order(req: CreateOrderRequest, user: WaiterOrManager, db: Session = Depends(get_db)):
    row = db.execute(
        text("""
            INSERT INTO orders (table_id, restaurant_id)
            VALUES (:tid, :rid)
            RETURNING id::text, table_id::text, created_at::text
        """),
        {"tid": req.table_id, "rid": user.restaurant_id},
    ).mappings().first()
    if row is None:
        raise HTTPException(status_code=500, detail="No se pudo crear la orden")

    order_id = row["id"]

    is_manager = user.role == "manager"
    for item in req.items:
        db.execute(
            text("""
                INSERT INTO order_items
                  (order_id, menu_item_id, qty, status, restaurant_id,
                   special_price, special_price_reason, picky_note, allergy_note)
                VALUES
                  (:oid, :mid, :qty, 'PENDIENTE', :rid,
                   :sp, :spr, :pn, :an)
            """),
            {
                "oid": order_id, "mid": item.menu_item_id, "qty": item.qty,
                "rid": user.restaurant_id,
                "sp": item.special_price if is_manager else None,
                "spr": item.special_price_reason if is_manager else None,
                "pn": item.picky_note, "an": item.allergy_note,
            },
        )

    db.execute(
        text("UPDATE tables SET status = 'CON_PEDIDO' WHERE id = :tid AND restaurant_id = :rid"),
        {"tid": req.table_id, "rid": user.restaurant_id},
    )
    db.commit()

    items = db.execute(
        text("""
            SELECT oi.id, oi.menu_item_id, m.name, oi.qty,
                   COALESCE(oi.special_price, m.price) AS price,
                   oi.status, oi.special_price, oi.special_price_reason,
                   oi.picky_note, oi.allergy_note
            FROM order_items oi
            JOIN menu_items m ON m.id = oi.menu_item_id
            WHERE oi.order_id = :oid
        """),
        {"oid": order_id},
    ).mappings().all()

    return {**dict(row), "items": [dict(i) for i in items]}


@router.patch("/items/{item_id}", response_model=dict)
def update_item_status(item_id: str, body: UpdateItemStatusRequest, user: CurrentUser, db: Session = Depends(get_db)):
    result = db.execute(
        text("""
            UPDATE order_items SET status = :status
            WHERE id = :id AND restaurant_id = :rid
            RETURNING id::text, status
        """),
        {"status": body.status, "id": item_id, "rid": user.restaurant_id},
    ).mappings().first()
    if not result:
        raise HTTPException(status_code=404, detail="Item no encontrado")
    db.commit()
    return dict(result)


@router.patch("/{order_id}/items/bulk", response_model=dict)
def bulk_update_items_status(
    order_id: str,
    body: UpdateItemStatusRequest,
    from_status: str,
    user: CurrentUser,
    db: Session = Depends(get_db),
):
    db.execute(
        text("""
            UPDATE order_items SET status = :new_status
            WHERE order_id = :oid AND status = :old_status AND restaurant_id = :rid
        """),
        {"new_status": body.status, "oid": order_id, "old_status": from_status, "rid": user.restaurant_id},
    )
    db.commit()
    return {"ok": True}


@router.post("/{order_id}/close", response_model=dict)
def close_order(order_id: str, user: WaiterOrManager, db: Session = Depends(get_db)):
    row = db.execute(
        text("SELECT table_id FROM orders WHERE id = :oid AND restaurant_id = :rid"),
        {"oid": order_id, "rid": user.restaurant_id},
    ).mappings().first()
    if not row:
        raise HTTPException(status_code=404, detail="Orden no encontrada")

    db.execute(
        text("UPDATE orders SET closed_at = NOW() WHERE id = :oid"),
        {"oid": order_id},
    )
    db.execute(
        text("UPDATE tables SET status = 'DISPONIBLE' WHERE id = :tid AND restaurant_id = :rid"),
        {"tid": row["table_id"], "rid": user.restaurant_id},
    )
    db.commit()
    return {"ok": True}
