from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from schemas.recommend import ReorderRequest, ReorderResponse, ShiftRequest, ShiftResponse, EodResponse
from services.auth import CurrentUser, require_roles
from services.db import get_db

router = APIRouter(dependencies=[Depends(require_roles("manager"))])


@router.post("/reorder", response_model=ReorderResponse)
def reorder(req: ReorderRequest, user: CurrentUser, db: Session = Depends(get_db)):
    """Days of stock remaining + suggested order qty for a product."""
    row = db.execute(
        text("""
            WITH daily_usage AS (
                SELECT
                    ri.product_id,
                    SUM(ri.quantity * oi.qty) / 30.0 AS avg_daily_g
                FROM order_items oi
                JOIN orders o ON o.id = oi.order_id
                JOIN recipe_ingredients ri ON ri.recipe_id = (
                    SELECT recipe_id FROM menu_items WHERE id = oi.menu_item_id LIMIT 1
                )
                WHERE oi.restaurant_id = :rid
                  AND o.created_at >= NOW() - INTERVAL '30 days'
                  AND ri.product_id = :pid
                GROUP BY ri.product_id
            )
            SELECT
                p.name,
                i.quantity AS stock_g,
                COALESCE(d.avg_daily_g, 0) AS avg_daily_g,
                CASE WHEN COALESCE(d.avg_daily_g, 0) > 0
                     THEN i.quantity / d.avg_daily_g
                     ELSE NULL END AS days_remaining
            FROM inventory i
            JOIN products p ON p.id = i.product_id
            LEFT JOIN daily_usage d ON d.product_id = i.product_id
            WHERE i.product_id = :pid
              AND i.restaurant_id = :rid
        """),
        {"rid": user.restaurant_id, "pid": req.product_id},
    ).mappings().first()

    if not row:
        return ReorderResponse(product_id=req.product_id, product_name="—", stock_g=0, avg_daily_g=0, days_remaining=None, suggested_order_g=0)

    avg = float(row["avg_daily_g"])
    suggested = round(avg * 7) if avg > 0 else 0  # 1 week buffer
    return ReorderResponse(
        product_id=req.product_id,
        product_name=row["product_name"] if "product_name" in row else row["name"],
        stock_g=float(row["stock_g"]),
        avg_daily_g=avg,
        days_remaining=float(row["days_remaining"]) if row["days_remaining"] else None,
        suggested_order_g=suggested,
    )


@router.post("/shift", response_model=ShiftResponse)
def shift(req: ShiftRequest, user: CurrentUser, db: Session = Depends(get_db)):
    """Expected ingredient usage for the upcoming shift based on historical data."""
    rows = db.execute(
        text("""
            SELECT
                p.name AS ingredient,
                SUM(ri.quantity * oi.qty) / COUNT(DISTINCT DATE(o.created_at)) AS avg_qty_per_day
            FROM order_items oi
            JOIN orders o ON o.id = oi.order_id
            JOIN recipe_ingredients ri ON ri.recipe_id = (
                SELECT recipe_id FROM menu_items WHERE id = oi.menu_item_id LIMIT 1
            )
            JOIN products p ON p.id = ri.product_id
            WHERE oi.restaurant_id = :rid
              AND EXTRACT(DOW FROM o.created_at) = :dow
              AND o.created_at >= NOW() - INTERVAL '60 days'
            GROUP BY p.name
            ORDER BY avg_qty_per_day DESC
            LIMIT 15
        """),
        {"rid": user.restaurant_id, "dow": req.day_of_week},
    ).mappings().all()

    return ShiftResponse(
        shift=req.shift,
        day_of_week=req.day_of_week,
        ingredients=[{"ingredient": r["ingredient"], "qty_g": round(float(r["avg_qty_per_day"]))} for r in rows],
    )


@router.get("/eod", response_model=EodResponse)
def eod(user: CurrentUser, db: Session = Depends(get_db)):
    """End-of-day summary: what sold, what's low, what to order tomorrow."""
    restaurant_id = user.restaurant_id
    sold = db.execute(
        text("""
            SELECT m.name, SUM(oi.qty) AS total
            FROM order_items oi
            JOIN menu_items m ON m.id = oi.menu_item_id
            JOIN orders o ON o.id = oi.order_id
            WHERE oi.restaurant_id = :rid
              AND DATE(o.created_at) = CURRENT_DATE
            GROUP BY m.name
            ORDER BY total DESC
            LIMIT 10
        """),
        {"rid": restaurant_id},
    ).mappings().all()

    low_stock = db.execute(
        text("""
            SELECT p.name, i.quantity, i.min_stock
            FROM inventory i
            JOIN products p ON p.id = i.product_id
            WHERE i.restaurant_id = :rid
              AND i.quantity < i.min_stock
            ORDER BY i.quantity / NULLIF(i.min_stock, 0)
            LIMIT 10
        """),
        {"rid": restaurant_id},
    ).mappings().all()

    return EodResponse(
        top_sellers=[{"name": r["name"], "qty": int(r["total"])} for r in sold],
        low_stock=[{"name": r["name"], "qty": float(r["quantity"]), "min": float(r["min_stock"])} for r in low_stock],
    )
