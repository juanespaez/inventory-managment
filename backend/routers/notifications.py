from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from services.auth import CurrentUser, require_roles
from services.audit import log as audit_log
from services.db import get_db

router = APIRouter(dependencies=[Depends(require_roles("manager"))])


class NotificationIn(BaseModel):
    type: str
    title: str
    message: str


@router.get("")
def list_notifications(user: CurrentUser, db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT id::text, type, title, message, read, created_at::text
        FROM notifications
        WHERE restaurant_id = :rid
        ORDER BY read ASC, created_at DESC
    """), {"rid": user.restaurant_id}).mappings().all()
    return [dict(r) for r in rows]


@router.post("", status_code=201)
def create_notification(body: NotificationIn, user: CurrentUser, db: Session = Depends(get_db)):
    row = db.execute(text("""
        INSERT INTO notifications (restaurant_id, type, title, message)
        VALUES (:rid, :type, :title, :message)
        RETURNING id::text, type, title, message, read, created_at::text
    """), {
        "rid": user.restaurant_id,
        "type": body.type,
        "title": body.title,
        "message": body.message,
    }).mappings().first()
    db.commit()
    return dict(row)


@router.patch("/{notification_id}/read")
def mark_read(notification_id: str, user: CurrentUser, db: Session = Depends(get_db)):
    row = db.execute(text("""
        UPDATE notifications SET read = true
        WHERE id = :id AND restaurant_id = :rid
        RETURNING id::text, read
    """), {"id": notification_id, "rid": user.restaurant_id}).mappings().first()
    if not row:
        raise HTTPException(status_code=404, detail="Notificación no encontrada")
    db.commit()
    return dict(row)


@router.delete("/{notification_id}", status_code=204)
def delete_notification(notification_id: str, user: CurrentUser, db: Session = Depends(get_db)):
    label_row = db.execute(text("""
        SELECT title FROM notifications WHERE id = :id AND restaurant_id = :rid
    """), {"id": notification_id, "rid": user.restaurant_id}).first()
    label = label_row[0] if label_row else notification_id

    result = db.execute(text("""
        DELETE FROM notifications
        WHERE id = :id AND restaurant_id = :rid
        RETURNING id
    """), {"id": notification_id, "rid": user.restaurant_id}).mappings().first()
    if not result:
        raise HTTPException(status_code=404, detail="Notificación no encontrada")
    db.commit()
    audit_log(db, user, action="DELETE", entity_type="notification", entity_id=notification_id, label=label)
