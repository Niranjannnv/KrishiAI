"""Database initialization, seed data, and Kerala location reference."""

import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Iterator

from app.config import settings

KERALA_DISTRICTS = {
    "Thiruvananthapuram": {"lat": 8.5241, "lon": 76.9366, "panchayats": ["Neyyattinkara", "Nedumangad", "Varkala"]},
    "Kollam": {"lat": 8.8932, "lon": 76.6141, "panchayats": ["Kottarakkara", "Punalur", "Karunagappally"]},
    "Pathanamthitta": {"lat": 9.2648, "lon": 76.7870, "panchayats": ["Adoor", "Thiruvalla", "Ranni"]},
    "Alappuzha": {"lat": 9.4981, "lon": 76.3388, "panchayats": ["Kuttanad", "Cherthala", "Kayamkulam"]},
    "Kottayam": {"lat": 9.5916, "lon": 76.5222, "panchayats": ["Pala", "Changanassery", "Vaikom"]},
    "Idukki": {"lat": 9.8494, "lon": 76.9708, "panchayats": ["Thodupuzha", "Kattappana", "Adimali"]},
    "Ernakulam": {"lat": 9.9816, "lon": 76.2999, "panchayats": ["Aluva", "Perumbavoor", "Muvattupuzha"]},
    "Thrissur": {"lat": 10.5276, "lon": 76.2144, "panchayats": ["Chalakudy", "Kodungallur", "Kunnamkulam"]},
    "Palakkad": {"lat": 10.7867, "lon": 76.6548, "panchayats": ["Ottapalam", "Chittur", "Mannarkkad"]},
    "Malappuram": {"lat": 11.0510, "lon": 76.0711, "panchayats": ["Tirur", "Perinthalmanna", "Manjeri"]},
    "Kozhikode": {"lat": 11.2588, "lon": 75.7804, "panchayats": ["Vadakara", "Koyilandy", "Thamarassery"]},
    "Wayanad": {"lat": 11.6854, "lon": 76.1320, "panchayats": ["Kalpetta", "Sulthan Bathery", "Mananthavady"]},
    "Kannur": {"lat": 11.8745, "lon": 75.3704, "panchayats": ["Taliparamba", "Thalassery", "Payyanur"]},
    "Kasaragod": {"lat": 12.4996, "lon": 74.9869, "panchayats": ["Kanhangad", "Nileshwaram", "Manjeshwar"]},
}

CROP_DISEASES = {
    "rice": ["Healthy", "Blast", "Bacterial Leaf Blight", "Brown Spot", "Tungro"],
    "banana": ["Healthy", "Sigatoka Leaf Spot", "Panama Wilt", "Cordana Leaf Spot"],
    "coconut": ["Healthy", "Bud Rot", "Leaf Blight", "Root Wilt", "Stem Bleeding"],
}


def crop_key(crop: str) -> str:
    """'Rice (Paddy)' -> 'rice'"""
    return crop.lower().split("(")[0].strip()


def officer_choices(crop: str, suggestion: str | None) -> list[str]:
    """The fixed answers an officer can give. Crops without a list offer the suggested problem."""
    known = CROP_DISEASES.get(crop_key(crop)) or [suggestion or "Healthy", "Healthy"]
    return list(dict.fromkeys([*known, "Not on our list", "Photo not clear"]))


MODEL_PRICING_PER_1M = {
    "gemini-3.5-flash-lite": {"in": 0.0, "out": 0.0, "label": "Gemini 3.5 Flash-Lite (Free Tier)"},
    "gemini-3.8-flash-free": {"in": 0.0, "out": 0.0, "label": "Gemini 3.8 Flash (Free Tier)"},
    "gemini-3.8-flash-paid": {"in": 1.50, "out": 7.50, "label": "Gemini 3.8 Flash (Paid)"},
    "claude-haiku-5.5": {"in": 0.10, "out": 0.50, "label": "Claude Haiku 5.5"},
    "claude-sonnet-5.6": {"in": 2.00, "out": 10.00, "label": "Claude Sonnet 5.6"},
}


