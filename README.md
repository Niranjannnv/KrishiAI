# AI Farm Assistant for Kerala

A safety-first agricultural assistant for Kerala supporting **Rice**, **Banana**, and **Coconut**.

## Front page
The dark front page with the 3D card spiral is in `frontend/src/landing/`.
- Words, links and card titles: `content.ts`
- Card pictures: `frontend/public/cards/01.webp` to `24.webp`, 512 x 768. A missing one becomes a colour gradient.
- Large photos of the sections below the spiral: `frontend/public/home/`. Their scroll movement: `useMoreScenes.ts`.
- Shape of the spiral: `spiral.ts`. Intro: `useIntro.ts`. Scroll steps, in percent: `useScrollScene.ts`.
- `frontend/public/fan.webp` is the still picture used without 3D. Make a new one after you change the cards.

Every screen shares the sizes, colours and font set at the top of `frontend/src/index.css`. The admin page has its own looks in `glass-admin.css`.

**Photos:** the two sick rice leaves and the healthy rice leaf are from the
[IoT-RiceMobileNet rice leaf set](https://huggingface.co/datasets/Project-AgML/rice_leaf_disease_classification_bd)
by Masud et al. (2026), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), cropped. The crop and field photos
added with them are CC0 photos from Wikimedia Commons and iNaturalist, found in
[PD12M](https://huggingface.co/datasets/Spawning/PD12M).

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
