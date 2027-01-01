"""Farmer photo check routes: strictly returns problem, approved treatment, weather, and safety line."""

import json
import uuid
from datetime import datetime, timezone
from pathlib import Path
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile

from app.auth import get_current_user
from app.config import settings
from app.db import CROP_DISEASES, KERALA_DISTRICTS, crop_key, get_db
from app.services.blur_exif import compute_blur_score, strip_exif_and_normalize
from app.services.gemini_service import analyze_plant_with_ai
from app.services.i18n import DISEASE_LABELS_ML, get_farmer_strings
from app.services.local_model import predict_local_model
from app.services.medicine_service import check_medicine_eligibility, get_approved_medicine_for_diagnosis
from app.services.safe_tips import safe_reason, safe_tips
from app.services.storage_service import photo_url, save_plant_photo
from app.services.weather_service import build_crop_weather_precautions, fetch_weather_advice

router = APIRouter(prefix="/api/checks", tags=["checks"])


def _format_farmer_response(
    row: dict,
    med: dict | None,
    lang: str,
    reason: str | None = None,
    remedies: list[str] | None = None,
) -> dict:
    """Ensure the farmer NEVER sees AI names, confidence scores, or internal steps."""
    strings = get_farmer_strings(lang)
    # Without a final diagnosis the two AIs did not agree, so the answer is only likely.
    # "pending_officer" is on old photos, from when a person had to answer these.
    status = row["status"] if row.get("final_diagnosis") else "ai_answer"
    diag = row.get("final_diagnosis") or row.get("gemini_pred")
    if diag == "not sure":
        diag = row.get("local_model_pred")
    if lang == "ml" and diag in DISEASE_LABELS_ML:
        problem_label = DISEASE_LABELS_ML[diag]
    else:
        problem_label = diag

    treatment = None
    if status == "ai_answer":
        if not diag or diag == "not sure":
            problem_label, message = strings["unclear"], strings["unclear_msg"]
        else:
            problem_label = strings["likely"].format(problem=problem_label)
            message = strings["likely_healthy_msg" if diag.lower() == "healthy" else "likely_msg"]
        treatment = {"type": "ai_answer", "message": message}
    elif diag and diag.lower() == "healthy":
        treatment = {"type": "healthy", "message": strings["healthy_msg"]}
    elif med is not None:
        treatment = {
            "type": "approved_medicine",
            "medicine": med["active_ingredient"],
            "dose_per_hectare": med["dose_per_hectare"],
            "water_volume": med["water_volume"],
            "waiting_days": med["waiting_days"],
            "non_chemical_first": med.get("non_chemical_first"),
        }
    else:
        treatment = {
            "type": "ai_remedy",
            "message": strings["ask_krishi_bhavan"],
        }

    resolved_reason = reason if reason is not None else (row.get("reason") or "")
    if remedies is not None:
        resolved_remedies = remedies
    else:
        try:
            resolved_remedies = json.loads(row.get("remedies_json") or "[]")
        except Exception:
            resolved_remedies = []

    return {
        "id": row["id"],
        "crop": row["crop"],
        "image_url": photo_url(row.get("image_path")),
        "district": row["district"],
        "panchayat": row["panchayat"],
        "lat": row["lat"],
        "lon": row["lon"],
        "status": status,
        "problem": problem_label,
        "reason": safe_reason(resolved_reason),
        "remedies": safe_tips(resolved_remedies, lang),
        "treatment": treatment,
        "weather_advice": row["weather_advice"],
        "monthly_weather": row.get("monthly_weather") or "",
        "weather_precautions": row.get("weather_precautions") or "",
        "safety_note": strings["disclaimer"],
        "created_at": row["created_at"],
    }


