# StockPal — AI Retail Purchasing Intelligence (Round 2)

A voice-first reorder and purchasing intelligence platform for kirana shops and wholesale distributors in India.

## Architecture Overview

- **Frontend (`/frontend`)**: React 18 + Vite 6 + Tailwind CSS v4 + `vite-plugin-pwa` (installable PWA).
  - **Shopkeeper Command Centre (`/`)**: Inventory health score, critical/low/healthy/overstocked KPIs, 3 & 7-day stockout alerts, estimated inventory value, demand trend chart, and AI insights.
  - **Predictive Stock Intelligence (`/predict`)**: 3/7/14-day forecasts, interactive demand charts, walk-forward backtest model comparison (`MAE`, `RMSE`, `WAPE`), safety stock, and stockout probability.
  - **SmartCash (`/smartcash`)**: Budget-constrained purchasing (`Emergency`, `Balanced`, `Full Replenishment`) with live quantity editing, MOQ/distributor stock enforcement, excluded-item reasons, and one-tap ordering.
  - **AI Insights (`/insights`)**: Grounded explanations in English, Hinglish, and Hindi (`en`, `hinglish`, `hi`) with confidence and missing-data notes.
  - **What-If Simulation (`/simulate`)**: Non-mutating side-by-side shock testing (demand % change, delivery delays, budget changes, product unavailability).
  - **Voice Ordering (`/speak` & `/review`)**: Hindi/Hinglish/English voice + text ordering for 59 grains, pulses, market greens, and staples with `"Please check"` safety flags.
  - **Distributor Intelligence (`/distributor` & `/distributor/upload`)**: Anonymized Collective Demand across participating shops, replenishment flags, incoming order Accept / Query & Suggest Alternatives / Delivered, and CSV invoice upload.
- **Backend (`/backend`)**: Python + FastAPI + SQLAlchemy 2 + Pydantic v2 (`seed.py` loads `/data/*.csv`).
- **Datasets & Evaluation (`/data`, `/eval`, `/docs`)**: 12-week synthetic multi-shop invoices, forecasting & voice evaluation runners, and benchmark reports.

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
# Automated backend test suite (52 tests)
cd backend && python -m pytest -v

# Forecasting backtest evaluation -> docs/forecast-eval.md
python eval/run_forecast_eval.py

# Voice AI evaluation -> docs/voice-eval.md
python eval/run_voice_eval.py
```

## Demo Credentials (Synthetic Data)

- **Demo Shopkeeper (12-week history)**: `9876543210` / `demo1234`
- **New Shop (Empty History State)**: `9876543212` / `demo1234`
- **Demo Distributor**: `9876543211` / `demo1234`

## Measured Prototype Results & Honest Disclosures

- **Backend tests**: `52 passed` (`pytest`).
- **Forecasting backtest (`docs/forecast-eval.md`)**: `damped_linear_trend` achieved `WAPE 4.82%` vs `four_week_avg` `WAPE 8.05%` across 17 synthetic 12-week shop-SKU series; cases where baseline beat exponential smoothing are documented openly.
- **Voice AI (`docs/voice-eval.md`)**: `100.0%` product & quantity extraction and `0.0%` false acceptance across 24 scripted Hindi/Hinglish/English/adversarial cases.
- **Honest prototype notes**: All data is synthetic, WhatsApp chat UI is simulated, and hosted audio transcription falls back to browser `SpeechRecognition` + typed input when `SPEECH_API_KEY` is unset.
