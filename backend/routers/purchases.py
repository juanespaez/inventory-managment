from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from services.auth import CurrentUser
from services.db import get_db

router = APIRouter()


class PurchaseIn(BaseModel):
    provider_id: str | None = None
    product_id: str
    quantity: float
    unit_price: float
    status: str = "pendiente"
    date: str | None = None  # YYYY-MM-DD, defaults to today


class StatusUpdate(BaseModel):
    status: str


@router.get("")
def list_purchases(
    user: CurrentUser,
    provider_id: str | None = None,
    status: str | None = None,
    db: Session = Depends(get_db),
):
    filters = ["pu.restaurant_id = :rid"]
    params: dict = {"rid": user.restaurant_id}

    if provider_id:
        filters.append("pu.provider_id = :pid")
        params["pid"] = provider_id
    if status:
        filters.append("pu.status = :status")
        params["status"] = status

    where = " AND ".join(filters)
    rows = db.execute(text(f"""
        SELECT
            pu.id::text,
            pu.date::text,
            prov.name AS provider,
            p.name AS product,
            pu.quantity,
            pu.unit_price,
            pu.total,
            pu.status,
            pu.created_at::text
        FROM purchases pu
        JOIN products p ON p.id = pu.product_id
        LEFT JOIN providers prov ON prov.id = pu.provider_id
        WHERE {where}
        ORDER BY pu.date DESC, pu.created_at DESC
    """), params).mappings().all()
    return [dict(r) for r in rows]


@router.get("/provider-summary")
def provider_summary(user: CurrentUser, db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT
            prov.id::text AS provider_id,
            prov.name,
            COUNT(*) AS total_purchases,
            SUM(pu.total) AS total_amount
        FROM purchases pu
        JOIN providers prov ON prov.id = pu.provider_id
        WHERE pu.restaurant_id = :rid
        GROUP BY prov.id, prov.name
        ORDER BY total_amount DESC
    """), {"rid": user.restaurant_id}).mappings().all()
    return [dict(r) for r in rows]


@router.post("", status_code=201)
def create_purchase(body: PurchaseIn, user: CurrentUser, db: Session = Depends(get_db)):
    total = body.quantity * body.unit_price
    row = db.execute(text("""
        INSERT INTO purchases (restaurant_id, provider_id, product_id, quantity, unit_price, total, status, date)
        VALUES (:rid, :prov, :prod, :qty, :up, :total, :status, COALESCE(:date::date, CURRENT_DATE))
        RETURNING id::text, date::text, quantity, unit_price, total, status, created_at::text
    """), {
        "rid": user.restaurant_id,
        "prov": body.provider_id,
        "prod": body.product_id,
        "qty": body.quantity,
        "up": body.unit_price,
        "total": total,
        "status": body.status,
        "date": body.date,
    }).mappings().first()
    db.commit()
    return dict(row)


@router.patch("/{purchase_id}")
def update_purchase_status(purchase_id: str, body: StatusUpdate, user: CurrentUser, db: Session = Depends(get_db)):
    row = db.execute(text("""
        UPDATE purchases SET status = :status
        WHERE id = :id AND restaurant_id = :rid
        RETURNING id::text, status
    """), {"status": body.status, "id": purchase_id, "rid": user.restaurant_id}).mappings().first()
    if not row:
        raise HTTPException(status_code=404, detail="Compra no encontrada")
    db.commit()
    return dict(row)
