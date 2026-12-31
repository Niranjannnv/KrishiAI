# AI Farm Assistant for Kerala

A safety-first agricultural assistant for Kerala supporting **Rice**, **Banana**, and **Coconut**.

## Architecture
- **Frontend (`frontend/`)**: React + Vite + Tailwind CSS, mobile-first with English & Malayalam (`മലയാളം`) support.
  - **Farmer view**: Shows only the problem, approved treatment (or Krishi Bhavan fallback), local weather spray advice, and the safety disclaimer. Never exposes AI names, scores, or internal steps.
  - **Agriculture Officer view**: Doubtful photo queue (with both AI answers), Kerala outbreak map, and Official Crop Guide Helper (RAG with page citations).
  - **Admin view**: Approved Medicine Table (4-check safety gate + expert sign-off + 3-month staleness warning), Second-Opinion AI model switcher, token/cost tracker, and user role manager.
- **Backend (`backend/`)**: Python + FastAPI with EXIF stripping, Laplacian blur rejection, Dual-AI (PyTorch EfficientNet + Gemini) agree-or-ask routing, deterministic CIB&RC + ban-list medicine gate, and Open-Meteo weather spray rules.
- **ML Pipeline (`ml/`)**: PyTorch `EfficientNet-B0` training (`train.py`) with plant-level group splits and Kerala field evaluation (`evaluate.py`).
- **Database (`supabase/`)**: PostgreSQL + PostGIS + pgvector schema (`001_initial_schema.sql`), with local SQLite fallback for zero-config development.

## Local Quickstart

### 1. Backend
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate   # Windows
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` and use the **Local Demo Quick Login** buttons (`Farmer`, `Agri Officer`, `Admin`).

### 3. Run Tests
```bash
cd backend
pytest -v
```
