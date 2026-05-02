from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from services.auth import CurrentUser
from services.db import get_db

router = APIRouter()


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
