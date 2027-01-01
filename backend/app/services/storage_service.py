"""Cloud photo storage (Supabase Storage) with local disk fallback."""

from pathlib import Path
import httpx

from app.config import settings


def save_plant_photo(check_id: str, clean_bytes: bytes) -> str:
    """Upload cleaned JPEG to Supabase Storage when configured; otherwise save locally."""
    filename = f"{check_id}.jpg"

    if settings.supabase_url and settings.supabase_service_key:
        base = settings.supabase_url.rstrip("/")
        headers = {
            "Authorization": f"Bearer {settings.supabase_service_key}",
            "apikey": settings.supabase_service_key,
        }
        try:
            # Ensure public bucket exists (ignore if already created)
            httpx.post(
                f"{base}/storage/v1/bucket",
                headers={**headers, "Content-Type": "application/json"},
                json={"id": "plant-photos", "name": "plant-photos", "public": True},
                timeout=6.0,
            )
            upload_resp = httpx.post(
                f"{base}/storage/v1/object/plant-photos/{filename}",
                headers={**headers, "Content-Type": "image/jpeg", "x-upsert": "true"},
                content=clean_bytes,
                timeout=10.0,
            )
            if upload_resp.status_code in (200, 201):
                return f"{base}/storage/v1/object/public/plant-photos/{filename}"
        except Exception:
            pass

    save_path = Path(settings.upload_dir) / filename
    save_path.parent.mkdir(parents=True, exist_ok=True)
    save_path.write_bytes(clean_bytes)
    return filename


def photo_url(image_path: str | None) -> str | None:
    if not image_path:
        return None
    return image_path if image_path.startswith("http") else f"/uploads/{image_path}"
