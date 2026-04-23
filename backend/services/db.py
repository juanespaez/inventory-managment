from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session

# usar settings global
from main import settings

# Always use pooler string (port 6543) — never direct port 5432
engine = create_engine(settings.database_url, pool_pre_ping=True)


def get_db():
    with Session(engine) as session:
        yield session


def fetch_low_stock(db: Session, restaurant_id: str, limit: int = 10) -> list[dict]:
    rows = db.execute(
        text("""
SELECT p.name, i.quantity, i.min_stock
FROM inventory i
JOIN products p ON p.id = i.product_id
WHERE i.restaurant_id = :rid
  AND i.quantity < i.min_stock
ORDER BY (i.quantity::float / NULLIF(i.min_stock, 0))
LIMIT :lim
"""),
        {"rid": restaurant_id, "lim": limit},
    ).mappings().all()
    return [dict(r) for r in rows]


def fetch_recent_order_items(db: Session, restaurant_id: str, limit: int = 20) -> list[dict]:
    rows = db.execute(
        text("""
SELECT oi.qty, m.name
FROM order_items oi
JOIN menu_items m ON m.id = oi.menu_item_id
WHERE oi.restaurant_id = :rid
ORDER BY oi.created_at DESC
LIMIT :lim
"""),
        {"rid": restaurant_id, "lim": limit},
    ).mappings().all()
    return [dict(r) for r in rows]


def fetch_todays_costs(db: Session, restaurant_id: str) -> list[dict]:
    rows = db.execute(
        text("""
SELECT label, amount, category
FROM cost_records
WHERE restaurant_id = :rid
  AND date = CURRENT_DATE
"""),
        {"rid": restaurant_id},
    ).mappings().all()
    return [dict(r) for r in rows]
