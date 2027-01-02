from collections import defaultdict
from datetime import date

from sqlalchemy.orm import Session, joinedload

from app.models import CollectiveDemandSnapshot, Order, OrderLine, Product, Shop
from app.schemas import (
    CollectiveDemandItemOut,
    CollectiveDemandOut,
    CollectiveShopShareOut,
)
from app.services.forecast import compute_product_forecast
from app.services.localization import get_product_name_hi
from app.services.stock_health import compute_stock_health_for_shop


def compute_collective_demand_for_distributor(
    db: Session,
    distributor_id: int,
    as_of_date: date | None = None,
    persist_snapshot: bool = False,
) -> CollectiveDemandOut:
    today = as_of_date or date.today()

    shops = (
        db.query(Shop)
        .filter((Shop.distributor_id == distributor_id) | (Shop.distributor_id.is_(None)))
        .order_by(Shop.id.asc())
        .all()
    )

    orders = (
        db.query(Order)
        .options(joinedload(Order.lines))
        .filter(Order.distributor_id == distributor_id)
        .all()
    )
    pending_orders_count = sum(1 for o in orders if o.status == "pending")
    accepted_orders_count = sum(1 for o in orders if o.status == "accepted")

    pending_by_shop_product: dict[tuple[int, int], float] = defaultdict(float)
    for o in orders:
        if o.status == "pending":
            for line in o.lines:
                pending_by_shop_product[(o.shop_id, line.product_id)] += float(line.qty)

    products = {p.id: p for p in db.query(Product).all()}
    agg_predicted: dict[int, float] = defaultdict(float)
    agg_pending: dict[int, float] = defaultdict(float)
    agg_shops: dict[int, list[CollectiveShopShareOut]] = defaultdict(list)
    increasing_flags: dict[int, bool] = defaultdict(bool)

    for idx, shop in enumerate(shops):
        health = compute_stock_health_for_shop(db, shop.id, as_of_date=today, persist_audit=False)
        shop_label = f"Shop {chr(65 + (idx % 26))}" if idx < 26 else f"Shop #{idx + 1}"

        # Track products with recommended demand or pending orders for this shop
        shop_pids = {item.product_id for item in health.items} | {
            pid for (sid, pid) in pending_by_shop_product.keys() if sid == shop.id
        }
        health_by_pid = {item.product_id: item for item in health.items}

        for pid in shop_pids:
            h_item = health_by_pid.get(pid)
            pred_need = float(h_item.recommended_qty) if h_item else 0.0
            pend_qty = pending_by_shop_product.get((shop.id, pid), 0.0)
            if pred_need <= 0 and pend_qty <= 0:
                continue

            prod = products.get(pid)
            if prod is not None and h_item is not None:
                fc = compute_product_forecast(db, shop.id, prod, as_of_date=today)
                if fc.trend_direction == "increasing":
                    increasing_flags[pid] = True

            agg_predicted[pid] += pred_need
            agg_pending[pid] += pend_qty
            agg_shops[pid].append(
                CollectiveShopShareOut(
                    shop_label=shop_label,
                    predicted_7d_qty=round(pred_need, 1),
                    pending_qty=round(pend_qty, 1),
                )
            )

    items: list[CollectiveDemandItemOut] = []
    all_pids = sorted(set(agg_predicted.keys()) | set(agg_pending.keys()))
    for pid in all_pids:
        prod = products.get(pid)
        if prod is None:
            continue
        pred_total = round(agg_predicted[pid], 1)
        pend_total = round(agg_pending[pid], 1)
        total_req = round(max(pred_total, pend_total), 1)
        dist_stock = round(float(prod.distributor_stock or 0.0), 1)
        shortfall = round(max(0.0, total_req - dist_stock), 1)
        needs_replenish = shortfall > 0 or dist_stock < total_req * 1.2

        items.append(
            CollectiveDemandItemOut(
                product_id=pid,
                product_name=prod.name,
                name_hi=get_product_name_hi(prod.name, prod.aliases),
                unit=prod.unit,
                category=prod.category or "staple",
                participating_shops_count=len(agg_shops[pid]),
                combined_predicted_7d_qty=pred_total,
                pending_order_qty=pend_total,
                total_required_qty=total_req,
                distributor_stock=dist_stock,
                shortfall_qty=shortfall,
                needs_replenishment=needs_replenish,
                increasing_demand=increasing_flags.get(pid, False),
                shop_breakdown=agg_shops[pid],
            )
        )

        if persist_snapshot:
            db.add(
                CollectiveDemandSnapshot(
                    distributor_id=distributor_id,
                    product_id=pid,
                    participating_shops=len(agg_shops[pid]),
                    combined_predicted_qty=pred_total,
                    pending_order_qty=pend_total,
                )
            )

    if persist_snapshot and items:
        db.commit()

    items.sort(key=lambda x: (-x.shortfall_qty, -x.total_required_qty))

    return CollectiveDemandOut(
        total_shops=len(shops),
        pending_orders_count=pending_orders_count,
        accepted_orders_count=accepted_orders_count,
        products_increasing_demand=sum(1 for i in items if i.increasing_demand),
        products_needing_replenishment=sum(1 for i in items if i.needs_replenishment),
        items=items,
    )
