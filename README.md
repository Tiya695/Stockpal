# StockPal — AI Retail Purchasing Intelligence (Round 2)

A voice-first reorder and purchasing intelligence platform for kirana shops and wholesale distributors in India.

## Architecture Overview

- **Frontend (`/frontend`)**: React 18 + Vite 6 + Tailwind CSS v4 + `vite-plugin-pwa` (installable PWA, live API mode only).
  - **1. Dashboard (`/`)**: Inventory health score, critical/low/healthy/overstocked KPIs, 3 & 7-day stockout alerts, verified inventory value, demand trend chart, inline insights & anomalies, and fresh-account onboarding checklist.
  - **2. Inventory (`/inventory`)**: Real shop stock levels, shop-verified wholesale & selling prices, daily sale/restock transaction logging, shop purchase CSV upload, and regional product addition.
  - **3. Speak (`/speak` & `/review`)**: Hindi/Hinglish/English voice + text ordering with inline **Regional Product Discovery** (`POST /products/discover`, user-confirmed catalog + alias expansion for items like `Mahua`) and `"Please check"` safety flags.
  - **4. Predict (`/predict`)**: 3/7/14-day forecasts distinguishing `recorded_sales` vs `purchase_inferred` estimates, preliminary (`3–5 wk`) & `insufficient_data` labels, walk-forward backtest model comparison (`MAE`, `RMSE`, `WAPE`), safety stock, and multilingual explanations (`en`, `hinglish`, `hi`).
  - **5. SmartCash (`/smartcash`)**: Budget-constrained purchasing (`Emergency`, `Balanced`, `Full Replenishment`) using verified unit prices only (excluding unpriced items with clear Inventory guidance), live quantity edits, and one-tap ordering.
  - **6. Orders (`/orders`)**: Shopkeeper order tracking and distributor responses.
  - **Distributor Intelligence (`/distributor` & `/distributor/upload`)**: Anonymized Collective Demand across participating shops, replenishment flags, incoming order Accept / Query & Suggest Alternatives / Delivered, and CSV invoice upload.
- **Backend (`/backend`)**: Python + FastAPI + SQLAlchemy 2 + Pydantic v2 (`seed.py` loads `/data/*.csv`; schema migration plan in `docs/migration-plan.md`).
- **Datasets & Evaluation (`/data`, `/eval`, `/docs`)**: 12-week synthetic multi-shop invoices, forecasting, voice, and Playwright desktop/mobile E2E runners.

## Local Setup & Run

### 1. Backend
```bash
cd backend
cp .env.example .env
pip install -r requirements.txt
python seed.py
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend
```bash
cd frontend
cp .env.example .env
npm install
npm run dev -- --port 5173
```

### 3. Tests & Evaluations
```bash
# Automated backend test suite (56 tests)
cd backend && python -m pytest -v

# Forecasting backtest evaluation -> docs/forecast-eval.md
python eval/run_forecast_eval.py

# Voice AI evaluation -> docs/voice-eval.md
python eval/run_voice_eval.py

# Live Playwright Desktop + Mobile E2E (requires backend + frontend running)
python eval/run_ui_e2e.py
```

## Demo Credentials (Synthetic Demo Data)

- **Demo Shopkeeper (12-week history)**: `9876543210` / `demo1234`
- **New Shop (Empty History State)**: `9876543212` / `demo1234`
- **Demo Distributor**: `9876543211` / `demo1234`

## Measured Results & Honest Disclosures

- **Backend tests**: `56 passed, 0 failed` (`pytest`).
- **Playwright Desktop & Mobile E2E**: `PLAYWRIGHT E2E PASSED` across new-shop signup onboarding, verified pricing, `Mahua` discovery & alias persistence, SmartCash, Demo Shop Predict/Orders, Demo Distributor Collective Demand, and `390x844` mobile layout (`0` console errors).
- **Forecasting backtest (`docs/forecast-eval.md`)**: `damped_linear_trend` achieved `WAPE 4.82%` vs `four_week_avg` `WAPE 8.05%` across 17 synthetic 12-week shop-SKU series; cases where baseline beat exponential smoothing are documented openly.
- **Voice AI (`docs/voice-eval.md`)**: `100.0%` product & quantity extraction and `0.0%` false acceptance across 24 scripted Hindi/Hinglish/English/adversarial cases (`77.1 ms` avg latency).
- **Honest prototype notes**: Demo accounts use synthetic seed data, WhatsApp chat UI is simulated, and hosted audio transcription falls back to browser `SpeechRecognition` + typed input when `SPEECH_API_KEY` is unset.
