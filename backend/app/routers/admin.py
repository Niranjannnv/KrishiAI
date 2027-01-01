"""Admin routes: Medicine table CRUD, expert sign-off, staleness warnings, AI model switcher, metrics & roles."""

import uuid
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.auth import (
    check_admin_rate_limit,
    create_admin_session_token,
    get_or_init_admin_hash,
    admin_hash_key,
    multi_hash_password,
    record_admin_failure,
    require_role,
    verify_multi_hash_password,
)
from app.db import MODEL_PRICING_PER_1M, get_db
from app.services.medicine_service import check_medicine_eligibility, get_staleness_warnings

router = APIRouter(prefix="/api/admin", tags=["admin"])


class AdminLoginRequest(BaseModel):
    password: str


class AdminPasswordChange(BaseModel):
    current_password: str
    new_password: str


@router.post("/login")
def admin_login(payload: AdminLoginRequest):
    """Authenticate Admin using multi-stage scrypt + 600k PBKDF2-SHA512 + HMAC-SHA512 verification."""
    check_admin_rate_limit()
    stored_hash = get_or_init_admin_hash()
    if not verify_multi_hash_password(payload.password, stored_hash):
        record_admin_failure()
        raise HTTPException(status_code=401, detail="Invalid admin password.")
    token = create_admin_session_token()
    return {
        "token": token,
        "hash_algorithm": "scrypt(N=16384) + PBKDF2-HMAC-SHA512(600,000) + HMAC-SHA512",
        "user": {"uid": "demo-admin", "display_name": "Niranjan (Admin)", "role": "admin"},
    }


@router.post("/change-password")
def change_admin_password(payload: AdminPasswordChange, user: dict = Depends(require_role("admin"))):
    if len(payload.new_password) < 10:
        raise HTTPException(status_code=400, detail="New admin password must be at least 10 characters.")
    stored_hash = get_or_init_admin_hash()
    if not verify_multi_hash_password(payload.current_password, stored_hash):
        raise HTTPException(status_code=401, detail="Current password is incorrect.")
    new_hash = multi_hash_password(payload.new_password)
    with get_db() as conn:
        conn.execute(
            "INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)",
            (admin_hash_key(), new_hash),
        )
    return {"updated": True, "hash_algorithm": "scrypt(N=16384) + PBKDF2-HMAC-SHA512(600,000) + HMAC-SHA512"}


class MedicineCreate(BaseModel):
    crop: str
    disease: str
    active_ingredient: str
    dose_per_hectare: str
    water_volume: str
    waiting_days: int | None = None
    non_chemical_first: str = ""
    source_name: str
    source_page: str
    cibrc_registered: bool = True
    banned_or_restricted: bool = False


class ModelSwitch(BaseModel):
    model_name: str


class RoleChange(BaseModel):
    role: str


@router.get("/medicines")
def list_medicines(user: dict = Depends(require_role("admin", "officer"))):
    with get_db() as conn:
        rows = conn.execute("SELECT * FROM medicines ORDER BY crop, disease").fetchall()
        items = []
        for r in rows:
            d = dict(r)
            ok, reasons = check_medicine_eligibility(d, conn)
            d["eligible_to_show"] = ok
            d["ineligibility_reasons"] = reasons
            items.append(d)
    return {"medicines": items, "staleness_warnings": get_staleness_warnings()}


@router.post("/medicines")
def add_medicine(payload: MedicineCreate, user: dict = Depends(require_role("admin"))):
    med_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    with get_db() as conn:
        conn.execute(
            """
            INSERT INTO medicines (
                id, crop, disease, active_ingredient, dose_per_hectare, water_volume,
                waiting_days, non_chemical_first, source_name, source_page,
                cibrc_registered, banned_or_restricted, expert_signed_off, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
            """,
            (
                med_id, payload.crop, payload.disease, payload.active_ingredient,
                payload.dose_per_hectare, payload.water_volume, payload.waiting_days,
                payload.non_chemical_first, payload.source_name, payload.source_page,
                1 if payload.cibrc_registered else 0, 1 if payload.banned_or_restricted else 0, now,
            ),
        )
    return {"id": med_id, "expert_signed_off": False}


