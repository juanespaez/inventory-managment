import csv
import io
from datetime import date

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy import text
from sqlalchemy.orm import Session

from services.auth import CurrentUser
from services.db import get_db

router = APIRouter()

PURCHASES_HEADERS = ["provider_name", "product_name", "quantity", "unit_price", "date", "status"]
VALID_STATUSES = {"pendiente", "pagado", "cancelado"}


def _decode(file_bytes: bytes) -> str:
    for enc in ("utf-8-sig", "utf-8", "latin-1"):
        try:
            return file_bytes.decode(enc)
        except UnicodeDecodeError:
            continue
    raise HTTPException(status_code=400, detail="No se pudo decodificar el archivo")


@router.post("/purchases")
async def import_purchases(
    user: CurrentUser,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Solo se aceptan archivos CSV")

    content = _decode(await file.read())
    reader = csv.DictReader(io.StringIO(content))

    if not reader.fieldnames:
        raise HTTPException(status_code=400, detail="CSV vacío")

    missing = [h for h in PURCHASES_HEADERS if h not in reader.fieldnames]
    if missing:
        raise HTTPException(
            status_code=400,
            detail=f"Faltan columnas: {', '.join(missing)}. Esperadas: {', '.join(PURCHASES_HEADERS)}",
        )

    inserted = 0
    errors: list[dict] = []

    for row_num, row in enumerate(reader, start=2):
        try:
            provider_name = (row.get("provider_name") or "").strip()
            product_name = (row.get("product_name") or "").strip()
            quantity_raw = (row.get("quantity") or "").strip()
            unit_price_raw = (row.get("unit_price") or "").strip()
            date_raw = (row.get("date") or "").strip()
            status = (row.get("status") or "pendiente").strip().lower()

            if not product_name:
                raise ValueError("product_name vacío")
            if not quantity_raw or not unit_price_raw:
                raise ValueError("quantity o unit_price vacíos")
            if status not in VALID_STATUSES:
                raise ValueError(f"status inválido: {status}")

            quantity = float(quantity_raw)
            unit_price = float(unit_price_raw)

            product = db.execute(text("""
                SELECT id::text FROM products
                WHERE restaurant_id = :rid AND lower(name) = lower(:name)
                LIMIT 1
            """), {"rid": user.restaurant_id, "name": product_name}).first()
            if not product:
                raise ValueError(f"producto no encontrado: {product_name}")

            provider_id = None
            if provider_name:
                prov = db.execute(text("""
                    SELECT id::text FROM providers
                    WHERE restaurant_id = :rid AND lower(name) = lower(:name)
                    LIMIT 1
                """), {"rid": user.restaurant_id, "name": provider_name}).first()
                provider_id = prov[0] if prov else None

            total = quantity * unit_price

            inserted_row = db.execute(text("""
                INSERT INTO purchases (restaurant_id, provider_id, product_id, quantity, unit_price, total, status, date)
                VALUES (:rid, :prov, :prod, :qty, :up, :total, :status,
                        COALESCE(CAST(NULLIF(:date_str, '') AS date), CURRENT_DATE))
                RETURNING id::text
            """), {
                "rid": user.restaurant_id,
                "prov": provider_id,
                "prod": product[0],
                "qty": quantity,
                "up": unit_price,
                "total": total,
                "status": status,
                "date_str": date_raw,
            }).first()

            if status == "pagado":
                db.execute(text("""
                    INSERT INTO inventory_lots
                      (restaurant_id, product_id, source_purchase_id, quantity_remaining, unit_cost, location)
                    VALUES (:rid, :prod, :purch, :qty, :cost, 'vault')
                """), {
                    "rid": user.restaurant_id,
                    "prod": product[0],
                    "purch": inserted_row[0],
                    "qty": quantity,
                    "cost": unit_price,
                })

            inserted += 1
        except (ValueError, TypeError) as e:
            errors.append({"row": row_num, "error": str(e)})

    log = db.execute(text("""
        INSERT INTO import_logs (restaurant_id, file_name, rows_imported, errors)
        VALUES (:rid, :fn, :n, CAST(:errs AS jsonb))
        RETURNING id::text, imported_at::text
    """), {
        "rid": user.restaurant_id,
        "fn": file.filename,
        "n": inserted,
        "errs": __import__("json").dumps(errors),
    }).mappings().first()

    db.commit()
    return {
        "id": log["id"],
        "file_name": file.filename,
        "rows_imported": inserted,
        "errors": errors,
        "imported_at": log["imported_at"],
    }


@router.get("/logs")
def list_logs(user: CurrentUser, db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT id::text, file_name, rows_imported, errors, imported_at::text
        FROM import_logs
        WHERE restaurant_id = :rid
        ORDER BY imported_at DESC
        LIMIT 30
    """), {"rid": user.restaurant_id}).mappings().all()
    return [dict(r) for r in rows]