class _PgConnWrapper:
    """Minimal wrapper so PostgreSQL (psycopg) accepts SQLite-style '?' placeholders."""

    def __init__(self, conn):
        self._conn = conn

    def execute(self, sql: str, params=()):
        pg_sql = sql.replace("?", "%s")
        if "INSERT OR IGNORE INTO" in pg_sql:
            pg_sql = pg_sql.replace("INSERT OR IGNORE INTO", "INSERT INTO")
            if "ON CONFLICT" not in pg_sql:
                pg_sql = pg_sql.rstrip().rstrip(";") + " ON CONFLICT DO NOTHING"
        elif "INSERT OR REPLACE INTO app_settings" in pg_sql:
            pg_sql = (
                "INSERT INTO app_settings (key, value) VALUES (%s, %s) "
                "ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value"
            )
        return self._conn.execute(pg_sql, params)

    def commit(self):
        self._conn.commit()

    def close(self):
        self._conn.close()


@contextmanager
def get_db(db_path: str | None = None):
    if settings.database_url and db_path is None:
        import psycopg
        from psycopg.rows import dict_row

        conn = psycopg.connect(settings.database_url, row_factory=dict_row)
        wrapper = _PgConnWrapper(conn)
        try:
            yield wrapper
            conn.commit()
        finally:
            conn.close()
        return

    path = db_path or settings.database_path
    conn = sqlite3.connect(path, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db(db_path: str | None = None) -> None:
    if settings.database_url and db_path is None:
        with get_db() as conn:
            for stmt in [
                """
                CREATE TABLE IF NOT EXISTS users (
                    uid TEXT PRIMARY KEY,
                    phone TEXT UNIQUE,
                    email TEXT UNIQUE,
                    display_name TEXT,
                    age INTEGER,
                    profile_completed INTEGER NOT NULL DEFAULT 0,
                    role TEXT NOT NULL DEFAULT 'farmer',
                    preferred_lang TEXT NOT NULL DEFAULT 'en',
                    consent_given INTEGER NOT NULL DEFAULT 1,
                    consent_at TEXT,
                    created_at TEXT NOT NULL
                )
                """,
                """
                CREATE TABLE IF NOT EXISTS banned_pesticides (
                    id TEXT PRIMARY KEY,
                    chemical_name TEXT NOT NULL UNIQUE,
                    scope TEXT NOT NULL,
                    status TEXT NOT NULL,
                    effective_date TEXT,
                    notes TEXT
                )
                """,
                """
                CREATE TABLE IF NOT EXISTS medicines (
                    id TEXT PRIMARY KEY,
                    crop TEXT NOT NULL,
                    disease TEXT NOT NULL,
                    active_ingredient TEXT NOT NULL,
                    dose_per_hectare TEXT NOT NULL,
                    water_volume TEXT NOT NULL,
                    waiting_days INTEGER,
                    non_chemical_first TEXT,
                    source_name TEXT NOT NULL,
                    source_page TEXT NOT NULL,
                    cibrc_registered INTEGER NOT NULL DEFAULT 0,
                    banned_or_restricted INTEGER NOT NULL DEFAULT 0,
                    expert_signed_off INTEGER NOT NULL DEFAULT 0,
                    signed_off_by TEXT,
                    last_verified_at TEXT,
                    created_at TEXT NOT NULL,
                    UNIQUE(crop, disease, active_ingredient)
                )
                """,
                """
                CREATE TABLE IF NOT EXISTS photo_checks (
                    id TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    crop TEXT NOT NULL,
                    image_path TEXT NOT NULL,
                    district TEXT NOT NULL,
                    panchayat TEXT,
                    lat DOUBLE PRECISION NOT NULL,
                    lon DOUBLE PRECISION NOT NULL,
                    blur_score DOUBLE PRECISION NOT NULL,
                    local_model_pred TEXT,
                    local_model_conf DOUBLE PRECISION,
                    gemini_pred TEXT,
                    gemini_model_used TEXT,
                    tokens_in INTEGER DEFAULT 0,
                    tokens_out INTEGER DEFAULT 0,
                    estimated_cost_usd DOUBLE PRECISION DEFAULT 0.0,
                    agreed INTEGER NOT NULL DEFAULT 0,
                    final_diagnosis TEXT,
                    reason TEXT,
                    remedies_json TEXT,
                    status TEXT NOT NULL,
                    officer_id TEXT,
                    officer_notes TEXT,
                    medicine_id TEXT,
                    weather_advice TEXT,
                    monthly_weather TEXT,
                    weather_precautions TEXT,
                    farmer_requests_call INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL
                )
                """,
                """
                CREATE TABLE IF NOT EXISTS guide_chunks (
                    id TEXT PRIMARY KEY,
                    source_title TEXT NOT NULL,
                    page_number INTEGER NOT NULL,
                    crop TEXT NOT NULL,
                    content TEXT NOT NULL
                )
                """,
                """
                CREATE TABLE IF NOT EXISTS app_settings (
                    key TEXT PRIMARY KEY,
                    value TEXT NOT NULL
                )
                """,
            ]:
                conn.execute(stmt)
        # Seed initial data below using get_db()
        _seed_initial_data(db_path=None)
        return

    path = db_path or settings.database_path
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    Path(settings.upload_dir).mkdir(parents=True, exist_ok=True)

    with get_db(path) as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                uid TEXT PRIMARY KEY,
                phone TEXT UNIQUE,
                email TEXT UNIQUE,
                display_name TEXT,
                age INTEGER,
                profile_completed INTEGER NOT NULL DEFAULT 0,
                role TEXT NOT NULL DEFAULT 'farmer',
                preferred_lang TEXT NOT NULL DEFAULT 'en',
                consent_given INTEGER NOT NULL DEFAULT 1,
                consent_at TEXT,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS banned_pesticides (
                id TEXT PRIMARY KEY,
                chemical_name TEXT NOT NULL UNIQUE,
                scope TEXT NOT NULL,
                status TEXT NOT NULL,
                effective_date TEXT,
                notes TEXT
            );

            CREATE TABLE IF NOT EXISTS medicines (
                id TEXT PRIMARY KEY,
                crop TEXT NOT NULL,
                disease TEXT NOT NULL,
                active_ingredient TEXT NOT NULL,
                dose_per_hectare TEXT NOT NULL,
                water_volume TEXT NOT NULL,
                waiting_days INTEGER,
                non_chemical_first TEXT,
                source_name TEXT NOT NULL,
                source_page TEXT NOT NULL,
                cibrc_registered INTEGER NOT NULL DEFAULT 0,
                banned_or_restricted INTEGER NOT NULL DEFAULT 0,
                expert_signed_off INTEGER NOT NULL DEFAULT 0,
                signed_off_by TEXT,
                last_verified_at TEXT,
                created_at TEXT NOT NULL,
                UNIQUE(crop, disease, active_ingredient)
            );

            CREATE TABLE IF NOT EXISTS photo_checks (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                crop TEXT NOT NULL,
                image_path TEXT NOT NULL,
                district TEXT NOT NULL,
                panchayat TEXT,
                lat REAL NOT NULL,
                lon REAL NOT NULL,
                blur_score REAL NOT NULL,
                local_model_pred TEXT,
                local_model_conf REAL,
                gemini_pred TEXT,
                gemini_model_used TEXT,
                tokens_in INTEGER DEFAULT 0,
                tokens_out INTEGER DEFAULT 0,
                estimated_cost_usd REAL DEFAULT 0.0,
                agreed INTEGER NOT NULL DEFAULT 0,
                final_diagnosis TEXT,
                reason TEXT,
                remedies_json TEXT,
                status TEXT NOT NULL,
                officer_id TEXT,
                officer_notes TEXT,
                medicine_id UUID REFERENCES medicines(id),
                weather_advice TEXT,
                monthly_weather TEXT,
                weather_precautions TEXT,
                farmer_requests_call INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS guide_chunks (
                id TEXT PRIMARY KEY,
                source_title TEXT NOT NULL,
                page_number INTEGER NOT NULL,
                crop TEXT NOT NULL,
                content TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS app_settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );
            """
        )

        # Ensure new columns exist on existing local SQLite DBs
        user_cols = {r["name"] for r in conn.execute("PRAGMA table_info(users)").fetchall()}
        if "age" not in user_cols:
            conn.execute("ALTER TABLE users ADD COLUMN age INTEGER")
        if "profile_completed" not in user_cols:
            conn.execute("ALTER TABLE users ADD COLUMN profile_completed INTEGER NOT NULL DEFAULT 0")

        cols = {r["name"] for r in conn.execute("PRAGMA table_info(photo_checks)").fetchall()}
        if "reason" not in cols:
            conn.execute("ALTER TABLE photo_checks ADD COLUMN reason TEXT")
        if "remedies_json" not in cols:
            conn.execute("ALTER TABLE photo_checks ADD COLUMN remedies_json TEXT")
        if "monthly_weather" not in cols:
            conn.execute("ALTER TABLE photo_checks ADD COLUMN monthly_weather TEXT")
        if "weather_precautions" not in cols:
            conn.execute("ALTER TABLE photo_checks ADD COLUMN weather_precautions TEXT")

    _seed_initial_data(db_path=path)


def _seed_initial_data(db_path: str | None = None) -> None:
    with get_db(db_path) as conn:
        now = datetime.now(timezone.utc).isoformat()
        stale_date = (datetime.now(timezone.utc) - timedelta(days=100)).isoformat()

        # Seed demo users
        users = [
            ("demo-farmer", "+919876543210", "farmer@kerala.example", "Rajan (Farmer)", "farmer", "en"),
            ("demo-officer", None, "officer@krishibhavan.example", "Dr. Meera (Agri Officer)", "officer", "en"),
            ("demo-admin", None, "admin@keralafarm.example", "Niranjan (Admin)", "admin", "en"),
        ]
        if not settings.demo_mode:
            users = [u for u in users if u[0] == "demo-admin"]  # the account behind the admin password
        for uid, phone, email, name, role, lang in users:
            conn.execute(
                """
                INSERT OR IGNORE INTO users (uid, phone, email, display_name, role, preferred_lang, consent_given, consent_at, created_at)
                VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)
                """,
                (uid, phone, email, name, role, lang, now, now),
            )

        # Seed banned pesticides (Plan Page 5)
        bans = [
            ("ban-1", "Glyphosate", "Kerala", "banned", "2019-02-01", "Banned in Kerala; restricted elsewhere in India"),
            ("ban-2", "Carbofuran", "Kerala", "restricted", "2011-05-01", "Red-label pesticide acted against in Kerala"),
            ("ban-3", "Phorate", "Kerala", "restricted", "2011-05-01", "Red-label pesticide acted against in Kerala"),
            ("ban-5", "Tricyclazole", "Kerala", "restricted", "2011-05-01", "Reported as banned in Kerala in 2011. Blocked here until the government order is found and checked."),
            ("ban-4", "Paraquat", "India", "cancelled", "2026-09-22", "India cancelled all paraquat registrations on 22 Sep 2026"),
        ]
        for bid, chem, scope, status, eff, notes in bans:
            conn.execute(
                """
                INSERT OR IGNORE INTO banned_pesticides (id, chemical_name, scope, status, effective_date, notes)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (bid, chem, scope, status, eff, notes),
            )

        # Seed medicines (Plan Pages 4-5)
        meds = [
            (
                "med-rice-blast", "rice", "Blast", "Tricyclazole 75% WP",
                "300-400 g", "500 L water", 30,
                "Remove heavily infected leaves and avoid excess nitrogen fertilizer.",
                "CIB&RC Fungicide List (up to 31 Mar 2024)", "p. 12",
                1, 0, 0, None, None,
            ),
            (
                "med-rice-blb", "rice", "Bacterial Leaf Blight", "Streptocycline + Copper Oxychloride",
                "Check local KAU advisory", "500 L water", 14,
                "Drain excess standing water and avoid clipping seedlings during transplanting.",
                "KAU Package of Practices (reference)", "p. 24",
                1, 0, 0, None, None,
            ),
            (
                "med-banana-sigatoka-1", "banana", "Sigatoka Leaf Spot", "Pyraclostrobin 20% WG",
                "750 g (confirm unit)", "500 L water", 103,
                "Prune and destroy severely infected older leaves; improve field drainage.",
                "CIB&RC Fungicide List (up to 31 Mar 2024)", "p. 44",
                1, 0, 0, None, None,
            ),
            (
                "med-banana-sigatoka-2", "banana", "Sigatoka Leaf Spot", "Mancozeb 75% WP",
                "1.5-2 kg", "750 L water", None,
                "Remove infected leaves before spraying.",
                "CIB&RC Fungicide List (up to 31 Mar 2024)", "p. 31",
                1, 0, 0, None, None,
            ),
            (
                "med-coconut-budrot", "coconut", "Bud Rot", "Copper Oxychloride 50% WP",
                "Unit unclear in list", "Not specified", None,
                "Clean the crown and remove rotting spindle tissue immediately.",
                "CIB&RC Fungicide List (up to 31 Mar 2024)", "p. 19",
                1, 0, 0, None, stale_date,
            ),
        ]
        for m in meds:
            conn.execute(
                """
                INSERT OR IGNORE INTO medicines (
                    id, crop, disease, active_ingredient, dose_per_hectare, water_volume,
                    waiting_days, non_chemical_first, source_name, source_page,
                    cibrc_registered, banned_or_restricted, expert_signed_off,
                    signed_off_by, last_verified_at, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (*m, now),
            )

        # Earlier versions shipped a made-up approval and a dose for a medicine reported as banned.
        conn.execute(
            """
            UPDATE medicines SET expert_signed_off = 0, signed_off_by = NULL, last_verified_at = NULL
            WHERE signed_off_by = 'demo-officer'
            """
        )
        conn.execute("DELETE FROM guide_chunks WHERE id = 'chunk-2'")

        # Seed Official Crop Guide Chunks for Officer RAG helper
        chunks = [
            (
                "chunk-1", "KAU Rice Crop Protection Guide", 14, "rice",
                "Rice Blast (Magnaporthe oryzae): Spindle-shaped lesions with grey centres and brown margins on leaves. Non-chemical management: avoid excessive nitrogen top-dressing, maintain proper spacing, and remove weed hosts."
            ),
            (
                "chunk-3", "KAU Banana Disease Management", 42, "banana",
                "Sigatoka Leaf Spot on Banana: Starts as pale yellow streaks parallel to leaf veins, turning brown to black with yellow halos. First step: cut and burn severely infected lower leaves to reduce inoculum."
            ),
            (
                "chunk-4", "KAU Coconut Pest & Disease Manual", 28, "coconut",
                "Coconut Bud Rot (Phytophthora palmivora): Yellowing of the central spindle leaf followed by rotting of the growing point with foul odour. Clean affected tissue and protect the crown before monsoon."
            ),
            (
                "chunk-5", "Kerala Pesticide Safety Circular", 3, "general",
                "Kerala restricts red-label pesticides including carbofuran and phorate and has banned glyphosate. Paraquat registrations were cancelled across India on 22 September 2026. Do not spray if rain is forecast within 24 hours."
            ),
        ]
        for cid, title, page, crop, content in chunks:
            conn.execute(
                "INSERT OR IGNORE INTO guide_chunks (id, source_title, page_number, crop, content) VALUES (?, ?, ?, ?, ?)",
                (cid, title, page, crop, content),
            )

        # Seed active AI model setting
        conn.execute(
            "INSERT OR IGNORE INTO app_settings (key, value) VALUES ('active_second_ai_model', ?)",
            (settings.gemini_model,),
        )

        # Seed a couple of sample outbreak/history checks for demoing the Officer Map & Queue
        sample_checks = [
            (
                str(uuid.uuid4()), "demo-farmer", "rice", "sample_rice_blast.jpg",
                "Alappuzha", "Kuttanad", 9.4981, 76.3388, 120.5,
                "Blast", 0.91, "Blast", "gemini-2.5-flash", 2950, 480, 0.0,
                1, "Blast", "auto_approved", None, None, None,
                "Clear weather today. Safe to spray if needed.", 0, now
            ),
            (
                str(uuid.uuid4()), "demo-farmer", "banana", "sample_banana_sigatoka.jpg",
                "Thrissur", "Chalakudy", 10.5276, 76.2144, 98.2,
                "Sigatoka Leaf Spot", 0.68, "Cordana Leaf Spot", "gemini-2.5-flash", 3010, 510, 0.0,
                0, None, "pending_officer", None, None, None,
                "Rain expected tomorrow. Wait before spraying.", 0, now
            ),
        ]
        existing_row = conn.execute("SELECT COUNT(*) AS cnt FROM photo_checks").fetchone()
        existing = existing_row["cnt"] if isinstance(existing_row, dict) else existing_row[0]
        if existing == 0 and settings.demo_mode:
            for sc in sample_checks:
                conn.execute(
                    """
                    INSERT INTO photo_checks (
                        id, user_id, crop, image_path, district, panchayat, lat, lon, blur_score,
                        local_model_pred, local_model_conf, gemini_pred, gemini_model_used,
                        tokens_in, tokens_out, estimated_cost_usd, agreed, final_diagnosis, status,
                        officer_id, officer_notes, medicine_id, weather_advice, farmer_requests_call, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    sc,
                )
