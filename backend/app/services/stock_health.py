import math
from collections import defaultdict
from datetime import date, timedelta

from sqlalchemy.orm import Session

from app.models import (
    InventoryTransaction,
    Invoice,
    InvoiceLine,
    Order,
    Product,
    RecommendationHistory,
    ShopInventory,
    StockoutPrediction,
    VoiceNote,
)
from app.schemas import (
    StockHealthItemOut,
    StockHealthResponseOut,
    StockHealthSummaryOut,
)
from app.services.forecast import build_weekly_buckets, compute_product_forecast
from app.services.localization import get_product_name_hi
from app.services.product_discovery import accessible_products_filter


def _normal_cdf(z: float) -> float:
    return 0.5 * (1.0 + math.erf(z / math.sqrt(2.0)))


def _round_to_moq(qty: float, moq: float) -> int:
    if qty <= 0:
        return 0
    step = max(1.0, moq)
    raw = math.ceil(qty)
    if raw < step:
        return int(math.ceil(step))
    return int(raw)


def _resolve_item_prices(inv: ShopInventory | None, prod: Product) -> tuple[float | None, float | None, str]:
    if inv and inv.custom_cost_price is not None:
        return (
            float(inv.custom_cost_price),
            float(inv.custom_selling_price) if inv.custom_selling_price is not None else None,
            "user_entered",
        )
    if prod.is_verified_price and prod.cost_price is not None:
        return (
            float(prod.cost_price),
            float(prod.selling_price) if prod.selling_price is not None else None,
            "catalog_verified",
        )
    return None, None, "missing"


