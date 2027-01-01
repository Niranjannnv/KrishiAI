"""Second-opinion AI service (Gemini) with strict fixed-list output and cost tracking."""

import json
import logging

from app.config import settings
from app.db import CROP_DISEASES, MODEL_PRICING_PER_1M, get_db

logger = logging.getLogger(__name__)


def get_active_second_ai_model() -> str:
    with get_db() as conn:
        row = conn.execute("SELECT value FROM app_settings WHERE key = 'active_second_ai_model'").fetchone()
        return row["value"] if row else settings.gemini_model


def estimate_cost_usd(model_name: str, tokens_in: int, tokens_out: int) -> float:
    pricing = MODEL_PRICING_PER_1M.get(model_name, {"in": 0.0, "out": 0.0})
    return round((tokens_in / 1_000_000) * pricing["in"] + (tokens_out / 1_000_000) * pricing["out"], 6)


def analyze_plant_with_ai(image_bytes: bytes, user_crop: str = "auto", lang: str = "en") -> dict:
    """Identify the exact crop name, problem, reason, and safe remedies directly via Gemini Vision."""
    active_model = get_active_second_ai_model()
    lang_label = "Malayalam" if lang == "ml" else "English"
    crop_instruction = (
        "Identify the EXACT common crop/plant name visible in the photo (for example: 'Rice (Paddy)', 'Banana', 'Coconut', 'Black Pepper', 'Tomato', 'Tapioca', 'Cardamom', 'Mango', 'Brinjal', etc.). "
        "If you cannot clearly identify the crop from the photo, set 'crop' to 'Unknown' and 'crop_confident' to false. Do NOT guess."
        if user_crop == "auto"
        else f"The farmer specified the crop as '{user_crop}'. Confirm or refine the exact crop name and set 'crop_confident' to true."
    )

    if settings.gemini_api_key:
        try:
            from google import genai
            from google.genai import types

            client = genai.Client(api_key=settings.gemini_api_key)
            prompt = (
                f"You are an expert agricultural plant pathologist in Kerala communicating directly with a farmer. "
                f"Inspect this plant/leaf photo (EXIF stripped). "
                f"1) {crop_instruction} "
                f"2) Identify the exact plant 'problem' (disease, pest, nutrient deficiency, or 'Healthy') in {lang_label}. "
                f"3) Give a clear 1-2 sentence 'reason' in {lang_label} explaining what caused the visible symptoms. "
                f"4) Give 2-4 practical, safe 'remedies' as a list of short bullet points in {lang_label} (pruning, drainage, organic/cultural care). NEVER name a pesticide, fungicide or other chemical, a brand, or a dose, in the reason or the remedies. "
                f'Return strict JSON: {{"crop": "<exact crop name>", "crop_confident": true, "problem": "<problem or Healthy>", "reason": "<text>", "remedies": ["<step 1>", "<step 2>"]}}.'
            )
            api_model = "gemini-3.5-flash-lite" if active_model in ("gemini-2.5-flash", "gemini-3.8-flash-free") else active_model
            response = client.models.generate_content(
                model=api_model,
                contents=[
                    types.Part.from_bytes(data=image_bytes, mime_type="image/jpeg"),
                    prompt,
                ],
                config=types.GenerateContentConfig(response_mime_type="application/json", temperature=0.1),
            )
            parsed = json.loads(response.text or "{}")
            crop_name = str(parsed.get("crop") or "Unknown").strip()
            crop_confident = bool(parsed.get("crop_confident", crop_name.lower() != "unknown"))
            problem = str(parsed.get("problem") or "Unknown").strip()
            reason = str(parsed.get("reason") or "").strip()
            remedies = parsed.get("remedies") if isinstance(parsed.get("remedies"), list) else []
            remedies = [str(r).strip() for r in remedies if str(r).strip()]
            usage = getattr(response, "usage_metadata", None)
            t_in = int(getattr(usage, "prompt_token_count", 3000) or 3000)
            t_out = int(getattr(usage, "candidates_token_count", 500) or 500)
            return {
                "crop": crop_name,
                "crop_confident": crop_confident and crop_name.lower() != "unknown",
                "problem": problem,
                "reason": reason,
                "remedies": remedies,
                "model_used": active_model,
                "tokens_in": t_in,
                "tokens_out": t_out,
                "estimated_cost_usd": estimate_cost_usd(active_model, t_in, t_out),
            }
        except Exception as exc:
            from fastapi import HTTPException

            logger.warning("Photo check failed: %s", type(exc).__name__)
            raise HTTPException(
                status_code=502, detail="We could not check your photo just now. Please try again later."
            )

    if not settings.demo_mode:
        from fastapi import HTTPException

        raise HTTPException(status_code=503, detail="Photo checks are not available right now. Please try again later.")

    # Sample answer for local practice only
    fallback_crop = "Rice (Paddy)" if user_crop == "auto" else user_crop
    return {
        "crop": fallback_crop,
        "crop_confident": True,
        "problem": "Leaf Spot",
        "reason": f"Visible spots on the {fallback_crop} leaf indicate fungal or moisture stress.",
        "remedies": [
            "Remove heavily affected leaves and dispose of them away from the field.",
            "Ensure good air circulation and avoid waterlogging around the roots.",
        ],
        "model_used": f"{active_model} (local-demo)",
        "tokens_in": 2950,
        "tokens_out": 480,
        "estimated_cost_usd": estimate_cost_usd(active_model, 2950, 480),
    }


