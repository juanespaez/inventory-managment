import csv
import io

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy import text
from sqlalchemy.orm import Session

from services.auth import CurrentUser, require_roles
from services.db import get_db

router = APIRouter(dependencies=[Depends(require_roles("manager"))])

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

    raw = await file.read(10 * 1024 * 1024 + 1)  # read up to 10 MB + 1 byte
    if len(raw) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="El archivo no puede superar 10 MB")
    content = _decode(raw)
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


PRODUCTS_HEADERS = ["name", "price_per_unit", "price_per_gram", "quantity_purchased_kg", "category", "status"]


@router.post("/products")
async def import_products(
    user: CurrentUser,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Solo se aceptan archivos CSV")

    raw = await file.read(10 * 1024 * 1024 + 1)
    if len(raw) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="El archivo no puede superar 10 MB")
    content = _decode(raw)
    reader = csv.DictReader(__import__("io").StringIO(content))

    if not reader.fieldnames:
        raise HTTPException(status_code=400, detail="CSV vacío")

    missing = [h for h in ["name", "price_per_unit"] if h not in reader.fieldnames]
    if missing:
        raise HTTPException(status_code=400, detail=f"Faltan columnas requeridas: {', '.join(missing)}")

    inserted = 0
    errors: list[dict] = []

    for row_num, row in enumerate(reader, start=2):
        try:
            name = (row.get("name") or "").strip()
            if not name:
                raise ValueError("name vacío")

            price_per_unit = float((row.get("price_per_unit") or "0").strip())
            price_per_gram = float((row.get("price_per_gram") or "0").strip())
            qty_kg = float((row.get("quantity_purchased_kg") or "0").strip())
            category_name = (row.get("category") or "").strip()
            status = (row.get("status") or "active").strip().lower()

            category_id = None
            if category_name:
                cat = db.execute(text("""
                    SELECT id FROM restaurant_categories
                    WHERE restaurant_id = :rid AND lower(name) = lower(:name) AND entity_type = 'product'
                    LIMIT 1
                """), {"rid": user.restaurant_id, "name": category_name}).first()
                if cat:
                    category_id = str(cat[0])

            existing = db.execute(text("""
                SELECT id FROM products
                WHERE restaurant_id = :rid AND lower(name) = lower(:name)
                LIMIT 1
            """), {"rid": user.restaurant_id, "name": name}).first()

            if existing:
                db.execute(text("""
                    UPDATE products SET category_id = :cat, price_per_unit = :ppu,
                        price_per_gram = :ppg, quantity_purchased_kg = :qpkg, status = :status
                    WHERE id = :id
                """), {
                    "id": str(existing[0]), "cat": category_id, "ppu": price_per_unit,
                    "ppg": price_per_gram, "qpkg": qty_kg, "status": status,
                })
            else:
                db.execute(text("""
                    INSERT INTO products (restaurant_id, name, category_id, price_per_unit, price_per_gram, quantity_purchased_kg, status)
                    VALUES (:rid, :name, :cat, :ppu, :ppg, :qpkg, :status)
                """), {
                    "rid": user.restaurant_id, "name": name, "cat": category_id,
                    "ppu": price_per_unit, "ppg": price_per_gram, "qpkg": qty_kg, "status": status,
                })

            inserted += 1
        except (ValueError, TypeError) as e:
            errors.append({"row": row_num, "error": str(e)})

    log = db.execute(text("""
        INSERT INTO import_logs (restaurant_id, file_name, rows_imported, errors)
        VALUES (:rid, :fn, :n, CAST(:errs AS jsonb))
        RETURNING id::text, imported_at::text
    """), {
        "rid": user.restaurant_id, "fn": file.filename, "n": inserted,
        "errs": __import__("json").dumps(errors),
    }).mappings().first()

    db.commit()
    return {
        "id": log["id"], "file_name": file.filename,
        "rows_imported": inserted, "errors": errors, "imported_at": log["imported_at"],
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
