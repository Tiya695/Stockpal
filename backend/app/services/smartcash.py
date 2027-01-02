import math
from datetime import date

from sqlalchemy.orm import Session

from app.models import BudgetOptimisation
from app.schemas import (
    SmartCashExcludedOut,
    SmartCashItemOut,
    SmartCashOptimiseOut,
    SmartCashScenarioOut,
    StockHealthItemOut,
)
from app.services.localization import get_product_name_hi
from app.services.stock_health import compute_stock_health_for_shop

SCENARIO_LABELS = {
    "emergency": "Emergency Purchase (Critical Items Only)",
    "balanced": "Balanced Purchase (Critical + High-Demand)",
    "full": "Full Replenishment (All Recommended)",
}


def _priority_score(item: StockHealthItemOut) -> float:
    urgency = (
        4.0
        if item.status == "critical"
        else 2.2
        if item.status == "low_stock"
        else 1.0
    )
    urgency += (item.stockout_probability or 0.0) * 3.0
    if item.days_until_stockout is not None:
        urgency += max(0.0, 10.0 - item.days_until_stockout) * 0.35

    margin_ratio = (
        (item.selling_price - item.cost_price) / item.cost_price
        if item.cost_price and item.selling_price and item.cost_price > 0 and item.selling_price > item.cost_price
        else 0.0
    )
    demand_factor = min(3.0, item.avg_daily_consumption * 0.25)
    return round(urgency + demand_factor + margin_ratio * 2.0, 4)


def _filter_candidates_for_scenario(
    items: list[StockHealthItemOut], scenario: str
) -> list[StockHealthItemOut]:
    actionable = [i for i in items if i.recommended_qty > 0]
    if scenario == "emergency":
        return [
            i
            for i in actionable
            if i.status == "critical"
            or (i.days_until_stockout is not None and i.days_until_stockout <= 3.0)
            or (i.stockout_probability is not None and i.stockout_probability >= 0.70)
        ]
    if scenario == "balanced":
        return [
            i
            for i in actionable
            if i.status in {"critical", "low_stock"} or i.avg_daily_consumption >= 1.5
        ]
    return actionable


