import math
from collections import defaultdict
from datetime import date, timedelta

from sqlalchemy.orm import Session

from app.models import ForecastHistory, Invoice, InvoiceLine, Product, VoiceNote
from app.schemas import (
    HistoryPointOut,
    HorizonForecastOut,
    ModelBacktestScoreOut,
    ProductForecastOut,
    SuggestionOut,
)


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
                qty=suggest_qty,
                unit=product.unit,
                reason=reason,
            )
        )

    return suggestions


# --- Phase 1 Multi-Model Forecasting & Backtesting Engine ---


def _winsorize_series(values: list[float]) -> list[float]:
    """Cap extreme isolated spikes using IQR bounds while keeping >= 5 observations."""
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
    # Damped one-step projection to prevent unrealistic runaway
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
    """
    Walk-forward time-split evaluation across deterministic models.
    Starts evaluating once >= 3 prior weekly points are available.
    """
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
        # Fallback order when insufficient history for walk-forward error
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
    """Group sparse invoice dates into ordered chronological weekly totals."""
    if not date_qtys:
        return [], []
    ordered_dates = sorted(date_qtys.keys())
    first_date = ordered_dates[0]
    total_weeks = max(1, ((as_of_date - first_date).days // 7) + 1)
    total_weeks = min(total_weeks, 26)

    week_totals: list[tuple[date, float]] = []
    # Align buckets ending on as_of_date
    for w_offset in range(total_weeks - 1, -1, -1):
        bucket_end = as_of_date - timedelta(days=w_offset * 7)
        bucket_start = bucket_end - timedelta(days=6)
        qty = sum(
            val for d, val in date_qtys.items() if bucket_start <= d <= bucket_end
        )
        week_totals.append((bucket_end, round(qty, 2)))

    # Keep non-empty span from first active week so leading zero-padding doesn't distort averages
    first_nonzero = next((i for i, (_, q) in enumerate(week_totals) if q > 0), 0)
    trimmed = week_totals[first_nonzero:]
    # Preserve genuine zero-demand gaps after first purchase, but cap long silent runs
    return trimmed, [q for _, q in trimmed]


def compute_product_forecast(
    db: Session,
    shop_id: int,
    product: Product,
    as_of_date: date | None = None,
    persist_history: bool = False,
) -> ProductForecastOut:
    today = as_of_date or date.today()
    rows = (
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

    date_qtys: dict[date, float] = defaultdict(float)
    for inv_date, qty in rows:
        date_qtys[inv_date] += float(qty)

    buckets, weekly_values = build_weekly_buckets(date_qtys, today)
    non_zero_points = sum(1 for v in weekly_values if v > 0)
    missing_info: list[str] = []

    if non_zero_points == 0:
        missing_info.append("No historical invoice records for this product")
        return ProductForecastOut(
            product_id=product.id,
            product_name=product.name,
            unit=product.unit,
            data_points=0,
            is_estimate=True,
            confidence="low",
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
            reason="No invoice history available yet for this product.",
        )

    if non_zero_points < 4:
        missing_info.append(
            f"Only {non_zero_points} week(s) of invoice history; at least 4 weeks recommended"
        )
    zero_gaps = sum(1 for v in weekly_values if v == 0)
    if zero_gaps > 0:
        missing_info.append(f"{zero_gaps} week(s) had zero recorded invoices")

    selected_model, scores = backtest_weekly_models(weekly_values)
    score_map = {s.model: s for s in scores}
    selected_score = score_map[selected_model]
    weekly_forecast = selected_score.weekly_prediction

    # Compute real demand trend: recent 2-3 weeks vs earlier baseline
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

    is_estimate = non_zero_points < 4
    if non_zero_points >= 8 and selected_score.wape <= 20.0:
        confidence = "high"
    elif non_zero_points >= 4:
        confidence = "medium"
    else:
        confidence = "low"

    daily_rate = weekly_forecast / 7.0
    horizons = [
        HorizonForecastOut(horizon_days=3, predicted_qty=round(daily_rate * 3, 2)),
        HorizonForecastOut(horizon_days=7, predicted_qty=round(daily_rate * 7, 2)),
        HorizonForecastOut(horizon_days=14, predicted_qty=round(daily_rate * 14, 2)),
    ]

    if is_estimate:
        reason = (
            f"Estimated { _format_num(weekly_forecast) } {product.unit}/week from "
            f"{non_zero_points} recorded delivery week(s) using {selected_model.replace('_', ' ')}."
        )
    else:
        trend_note = (
            f"Demand {trend_direction} ({trend_pct:+.1f}%)"
            if trend_direction != "stable"
            else "Demand steady"
        )
        reason = (
            f"{trend_note}; {selected_model.replace('_', ' ')} predicts "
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
        unit=product.unit,
        data_points=non_zero_points,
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
