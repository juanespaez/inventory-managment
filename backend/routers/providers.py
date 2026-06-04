from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from services.auth import CurrentUser, require_roles
from services.db import get_db

router = APIRouter(dependencies=[Depends(require_roles("manager"))])


class ProviderIn(BaseModel):
    name: str
    contact: str | None = None
    email: str | None = None
    address: str | None = None
    category: str | None = None
    status: str = "active"


@router.get("")
def list_providers(
    user: CurrentUser,
    db: Session = Depends(get_db),
    limit: int | None = Query(None, ge=1, le=200),
    offset: int = Query(0, ge=0),
    search: str | None = Query(None),
):
    params: dict = {"rid": user.restaurant_id}
    search_clause = ""
    if search:
        params["search_like"] = f"%{search.lower()}%"
        search_clause = "AND lower(name) LIKE :search_like"

    if limit is not None:
        total = db.execute(text(f"""
            SELECT COUNT(*) FROM providers
            WHERE restaurant_id = :rid AND status != 'inactive' {search_clause}
        """), params).scalar()
        rows = db.execute(text(f"""
            SELECT id::text, name, contact, email, address, category, status, created_at::text
            FROM providers
            WHERE restaurant_id = :rid AND status != 'inactive' {search_clause}
            ORDER BY name
            LIMIT :limit OFFSET :offset
        """), {**params, "limit": limit, "offset": offset}).mappings().all()
        return {"items": [dict(r) for r in rows], "total": total}

    rows = db.execute(text(f"""
        SELECT id::text, name, contact, email, address, category, status, created_at::text
        FROM providers
        WHERE restaurant_id = :rid AND status != 'inactive' {search_clause}
        ORDER BY name
    """), params).mappings().all()
    return [dict(r) for r in rows]


@router.post("", status_code=201)
def create_provider(body: ProviderIn, user: CurrentUser, db: Session = Depends(get_db)):
    row = db.execute(text("""
        INSERT INTO providers (restaurant_id, name, contact, email, address, category, status)
        VALUES (:rid, :name, :contact, :email, :address, :category, :status)
        RETURNING id::text, name, contact, email, address, category, status, created_at::text
    """), {
        "rid": user.restaurant_id,
        "name": body.name,
        "contact": body.contact,
        "email": body.email,
        "address": body.address,
        "category": body.category,
        "status": body.status,
    }).mappings().first()
    db.commit()
    return dict(row)


@router.patch("/{provider_id}")
def update_provider(provider_id: str, body: ProviderIn, user: CurrentUser, db: Session = Depends(get_db)):
    row = db.execute(text("""
        UPDATE providers
        SET name = :name, contact = :contact, email = :email,
            address = :address, category = :category, status = :status
        WHERE id = :id AND restaurant_id = :rid
        RETURNING id::text, name, contact, email, address, category, status
    """), {
        "id": provider_id,
        "rid": user.restaurant_id,
        "name": body.name,
        "contact": body.contact,
        "email": body.email,
        "address": body.address,
        "category": body.category,
        "status": body.status,
    }).mappings().first()
    if not row:
        raise HTTPException(status_code=404, detail="Proveedor no encontrado")
    db.commit()
    return dict(row)


@router.delete("/{provider_id}", status_code=204)
def deactivate_provider(provider_id: str, user: CurrentUser, db: Session = Depends(get_db)):
    result = db.execute(text("""
        UPDATE providers SET status = 'inactive'
        WHERE id = :id AND restaurant_id = :rid
        RETURNING id
    """), {"id": provider_id, "rid": user.restaurant_id}).mappings().first()
    if not result:
        raise HTTPException(status_code=404, detail="Proveedor no encontrado")
    db.commit()
