from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from services.auth import CurrentUser, require_roles
from services.audit import log as audit_log
from services.db import get_db

router = APIRouter(dependencies=[Depends(require_roles("manager"))])


class CostIn(BaseModel):
    label: str
    amount: float
    category: str
    date: str | None = None


@router.get("/summary")
def cost_summary(user: CurrentUser, db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT
            category,
            SUM(amount) AS total
        FROM cost_records
        WHERE restaurant_id = :rid
          AND date >= date_trunc('month', CURRENT_DATE)
        GROUP BY category
        ORDER BY total DESC
    """), {"rid": user.restaurant_id}).mappings().all()
    return [dict(r) for r in rows]


@router.get("/recent")
def recent_costs(user: CurrentUser, db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT
            id::text,
            label,
            amount,
            category,
            date::text
        FROM cost_records
        WHERE restaurant_id = :rid
        ORDER BY date DESC, created_at DESC
        LIMIT 20
    """), {"rid": user.restaurant_id}).mappings().all()
    return [dict(r) for r in rows]


@router.post("", status_code=201)
def create_cost(body: CostIn, user: CurrentUser, db: Session = Depends(get_db)):
    row = db.execute(text("""
        INSERT INTO cost_records (restaurant_id, label, amount, category, date)
        VALUES (:rid, :label, :amount, :cat, COALESCE(CAST(NULLIF(:date, '') AS date), CURRENT_DATE))
        RETURNING id::text, date::text
    """), {
        "rid": user.restaurant_id, "label": body.label,
        "amount": body.amount, "cat": body.category, "date": body.date or "",
    }).first()
    db.commit()
    return {"id": row[0], "date": row[1]}


@router.delete("/{cost_id}", status_code=204)
def delete_cost(cost_id: str, user: CurrentUser, db: Session = Depends(get_db)):
    label_row = db.execute(text("""
        SELECT label FROM cost_records WHERE id = :id AND restaurant_id = :rid
    """), {"id": cost_id, "rid": user.restaurant_id}).first()
    label = label_row[0] if label_row else cost_id

    db.execute(text("""
        DELETE FROM cost_records WHERE id = :id AND restaurant_id = :rid
    """), {"id": cost_id, "rid": user.restaurant_id})
    db.commit()
    audit_log(db, user, action="DELETE", entity_type="cost", entity_id=cost_id, label=label)
