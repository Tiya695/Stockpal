# StockPal — One-Page Technical Note (Round 2)

**Team Mindmosiac | Bharat AI Launchpad 2027 | Track 2: Retail and Local Markets**

## 1. System Architecture
- **Frontend (`/frontend`)**: Installable PWA built with React 18, Vite 6, Tailwind CSS v4, React Router, and `vite-plugin-pwa`. Connects directly to FastAPI REST endpoints (with optional mock flag `VITE_USE_MOCK`).
- **Backend (`/backend`)**: Python FastAPI + SQLAlchemy 2 + Pydantic v2, deploying to Render + Neon PostgreSQL (SQLite locally).
- **Database**: 17 tables covering auth (`users`, `reset_codes`), catalog & stock (`shops`, `products`, `shop_inventories`), transactions (`invoices`, `invoice_lines`, `orders`, `order_lines`, `voice_notes`), and auditable intelligence (`forecast_history`, `stockout_predictions`, `recommendation_history`, `budget_optimisations`, `demand_anomalies`, `collective_demand_snapshots`, `simulation_history`).

## 2. Deterministic Algorithms vs LLM Usage
- **Forecasting (`app/services/forecast.py`)**: Compares 4-week average baseline, Simple Moving Average, Weighted Moving Average, Exponential Smoothing, and Damped Linear Trend via walk-forward time splits, selecting the lowest-error model per SKU for 3/7/14-day horizons.
- **Stockout & Health (`app/services/stock_health.py`)**: Computes estimated stock left, consumption variability ($\sigma$), 95% service-level safety stock ($1.65 \cdot \sigma \cdot \sqrt{L}$), stockout date/probability, and 4 status tiers (`critical`, `low_stock`, `healthy`, `overstocked`).
- **SmartCash (`app/services/smartcash.py`)**: Two-pass constrained budget allocator for `emergency`, `balanced`, and `full` scenarios; enforces MOQ, distributor availability, and `total_cost <= budget`.
- **Anomaly & What-If (`anomaly.py`, `simulation.py`)**: Statistical Z-score (`|z| >= 1.75`) spike/drop detection and non-mutating shock simulation.
- **Collective Demand (`collective.py`)**: Aggregates 7-day predicted + pending demand across participating shops for distributors while anonymizing shop labels (`Shop A`, `Shop B`, ...).
- **LLM Role (`ai_client.py`, `explainer.py`, `voice_parser.py`)**: Speech-to-text (Sarvam/Gemini + browser fallback) and JSON item extraction / multilingual (`en`, `hinglish`, `hi`) explanation only. Every number and product ID is validated in Python; ungrounded outputs trigger deterministic fallback.

## 3. Measured Prototype Results (Synthetic Data)
- **Automated `pytest` suite**: `52 passed, 0 failed` (auth, security, 22 SmartCash scenarios, forecasting, stockout, anomalies, collective demand, What-If, and E2E integration).
- **Forecasting Backtest (`data/invoices.csv`, 17 SKU series, weeks 10–12 held out)**: `damped_linear_trend` achieved `MAE 0.584 / RMSE 0.717 / WAPE 4.82%` vs `four_week_avg` baseline `MAE 0.975 / RMSE 1.249 / WAPE 8.05%` (`selected_best_per_sku`: `MAE 0.638 / WAPE 5.27%`); stockout risk classification `Precision 0.800`, `Recall 0.571`. On flat/noisy series (e.g., Spinach, Sugar), baseline beat exponential smoothing and is reported openly.
- **Voice AI Benchmark (`eval/cases.json`, 24 cases, basic parser + validator)**: Product extraction `100.0% (34/34)`, Quantity extraction `100.0% (26/26)`, Uncertainty recall `100.0% (10/10)`, False acceptance `0.0%`, Avg latency `29.7 ms`.

## 4. Current Prototype Limits
- All invoice, shop, and pricing data is synthetic; no live distributor ERP or WhatsApp Business webhook is connected yet.
- Hosted audio transcription requires `SPEECH_API_KEY` / `LLM_API_KEY`; without keys, the frontend falls back to Chrome/Edge browser `SpeechRecognition` and typed Hinglish input.
- Real-world kirana usability interviews are tracked separately and never fabricated.
