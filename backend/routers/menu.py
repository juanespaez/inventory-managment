from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from services.auth import CurrentUser
from services.db import get_db

router = APIRouter()


class MenuItemOut(BaseModel):
    id: str
    name: str
    price: float
    category: str
    emoji: str | None = None
    description: str | None = None
    story: str | None = None
    allergens: list[str] = []
    prep_time: int | None = None
    tags: list[str] = []
    image_url: str | None = None


@router.get("", response_model=list[MenuItemOut])
def list_menu(user: CurrentUser, db: Session = Depends(get_db)):
    rows = db.execute(
        text("""
            SELECT m.id::text, m.name, m.price, m.emoji, m.description, m.story,
                   m.allergens, m.prep_time, m.tags, m.image_url,
                   c.name AS category
            FROM menu_items m
            LEFT JOIN restaurant_categories c ON c.id = m.category_id
            WHERE m.restaurant_id = :rid AND m.active = true
            ORDER BY c.sort_order, m.name
        """),
        {"rid": user.restaurant_id},
    ).mappings().all()
    return [
        {**dict(r), "allergens": r["allergens"] or [], "tags": r["tags"] or []}
        for r in rows
    ]
