from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from services.auth import CurrentUser, require_roles
from services.db import get_db

router = APIRouter(dependencies=[Depends(require_roles("manager"))])


class PurchaseIn(BaseModel):
    provider_id: str | None = None
    product_id: str
    quantity: float
    unit_price: float
    status: str = "pendiente"
    date: str | None = None  # YYYY-MM-DD, defaults to today


class StatusUpdate(BaseModel):
    status: str


def _create_lot(db: Session, restaurant_id: str, product_id: str, purchase_id: str, quantity: float, unit_price: float):
    db.execute(text("""
        INSERT INTO inventory_lots
          (restaurant_id, product_id, source_purchase_id, quantity_remaining, unit_cost, location)
        VALUES (:rid, :prod, :purch, :qty, :cost, 'vault')
    """), {
        "rid": restaurant_id,
        "prod": product_id,
        "purch": purchase_id,
        "qty": quantity,
        "cost": unit_price,
    })


@router.get("")
def list_purchases(
    user: CurrentUser,
    provider_id: str | None = None,
    status: str | None = None,
    search: str | None = Query(None),
    limit: int | None = Query(None, ge=1, le=200),
    offset: int = Query(0, ge=0),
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
    if search:
        filters.append("(lower(p.name) LIKE :search_like OR lower(COALESCE(prov.name, '')) LIKE :search_like)")
        params["search_like"] = f"%{search.lower()}%"

    where = " AND ".join(filters)
    main_sql = f"""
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
    """

    if limit is not None:
        total = db.execute(text(f"""
            SELECT COUNT(*) FROM purchases pu
            JOIN products p ON p.id = pu.product_id
            LEFT JOIN providers prov ON prov.id = pu.provider_id
            WHERE {where}
        """), params).scalar()
        rows = db.execute(
            text(main_sql + " LIMIT :limit OFFSET :offset"),
            {**params, "limit": limit, "offset": offset},
        ).mappings().all()
        return {"items": [dict(r) for r in rows], "total": total}

    rows = db.execute(text(main_sql), params).mappings().all()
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
        VALUES (:rid, :prov, :prod, :qty, :up, :total, :status, COALESCE(CAST(NULLIF(:date, '') AS date), CURRENT_DATE))
        RETURNING id::text, date::text, quantity, unit_price, total, status, created_at::text
    """), {
        "rid": user.restaurant_id,
        "prov": body.provider_id,
        "prod": body.product_id,
        "qty": body.quantity,
        "up": body.unit_price,
        "total": total,
        "status": body.status,
        "date": body.date or "",
    }).mappings().first()

    if body.status == "pagado":
        _create_lot(db, user.restaurant_id, body.product_id, row["id"], body.quantity, body.unit_price)

    db.commit()
    return dict(row)


@router.patch("/{purchase_id}")
def update_purchase_status(purchase_id: str, body: StatusUpdate, user: CurrentUser, db: Session = Depends(get_db)):
    row = db.execute(text("""
        UPDATE purchases SET status = :status
        WHERE id = :id AND restaurant_id = :rid
        RETURNING id::text, product_id::text, quantity, unit_price, status
    """), {"status": body.status, "id": purchase_id, "rid": user.restaurant_id}).mappings().first()
    if not row:
        raise HTTPException(status_code=404, detail="Compra no encontrada")

    if body.status == "pagado":
        existing = db.execute(text("""
            SELECT id FROM inventory_lots
            WHERE source_purchase_id = :purch AND restaurant_id = :rid
        """), {"purch": purchase_id, "rid": user.restaurant_id}).first()
        if not existing:
            _create_lot(db, user.restaurant_id, row["product_id"], purchase_id, row["quantity"], row["unit_price"])

    db.commit()
    return {"id": row["id"], "status": row["status"]}
