from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import require_shop
from app.models import Shop, User
from app.schemas import WhatIfSimulationIn, WhatIfSimulationOut
from app.services.simulation import run_what_if_simulation

router = APIRouter(tags=["simulation"])


@router.post("/simulation/what-if", response_model=WhatIfSimulationOut)
def simulate_what_if(
    body: WhatIfSimulationIn,
    shop_ctx: tuple[User, Shop] = Depends(require_shop),
    db: Session = Depends(get_db),
):
    _, shop = shop_ctx
    return run_what_if_simulation(db, shop.id, body, persist_audit=True)
