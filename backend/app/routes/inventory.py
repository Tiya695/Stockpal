from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import require_shop
from app.models import (
    InventoryTransaction,
    Invoice,
    InvoiceLine,
    Product,
    Shop,
    ShopInventory,
    User,
)
from app.schemas import (
    InventoryItemOut,
    InventoryResponseOut,
    InventoryTxIn,
    InventoryTxOut,
    InventoryUpsertIn,
)
from app.services.localization import get_product_name_hi
from app.services.product_discovery import shop_can_use_product

router = APIRouter(tags=["inventory"])


def _resolve_price_info(
    inv: ShopInventory | None, prod: Product
) -> tuple[float | None, float | None, str]:
    if inv and inv.custom_cost_price is not None:
        return (
            float(inv.custom_cost_price),
            float(inv.custom_selling_price) if inv.custom_selling_price is not None else None,
            "user_entered",
        )
    if prod.is_verified_price and prod.cost_price is not None:
        return (
            float(prod.cost_price),
            float(prod.selling_price) if prod.selling_price is not None else None,
            "catalog_verified",
        )
    return None, None, "missing"


@router.get("/inventory", response_model=InventoryResponseOut)
def get_inventory(
    shop_ctx: tuple[User, Shop] = Depends(require_shop),
    db: Session = Depends(get_db),
):
    _, shop = shop_ctx

    inv_rows = (
        db.query(ShopInventory)
        .filter(ShopInventory.shop_id == shop.id)
        .order_by(ShopInventory.id.asc())
        .all()
    )
    inv_map = {r.product_id: r for r in inv_rows}

    inv_line_counts = dict(
        db.query(InvoiceLine.product_id, func.count(InvoiceLine.id))
        .join(Invoice, Invoice.id == InvoiceLine.invoice_id)
        .filter(Invoice.shop_id == shop.id)
        .group_by(InvoiceLine.product_id)
        .all()
    )
    sales_counts = dict(
        db.query(InventoryTransaction.product_id, func.count(InventoryTransaction.id))
        .filter(
            InventoryTransaction.shop_id == shop.id,
            InventoryTransaction.tx_type == "sale",
        )
        .group_by(InventoryTransaction.product_id)
        .all()
    )

    tracked_pids = sorted(set(inv_map.keys()) | set(inv_line_counts.keys()) | set(sales_counts.keys()))
    products = (
        {p.id: p for p in db.query(Product).filter(Product.id.in_(tracked_pids)).all()}
        if tracked_pids
        else {}
    )

    items: list[InventoryItemOut] = []
    has_verified_prices = False
    has_supplier_info = False

    for pid in tracked_pids:
        prod = products.get(pid)
        if prod is None:
            continue
        inv = inv_map.get(pid)
        cost_price, selling_price, price_source = _resolve_price_info(inv, prod)
        if cost_price is not None:
            has_verified_prices = True
        if inv and (inv.supplier_name or inv.lead_time_days):
            has_supplier_info = True

        items.append(
            InventoryItemOut(
                product_id=prod.id,
                name=prod.name,
                name_hi=get_product_name_hi(prod.name, prod.aliases),
                unit=prod.unit,
                category=prod.category or "staple",
                aliases=prod.aliases or [],
                current_stock=round(float(inv.current_stock), 2) if inv else 0.0,
                cost_price=cost_price,
                selling_price=selling_price,
                price_source=price_source,
                moq=float(inv.moq if inv else prod.moq or 1.0),
                lead_time_days=int(inv.lead_time_days if inv else prod.lead_time_days or 2),
                reorder_point=float(inv.reorder_point) if inv and inv.reorder_point is not None else None,
                supplier_name=inv.supplier_name if inv else None,
                sales_tx_count=int(sales_counts.get(pid, 0)),
                invoice_count=int(inv_line_counts.get(pid, 0)),
                updated_at=inv.updated_at if inv else None,
            )
        )

    tx_rows = (
        db.query(InventoryTransaction)
        .filter(InventoryTransaction.shop_id == shop.id)
        .order_by(InventoryTransaction.occurred_on.desc(), InventoryTransaction.id.desc())
        .limit(20)
        .all()
    )
    tx_pids = {t.product_id for t in tx_rows}
    tx_prods = (
        {p.id: p for p in db.query(Product).filter(Product.id.in_(list(tx_pids))).all()}
        if tx_pids
        else {}
    )
    recent_transactions = [
        InventoryTxOut(
            id=t.id,
            product_id=t.product_id,
            product_name=tx_prods[t.product_id].name if t.product_id in tx_prods else f"Product #{t.product_id}",
            name_hi=(
                get_product_name_hi(tx_prods[t.product_id].name, tx_prods[t.product_id].aliases)
                if t.product_id in tx_prods
                else None
            ),
            unit=tx_prods[t.product_id].unit if t.product_id in tx_prods else "",
            tx_type=t.tx_type,
            qty=float(t.qty),
            unit_price=float(t.unit_price) if t.unit_price is not None else None,
            note=t.note,
            occurred_on=t.occurred_on,
        )
        for t in tx_rows
    ]

    total_invoices = db.query(Invoice).filter(Invoice.shop_id == shop.id).count()
    total_sales = (
        db.query(InventoryTransaction)
        .filter(
            InventoryTransaction.shop_id == shop.id,
            InventoryTransaction.tx_type == "sale",
        )
        .count()
    )

    onboarding = {
        "has_profile": bool(shop.name),
        "has_inventory": len(inv_rows) > 0,
        "has_verified_prices": has_verified_prices,
        "has_sales_or_invoices": (total_invoices + total_sales) > 0,
        "has_supplier_info": has_supplier_info or shop.distributor_id is not None,
    }

    return InventoryResponseOut(
        onboarding=onboarding,
        items=items,
        recent_transactions=recent_transactions,
    )


