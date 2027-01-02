from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user, require_shop
from app.models import InventoryTransaction, Product, Shop, ShopInventory, User
from app.schemas import (
    ProductAliasAddIn,
    ProductCreateIn,
    ProductDiscoverIn,
    ProductDiscoverOut,
    ProductOut,
    SuggestionOut,
)
from app.services.forecast import compute_suggestions_for_shop
from app.services.localization import get_product_name_hi, localize_name, resolve_lang
from app.services.product_discovery import (
    accessible_products_filter,
    discover_product,
    shop_can_use_product,
)

router = APIRouter(tags=["products"])


def _serialize_product(
    p: Product,
    shop_inv: ShopInventory | None = None,
    viewer_shop_id: int | None = None,
    lang: str = "en",
) -> ProductOut:
    if shop_inv is not None and shop_inv.custom_cost_price is not None:
        cost_price = float(shop_inv.custom_cost_price)
        selling_price = (
            float(shop_inv.custom_selling_price)
            if shop_inv.custom_selling_price is not None
            else None
        )
        verified = True
    elif p.created_by_shop_id in (None, viewer_shop_id):
        cost_price = float(p.cost_price) if p.cost_price is not None else None
        selling_price = float(p.selling_price) if p.selling_price is not None else None
        verified = bool(p.is_verified_price)
    else:
        cost_price = None
        selling_price = None
        verified = False

    name_hi = get_product_name_hi(p.name, p.aliases)
    return ProductOut(
        id=p.id,
        name=localize_name(p.name, p.aliases, lang),
        name_hi=name_hi,
        unit=p.unit,
        aliases=p.aliases or [],
        category=p.category or "staple",
        cost_price=cost_price,
        selling_price=selling_price,
        is_verified_price=verified,
        moq=float(shop_inv.moq if shop_inv else p.moq or 1.0),
        distributor_stock=float(p.distributor_stock or 500.0),
        lead_time_days=int(shop_inv.lead_time_days if shop_inv else p.lead_time_days or 2),
        max_sensible_qty=float(p.max_sensible_qty or 100.0),
    )


@router.get("/products", response_model=list[ProductOut])
def list_products(
    lang: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    resolved_lang = resolve_lang(lang)
    shop_id: int | None = None
    inv_map: dict[int, ShopInventory] = {}
    if current_user.role == "shop":
        shop = db.query(Shop).filter(Shop.user_id == current_user.id).first()
        if shop is not None:
            shop_id = shop.id
            inv_map = {
                r.product_id: r
                for r in db.query(ShopInventory).filter(ShopInventory.shop_id == shop.id).all()
            }

    products = (
        db.query(Product)
        .filter(accessible_products_filter(db, shop_id))
        .order_by(Product.id.asc())
        .all()
    )
    return [
        _serialize_product(
            p,
            shop_inv=inv_map.get(p.id),
            viewer_shop_id=shop_id,
            lang=resolved_lang,
        )
        for p in products
    ]


@router.post("/products/discover", response_model=ProductDiscoverOut)
async def discover_regional_product(
    body: ProductDiscoverIn,
    shop_ctx: tuple[User, Shop] = Depends(require_shop),
    db: Session = Depends(get_db),
):
    _, shop = shop_ctx
    return await discover_product(db, shop.id, body.query)


@router.post("/products", response_model=ProductOut)
def create_user_confirmed_product(
    body: ProductCreateIn,
    shop_ctx: tuple[User, Shop] = Depends(require_shop),
    db: Session = Depends(get_db),
):
    _, shop = shop_ctx
    name = body.name.strip()
    has_price = body.cost_price is not None
    cost_val = round(float(body.cost_price), 2) if body.cost_price is not None else None
    sell_val = round(float(body.selling_price), 2) if body.selling_price is not None else None

    existing = db.query(Product).filter(Product.name.ilike(name)).first()
    if existing is not None:
        merged_aliases = list(
            dict.fromkeys(
                [*(existing.aliases or []), name.lower(), *(a.strip().lower() for a in body.aliases if a.strip())]
            )
        )
        existing.aliases = merged_aliases
        db.add(existing)
        prod = existing
    else:
        aliases = list(
            dict.fromkeys(
                [name.lower(), *(a.strip().lower() for a in body.aliases if a.strip())]
            )
        )
        prod = Product(
            name=name,
            unit=body.unit.strip().lower(),
            category=body.category.strip().lower(),
            aliases=aliases,
            max_sensible_qty=100.0,
            cost_price=None,
            selling_price=None,
            is_verified_price=False,
            moq=float(body.moq),
            distributor_stock=500.0,
            lead_time_days=int(body.lead_time_days),
            created_by_shop_id=shop.id,
        )
        db.add(prod)
        db.flush()

    inv = (
        db.query(ShopInventory)
        .filter(ShopInventory.shop_id == shop.id, ShopInventory.product_id == prod.id)
        .first()
    )
    if inv is None:
        opening_qty = float(body.opening_stock) if body.opening_stock is not None else 0.0
        inv = ShopInventory(
            shop_id=shop.id,
            product_id=prod.id,
            current_stock=opening_qty,
            custom_cost_price=cost_val,
            custom_selling_price=sell_val,
            moq=float(body.moq),
            lead_time_days=int(body.lead_time_days),
            price_verified=has_price,
        )
        db.add(inv)
        if opening_qty > 0:
            db.add(
                InventoryTransaction(
                    shop_id=shop.id,
                    product_id=prod.id,
                    tx_type="opening_stock",
                    qty=opening_qty,
                    unit_price=cost_val,
                    note="Opening stock on regional product creation",
                )
            )
    else:
        if cost_val is not None:
            inv.custom_cost_price = cost_val
            inv.price_verified = True
        if sell_val is not None:
            inv.custom_selling_price = sell_val
        if body.opening_stock is not None:
            inv.current_stock = float(body.opening_stock)
        db.add(inv)

    db.commit()
    db.refresh(prod)
    db.refresh(inv)
    return _serialize_product(prod, shop_inv=inv, viewer_shop_id=shop.id)


@router.post("/products/{product_id}/aliases", response_model=ProductOut)
def add_product_alias(
    product_id: int,
    body: ProductAliasAddIn,
    shop_ctx: tuple[User, Shop] = Depends(require_shop),
    db: Session = Depends(get_db),
):
    _, shop = shop_ctx
    prod = db.query(Product).filter(Product.id == product_id).first()
    if not shop_can_use_product(db, shop.id, prod):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Product not found",
        )

    cleaned = body.alias.strip().lower()
    aliases = list(prod.aliases or [])
    if cleaned and cleaned not in [str(a).lower() for a in aliases]:
        aliases.append(cleaned)
        prod.aliases = aliases
        db.add(prod)
        db.commit()
        db.refresh(prod)

    inv = (
        db.query(ShopInventory)
        .filter(ShopInventory.shop_id == shop.id, ShopInventory.product_id == prod.id)
        .first()
    )
    return _serialize_product(prod, shop_inv=inv, viewer_shop_id=shop.id)


@router.get("/suggestions", response_model=list[SuggestionOut])
def get_suggestions(
    shop_ctx: tuple[User, Shop] = Depends(require_shop),
    db: Session = Depends(get_db),
):
    _, shop = shop_ctx
    return compute_suggestions_for_shop(db, shop.id)
