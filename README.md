# AI Farm Assistant for Kerala

A safety-first agricultural assistant for Kerala supporting **Rice**, **Banana**, and **Coconut**.

## Demo
Open `/demo` on the site to see the whole journey without signing in: a farmer sends a photo, an
officer answers it, and the farmer sees the result. It uses sample data, and sends and saves nothing.

Its leaf photos are from the [IoT-RiceMobileNet rice leaf set](https://huggingface.co/datasets/Project-AgML/rice_leaf_disease_classification_bd)
by Masud et al. (2026), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), cropped and made smaller.

## Design
All sizes, colours and timings are set in `frontend/src/index.css`. Use those, and add no others.
The screens on the home page (`frontend/public/work/`) are real pictures of this app in practice mode.
They show the rice leaf photos credited above. `fan.webp` is the still image used without 3D.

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
Every other photo goes to an officer, and the farmer sees "not confirmed yet". Our own model is not
trained yet, so today every photo goes to an officer. No medicine is approved yet either.
