from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import require_shop
from app.models import Shop, User
from app.schemas import SmartCashOptimiseIn, SmartCashOptimiseOut
from app.services.smartcash import run_smartcash_optimisation

router = APIRouter(tags=["smartcash"])


@router.post("/smartcash/optimise", response_model=SmartCashOptimiseOut)
def optimise_budget(
    body: SmartCashOptimiseIn,
    shop_ctx: tuple[User, Shop] = Depends(require_shop),
    db: Session = Depends(get_db),
):
    _, shop = shop_ctx
    return run_smartcash_optimisation(
        db=db,
        shop_id=shop.id,
        budget=body.budget,
        scenario=body.scenario,
        include_all_scenarios=body.include_all_scenarios,
    )
