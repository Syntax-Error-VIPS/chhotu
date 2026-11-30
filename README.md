# Chhotu — Kirana Voice Assistant

Voice-first inventory, multi-item billing, GST/discount receipts, and Udhaar Khata accountancy for Indian Kirana stores.

## Architecture
- **Frontend**: React 18 + Vite + Tailwind CSS (`frontend/client`) with PWA support, `localStorage` shop-scoped persistence, and an offline mutation sync queue.
- **Backend**: FastAPI (`backend/app/main.py` locally, `api/index.py` on Vercel) with Pydantic validation, PBKDF2 password hashing, Supabase persistence (with full offline/mock fallbacks), and deterministic Hindi/Hinglish/English NLU + Gemini fallback.

## Quick Start (One-Command Docker)
Starts both the FastAPI backend (`8000`) and Vite React frontend (`3000`) with zero required API keys or `.env` file:
```bash
docker compose up --build
```
Then open **http://localhost:3000** in your browser.

## Local Development

### 1. Environment Variables
Copy `.env.example` to `.env` and configure:
```env
GEMINI_API_KEY=your_gemini_api_key
SUPABASE_URL=your_supabase_url
SUPABASE_KEY=your_supabase_anon_key
ALLOWED_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
```

### 2. Run Backend (FastAPI on port 8000)
```bash
pip install -r requirements.txt
uvicorn app.main:app --app-dir backend --reload --port 8000
```

### 3. Run Frontend (Vite on port 3000)
```bash
cd frontend/client
npm install
npm run dev
```

## Running Tests & Production Build
```bash
# Backend unit & FastAPI integration tests
python -m unittest backend/tests/test_voice_and_inventory.py -v

# Frontend voice parser unit tests
node --test frontend/client/tests/voiceParser.test.mjs

# Frontend production build
npm --prefix frontend/client run build
```

## Deployment
Configured for Vercel via `vercel.json` (builds `frontend/client/dist` and routes `/api/*` to `api/index.py`).
