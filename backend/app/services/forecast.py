import math
from collections import defaultdict
from datetime import date, timedelta

from sqlalchemy.orm import Session

from app.models import (
    ForecastHistory,
    InventoryTransaction,
    Invoice,
    InvoiceLine,
    Product,
    VoiceNote,
)
from app.schemas import (
    HistoryPointOut,
    HorizonForecastOut,
    ModelBacktestScoreOut,
    ProductForecastOut,
    SuggestionOut,
)
from app.services.localization import get_product_name_hi


def _format_num(value: float) -> str:
    rounded = round(value, 1)
    if rounded.is_integer():
        return str(int(rounded))
    return f"{rounded:.1f}"


def compute_suggestions_for_shop(
    db: Session,
    shop_id: int,
    as_of_date: date | None = None,
) -> list[SuggestionOut]:
    """Round 2A baseline rule preserved for backward compatibility with /suggestions."""
    today = as_of_date or date.today()
    window_start = today - timedelta(days=28)

    rows = (
        db.query(Invoice.invoice_date, InvoiceLine.product_id, InvoiceLine.qty)
        .join(InvoiceLine, InvoiceLine.invoice_id == Invoice.id)
        .filter(Invoice.shop_id == shop_id, Invoice.invoice_date <= today)
        .order_by(Invoice.invoice_date.asc())
        .all()
    )
    if not rows:
        return []

    by_product: dict[int, dict[date, float]] = defaultdict(lambda: defaultdict(float))
    for inv_date, product_id, qty in rows:
        by_product[product_id][inv_date] += float(qty)

    products = {
        p.id: p
        for p in db.query(Product).filter(Product.id.in_(list(by_product.keys()))).all()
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

    suggestions: list[SuggestionOut] = []
    for product_id, date_qtys in sorted(by_product.items()):
        product = products.get(product_id)
        if product is None:
            continue

        total_4w = sum(
            qty for inv_date, qty in date_qtys.items() if window_start <= inv_date <= today
        )
        if total_4w <= 0:
            continue

        weekly_avg = total_4w / 4.0
        daily_avg = weekly_avg / 7.0

        last_date = max(date_qtys.keys())
        last_delivery_qty = date_qtys[last_date]
        days_since = max(0, (today - last_date).days)

        is_finished = (
            product_id in finished_dates and finished_dates[product_id] >= last_date
        )
        if is_finished:
            stock_left = 0.0
        else:
            stock_left = max(0.0, last_delivery_qty - daily_avg * days_since)

        raw_suggest = weekly_avg * 1.2 - stock_left
        suggest_qty = max(0, math.ceil(raw_suggest))
        if suggest_qty <= 0:
            continue

        avg_str = _format_num(weekly_avg)
        if is_finished:
            reason = f"Marked finished; you usually order {avg_str} {product.unit} a week"
        else:
            reason = f"You usually order {avg_str} {product.unit} a week"

        suggestions.append(
            SuggestionOut(
                product_id=product.id,
                name=product.name,
                name_hi=get_product_name_hi(product.name, product.aliases),
                qty=suggest_qty,
                unit=product.unit,
                reason=reason,
            )
        )

    return suggestions


# --- Multi-Model Forecasting & Backtesting Engine ---


def _winsorize_series(values: list[float]) -> list[float]:
    if len(values) < 5:
        return list(values)
    sorted_vals = sorted(values)
    n = len(sorted_vals)
    q1 = sorted_vals[n // 4]
    q3 = sorted_vals[(3 * n) // 4]
    iqr = max(1e-6, q3 - q1)
    low = max(0.0, q1 - 2.0 * iqr)
    high = q3 + 2.0 * iqr
    return [min(high, max(low, v)) for v in values]


def _predict_four_week_avg(history: list[float]) -> float:
    if not history:
        return 0.0
    window = history[-4:]
    return sum(window) / len(window)


def _predict_sma(history: list[float], window_size: int = 3) -> float:
    if not history:
        return 0.0
    window = history[-min(len(history), window_size) :]
    return sum(window) / len(window)


def _predict_wma(history: list[float]) -> float:
    if not history:
        return 0.0
    window = history[-min(len(history), 4) :]
    weights = list(range(1, len(window) + 1))
    return sum(v * w for v, w in zip(window, weights)) / sum(weights)


def _predict_exponential_smoothing(history: list[float], alpha: float = 0.45) -> float:
    if not history:
        return 0.0
    level = history[0]
    for val in history[1:]:
        level = alpha * val + (1.0 - alpha) * level
    return max(0.0, level)


def _predict_damped_trend(history: list[float]) -> float:
    n = len(history)
    if n < 6:
        return _predict_wma(history)
    xs = list(range(n))
    mean_x = sum(xs) / n
    mean_y = sum(history) / n
    denom = sum((x - mean_x) ** 2 for x in xs)
    if denom <= 1e-9:
        return mean_y
    slope = sum((x - mean_x) * (y - mean_y) for x, y in zip(xs, history)) / denom
    intercept = mean_y - slope * mean_x
    raw_next = intercept + slope * (n - 1 + 0.65)
    return max(0.0, raw_next)


def _compute_error_metrics(actuals: list[float], preds: list[float]) -> tuple[float, float, float]:
    if not actuals:
        return 0.0, 0.0, 0.0
    n = len(actuals)
    abs_errs = [abs(a - p) for a, p in zip(actuals, preds)]
    sq_errs = [(a - p) ** 2 for a, p in zip(actuals, preds)]
    mae = sum(abs_errs) / n
    rmse = math.sqrt(sum(sq_errs) / n)
    denom = sum(abs(a) for a in actuals)
    wape = (sum(abs_errs) / denom * 100.0) if denom > 1e-9 else 0.0
    return round(mae, 3), round(rmse, 3), round(wape, 2)


def backtest_weekly_models(weekly_series: list[float]) -> tuple[str, list[ModelBacktestScoreOut]]:
    clean_series = _winsorize_series(weekly_series)

    candidates: list[tuple[str, callable]] = [
        ("four_week_avg", _predict_four_week_avg),
        ("simple_moving_average", _predict_sma),
        ("weighted_moving_average", _predict_wma),
        ("exponential_smoothing", _predict_exponential_smoothing),
    ]
    if len(clean_series) >= 6:
        candidates.append(("damped_linear_trend", _predict_damped_trend))

    scores: list[ModelBacktestScoreOut] = []
    if len(clean_series) < 4:
        for name, fn in candidates:
            pred = round(max(0.0, fn(clean_series)), 2)
            scores.append(
                ModelBacktestScoreOut(
                    model=name, mae=0.0, rmse=0.0, wape=0.0, weekly_prediction=pred
                )
            )
        default_name = "weighted_moving_average" if len(clean_series) >= 2 else "four_week_avg"
        return default_name, scores

    start_idx = 3
    for name, fn in candidates:
        actuals: list[float] = []
        preds: list[float] = []
        for idx in range(start_idx, len(clean_series)):
            train = clean_series[:idx]
            preds.append(fn(train))
            actuals.append(clean_series[idx])
        mae, rmse, wape = _compute_error_metrics(actuals, preds)
        next_pred = round(max(0.0, fn(clean_series)), 2)
        scores.append(
            ModelBacktestScoreOut(
                model=name,
                mae=mae,
                rmse=rmse,
                wape=wape,
                weekly_prediction=next_pred,
            )
        )

    best = min(scores, key=lambda s: (s.rmse, s.wape, s.mae))
    return best.model, scores


def build_weekly_buckets(
    date_qtys: dict[date, float], as_of_date: date
) -> tuple[list[tuple[date, float]], list[float]]:
    if not date_qtys:
        return [], []
    ordered_dates = sorted(date_qtys.keys())
    first_date = ordered_dates[0]
    total_weeks = max(1, ((as_of_date - first_date).days // 7) + 1)
    total_weeks = min(total_weeks, 26)

    week_totals: list[tuple[date, float]] = []
    for w_offset in range(total_weeks - 1, -1, -1):
        bucket_end = as_of_date - timedelta(days=w_offset * 7)
        bucket_start = bucket_end - timedelta(days=6)
        qty = sum(
            val for d, val in date_qtys.items() if bucket_start <= d <= bucket_end
        )
        week_totals.append((bucket_end, round(qty, 2)))

    first_nonzero = next((i for i, (_, q) in enumerate(week_totals) if q > 0), 0)
    trimmed = week_totals[first_nonzero:]
    return trimmed, [q for _, q in trimmed]


def compute_product_forecast(
    db: Session,
    shop_id: int,
    product: Product,
    as_of_date: date | None = None,
    persist_history: bool = False,
) -> ProductForecastOut:
    today = as_of_date or date.today()

    # Correction 1: Prefer actual recorded sales transactions; only use purchase invoices as fallback proxy
    sale_rows = (
        db.query(InventoryTransaction.occurred_on, InventoryTransaction.qty)
        .filter(
            InventoryTransaction.shop_id == shop_id,
            InventoryTransaction.product_id == product.id,
            InventoryTransaction.tx_type == "sale",
            InventoryTransaction.occurred_on <= today,
        )
        .order_by(InventoryTransaction.occurred_on.asc())
        .all()
    )

    invoice_rows = (
        db.query(Invoice.invoice_date, InvoiceLine.qty)
        .join(InvoiceLine, InvoiceLine.invoice_id == Invoice.id)
        .filter(
            Invoice.shop_id == shop_id,
            InvoiceLine.product_id == product.id,
            Invoice.invoice_date <= today,
        )
        .order_by(Invoice.invoice_date.asc())
        .all()
    )

    sale_dates: dict[date, float] = defaultdict(float)
    for d, q in sale_rows:
        sale_dates[d] += float(q)
    _, sale_weekly = build_weekly_buckets(sale_dates, today)
    sale_points = sum(1 for v in sale_weekly if v > 0)

    inv_dates: dict[date, float] = defaultdict(float)
    for d, q in invoice_rows:
        inv_dates[d] += float(q)

    if sale_points >= 2:
        data_source = "recorded_sales"
        buckets, weekly_values = build_weekly_buckets(sale_dates, today)
    elif inv_dates:
        data_source = "purchase_inferred"
        buckets, weekly_values = build_weekly_buckets(inv_dates, today)
    else:
        data_source = "none"
        buckets, weekly_values = [], []

    non_zero_points = sum(1 for v in weekly_values if v > 0)
    missing_info: list[str] = []

    if non_zero_points == 0:
        missing_info.append("No recorded sales or purchase invoices for this product yet")
        return ProductForecastOut(
            product_id=product.id,
            product_name=product.name,
            name_hi=get_product_name_hi(product.name, product.aliases),
            unit=product.unit,
            data_points=0,
            data_source="none",
            is_preliminary=True,
            is_estimate=True,
            confidence="unavailable",
            missing_info=missing_info,
            selected_model="four_week_avg",
            trend_pct=0.0,
            trend_direction="insufficient_data",
            weekly_forecast=0.0,
            horizons=[
                HorizonForecastOut(horizon_days=3, predicted_qty=0.0),
                HorizonForecastOut(horizon_days=7, predicted_qty=0.0),
                HorizonForecastOut(horizon_days=14, predicted_qty=0.0),
            ],
            model_comparison=[],
            historical_series=[],
            reason="Forecast unavailable: record sales in Inventory or upload purchase invoices first.",
        )

    if data_source == "purchase_inferred":
        missing_info.append(
            "Derived from purchase invoices (not direct POS sales); record sales in Inventory for higher accuracy"
        )
    # Correction 2: 3–5 weeks is explicitly preliminary, not full high-confidence forecasting
    if non_zero_points < 3:
        missing_info.append(
            f"Only {non_zero_points} week(s) of data; at least 6 weeks recommended for reliable forecasts"
        )
    elif non_zero_points < 6:
        missing_info.append(
            f"Preliminary estimate from {non_zero_points} weeks; >= 6 weeks recommended for full confidence"
        )

    zero_gaps = sum(1 for v in weekly_values if v == 0)
    if zero_gaps > 0:
        missing_info.append(f"{zero_gaps} week(s) had zero recorded activity")

    selected_model, scores = backtest_weekly_models(weekly_values)
    score_map = {s.model: s for s in scores}
    selected_score = score_map[selected_model]
    weekly_forecast = selected_score.weekly_prediction

    if len(weekly_values) >= 6:
        recent = sum(weekly_values[-3:]) / 3.0
        prior = sum(weekly_values[:-3]) / len(weekly_values[:-3])
        trend_pct = round(((recent - prior) / prior) * 100.0, 1) if prior > 1e-6 else 0.0
    elif len(weekly_values) >= 3:
        recent = weekly_values[-1]
        prior = sum(weekly_values[:-1]) / len(weekly_values[:-1])
        trend_pct = round(((recent - prior) / prior) * 100.0, 1) if prior > 1e-6 else 0.0
    else:
        trend_pct = 0.0

    if len(weekly_values) < 3:
        trend_direction = "insufficient_data"
    elif trend_pct >= 8.0:
        trend_direction = "increasing"
    elif trend_pct <= -8.0:
        trend_direction = "decreasing"
    else:
        trend_direction = "stable"

    is_preliminary = non_zero_points < 6
    is_estimate = is_preliminary or data_source == "purchase_inferred"

    if non_zero_points < 6:
        confidence = "low"
    elif data_source == "recorded_sales" and selected_score.wape <= 20.0:
        confidence = "high"
    else:
        confidence = "medium"

    daily_rate = weekly_forecast / 7.0
    horizons = [
        HorizonForecastOut(horizon_days=3, predicted_qty=round(daily_rate * 3, 2)),
        HorizonForecastOut(horizon_days=7, predicted_qty=round(daily_rate * 7, 2)),
        HorizonForecastOut(horizon_days=14, predicted_qty=round(daily_rate * 14, 2)),
    ]

    source_tag = "recorded sales" if data_source == "recorded_sales" else "purchase invoices"
    if is_preliminary:
        reason = (
            f"Preliminary estimate ({_format_num(weekly_forecast)} {product.unit}/week) from "
            f"{non_zero_points} week(s) of {source_tag}."
        )
    else:
        trend_note = (
            f"Demand {trend_direction} ({trend_pct:+.1f}%)"
            if trend_direction != "stable"
            else "Demand steady"
        )
        reason = (
            f"{trend_note} ({source_tag}); {selected_model.replace('_', ' ')} predicts "
            f"{_format_num(weekly_forecast)} {product.unit}/week "
            f"(backtest WAPE {selected_score.wape:.1f}%)."
        )

    if persist_history:
        fh = ForecastHistory(
            shop_id=shop_id,
            product_id=product.id,
            horizon_days=7,
            selected_model=selected_model,
            predicted_qty=weekly_forecast,
            mae=selected_score.mae,
            rmse=selected_score.rmse,
            wape=selected_score.wape,
            model_scores_json=[s.model_dump() for s in scores],
            data_points=non_zero_points,
        )
        db.add(fh)
        db.commit()

    return ProductForecastOut(
        product_id=product.id,
        product_name=product.name,
        name_hi=get_product_name_hi(product.name, product.aliases),
        unit=product.unit,
        data_points=non_zero_points,
        data_source=data_source,
        is_preliminary=is_preliminary,
        is_estimate=is_estimate,
        confidence=confidence,
        missing_info=missing_info,
        selected_model=selected_model,
        trend_pct=trend_pct,
        trend_direction=trend_direction,
        weekly_forecast=weekly_forecast,
        horizons=horizons,
        model_comparison=scores,
        historical_series=[HistoryPointOut(date=d, qty=q) for d, q in buckets],
        reason=reason,
    )
