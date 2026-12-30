# StockPal

A voice-first reorder assistant for kirana shops in India.

## How it works

1. Shopkeeper logs in on the installable web app (PWA).
2. Sees suggested reorder items with plain-language reasons based on past invoices.
3. Speaks (Hindi, English, or Hinglish) or types changes to the order.
4. Reviews flagged items ("please check") and confirms the order.
5. Distributor receives the order and marks it Accepted, Query, or Delivered.

## Tech Stack

- **Frontend (`/frontend`)**: React + Vite + Tailwind + `vite-plugin-pwa` (Vercel)
- **Backend (`/backend`)**: Python 3.11 + FastAPI + SQLAlchemy + Pydantic (Render)
- **Database**: PostgreSQL (Neon)
- **Speech to text**: Sarvam AI (with Gemini audio alternative) behind one client
- **Order understanding**: Gemini Flash-class model with JSON output + deterministic basic fallback

## Repo Layout

- `/frontend` — PWA screens and UI (Shreya)
- `/backend` — FastAPI API, auth, AI client, forecast, tests (Tiya)
- `/data` — Synthetic CSV datasets (Mudassir)
- `/eval` — Voice dataset and evaluation scripts (Mudassir)
- `/docs` — API contract (`docs/api-contract.md` by Tiya), test plans, notes (Mudassir)

## Backend Quickstart

```bash
cd backend
cp ../.env.example .env
pip install -r requirements.txt
python seed.py
uvicorn app.main:app --reload
```

Run tests:

```bash
cd backend
pytest
```

## Honest Prototype Notes

- WhatsApp ordering is simulated inside the web app; WhatsApp Business API is planned for pilot.
- All shop, product, and invoice data is synthetic.
- Reorder forecast uses a simple 4-week rolling average rule (`weekly_avg * 1.2 - stock_left`).
- Unknown items, missing quantities, and unusual quantities are always flagged `needs_check: true` and nothing is ordered until the shopkeeper confirms.
