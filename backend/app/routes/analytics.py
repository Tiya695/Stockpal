from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import require_shop
from app.models import Product, Shop, User
from app.schemas import AnomaliesResponseOut, ProductForecastOut, StockHealthResponseOut
from app.services.anomaly import detect_anomalies_for_shop
from app.services.forecast import compute_product_forecast
from app.services.product_discovery import shop_can_use_product
from app.services.stock_health import compute_stock_health_for_shop

router = APIRouter(tags=["analytics"])


@router.get("/analytics/stock-health", response_model=StockHealthResponseOut)
def get_stock_health(
    persist: bool = Query(default=False),
    shop_ctx: tuple[User, Shop] = Depends(require_shop),
    db: Session = Depends(get_db),
):
    _, shop = shop_ctx
    return compute_stock_health_for_shop(db, shop.id, persist_audit=persist)


@router.get("/analytics/anomalies", response_model=AnomaliesResponseOut)
def get_anomalies(
    persist: bool = Query(default=False),
    shop_ctx: tuple[User, Shop] = Depends(require_shop),
    db: Session = Depends(get_db),
):
    _, shop = shop_ctx
    return detect_anomalies_for_shop(db, shop.id, persist_audit=persist)


@router.get("/forecast/{product_id}", response_model=ProductForecastOut)
def get_product_forecast(
    product_id: int,
    persist: bool = Query(default=False),
    shop_ctx: tuple[User, Shop] = Depends(require_shop),
    db: Session = Depends(get_db),
):
    _, shop = shop_ctx
    product = db.query(Product).filter(Product.id == product_id).first()
    if not shop_can_use_product(db, shop.id, product):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Product not found",
        )
    return compute_product_forecast(db, shop.id, product, persist_history=persist)