@router.put("/inventory/{product_id}", response_model=InventoryItemOut)
def upsert_inventory_item(
    product_id: int,
    body: InventoryUpsertIn,
    shop_ctx: tuple[User, Shop] = Depends(require_shop),
    db: Session = Depends(get_db),
):
    _, shop = shop_ctx
    if body.product_id != product_id:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="product_id mismatch",
        )

    prod = db.query(Product).filter(Product.id == product_id).first()
    if not shop_can_use_product(db, shop.id, prod):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Product not found",
        )

    inv = (
        db.query(ShopInventory)
        .filter(ShopInventory.shop_id == shop.id, ShopInventory.product_id == product_id)
        .first()
    )
    is_new = inv is None
    if inv is None:
        inv = ShopInventory(shop_id=shop.id, product_id=product_id)

    inv.current_stock = round(float(body.current_stock), 3)
    inv.custom_cost_price = (
        round(float(body.custom_cost_price), 2)
        if body.custom_cost_price is not None
        else inv.custom_cost_price
    )
    inv.custom_selling_price = (
        round(float(body.custom_selling_price), 2)
        if body.custom_selling_price is not None
        else inv.custom_selling_price
    )
    inv.moq = float(body.moq)
    inv.lead_time_days = int(body.lead_time_days)
    inv.reorder_point = body.reorder_point
    inv.supplier_name = body.supplier_name.strip() if body.supplier_name else inv.supplier_name
    inv.price_verified = inv.custom_cost_price is not None

    db.add(inv)
    if is_new and body.current_stock > 0:
        db.add(
            InventoryTransaction(
                shop_id=shop.id,
                product_id=product_id,
                tx_type="opening_stock",
                qty=float(body.current_stock),
                unit_price=inv.custom_cost_price,
                note="Initial opening stock",
                occurred_on=date.today(),
            )
        )
    db.commit()
    db.refresh(inv)

    cost_price, selling_price, price_source = _resolve_price_info(inv, prod)
    return InventoryItemOut(
        product_id=prod.id,
        name=prod.name,
        name_hi=get_product_name_hi(prod.name, prod.aliases),
        unit=prod.unit,
        category=prod.category or "staple",
        aliases=prod.aliases or [],
        current_stock=float(inv.current_stock),
        cost_price=cost_price,
        selling_price=selling_price,
        price_source=price_source,
        moq=float(inv.moq),
        lead_time_days=int(inv.lead_time_days),
        reorder_point=inv.reorder_point,
        supplier_name=inv.supplier_name,
        updated_at=inv.updated_at,
    )


@router.post("/inventory/transactions", response_model=InventoryTxOut)
def record_inventory_transaction(
    body: InventoryTxIn,
    shop_ctx: tuple[User, Shop] = Depends(require_shop),
    db: Session = Depends(get_db),
):
    _, shop = shop_ctx
    prod = db.query(Product).filter(Product.id == body.product_id).first()
    if not shop_can_use_product(db, shop.id, prod):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Product not found",
        )

    inv = (
        db.query(ShopInventory)
        .filter(ShopInventory.shop_id == shop.id, ShopInventory.product_id == prod.id)
        .first()
    )
    if inv is None:
        inv = ShopInventory(
            shop_id=shop.id,
            product_id=prod.id,
            current_stock=0.0,
            moq=float(prod.moq or 1.0),
            lead_time_days=int(prod.lead_time_days or 2),
        )

    qty = float(body.qty)
    if body.tx_type == "sale":
        if inv.current_stock < qty:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Not enough stock on hand ({inv.current_stock:g} {prod.unit} available) to record sale of {qty:g} {prod.unit}",
            )
        inv.current_stock = round(inv.current_stock - qty, 3)
    elif body.tx_type in {"purchase", "opening_stock"}:
        inv.current_stock = round(inv.current_stock + qty, 3)
        if body.tx_type == "purchase" and body.unit_price is not None:
            inv.custom_cost_price = round(float(body.unit_price), 2)
            inv.price_verified = True
    elif body.tx_type == "adjustment":
        inv.current_stock = round(qty, 3)

    tx = InventoryTransaction(
        shop_id=shop.id,
        product_id=prod.id,
        tx_type=body.tx_type,
        qty=qty,
        unit_price=body.unit_price,
        note=body.note.strip() if body.note else None,
        occurred_on=body.occurred_on or date.today(),
    )
    db.add(inv)
    db.add(tx)
    db.commit()
    db.refresh(tx)

    return InventoryTxOut(
        id=tx.id,
        product_id=prod.id,
        product_name=prod.name,
        name_hi=get_product_name_hi(prod.name, prod.aliases),
        unit=prod.unit,
        tx_type=tx.tx_type,
        qty=float(tx.qty),
        unit_price=float(tx.unit_price) if tx.unit_price is not None else None,
        note=tx.note,
        occurred_on=tx.occurred_on,
    )
