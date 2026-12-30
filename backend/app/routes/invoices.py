import csv
import io
from collections import defaultdict
from datetime import date

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models import Invoice, InvoiceLine, Product, Shop, User
from app.schemas import InvoiceUploadOut
from app.security import normalize_phone
from app.services.product_discovery import accessible_products_filter

router = APIRouter(tags=["invoices"])

_REQUIRED_COLS = {"shop_phone", "date", "product", "qty", "unit"}


def _build_product_lookup(db: Session, shop_id: int | None = None) -> dict[str, Product]:
    lookup: dict[str, Product] = {}
    q = db.query(Product).filter(accessible_products_filter(db, shop_id))

    for p in q.all():
        lookup[p.name.strip().lower()] = p
        for alias in p.aliases or []:
            cleaned = str(alias).strip().lower()
            if cleaned and cleaned not in lookup:
                lookup[cleaned] = p
    return lookup


@router.post("/invoices", response_model=InvoiceUploadOut)
async def upload_invoices_csv(
    request: Request,
    file: UploadFile | None = File(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role not in {"distributor", "shop"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Distributor or shop account required",
        )

    if file is not None:
        raw_bytes = await file.read()
    else:
        raw_bytes = await request.body()

    if not raw_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="CSV content is empty",
        )

    try:
        text = raw_bytes.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="CSV must be UTF-8 encoded",
        )

    reader = csv.DictReader(io.StringIO(text))
    if not reader.fieldnames:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="CSV header row is missing",
        )

    normalized_fields = {f.strip().lower() for f in reader.fieldnames if f}
    missing = _REQUIRED_COLS - normalized_fields
    if missing:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Missing required CSV columns: {', '.join(sorted(missing))}",
        )

    own_shop: Shop | None = None
    if current_user.role == "shop":
        own_shop = db.query(Shop).filter(Shop.user_id == current_user.id).first()
        if own_shop is None:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Shop not found")
        shops_by_phone = {own_shop.phone: own_shop}
        product_lookup = _build_product_lookup(db, shop_id=own_shop.id)
    else:
        shops_by_phone = {
            s.phone: s
            for s in db.query(Shop)
            .filter((Shop.distributor_id == current_user.id) | (Shop.distributor_id.is_(None)))
            .all()
        }
        product_lookup = _build_product_lookup(db, shop_id=None)

    grouped_lines: dict[tuple[int, date], list[tuple[Product, float, str]]] = defaultdict(list)
    errors: list[str] = []

    for row_idx, raw_row in enumerate(reader, start=2):
        row = {
            (k.strip().lower() if k else ""): (v.strip() if isinstance(v, str) else "")
            for k, v in raw_row.items()
        }

        raw_phone = row.get("shop_phone", "")
        raw_date = row.get("date", "")
        raw_product = row.get("product", "")
        raw_qty = row.get("qty", "")
        raw_unit = row.get("unit", "")

        try:
            phone = normalize_phone(raw_phone)
        except ValueError:
            errors.append(f"Row {row_idx}: invalid shop_phone '{raw_phone}'")
            continue

        shop = shops_by_phone.get(phone)
        if shop is None:
            errors.append(f"Row {row_idx}: shop '{phone}' not found or not accessible")
            continue

        try:
            inv_date = date.fromisoformat(raw_date)
        except ValueError:
            errors.append(f"Row {row_idx}: invalid date '{raw_date}' (expected YYYY-MM-DD)")
            continue

        product = product_lookup.get(raw_product.lower())
        if product is None:
            errors.append(f"Row {row_idx}: unknown product '{raw_product}'")
            continue

        try:
            qty = float(raw_qty)
            if qty <= 0:
                raise ValueError
        except ValueError:
            errors.append(f"Row {row_idx}: invalid qty '{raw_qty}'")
            continue

        unit = raw_unit or product.unit
        grouped_lines[(shop.id, inv_date)].append((product, qty, unit))

    added = 0
    for (shop_id, inv_date), lines in grouped_lines.items():
        invoice = Invoice(
            shop_id=shop_id,
            distributor_id=current_user.id if current_user.role == "distributor" else own_shop.distributor_id if own_shop else None,
            invoice_date=inv_date,
            source="purchase_invoice",
        )
        for product, qty, unit in lines:
            invoice.lines.append(
                InvoiceLine(product_id=product.id, qty=qty, unit=unit)
            )
            added += 1
        db.add(invoice)

    if added > 0:
        db.commit()

    return InvoiceUploadOut(added=added, errors=errors)
