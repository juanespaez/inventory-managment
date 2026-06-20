from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from services.auth import CurrentUser, WaiterOrManager
from services.db import get_db

router = APIRouter()


class TableOut(BaseModel):
    id: str
    number: int
    status: str
    order_id: str | None = None


class TableStatusUpdate(BaseModel):
    status: str


@router.get("", response_model=list[TableOut])
def list_tables(user: CurrentUser, db: Session = Depends(get_db)):
    rows = db.execute(
        text("""
            SELECT t.id::text, t.number, t.status,
                   (SELECT o.id::text FROM orders o
                    WHERE o.table_id = t.id AND o.closed_at IS NULL
                    LIMIT 1) AS order_id
            FROM tables t
            WHERE t.restaurant_id = :rid
            ORDER BY t.number
        """),
        {"rid": user.restaurant_id},
    ).mappings().all()
    return [dict(r) for r in rows]


@router.patch("/{table_id}", response_model=TableOut)
def update_table_status(table_id: str, body: TableStatusUpdate, user: WaiterOrManager, db: Session = Depends(get_db)):
    db.execute(
        text("UPDATE tables SET status = :status WHERE id = :id AND restaurant_id = :rid"),
        {"status": body.status, "id": table_id, "rid": user.restaurant_id},
    )
    db.commit()
    row = db.execute(
        text("""
            SELECT t.id::text, t.number, t.status,
                   (SELECT o.id::text FROM orders o WHERE o.table_id = t.id AND o.closed_at IS NULL LIMIT 1) AS order_id
            FROM tables t WHERE t.id = :id
        """),
        {"id": table_id},
    ).mappings().first()
    return dict(row)
