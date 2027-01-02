import math
from datetime import date

from sqlalchemy.orm import Session

from app.models import SimulationHistory
from app.schemas import (
    SimulatedProductOut,
    StockHealthItemOut,
    WhatIfScenarioSnapshotOut,
    WhatIfSimulationIn,
    WhatIfSimulationOut,
)
from app.services.localization import get_product_name_hi
from app.services.smartcash import optimise_scenario_items
from app.services.stock_health import compute_stock_health_for_shop


def _classify_simulated_item(
    item: StockHealthItemOut,
    demand_multiplier: float,
    delay_days: int,
    unavailable: bool,
) -> StockHealthItemOut:
    sim_daily = round(item.avg_daily_consumption * demand_multiplier, 3)
    sim_lead = item.lead_time_days + delay_days
    # During delivery delay, current stock is drawn down further before replenishment arrives
    sim_stock = round(max(0.0, item.current_stock - sim_daily * delay_days * 0.5), 2)
    sim_safety = round(item.safety_stock * math.sqrt(sim_lead / max(1, item.lead_time_days)) * demand_multiplier, 2)

    sim_3d = round(sim_daily * 3.0, 2)
    sim_7d = round(sim_daily * 7.0, 2)
    sim_14d = round(sim_daily * 14.0, 2)

    if sim_daily > 1e-6:
        days_left = round(sim_stock / sim_daily, 1)
        horizon_mean = sim_daily * (sim_lead + 1)
        horizon_std = max(0.25, item.demand_std * demand_multiplier * math.sqrt(sim_lead + 1))
        z = (horizon_mean - sim_stock) / horizon_std
        prob = round(min(0.99, max(0.01, 0.5 * (1.0 + math.erf(z / math.sqrt(2.0))))), 3)
    else:
        days_left = None
        prob = item.stockout_probability or 0.0

    if sim_stock <= 0.0 or (days_left is not None and days_left <= sim_lead) or prob >= 0.70:
        status = "critical"
        risk_level = "critical"
    elif (days_left is not None and days_left <= 7.0) or sim_stock <= (sim_safety + sim_daily * sim_lead) or prob >= 0.40:
        status = "low_stock"
        risk_level = "high" if prob >= 0.5 else "medium"
    elif days_left is not None and days_left > 28.0:
        status = "overstocked"
        risk_level = "low"
    else:
        status = "healthy"
        risk_level = "low"

    if status == "overstocked" or sim_daily <= 1e-6:
        rec_qty = 0
    else:
        gap = max(0.0, (sim_7d + sim_safety) - sim_stock)
        rec_qty = max(int(math.ceil(item.moq)), int(math.ceil(gap))) if gap > 0.25 else 0

    return item.model_copy(
        update={
            "current_stock": sim_stock,
            "avg_daily_consumption": sim_daily,
            "predicted_demand_3d": sim_3d,
            "predicted_demand_7d": sim_7d,
            "predicted_demand_14d": sim_14d,
            "safety_stock": sim_safety,
            "lead_time_days": sim_lead,
            "days_until_stockout": days_left,
            "stockout_probability": prob,
            "risk_level": risk_level,
            "status": status,
            "recommended_qty": rec_qty,
            "distributor_stock": 0.0 if unavailable else item.distributor_stock,
        }
    )


def run_what_if_simulation(
    db: Session,
    shop_id: int,
    params: WhatIfSimulationIn,
    as_of_date: date | None = None,
    persist_audit: bool = True,
) -> WhatIfSimulationOut:
    """
    Deterministic non-mutating simulation: never writes to invoices, orders, or shop_inventories.
    """
    health = compute_stock_health_for_shop(db, shop_id, as_of_date=as_of_date, persist_audit=False)
    baseline_items = health.items
    baseline_plan = optimise_scenario_items(baseline_items, budget=params.budget, scenario="balanced")
    baseline_total_req_cost = round(
        sum(
            i.recommended_qty * (i.cost_price or 0.0)
            for i in baseline_items
            if i.recommended_qty > 0 and i.cost_price is not None
        ),
        2,
    )

    unavail_set = set(params.unavailable_product_ids)
    simulated_items: list[StockHealthItemOut] = []
    comparisons: list[SimulatedProductOut] = []

    global_mult = 1.0 + (params.demand_change_pct / 100.0)
    for base_item in baseline_items:
        override_pct = params.product_demand_overrides.get(base_item.product_id)
        item_mult = (
            max(0.1, 1.0 + (override_pct / 100.0))
            if override_pct is not None
            else max(0.1, global_mult)
        )
        is_unavail = base_item.product_id in unavail_set
        sim_item = _classify_simulated_item(
            base_item,
            demand_multiplier=item_mult,
            delay_days=params.delivery_delay_days,
            unavailable=is_unavail,
        )
        simulated_items.append(sim_item)
        comparisons.append(
            SimulatedProductOut(
                product_id=base_item.product_id,
                name=base_item.name,
                name_hi=base_item.name_hi or get_product_name_hi(base_item.name),
                unit=base_item.unit,
                baseline_stock=base_item.current_stock,
                simulated_stock=sim_item.current_stock,
                baseline_days_left=base_item.days_until_stockout,
                simulated_days_left=sim_item.days_until_stockout,
                baseline_risk=base_item.status,
                simulated_risk=sim_item.status,
                baseline_recommended_qty=base_item.recommended_qty,
                simulated_recommended_qty=sim_item.recommended_qty,
                available_from_distributor=not is_unavail and sim_item.distributor_stock > 0,
            )
        )

    sim_plan = optimise_scenario_items(simulated_items, budget=params.budget, scenario="balanced")
    sim_total_req_cost = round(
        sum(
            i.recommended_qty * (i.cost_price or 0.0)
            for i in simulated_items
            if i.recommended_qty > 0 and i.cost_price is not None
        ),
        2,
    )

    baseline_snap = WhatIfScenarioSnapshotOut(
        critical_count=sum(1 for i in baseline_items if i.status == "critical"),
        low_stock_count=sum(1 for i in baseline_items if i.status == "low_stock"),
        total_recommended_cost=baseline_total_req_cost,
        affordable_cost=baseline_plan.total_cost,
        remaining_budget=baseline_plan.remaining_budget,
        selected_count=len(baseline_plan.selected_items),
        excluded_count=len(baseline_plan.excluded_items),
    )
    sim_snap = WhatIfScenarioSnapshotOut(
        critical_count=sum(1 for i in simulated_items if i.status == "critical"),
        low_stock_count=sum(1 for i in simulated_items if i.status == "low_stock"),
        total_recommended_cost=sim_total_req_cost,
        affordable_cost=sim_plan.total_cost,
        remaining_budget=sim_plan.remaining_budget,
        selected_count=len(sim_plan.selected_items),
        excluded_count=len(sim_plan.excluded_items),
    )

    if persist_audit:
        db.add(
            SimulationHistory(
                shop_id=shop_id,
                parameters_json=params.model_dump(),
                summary_json={
                    "baseline": baseline_snap.model_dump(),
                    "simulated": sim_snap.model_dump(),
                },
            )
        )
        db.commit()

    return WhatIfSimulationOut(
        is_simulated=True,
        disclaimer="Simulated scenario only — live inventory, invoices, and orders are unchanged.",
        parameters=params,
        baseline=baseline_snap,
        simulated=sim_snap,
        items=comparisons,
        simulated_smartcash=sim_plan,
    )
