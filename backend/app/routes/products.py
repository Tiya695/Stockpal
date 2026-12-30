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
        ProductOut(id=p.id, name=p.name, unit=p.unit, aliases=p.aliases or [])
        for p in products
    ]


@router.get("/suggestions", response_model=list[SuggestionOut])
def get_suggestions(
    shop_ctx: tuple[User, Shop] = Depends(require_shop),
    db: Session = Depends(get_db),
):
    _, shop = shop_ctx
    return compute_suggestions_for_shop(db, shop.id)