@router.post("/medicines/{med_id}/sign-off")
def sign_off_medicine(med_id: str, user: dict = Depends(require_role("admin", "officer"))):
    now = datetime.now(timezone.utc).isoformat()
    with get_db() as conn:
        row = conn.execute("SELECT * FROM medicines WHERE id = ?", (med_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Medicine not found.")
        med = dict(row)
        med["expert_signed_off"] = 1
        ok, reasons = check_medicine_eligibility(med, conn)
        if not ok:
            raise HTTPException(status_code=400, detail=f"Cannot sign off: {'; '.join(reasons)}")
        conn.execute(
            "UPDATE medicines SET expert_signed_off = 1, signed_off_by = ?, last_verified_at = ? WHERE id = ?",
            (user["uid"], now, med_id),
        )
    return {"signed_off": True, "id": med_id, "last_verified_at": now}


@router.get("/metrics")
def get_admin_metrics(user: dict = Depends(require_role("admin"))):
    with get_db() as conn:
        total = conn.execute("SELECT COUNT(*) AS n FROM photo_checks").fetchone()["n"]
        agreed = conn.execute("SELECT COUNT(*) AS n FROM photo_checks WHERE agreed = 1").fetchone()["n"]
        pending = conn.execute("SELECT COUNT(*) AS n FROM photo_checks WHERE status = 'pending_officer'").fetchone()["n"]
        total_users = conn.execute("SELECT COUNT(*) AS n FROM users").fetchone()["n"]
        total_meds = conn.execute("SELECT COUNT(*) AS n FROM medicines").fetchone()["n"]
        verified_meds = conn.execute("SELECT COUNT(*) AS n FROM medicines WHERE expert_signed_off = 1").fetchone()["n"]
        cost_row = conn.execute(
            "SELECT COALESCE(SUM(tokens_in),0) AS tin, COALESCE(SUM(tokens_out),0) AS tout, COALESCE(SUM(estimated_cost_usd),0.0) AS cost FROM photo_checks"
        ).fetchone()
        active_model = conn.execute(
            "SELECT value FROM app_settings WHERE key = 'active_second_ai_model'"
        ).fetchone()
        crop_rows = conn.execute(
            "SELECT crop, COUNT(*) AS cnt FROM photo_checks GROUP BY crop ORDER BY cnt DESC LIMIT 8"
        ).fetchall()
        district_rows = conn.execute(
            "SELECT district, COUNT(*) AS cnt FROM photo_checks GROUP BY district ORDER BY cnt DESC LIMIT 8"
        ).fetchall()
        recent_rows = conn.execute(
            """
            SELECT id, crop, district, final_diagnosis, gemini_model_used, tokens_in, tokens_out, estimated_cost_usd, created_at
            FROM photo_checks
            ORDER BY created_at DESC LIMIT 12
            """
        ).fetchall()

    return {
        "total_checks": total,
        "dual_ai_agreed": agreed,
        "pending_officer": pending,
        "total_users": total_users,
        "total_medicines": total_meds,
        "verified_medicines": verified_meds,
        "agreement_rate": round((agreed / total) * 100, 1) if total else 0.0,
        "tokens_in": cost_row["tin"],
        "tokens_out": cost_row["tout"],
        "estimated_cost_usd": round(cost_row["cost"], 4),
        "active_second_ai_model": active_model["value"] if active_model else "gemini-3.5-flash-lite",
        "available_models": MODEL_PRICING_PER_1M,
        "crop_breakdown": [dict(r) for r in crop_rows],
        "district_breakdown": [dict(r) for r in district_rows],
        "recent_checks": [dict(r) for r in recent_rows],
    }


@router.post("/model")
def switch_second_ai_model(payload: ModelSwitch, user: dict = Depends(require_role("admin"))):
    if payload.model_name not in MODEL_PRICING_PER_1M:
        raise HTTPException(status_code=400, detail="Unknown model name.")
    with get_db() as conn:
        conn.execute(
            "INSERT OR REPLACE INTO app_settings (key, value) VALUES ('active_second_ai_model', ?)",
            (payload.model_name,),
        )
    return {"active_second_ai_model": payload.model_name}


@router.get("/users")
def list_users(user: dict = Depends(require_role("admin"))):
    with get_db() as conn:
        rows = conn.execute("SELECT uid, display_name, email, phone, age, preferred_lang, role, created_at FROM users ORDER BY created_at DESC").fetchall()
    return [dict(r) for r in rows]


@router.patch("/users/{target_uid}/role")
def change_user_role(target_uid: str, payload: RoleChange, user: dict = Depends(require_role("admin"))):
    if payload.role not in ("farmer", "officer", "admin"):
        raise HTTPException(status_code=400, detail="Role must be farmer, officer, or admin.")
    with get_db() as conn:
        cur = conn.execute("UPDATE users SET role = ? WHERE uid = ?", (payload.role, target_uid))
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="User not found.")
    return {"uid": target_uid, "role": payload.role}
