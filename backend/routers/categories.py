from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from services.auth import CurrentUser, require_roles
from services.db import get_db

router = APIRouter(dependencies=[Depends(require_roles("manager"))])

VALID_TYPES = {"recipe", "product", "provider", "cost", "inventory"}


class CategoryIn(BaseModel):
    name: str
    entity_type: str


@router.get("")
def list_categories(user: CurrentUser, db: Session = Depends(get_db), entity_type: str | None = None):
    sql = "SELECT id::text, name, entity_type FROM restaurant_categories WHERE restaurant_id = :rid"
    params: dict = {"rid": user.restaurant_id}
    if entity_type:
        sql += " AND entity_type = :et"
        params["et"] = entity_type
    sql += " ORDER BY entity_type, name"
    rows = db.execute(text(sql), params).mappings().all()
    return [dict(r) for r in rows]


@router.post("", status_code=201)
def create_category(body: CategoryIn, user: CurrentUser, db: Session = Depends(get_db)):
    if body.entity_type not in VALID_TYPES:
        raise HTTPException(status_code=400, detail=f"entity_type debe ser uno de: {', '.join(VALID_TYPES)}")
    existing = db.execute(text("""
        SELECT id FROM restaurant_categories
        WHERE restaurant_id = :rid AND lower(name) = lower(:name) AND entity_type = :et
    """), {"rid": user.restaurant_id, "name": body.name.strip(), "et": body.entity_type}).first()
    if existing:
        raise HTTPException(status_code=409, detail="Categoría ya existe")
    row = db.execute(text("""
        INSERT INTO restaurant_categories (restaurant_id, name, entity_type)
        VALUES (:rid, :name, :et)
        RETURNING id::text, name, entity_type
    """), {"rid": user.restaurant_id, "name": body.name.strip(), "et": body.entity_type}).mappings().first()
    db.commit()
    return dict(row)


@router.delete("/{category_id}", status_code=204)
def delete_category(category_id: str, user: CurrentUser, db: Session = Depends(get_db)):
    result = db.execute(text("""
        DELETE FROM restaurant_categories
        WHERE id = :id AND restaurant_id = :rid
        RETURNING id
    """), {"id": category_id, "rid": user.restaurant_id}).first()
    if not result:
        raise HTTPException(status_code=404, detail="Categoría no encontrada")
    db.commit()
