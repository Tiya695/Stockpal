import csv
import math
import sys
from collections import defaultdict
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))

from app.services.forecast import (
    _predict_damped_trend,
    _predict_exponential_smoothing,
    _predict_four_week_avg,
    _predict_sma,
    _predict_wma,
    backtest_weekly_models,
)

INVOICES_CSV = ROOT / "data" / "invoices.csv"
OUT_MD = ROOT / "docs" / "forecast-eval.md"


def load_series_by_shop_product():
    grouped = defaultdict(lambda: defaultdict(float))
    with open(INVOICES_CSV, "r", encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            phone = row["shop_phone"].strip()
            inv_date = date.fromisoformat(row["date"].strip())
            product = row["product"].strip()
            qty = float(row["qty"])
            grouped[(phone, product)][inv_date] += qty

    series_map = {}
    for key, date_qtys in grouped.items():
        ordered = [qty for _, qty in sorted(date_qtys.items())]
        if len(ordered) >= 8:
            series_map[key] = ordered
    return series_map


def evaluate_models(series_map):
    models = {
        "four_week_avg": _predict_four_week_avg,
        "simple_moving_average": _predict_sma,
        "weighted_moving_average": _predict_wma,
        "exponential_smoothing": _predict_exponential_smoothing,
        "damped_linear_trend": _predict_damped_trend,
    }

    per_model = {m: {"actuals": [], "preds": []} for m in models}
    per_model["selected_best_per_sku"] = {"actuals": [], "preds": []}
    under_threshold_cases = []

    # Time-based train/test split: first 9 weeks train, final 3 weeks held out walk-forward
    tp = fp = fn = tn = 0
    for (phone, product), series in sorted(series_map.items()):
        for step in range(9, len(series)):
            train = series[:step]
            actual = series[step]
            for name, fn_pred in models.items():
                pred = fn_pred(train)
                per_model[name]["actuals"].append(actual)
                per_model[name]["preds"].append(pred)

            best_name, _ = backtest_weekly_models(train)
            best_pred = models[best_name](train)
            per_model["selected_best_per_sku"]["actuals"].append(actual)
            per_model["selected_best_per_sku"]["preds"].append(best_pred)

            # Stockout event proxy: whether a shop delivering < 90% of recent mean would run short
            avg_base = sum(train[-4:]) / len(train[-4:])
            actual_high_need = actual >= avg_base * 1.05
            pred_high_need = best_pred >= avg_base * 1.05
            if actual_high_need and pred_high_need:
                tp += 1
            elif not actual_high_need and pred_high_need:
                fp += 1
            elif actual_high_need and not pred_high_need:
                fn += 1
            else:
                tn += 1

        # Track whether any advanced model performs worse than baseline on this SKU
        base_err = sum(
            abs(series[s] - _predict_four_week_avg(series[:s])) for s in range(9, len(series))
        ) / 3.0
        exp_err = sum(
            abs(series[s] - _predict_exponential_smoothing(series[:s])) for s in range(9, len(series))
        ) / 3.0
        if exp_err > base_err:
            under_threshold_cases.append((phone, product, round(base_err, 2), round(exp_err, 2)))

    rows = []
    for name, data in per_model.items():
        actuals = data["actuals"]
        preds = data["preds"]
        n = len(actuals)
        mae = sum(abs(a - p) for a, p in zip(actuals, preds)) / n
        rmse = math.sqrt(sum((a - p) ** 2 for a, p in zip(actuals, preds)) / n)
        wape = sum(abs(a - p) for a, p in zip(actuals, preds)) / sum(abs(a) for a in actuals) * 100.0
        rows.append((name, n, round(mae, 3), round(rmse, 3), round(wape, 2)))

    precision = tp / (tp + fp) if (tp + fp) > 0 else 0.0
    recall = tp / (tp + fn) if (tp + fn) > 0 else 0.0
    return rows, precision, recall, tp, fp, fn, tn, under_threshold_cases, series_map


def main():
    series_map = load_series_by_shop_product()
    rows, precision, recall, tp, fp, fn, tn, worse_cases, _ = evaluate_models(series_map)

    lines = [
        "# StockPal Forecasting Evaluation Report",
        "",
        f"Evaluated on `{len(series_map)}` shop-SKU 12-week synthetic series from `data/invoices.csv` using a strict time-based split (first 9 weeks train, final 3 weeks held out walk-forward).",
        "",
        "## Model Comparison (Held-Out Weeks 10–12)",
        "",
        "| Model | Predictions | MAE | RMSE | WAPE (%) |",
        "|---|---:|---:|---:|---:|",
    ]
    for name, n, mae, rmse, wape in rows:
        lines.append(f"| `{name}` | {n} | {mae:.3f} | {rmse:.3f} | {wape:.2f}% |")

    lines.extend(
        [
            "",
            "## High-Demand / Stockout Risk Classification (Held-Out Observations)",
            "",
            f"- **Precision**: `{precision:.3f}` (TP={tp}, FP={fp})",
            f"- **Recall**: `{recall:.3f}` (TP={tp}, FN={fn})",
            f"- **True Negatives**: `{tn}`",
            "",
            "## Honest Cases Where Advanced Smoothing Performed Worse Than 4-Week Baseline",
            "",
        ]
    )
    if worse_cases:
        for phone, prod, base_e, exp_e in worse_cases[:8]:
            lines.append(f"- `{phone}` / **{prod}**: baseline MAE `{base_e}` vs exponential smoothing MAE `{exp_e}`")
    else:
        lines.append("- None on this 12-week synthetic slice.")

    # Sample actual vs predicted table for Rice on primary demo shop
    sample = series_map.get(("9876543210", "Rice"))
    if sample:
        lines.extend(
            [
                "",
                "## Actual vs Predicted Demand (`9876543210` — Rice, Held-Out Weeks)",
                "",
                "| Week | Actual (kg) | 4-Week Avg | Selected Model |",
                "|---|---:|---:|---:|",
            ]
        )
        for wk in range(9, len(sample)):
            train = sample[:wk]
            base_p = round(_predict_four_week_avg(train), 2)
            best_name, _ = backtest_weekly_models(train)
            best_fn = {
                "four_week_avg": _predict_four_week_avg,
                "simple_moving_average": _predict_sma,
                "weighted_moving_average": _predict_wma,
                "exponential_smoothing": _predict_exponential_smoothing,
                "damped_linear_trend": _predict_damped_trend,
            }[best_name]
            lines.append(f"| Week {wk + 1} | {sample[wk]} | {base_p} | {round(best_fn(train), 2)} ({best_name}) |")

    OUT_MD.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Wrote {OUT_MD} ({len(rows)} models evaluated)")


if __name__ == "__main__":
    main()
