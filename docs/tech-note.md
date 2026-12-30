# StockPal — One-Page Technical Note (Round 2)

**Team Mindmosiac | Bharat AI Launchpad 2027 | Track 2: Retail and Local Markets**

## 1. System Architecture
- **Frontend (`/frontend`)**: Installable PWA built with React 18, Vite 6, Tailwind CSS v4, React Router, and `vite-plugin-pwa`, streamlined into **6 shopkeeper sections** (`Dashboard`, `Inventory`, `Speak`, `Predict`, `SmartCash`, `Orders`) plus role-based Distributor pages. Connects strictly to live FastAPI REST endpoints (`VITE_USE_MOCK=false`, zero production mock fallback).
- **Backend (`/backend`)**: Python FastAPI + SQLAlchemy 2 + Pydantic v2, deploying to Render + Neon PostgreSQL (SQLite locally with additive schema migration plan in `docs/migration-plan.md`).
- **Database**: 18 tables covering auth (`users`, `reset_codes`), catalog & shop-isolated inventory (`shops`, `products`, `shop_inventories`, `inventory_transactions`), transactions (`invoices`, `invoice_lines`, `orders`, `order_lines`, `voice_notes`), and auditable intelligence (`forecast_history`, `stockout_predictions`, `recommendation_history`, `budget_optimisations`, `demand_anomalies`, `collective_demand_snapshots`, `simulation_history`).

## 2. Deterministic Algorithms, Real Data & Regional Discovery
- **Real Data & Sales vs Purchases (`forecast.py`, `stock_health.py`, `inventory.py`)**: Strictly separates recorded counter sales (`InventoryTransaction.tx_type="sale"`) from purchase invoices (`source="purchase_invoice"`). Fresh shops start empty with actionable onboarding, 3–5 weeks are marked `is_preliminary=True` / `confidence="low"`, and `< 2` weeks return `status="insufficient_data"` with `stockout_probability=null`.
- **Forecasting (`app/services/forecast.py`)**: Compares 4-week average baseline, Simple Moving Average, Weighted Moving Average, Exponential Smoothing, and Damped Linear Trend via walk-forward time splits, selecting the lowest-error model per SKU for 3/7/14-day horizons.
- **Stockout & Health (`app/services/stock_health.py`)**: Computes estimated stock left, consumption variability ($\sigma$), 95% service-level safety stock ($1.65 \cdot \sigma \cdot \sqrt{L}$), stockout date/probability, and 5 status tiers (`critical`, `low_stock`, `healthy`, `overstocked`, `insufficient_data`).
- **Regional Product Discovery (`app/services/product_discovery.py`)**: Deterministic exact -> fuzzy catalog matching followed by independent external lookups (`Wikipedia` + `OpenFoodFacts`, zero Gemini dependency). Presents candidates with sources and requires explicit shopkeeper confirmation before saving products/aliases or prices.
- **SmartCash (`app/services/smartcash.py`)**: Two-pass constrained budget allocator for `emergency`, `balanced`, and `full` scenarios; excludes items lacking verified wholesale prices, enforces MOQ and distributor availability, and guarantees `total_cost <= budget`.
- **Anomaly, Collective Demand & Explainer (`anomaly.py`, `collective.py`, `explainer.py`, `voice_parser.py`)**: Statistical Z-score spike/drop detection, anonymized cross-shop distributor demand (`Shop A`, `Shop B`), multilingual (`en`, `hinglish`, `hi`) validated explanations, and Hindi/Hinglish/English voice parsing with `"Please check"` clarification flags.

## 3. Measured Results (`pytest`, Evals & Browser E2E)
- **Automated `pytest` suite**: `56 passed, 0 failed` (auth, security, 22 SmartCash scenarios, forecasting, sales vs invoice separation, regional Mahua discovery/aliases, stockout, anomalies, collective demand, What-If, DB persistence, and E2E integration).
- **Playwright Desktop & Mobile E2E (`eval/run_ui_e2e.py`)**: Passed (`0` console/page errors) across fresh shop signup onboarding, verified price & stock saving, live `Mahua` voice -> Wikipedia discovery -> confirmation -> alias recognition, SmartCash, Demo Shop Predict/Orders, Demo Distributor Collective Demand, and `390x844` mobile layout.
- **Forecasting Backtest (`data/invoices.csv`, 17 SKU series, weeks 10–12 held out)**: `damped_linear_trend` achieved `MAE 0.584 / RMSE 0.717 / WAPE 4.82%` vs `four_week_avg` baseline `MAE 0.975 / RMSE 1.249 / WAPE 8.05%` (`selected_best_per_sku`: `MAE 0.638 / WAPE 5.27%`); stockout risk classification `Precision 0.800`, `Recall 0.571`. On flat/noisy series (e.g., Spinach, Sugar), baseline beat exponential smoothing and is reported openly.
- **Voice AI Benchmark (`eval/cases.json`, 24 cases, basic parser + validator)**: Product extraction `100.0% (34/34)`, Quantity extraction `100.0% (26/26)`, Uncertainty recall `100.0% (10/10)`, False acceptance `0.0%`, Avg latency `77.1 ms`.

## 4. Current Prototype Limits
- All invoice, shop, and pricing data is synthetic; no live distributor ERP or WhatsApp Business webhook is connected yet.
- Hosted audio transcription requires `SPEECH_API_KEY` / `LLM_API_KEY`; without keys, the frontend falls back to Chrome/Edge browser `SpeechRecognition` and typed Hinglish input.
- Real-world kirana usability interviews are tracked separately and never fabricated.
