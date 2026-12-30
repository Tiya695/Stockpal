from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import require_distributor
from app.models import User
from app.schemas import CollectiveDemandOut
from app.services.collective import compute_collective_demand_for_distributor

router = APIRouter(tags=["distributor"])


@router.get("/distributor/collective-demand", response_model=CollectiveDemandOut)
def get_collective_demand(
    persist: bool = Query(default=False),
    distributor: User = Depends(require_distributor),
    db: Session = Depends(get_db),
):
    return compute_collective_demand_for_distributor(
        db, distributor.id, persist_snapshot=persist
    )
