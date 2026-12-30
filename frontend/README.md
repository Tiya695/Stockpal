# StockPal Frontend (PWA)

React + Vite + Tailwind + `vite-plugin-pwa` installable web app for StockPal.

## Local Setup

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Set `VITE_USE_MOCK=true` in `.env` to run with built-in contract mocks, or `VITE_USE_MOCK=false` with `VITE_API_URL=http://127.0.0.1:8000` (or your Render backend URL).

## Vercel Deployment

- **Root Directory**: `frontend`
- **Framework Preset**: `Vite`
- **Environment Variables**:
  - `VITE_API_URL=https://your-render-backend.onrender.com`
  - `VITE_USE_MOCK=false`
- SPA routing fallback is configured in `vercel.json`.

## 3 "How to Try" Steps

1. Open the app and tap **Demo Shop** (`9876543210` / `demo1234`) to view 4-week suggested reorders with reasons.
2. Open **Speak**, hold the mic button (or tap a Hinglish test phrase like `"10 kilo rice bhejo"` or `"500 kilo namak"`), and tap **Apply & Review** to resolve any `"Please check"` flags before confirming.
3. Log out in **Profile**, tap **Demo Distributor** (`9876543211` / `demo1234`), and **Accept** or **Query** the incoming order (or upload a CSV in **Invoices**).
