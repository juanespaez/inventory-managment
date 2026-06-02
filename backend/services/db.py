from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session

# usar settings global
from main import settings
from services.logger import get_logger

logger = get_logger(__name__)

# Always use pooler string (port 6543) — never direct port 5432
try:
    engine = create_engine(settings.database_url, pool_pre_ping=True)
    logger.info("Database engine created successfully")
except Exception as e:
    logger.exception(f"Failed to create database engine: {e}")
    raise


def get_db():
    try:
        with Session(engine) as session:
            yield session
    except Exception as e:
        logger.exception(f"Database session error: {e}")
        raise


def fetch_low_stock(db: Session, restaurant_id: str, limit: int = 10) -> list[dict]:
    try:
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
    except Exception as e:
        logger.exception(f"fetch_low_stock failed for restaurant {restaurant_id!r}: {e}")
        raise


def fetch_recent_order_items(db: Session, restaurant_id: str, limit: int = 20) -> list[dict]:
    try:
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
    except Exception as e:
        logger.exception(f"fetch_recent_order_items failed for restaurant {restaurant_id!r}: {e}")
        raise


def fetch_todays_costs(db: Session, restaurant_id: str) -> list[dict]:
    try:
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
    except Exception as e:
        logger.exception(f"fetch_todays_costs failed for restaurant {restaurant_id!r}: {e}")
        raise
