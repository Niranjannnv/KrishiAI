-- AI Farm Assistant for Kerala - Supabase PostgreSQL Schema
-- Enables PostGIS for outbreak mapping and pgvector for official guide RAG

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Users & Roles
CREATE TABLE IF NOT EXISTS users (
    uid TEXT PRIMARY KEY,
    phone TEXT UNIQUE,
    email TEXT UNIQUE,
    display_name TEXT,
    role TEXT NOT NULL DEFAULT 'farmer' CHECK (role IN ('farmer', 'officer', 'admin')),
    preferred_lang TEXT NOT NULL DEFAULT 'en' CHECK (preferred_lang IN ('en', 'ml')),
    consent_given BOOLEAN NOT NULL DEFAULT FALSE,
    consent_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Banned & Restricted Pesticides (India / Kerala)
CREATE TABLE IF NOT EXISTS banned_pesticides (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    chemical_name TEXT NOT NULL UNIQUE,
    scope TEXT NOT NULL CHECK (scope IN ('Kerala', 'India')),
    status TEXT NOT NULL CHECK (status IN ('banned', 'restricted', 'cancelled')),
    effective_date DATE,
    notes TEXT
);

-- 3. Official Approved Medicine Table (AI never selects medicines; only this table does)
CREATE TABLE IF NOT EXISTS medicines (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    crop TEXT NOT NULL CHECK (crop IN ('rice', 'banana', 'coconut')),
    disease TEXT NOT NULL,
    active_ingredient TEXT NOT NULL,
    dose_per_hectare TEXT NOT NULL,
    water_volume TEXT NOT NULL,
    waiting_days INTEGER,
    non_chemical_first TEXT,
    source_name TEXT NOT NULL,
    source_page TEXT NOT NULL,
    cibrc_registered BOOLEAN NOT NULL DEFAULT FALSE,
    banned_or_restricted BOOLEAN NOT NULL DEFAULT FALSE,
    expert_signed_off BOOLEAN NOT NULL DEFAULT FALSE,
    signed_off_by TEXT REFERENCES users(uid),
    last_verified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(crop, disease, active_ingredient)
);

-- 4. Farmer Photo Checks & Dual-AI Decisions
CREATE TABLE IF NOT EXISTS photo_checks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id TEXT NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
    crop TEXT NOT NULL CHECK (crop IN ('rice', 'banana', 'coconut')),
    image_path TEXT NOT NULL,
    district TEXT NOT NULL,
    panchayat TEXT,
    lat DOUBLE PRECISION NOT NULL,
    lon DOUBLE PRECISION NOT NULL,
    location GEOGRAPHY(POINT, 4326),
    blur_score DOUBLE PRECISION NOT NULL,
    local_model_pred TEXT,
    local_model_conf DOUBLE PRECISION,
    gemini_pred TEXT,
    gemini_model_used TEXT,
    tokens_in INTEGER DEFAULT 0,
    tokens_out INTEGER DEFAULT 0,
    estimated_cost_usd DOUBLE PRECISION DEFAULT 0.0,
    agreed BOOLEAN NOT NULL DEFAULT FALSE,
    final_diagnosis TEXT,
    status TEXT NOT NULL CHECK (status IN ('rejected_blur', 'auto_approved', 'pending_officer', 'officer_resolved')),
    officer_id TEXT REFERENCES users(uid),
    officer_notes TEXT,
    medicine_id UUID REFERENCES medicines(id),
    weather_advice TEXT,
    farmer_requests_call BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_photo_checks_location ON photo_checks USING GIST(location);
CREATE INDEX IF NOT EXISTS idx_photo_checks_status ON photo_checks(status);
CREATE INDEX IF NOT EXISTS idx_photo_checks_user ON photo_checks(user_id);

-- 5. Official Crop Guide Chunks for Officer RAG Helper
CREATE TABLE IF NOT EXISTS guide_chunks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    source_title TEXT NOT NULL,
    page_number INTEGER NOT NULL,
    crop TEXT CHECK (crop IN ('rice', 'banana', 'coconut', 'general')),
    content TEXT NOT NULL,
    embedding VECTOR(768)
);

-- Seed Banned Pesticides (Plan Page 5)
INSERT INTO banned_pesticides (chemical_name, scope, status, effective_date, notes) VALUES
('Glyphosate', 'Kerala', 'banned', '2019-02-01', 'Banned in Kerala; restricted elsewhere in India'),
('Carbofuran', 'Kerala', 'restricted', '2011-05-01', 'Red-label pesticide acted against in Kerala'),
('Phorate', 'Kerala', 'restricted', '2011-05-01', 'Red-label pesticide acted against in Kerala'),
('Paraquat', 'India', 'cancelled', '2026-09-22', 'All paraquat registrations cancelled in India on 22 September 2026')
ON CONFLICT (chemical_name) DO NOTHING;

-- Seed Example Medicines (Plan Pages 4-5)
INSERT INTO medicines (crop, disease, active_ingredient, dose_per_hectare, water_volume, waiting_days, non_chemical_first, source_name, source_page, cibrc_registered, banned_or_restricted, expert_signed_off, last_verified_at) VALUES
('rice', 'Blast', 'Tricyclazole 75% WP', '300-400 g', '500 L water', 30, 'Remove heavily infected leaves and avoid excess nitrogen fertilizer.', 'CIB&RC Fungicide List (up to 31 Mar 2024)', 'p. 12', TRUE, FALSE, TRUE, NOW()),
('banana', 'Sigatoka Leaf Spot', 'Pyraclostrobin 20% WG', '750 g (confirm unit)', '500 L water', 103, 'Prune and destroy severely infected older leaves; ensure good drainage.', 'CIB&RC Fungicide List (up to 31 Mar 2024)', 'p. 44', TRUE, FALSE, FALSE, NULL),
('banana', 'Sigatoka Leaf Spot', 'Mancozeb 75% WP', '1.5-2 kg', '750 L water', NULL, 'Remove infected leaves first.', 'CIB&RC Fungicide List (up to 31 Mar 2024)', 'p. 31', TRUE, FALSE, FALSE, NULL),
('coconut', 'Bud Rot', 'Copper Oxychloride 50% WP', 'Unit unclear in list', 'Not specified', NULL, 'Clean the crown and remove rotting spindle tissue immediately.', 'CIB&RC Fungicide List (up to 31 Mar 2024)', 'p. 19', TRUE, FALSE, FALSE, NULL)
ON CONFLICT (crop, disease, active_ingredient) DO NOTHING;