@router.post("")
async def submit_photo_check(
    crop: str = Form(default="auto"),
    district: str = Form(default=""),
    panchayat: str = Form(default=""),
    lat: float = Form(...),
    lon: float = Form(...),
    lang: str = Form(default="en"),
    farmer_requests_call: bool = Form(default=False),
    photo: UploadFile = File(...),
    user: dict = Depends(get_current_user),
):
    if not (-90.0 <= lat <= 90.0 and -180.0 <= lon <= 180.0):
        raise HTTPException(status_code=400, detail="Valid GPS coordinates (lat, lon) are required.")

    district_clean = district.strip()
    if not district_clean or district_clean not in KERALA_DISTRICTS:
        district_clean = min(
            KERALA_DISTRICTS.keys(),
            key=lambda d: (KERALA_DISTRICTS[d]["lat"] - lat) ** 2 + (KERALA_DISTRICTS[d]["lon"] - lon) ** 2,
        )
    panchayat_clean = panchayat.strip()

    raw_bytes = await photo.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Empty photo uploaded.")

    clean_bytes = strip_exif_and_normalize(raw_bytes)
    blur_score = compute_blur_score(clean_bytes)
    strings = get_farmer_strings(lang)

    if blur_score < settings.blur_threshold:
        return {
            "status": "rejected_blur",
            "message": strings["blur_error"],
            "safety_note": strings["disclaimer"],
        }

    crop_clean = crop.strip() or "auto"
    ai_result = analyze_plant_with_ai(clean_bytes, user_crop=crop_clean, lang=lang)
    if not ai_result.get("crop_confident"):
        return {
            "status": "rejected_unclear_crop",
            "message": (
                "ഫോട്ടോയിൽ നിന്ന് വിള കൃത്യമായി തിരിച്ചറിയാൻ കഴിഞ്ഞില്ല. ഇലയും ചെടിയും വ്യക്തമായി കാണുന്ന ഫോട്ടോ എടുക്കുക."
                if lang == "ml"
                else "Could not identify the exact crop with certainty. Please take a clearer photo showing the leaves and plant."
            ),
            "safety_note": strings["disclaimer"],
        }

    detected_crop = ai_result["crop"]
    problem = ai_result["problem"]

    use_lat = lat
    use_lon = lon

    check_id = str(uuid.uuid4())
    rel_name = save_plant_photo(check_id, clean_bytes)

    # Local PyTorch model check when crop matches trained classes
    known_crop = crop_key(detected_crop)
    if known_crop in CROP_DISEASES:
        local_pred, local_conf = predict_local_model(clean_bytes, known_crop)
    else:
        local_pred, local_conf = "not sure", 0.0

    # Only two AIs that agree, with ours sure, can confirm an answer and show a medicine.
    # Anything else is shown as likely, with simple steps and no medicine.
    agreed = local_pred.lower() == problem.lower() and local_conf >= settings.local_confidence_threshold
    med = get_approved_medicine_for_diagnosis(known_crop, problem) if agreed else None
    weather = await fetch_weather_advice(use_lat, use_lon, lang=lang)
    monthly_weather = weather.get("monthly_summary", "")
    weather_precautions = build_crop_weather_precautions(detected_crop, weather, lang=lang)
    now = datetime.now(timezone.utc).isoformat()

    reason_text = ai_result.get("reason") or ""
    remedies_list = ai_result.get("remedies") or []

    with get_db() as conn:
        conn.execute(
            """
            INSERT INTO photo_checks (
                id, user_id, crop, image_path, district, panchayat, lat, lon, blur_score,
                local_model_pred, local_model_conf, gemini_pred, gemini_model_used,
                tokens_in, tokens_out, estimated_cost_usd, agreed, final_diagnosis, reason, remedies_json, status,
                medicine_id, weather_advice, monthly_weather, weather_precautions, farmer_requests_call, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                check_id, user["uid"], detected_crop, rel_name, district_clean, panchayat_clean, use_lat, use_lon, blur_score,
                local_pred, local_conf, problem, ai_result["model_used"],
                ai_result["tokens_in"], ai_result["tokens_out"], ai_result["estimated_cost_usd"],
                1 if agreed else 0, problem if agreed else None, reason_text, json.dumps(remedies_list),
                "auto_approved",
                med["id"] if med else None, weather["advice"], monthly_weather, weather_precautions,
                1 if farmer_requests_call else 0, now,
            ),
        )
        row = dict(conn.execute("SELECT * FROM photo_checks WHERE id = ?", (check_id,)).fetchone())

    return _format_farmer_response(
        row,
        med,
        lang,
        reason=ai_result.get("reason"),
        remedies=ai_result.get("remedies"),
    )


@router.get("/mine")
def list_my_checks(lang: str = "en", user: dict = Depends(get_current_user)):
    with get_db() as conn:
        rows = conn.execute(
            "SELECT * FROM photo_checks WHERE user_id = ? ORDER BY created_at DESC LIMIT 50",
            (user["uid"],),
        ).fetchall()
        results = []
        for r in rows:
            d = dict(r)
            med = None
            if d.get("medicine_id"):
                m = conn.execute("SELECT * FROM medicines WHERE id = ?", (d["medicine_id"],)).fetchone()
                med = dict(m) if m and check_medicine_eligibility(dict(m), conn)[0] else None
            results.append(_format_farmer_response(d, med, lang))
        return results
