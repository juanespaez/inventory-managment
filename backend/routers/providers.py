from fastapi import APIRouter, Depends, HTTPException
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
def list_providers(user: CurrentUser, db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT id::text, name, contact, email, address, category, status, created_at::text
        FROM providers
        WHERE restaurant_id = :rid AND status != 'inactive'
        ORDER BY name
    """), {"rid": user.restaurant_id}).mappings().all()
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