def optimise_scenario_items(
    items: list[StockHealthItemOut],
    budget: float,
    scenario: str,
) -> SmartCashScenarioOut:
    """
    Deterministic budget-constrained optimisation using verified real prices only.
    Never invents missing prices and strictly enforces total_cost <= budget.
    """
    budget = round(float(budget), 2)
    candidates = _filter_candidates_for_scenario(items, scenario)

    ranked = sorted(
        candidates,
        key=lambda x: (-_priority_score(x), x.product_id),
    )

    selected_map: dict[int, dict] = {}
    excluded: list[SmartCashExcludedOut] = []
    spent = 0.0

    for item in ranked:
        if item.cost_price is None or item.cost_price <= 0 or item.price_source == "missing":
            excluded.append(
                SmartCashExcludedOut(
                    product_id=item.product_id,
                    name=item.name,
                    name_hi=item.name_hi or get_product_name_hi(item.name),
                    unit=item.unit,
                    needed_qty=float(item.recommended_qty),
                    min_cost_required=None,
                    reason="Price missing — enter unit cost in Inventory to include in SmartCash",
                )
            )
            continue

        unit_cost = round(float(item.cost_price), 2)
        selling_price = (
            round(float(item.selling_price), 2)
            if item.selling_price is not None and item.selling_price > 0
            else None
        )
        dist_avail = max(0.0, float(item.distributor_stock))
        needed_qty = float(item.recommended_qty)
        moq = max(1.0, float(item.moq))

        if dist_avail < 1.0:
            excluded.append(
                SmartCashExcludedOut(
                    product_id=item.product_id,
                    name=item.name,
                    name_hi=item.name_hi or get_product_name_hi(item.name),
                    unit=item.unit,
                    needed_qty=needed_qty,
                    min_cost_required=round(moq * unit_cost, 2),
                    reason="Unavailable at distributor (0 stock)",
                )
            )
            continue

        target_qty = min(needed_qty, dist_avail)
        min_qty = min(target_qty, moq)
        if dist_avail < moq:
            min_qty = math.floor(dist_avail)
        if min_qty <= 0:
            excluded.append(
                SmartCashExcludedOut(
                    product_id=item.product_id,
                    name=item.name,
                    name_hi=item.name_hi or get_product_name_hi(item.name),
                    unit=item.unit,
                    needed_qty=needed_qty,
                    min_cost_required=round(moq * unit_cost, 2),
                    reason="Distributor stock below minimum order quantity",
                )
            )
            continue

        min_cost = round(min_qty * unit_cost, 2)
        if round(spent + min_cost, 2) <= budget:
            spent = round(spent + min_cost, 2)
            selected_map[item.product_id] = {
                "item": item,
                "qty": float(min_qty),
                "target_qty": float(target_qty),
                "unit_cost": unit_cost,
                "selling_price": selling_price,
                "score": _priority_score(item),
            }
        else:
            excluded.append(
                SmartCashExcludedOut(
                    product_id=item.product_id,
                    name=item.name,
                    name_hi=item.name_hi or get_product_name_hi(item.name),
                    unit=item.unit,
                    needed_qty=target_qty,
                    min_cost_required=min_cost,
                    reason=(
                        f"Exceeds remaining budget (needs ₹{min_cost:.0f} for MOQ "
                        f"{min_qty:g} {item.unit}, ₹{max(0.0, budget - spent):.0f} left)"
                    ),
                )
            )

    while True:
        remaining = round(budget - spent, 2)
        best_pid = None
        best_gain = -1.0

        for pid, entry in selected_map.items():
            if entry["qty"] + 1.0 > entry["target_qty"]:
                continue
            unit_cost = entry["unit_cost"]
            if unit_cost > remaining:
                continue
            sp = entry["selling_price"]
            profit_per_rupee = (
                max(0.0, sp - unit_cost) / unit_cost if sp is not None else 0.0
            )
            gain = entry["score"] / max(1.0, unit_cost * 0.05) + profit_per_rupee
            if gain > best_gain:
                best_gain = gain
                best_pid = pid

        if best_pid is None:
            break

        entry = selected_map[best_pid]
        entry["qty"] += 1.0
        spent = round(spent + entry["unit_cost"], 2)

    selected_items: list[SmartCashItemOut] = []
    total_profit = 0.0
    any_profit_known = False
    ordered_entries = sorted(selected_map.values(), key=lambda e: (-e["score"], e["item"].product_id))

    for display_rank, entry in enumerate(ordered_entries, start=1):
        item = entry["item"]
        qty = float(entry["qty"])
        line_cost = round(qty * entry["unit_cost"], 2)
        sp = entry["selling_price"]
        if sp is not None:
            est_profit: float | None = round(qty * max(0.0, sp - entry["unit_cost"]), 2)
            total_profit = round(total_profit + est_profit, 2)
            any_profit_known = True
        else:
            est_profit = None

        cap_note = ""
        if qty < item.recommended_qty:
            if item.distributor_stock < item.recommended_qty:
                cap_note = f" (capped by distributor stock {item.distributor_stock:g} {item.unit})"
            else:
                cap_note = f" (trimmed from {item.recommended_qty} {item.unit} to fit budget)"

        risk_txt = (
            f"{int(round(item.stockout_probability * 100))}% stockout risk"
            if item.stockout_probability is not None
            else "needs restock"
        )
        profit_txt = f", est. profit ₹{est_profit:.0f}" if est_profit is not None else ""
        reason = (
            f"Priority #{display_rank}: {item.status.replace('_', ' ')} "
            f"({risk_txt}){profit_txt}{cap_note}."
        )
        selected_items.append(
            SmartCashItemOut(
                product_id=item.product_id,
                name=item.name,
                name_hi=item.name_hi or get_product_name_hi(item.name),
                unit=item.unit,
                qty=qty,
                recommended_qty=float(item.recommended_qty),
                unit_cost=entry["unit_cost"],
                selling_price=sp,
                price_source=item.price_source if item.price_source != "missing" else "user_entered",
                line_cost=line_cost,
                estimated_profit=est_profit,
                urgency_score=entry["score"],
                status=item.status,
                priority_rank=display_rank,
                reason=reason,
            )
        )

    remaining_budget = round(max(0.0, budget - spent), 2)
    return SmartCashScenarioOut(
        scenario=scenario,
        label=SCENARIO_LABELS[scenario],
        budget=budget,
        total_cost=round(spent, 2),
        remaining_budget=remaining_budget,
        total_estimated_profit=total_profit if any_profit_known else None,
        selected_items=selected_items,
        excluded_items=excluded,
    )


def run_smartcash_optimisation(
    db: Session,
    shop_id: int,
    budget: float,
    scenario: str = "balanced",
    include_all_scenarios: bool = True,
    as_of_date: date | None = None,
    persist_audit: bool = True,
) -> SmartCashOptimiseOut:
    health = compute_stock_health_for_shop(db, shop_id, as_of_date=as_of_date, persist_audit=False)

    scenarios_to_build = ["emergency", "balanced", "full"] if include_all_scenarios else [scenario]
    built: dict[str, SmartCashScenarioOut] = {
        sc: optimise_scenario_items(health.items, budget=budget, scenario=sc)
        for sc in scenarios_to_build
    }
    active = built[scenario]

    if persist_audit:
        db.add(
            BudgetOptimisation(
                shop_id=shop_id,
                budget=active.budget,
                scenario=active.scenario,
                total_cost=active.total_cost,
                remaining_budget=active.remaining_budget,
                plan_json=[i.model_dump() for i in active.selected_items],
                excluded_json=[e.model_dump() for e in active.excluded_items],
            )
        )
        db.commit()

    return SmartCashOptimiseOut(
        budget=round(float(budget), 2),
        active_scenario=active,
        scenarios=built,
    )