def compute_stock_health_for_shop(
    db: Session,
    shop_id: int,
    as_of_date: date | None = None,
    persist_audit: bool = False,
) -> StockHealthResponseOut:
    today = as_of_date or date.today()

    all_products = (
        db.query(Product)
        .filter(accessible_products_filter(db, shop_id))
        .order_by(Product.id.asc())
        .all()
    )
    total_products = len(all_products)
    products_by_id = {p.id: p for p in all_products}

    rows = (
        db.query(Invoice.invoice_date, InvoiceLine.product_id, InvoiceLine.qty)
        .join(InvoiceLine, InvoiceLine.invoice_id == Invoice.id)
        .filter(Invoice.shop_id == shop_id, Invoice.invoice_date <= today)
        .order_by(Invoice.invoice_date.asc())
        .all()
    )
    by_product_dates: dict[int, dict[date, float]] = defaultdict(lambda: defaultdict(float))
    for inv_date, pid, qty in rows:
        by_product_dates[pid][inv_date] += float(qty)

    sale_rows = (
        db.query(InventoryTransaction.occurred_on, InventoryTransaction.product_id, InventoryTransaction.qty)
        .filter(
            InventoryTransaction.shop_id == shop_id,
            InventoryTransaction.tx_type == "sale",
            InventoryTransaction.occurred_on <= today,
        )
        .order_by(InventoryTransaction.occurred_on.asc())
        .all()
    )
    by_product_sales: dict[int, dict[date, float]] = defaultdict(lambda: defaultdict(float))
    for s_date, pid, qty in sale_rows:
        by_product_sales[pid][s_date] += float(qty)

    explicit_inv = {
        inv.product_id: inv
        for inv in db.query(ShopInventory).filter(ShopInventory.shop_id == shop_id).all()
    }

    voice_notes = (
        db.query(VoiceNote)
        .filter(VoiceNote.shop_id == shop_id)
        .order_by(VoiceNote.created_at.desc())
        .all()
    )
    finished_dates: dict[int, date] = {}
    for vn in voice_notes:
        vn_date = vn.created_at.date()
        if vn_date > today:
            continue
        for item in vn.items_json or []:
            if item.get("action") == "finished" and item.get("product_id"):
                pid = int(item["product_id"])
                if pid not in finished_dates or vn_date > finished_dates[pid]:
                    finished_dates[pid] = vn_date

    pending_orders_count = (
        db.query(Order).filter(Order.shop_id == shop_id, Order.status == "pending").count()
    )
    expected_deliveries_count = (
        db.query(Order).filter(Order.shop_id == shop_id, Order.status == "accepted").count()
    )

    tracked_ids = sorted(
        set(by_product_dates.keys()) | set(explicit_inv.keys()) | set(by_product_sales.keys())
    )
    items: list[StockHealthItemOut] = []

    critical_count = 0
    low_stock_count = 0
    healthy_count = 0
    overstocked_count = 0
    insufficient_data_count = 0
    stockout_within_3d = 0
    stockout_within_7d = 0
    estimated_inventory_value = 0.0
    priced_items_seen = 0
    unpriced_products_count = 0

    for pid in tracked_ids:
        product = products_by_id.get(pid)
        if product is None:
            continue

        inv_row = explicit_inv.get(pid)
        cost_price, selling_price, price_source = _resolve_item_prices(inv_row, product)
        if cost_price is None:
            unpriced_products_count += 1

        moq = float(inv_row.moq if inv_row else product.moq or 1.0)
        lead_time = max(1, int(inv_row.lead_time_days if inv_row else product.lead_time_days or 2))

        forecast = compute_product_forecast(
            db, shop_id, product, as_of_date=today, persist_history=False
        )
        date_qtys = by_product_dates.get(pid, {})
        sales_dates = by_product_sales.get(pid, {})
        active_dates = sales_dates if forecast.data_source == "recorded_sales" else date_qtys
        _, weekly_values = build_weekly_buckets(active_dates, today)
        non_zero_weeks = [v for v in weekly_values if v > 0]

        last_inv_date = max(date_qtys.keys()) if date_qtys else None
        is_finished = bool(
            last_inv_date is not None
            and pid in finished_dates
            and finished_dates[pid] >= last_inv_date
        )

        # Insufficient history: only opening stock (0 or 1 week of sales/invoices) -> do NOT invent forecast/probability
        if forecast.data_points < 2:
            insufficient_data_count += 1
            current_stock = (
                round(max(0.0, float(inv_row.current_stock)), 2)
                if inv_row is not None
                else round(sum(date_qtys.values()), 2)
            )
            if is_finished:
                current_stock = 0.0
            if cost_price is not None:
                estimated_inventory_value += current_stock * cost_price
                priced_items_seen += 1

            data_src = "opening_stock_only" if inv_row is not None else "none"
            reorder_pt = inv_row.reorder_point if inv_row else None
            if is_finished or (reorder_pt is not None and current_stock <= reorder_pt):
                status = "low_stock"
                risk_level = "medium"
                low_stock_count += 1
                insufficient_data_count -= 1
                rec_qty = _round_to_moq(max(moq, (reorder_pt or moq) * 2 - current_stock), moq)
                reason = (
                    "Marked finished in voice note; no historical demand series yet."
                    if is_finished
                    else f"Stock ({current_stock:g} {product.unit}) is at/below your reorder point ({reorder_pt:g} {product.unit})."
                )
            else:
                status = "insufficient_data"
                risk_level = "insufficient_data"
                rec_qty = 0
                reason = (
                    "Opening stock recorded, but at least 2 weeks of sales or purchase history "
                    "are needed before calculating consumption rate or stockout probability."
                )

            items.append(
                StockHealthItemOut(
                    product_id=product.id,
                    name=product.name,
                    name_hi=get_product_name_hi(product.name, product.aliases),
                    unit=product.unit,
                    category=product.category or "staple",
                    cost_price=cost_price,
                    selling_price=selling_price,
                    price_source=price_source,
                    moq=moq,
                    distributor_stock=float(product.distributor_stock or 500.0),
                    lead_time_days=lead_time,
                    current_stock=current_stock,
                    avg_daily_consumption=0.0,
                    demand_std=0.0,
                    predicted_demand_3d=0.0,
                    predicted_demand_7d=0.0,
                    predicted_demand_14d=0.0,
                    safety_stock=0.0,
                    days_until_stockout=None,
                    estimated_stockout_date=None,
                    stockout_probability=None,
                    risk_level=risk_level,
                    status=status,
                    recommended_qty=rec_qty,
                    confidence="unavailable",
                    data_source=data_src,
                    is_preliminary=True,
                    is_estimate=True,
                    reason=reason,
                    missing_info=forecast.missing_info,
                )
            )
            continue

        daily_consumption = round(forecast.weekly_forecast / 7.0, 3)
        if len(non_zero_weeks) >= 2:
            mean_w = sum(non_zero_weeks) / len(non_zero_weeks)
            var_w = sum((w - mean_w) ** 2 for w in non_zero_weeks) / len(non_zero_weeks)
            weekly_std = math.sqrt(var_w)
            daily_std = round(weekly_std / math.sqrt(7.0), 3)
        else:
            daily_std = round(daily_consumption * 0.25, 3)

        safety_stock = round(1.65 * daily_std * math.sqrt(lead_time), 2)

        if inv_row is not None:
            estimated_stock = max(0.0, float(inv_row.current_stock))
        elif is_finished:
            estimated_stock = 0.0
        elif last_inv_date is not None:
            last_qty = date_qtys[last_inv_date]
            days_since = max(0, (today - last_inv_date).days)
            estimated_stock = round(max(0.0, last_qty - daily_consumption * days_since), 2)
        else:
            estimated_stock = 0.0

        if cost_price is not None:
            estimated_inventory_value += estimated_stock * cost_price
            priced_items_seen += 1

        if daily_consumption > 1e-6:
            days_until_stockout = round(estimated_stock / daily_consumption, 1)
            stockout_date = today + timedelta(days=int(math.floor(days_until_stockout)))
            horizon_mean = daily_consumption * (lead_time + 1)
            horizon_std = max(0.25, daily_std * math.sqrt(lead_time + 1))
            z_score = (horizon_mean - estimated_stock) / horizon_std
            stockout_prob = round(min(0.99, max(0.01, _normal_cdf(z_score))), 3)
        else:
            days_until_stockout = None
            stockout_date = None
            stockout_prob = 0.05 if estimated_stock > 0 else 0.5

        if days_until_stockout is not None and days_until_stockout <= 3.0:
            stockout_within_3d += 1
        if days_until_stockout is not None and days_until_stockout <= 7.0:
            stockout_within_7d += 1

        if (
            estimated_stock <= 0.0
            or (days_until_stockout is not None and days_until_stockout <= lead_time)
            or (stockout_prob is not None and stockout_prob >= 0.70)
        ):
            status = "critical"
            risk_level = "critical"
            critical_count += 1
        elif (
            (days_until_stockout is not None and days_until_stockout <= 7.0)
            or estimated_stock <= (safety_stock + daily_consumption * lead_time)
            or (stockout_prob is not None and stockout_prob >= 0.40)
        ):
            status = "low_stock"
            risk_level = "high" if (stockout_prob or 0) >= 0.5 else "medium"
            low_stock_count += 1
        elif days_until_stockout is not None and days_until_stockout > 28.0:
            status = "overstocked"
            risk_level = "low"
            overstocked_count += 1
        else:
            status = "healthy"
            risk_level = "low"
            healthy_count += 1

        pred_3d = round(daily_consumption * 3.0, 2)
        pred_7d = round(daily_consumption * 7.0, 2)
        pred_14d = round(daily_consumption * 14.0, 2)

        if status == "overstocked" or daily_consumption <= 1e-6:
            recommended_qty = 0
        else:
            target_level = pred_7d + safety_stock
            gap = max(0.0, target_level - estimated_stock)
            recommended_qty = _round_to_moq(gap, moq) if gap > 0.25 else 0

        if is_finished:
            reason = (
                f"Marked finished in voice note; predicted 7-day demand is "
                f"{pred_7d:.1f} {product.unit}."
            )
        elif days_until_stockout is not None:
            reason = (
                f"Est. {estimated_stock:.1f} {product.unit} left (~{days_until_stockout:.1f} days "
                f"at {daily_consumption:.1f} {product.unit}/day); {forecast.reason}"
            )
        else:
            reason = forecast.reason

        items.append(
            StockHealthItemOut(
                product_id=product.id,
                name=product.name,
                name_hi=get_product_name_hi(product.name, product.aliases),
                unit=product.unit,
                category=product.category or "staple",
                cost_price=cost_price,
                selling_price=selling_price,
                price_source=price_source,
                moq=moq,
                distributor_stock=float(product.distributor_stock or 500.0),
                lead_time_days=lead_time,
                current_stock=estimated_stock,
                avg_daily_consumption=daily_consumption,
                demand_std=daily_std,
                predicted_demand_3d=pred_3d,
                predicted_demand_7d=pred_7d,
                predicted_demand_14d=pred_14d,
                safety_stock=safety_stock,
                days_until_stockout=days_until_stockout,
                estimated_stockout_date=stockout_date,
                stockout_probability=stockout_prob,
                risk_level=risk_level,
                status=status,
                recommended_qty=recommended_qty,
                confidence=forecast.confidence,
                data_source=forecast.data_source,
                is_preliminary=forecast.is_preliminary,
                is_estimate=forecast.is_estimate,
                reason=reason,
                missing_info=forecast.missing_info,
            )
        )

        if persist_audit:
            db.add(
                StockoutPrediction(
                    shop_id=shop_id,
                    product_id=product.id,
                    estimated_stock=estimated_stock,
                    daily_consumption=daily_consumption,
                    demand_std=daily_std,
                    lead_time_days=lead_time,
                    safety_stock=safety_stock,
                    days_until_stockout=days_until_stockout,
                    estimated_stockout_date=stockout_date,
                    stockout_probability=stockout_prob or 0.0,
                    risk_level=risk_level,
                    is_estimate=forecast.is_estimate,
                )
            )
            if recommended_qty > 0:
                db.add(
                    RecommendationHistory(
                        shop_id=shop_id,
                        product_id=product.id,
                        recommended_qty=float(recommended_qty),
                        confidence=forecast.confidence,
                        reason=reason,
                        inputs_json={
                            "estimated_stock": estimated_stock,
                            "daily_consumption": daily_consumption,
                            "safety_stock": safety_stock,
                            "selected_model": forecast.selected_model,
                            "data_source": forecast.data_source,
                        },
                    )
                )

    if persist_audit and items:
        db.commit()

    rank_order = {"critical": 0, "low_stock": 1, "healthy": 2, "overstocked": 3, "insufficient_data": 4}
    items.sort(
        key=lambda x: (
            rank_order[x.status],
            -(x.stockout_probability or 0.0),
            x.days_until_stockout if x.days_until_stockout is not None else 999.0,
        )
    )

    tracked_count = len(items)
    scored_count = critical_count + low_stock_count + healthy_count + overstocked_count
    if scored_count == 0:
        health_score = None
    else:
        penalty = (critical_count * 25 + low_stock_count * 10 + overstocked_count * 5) / scored_count
        health_score = max(0, min(100, int(round(100 - penalty * 2.0))))

    summary = StockHealthSummaryOut(
        total_products=total_products,
        tracked_products=tracked_count,
        critical_count=critical_count,
        low_stock_count=low_stock_count,
        healthy_count=healthy_count,
        overstocked_count=overstocked_count,
        insufficient_data_count=insufficient_data_count,
        stockout_within_3d=stockout_within_3d,
        stockout_within_7d=stockout_within_7d,
        pending_orders_count=pending_orders_count,
        expected_deliveries_count=expected_deliveries_count,
        estimated_inventory_value=round(estimated_inventory_value, 2) if priced_items_seen > 0 else None,
        unpriced_products_count=unpriced_products_count,
        health_score=health_score,
    )
    return StockHealthResponseOut(summary=summary, items=items)
