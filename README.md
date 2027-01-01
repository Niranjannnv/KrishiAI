# AI Farm Assistant for Kerala

A safety-first agricultural assistant for Kerala supporting **Rice**, **Banana**, and **Coconut**.

## Design
All sizes, colours and timings are set in `frontend/src/index.css`. Use those, and add no others.
The screens on the home page (`frontend/public/work/`) are real pictures of this app in practice mode.
`fan.webp` is the still image used without 3D. Their leaf photos are from the
[IoT-RiceMobileNet rice leaf set](https://huggingface.co/datasets/Project-AgML/rice_leaf_disease_classification_bd)
by Masud et al. (2026), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), cropped and made smaller.

## Architecture
- **Frontend (`frontend/`)**: React + Vite + Tailwind CSS, mobile-first with English & Malayalam (`മലയാളം`) support.
  - **Farmer view**: Shows only the problem, approved treatment (or Krishi Bhavan fallback), local weather spray advice, and the safety disclaimer. Never exposes AI names, scores, or internal steps.
  - **Admin view**: Approved Medicine Table (4-check safety gate + expert sign-off + 3-month staleness warning), Second-Opinion AI model switcher, token/cost tracker, and user role manager.
- **Backend (`backend/`)**: Python + FastAPI with EXIF stripping, Laplacian blur rejection, Dual-AI (PyTorch EfficientNet + Gemini) agreement check, deterministic CIB&RC + ban-list medicine gate, and Open-Meteo weather spray rules.
- **ML Pipeline (`ml/`)**: PyTorch `EfficientNet-B0` training (`train.py`) with plant-level group splits and Kerala field evaluation (`evaluate.py`).
- **Database (`supabase/`)**: PostgreSQL + PostGIS + pgvector schema (`001_initial_schema.sql`), with local SQLite fallback for zero-config development.

## Local Quickstart

### 1. Backend
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate   # Windows
pip install -r requirements.txt
copy .env.example .env   # turns on practice mode
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`. In practice mode, login codes appear on the screen. The admin page is
at `/admin`, with the password `local-demo-admin`.

### 3. Run Tests
```bash
cd backend
pytest -v
```

## Put it online
The server does not start until both of these are set to new private values:
- `ADMIN_SECRET_PEPPER`: at least 32 random characters. Changing it signs everyone out and resets
  the admin password to `ADMIN_INITIAL_PASSWORD`.
- `ADMIN_INITIAL_PASSWORD`: at least 12 characters

## How an answer is given
A farmer gets a confirmed answer only when our own model and Gemini agree, and our model is sure.
Every other photo gets the AI's answer marked "likely", with simple steps, a warning that it can be
wrong, and no medicine. No person checks the photos. Our own model is not trained yet, so today every
answer is "likely". No medicine is approved yet either. The AI's tips are checked too: a tip that
names a chemical or a dose is removed before the farmer sees it (`backend/app/services/safe_tips.py`).
