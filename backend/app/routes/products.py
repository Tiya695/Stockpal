from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user, require_shop
from app.models import Product, Shop, User
from app.schemas import ProductOut, SuggestionOut
from app.services.forecast import compute_suggestions_for_shop

router = APIRouter(tags=["products"])


@router.get("/products", response_model=list[ProductOut])
def list_products(
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    products = db.query(Product).order_by(Product.id.asc()).all()
    return [
        ProductOut(
            id=p.id,
            name=p.name,
            unit=p.unit,
            aliases=p.aliases or [],
            category=p.category or "staple",
            cost_price=float(p.cost_price or 50.0),
            selling_price=float(p.selling_price or 60.0),
            moq=float(p.moq or 1.0),
            distributor_stock=float(p.distributor_stock or 500.0),
            lead_time_days=int(p.lead_time_days or 2),
            max_sensible_qty=float(p.max_sensible_qty or 100.0),
        )
        for p in products
    ]


@router.get("/suggestions", response_model=list[SuggestionOut])
def get_suggestions(
    shop_ctx: tuple[User, Shop] = Depends(require_shop),
    db: Session = Depends(get_db),
):
    _, shop = shop_ctx
    return compute_suggestions_for_shop(db, shop.id)
