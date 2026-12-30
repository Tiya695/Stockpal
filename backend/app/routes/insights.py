from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.database import get_db
from app.deps import require_shop
from app.models import Shop, User
from app.schemas import InsightExplainIn, InsightExplainOut
from app.services.explainer import explain_shop_recommendations

router = APIRouter(tags=["insights"])


@router.post("/insights/explain", response_model=InsightExplainOut)
async def explain_insights(
    body: InsightExplainIn,
    shop_ctx: tuple[User, Shop] = Depends(require_shop),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    _, shop = shop_ctx
    return await explain_shop_recommendations(
        db=db,
        shop_id=shop.id,
        settings=settings,
        product_id=body.product_id,
        language=body.language,
    )