def detect_crop_from_image(image_bytes: bytes) -> str:
    """Auto-detect whether the photo is rice, banana, or coconut."""
    allowed_crops = list(CROP_DISEASES.keys())
    if settings.gemini_api_key:
        try:
            from google import genai
            from google.genai import types

            client = genai.Client(api_key=settings.gemini_api_key)
            active_model = get_active_second_ai_model()
            api_model = "gemini-3.5-flash-lite" if active_model in ("gemini-2.5-flash", "gemini-3.8-flash-free") else active_model
            prompt = (
                f"Identify which crop is shown in this plant/leaf photo. "
                f"Choose ONLY ONE from: {json.dumps(allowed_crops)}. "
                f'Return strict JSON: {{"crop": "<label>"}}.'
            )
            response = client.models.generate_content(
                model=api_model,
                contents=[
                    types.Part.from_bytes(data=image_bytes, mime_type="image/jpeg"),
                    prompt,
                ],
                config=types.GenerateContentConfig(response_mime_type="application/json", temperature=0.1),
            )
            parsed = json.loads(response.text or "{}")
            crop = str(parsed.get("crop", "")).lower().strip()
            if crop in allowed_crops:
                return crop
        except Exception as exc:
            from fastapi import HTTPException

            raise HTTPException(status_code=502, detail=f"Gemini Vision error: {exc}")
    return "rice"


def predict_second_ai(image_bytes: bytes, crop: str, local_hint: str | None = None, lang: str = "en") -> dict:
    """Ask Gemini to classify the photo strictly from the allowed list and provide reason + safe remedies."""
    allowed = CROP_DISEASES.get(crop, ["Healthy"]) + ["not sure"]
    active_model = get_active_second_ai_model()
    lang_label = "Malayalam" if lang == "ml" else "English"

    if settings.gemini_api_key:
        try:
            from google import genai
            from google.genai import types

            client = genai.Client(api_key=settings.gemini_api_key)
            prompt = (
                f"You are an agricultural plant pathology assistant for {crop} in Kerala. "
                f"Inspect this leaf/plant photo (EXIF stripped). "
                f"1) Choose ONLY ONE label from this exact list: {json.dumps(allowed)}. "
                f"If the image is unclear or does not match, respond with 'not sure'. "
                f"2) Give a short, clear 'reason' (1-2 sentences in {lang_label}) explaining what caused this problem based on the visible symptoms. "
                f"3) Give 2-3 practical, safe 'remedies' (a list of short bullet strings in {lang_label}, such as pruning infected leaves, field drainage, spacing, or balanced fertilizer — do NOT invent chemical pesticide doses). "
                f'Return strict JSON: {{"diagnosis": "<label>", "reason": "<text>", "remedies": ["<step 1>", "<step 2>"]}}.'
            )
            api_model = "gemini-3.5-flash-lite" if active_model in ("gemini-2.5-flash", "gemini-3.8-flash-free") else active_model
            response = client.models.generate_content(
                model=api_model,
                contents=[
                    types.Part.from_bytes(data=image_bytes, mime_type="image/jpeg"),
                    prompt,
                ],
                config=types.GenerateContentConfig(response_mime_type="application/json", temperature=0.1),
            )
            parsed = json.loads(response.text or "{}")
            diag = parsed.get("diagnosis", "not sure")
            if diag not in allowed:
                diag = "not sure"
            reason = str(parsed.get("reason") or "").strip()
            remedies = parsed.get("remedies") if isinstance(parsed.get("remedies"), list) else []
            remedies = [str(r).strip() for r in remedies if str(r).strip()]
            usage = getattr(response, "usage_metadata", None)
            t_in = int(getattr(usage, "prompt_token_count", 3000) or 3000)
            t_out = int(getattr(usage, "candidates_token_count", 500) or 500)
            return {
                "prediction": diag,
                "reason": reason,
                "remedies": remedies,
                "model_used": active_model,
                "tokens_in": t_in,
                "tokens_out": t_out,
                "estimated_cost_usd": estimate_cost_usd(active_model, t_in, t_out),
            }
        except Exception as exc:
            from fastapi import HTTPException

            raise HTTPException(status_code=502, detail=f"Gemini Vision error: {exc}")

    # Local demo fallback when no Gemini API key is configured or offline
    pred = local_hint if (local_hint in allowed) else "not sure"
    t_in, t_out = 2950, 480
    if pred == "Healthy":
        reason = "The leaves show uniform green colour without visible lesions or rot."
        remedies = ["Continue regular watering and balanced nutrition.", "Inspect leaves weekly for early spots."]
    else:
        reason = f"Visible spots or discolouration on the {crop} leaf match {pred}, often triggered by high humidity or fungal/bacterial spread."
        remedies = [
            "Remove and destroy heavily infected leaves to stop spread.",
            "Improve field drainage and avoid overcrowding or excess nitrogen.",
        ]
    return {
        "prediction": pred,
        "reason": reason,
        "remedies": remedies,
        "model_used": f"{active_model} (local-demo)",
        "tokens_in": t_in,
        "tokens_out": t_out,
        "estimated_cost_usd": estimate_cost_usd(active_model, t_in, t_out),
    }
