# StockPal Forecasting Evaluation Report

Evaluated on `17` shop-SKU 12-week synthetic series from `data/invoices.csv` using a strict time-based split (first 9 weeks train, final 3 weeks held out walk-forward).

## Model Comparison (Held-Out Weeks 10–12)

| Model | Predictions | MAE | RMSE | WAPE (%) |
|---|---:|---:|---:|---:|
| `four_week_avg` | 51 | 0.975 | 1.249 | 8.05% |
| `simple_moving_average` | 51 | 0.850 | 1.110 | 7.01% |
| `weighted_moving_average` | 51 | 0.855 | 1.085 | 7.06% |
| `exponential_smoothing` | 51 | 0.899 | 1.142 | 7.42% |
| `damped_linear_trend` | 51 | 0.584 | 0.717 | 4.82% |
| `selected_best_per_sku` | 51 | 0.638 | 0.789 | 5.27% |

## High-Demand / Stockout Risk Classification (Held-Out Observations)

- **Precision**: `0.800` (TP=20, FP=5)
- **Recall**: `0.571` (TP=20, FN=15)
- **True Negatives**: `11`

## Honest Cases Where Advanced Smoothing Performed Worse Than 4-Week Baseline

- `9876543210` / **Spinach**: baseline MAE `0.5` vs exponential smoothing MAE `0.53`
- `9876543210` / **Sugar**: baseline MAE `0.5` vs exponential smoothing MAE `0.56`
- `9876543210` / **Toor Dal**: baseline MAE `0.67` vs exponential smoothing MAE `0.69`
- `9876543210` / **Wheat Flour**: baseline MAE `0.83` vs exponential smoothing MAE `0.89`
- `9876543213` / **Oil**: baseline MAE `0.75` vs exponential smoothing MAE `0.82`
- `9876543213` / **Sugar**: baseline MAE `0.5` vs exponential smoothing MAE `0.53`

## Actual vs Predicted Demand (`9876543210` — Rice, Held-Out Weeks)

| Week | Actual (kg) | 4-Week Avg | Selected Model |
|---|---:|---:|---:|
| Week 10 | 19.0 | 17.25 | 18.21 (damped_linear_trend) |
| Week 11 | 20.0 | 17.75 | 18.95 (damped_linear_trend) |
| Week 12 | 22.0 | 18.75 | 19.78 (damped_linear_trend) |
