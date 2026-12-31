"""Deterministic 4-check safety gate for medicines. AI NEVER picks medicines or doses."""

from datetime import datetime, timedelta, timezone
from app.db import get_db


def is_chemical_banned(active_ingredient: str, conn) -> bool:
    """Check if the active ingredient matches any banned/restricted/cancelled pesticide."""
    rows = conn.execute("SELECT chemical_name FROM banned_pesticides").fetchall()
    ing_lower = active_ingredient.lower()
    return any(r["chemical_name"].lower() in ing_lower for r in rows)


def check_medicine_eligibility(med: dict, conn) -> tuple[bool, list[str]]:
    """Enforce all 4 safety checks from Page 4 of the plan."""
    reasons: list[str] = []

    if not med.get("cibrc_registered"):
        reasons.append("Not confirmed as CIB&RC registered for this crop and disease.")
    if med.get("banned_or_restricted") or is_chemical_banned(med.get("active_ingredient", ""), conn):
        reasons.append("Chemical is banned, restricted, or cancelled in India/Kerala.")
    if (
        not med.get("dose_per_hectare")
        or "unclear" in med["dose_per_hectare"].lower()
        or "confirm" in med["dose_per_hectare"].lower()
        or not med.get("water_volume")
        or "not specified" in med["water_volume"].lower()
        or med.get("waiting_days") is None
        or not med.get("source_name")
        or not med.get("source_page")
    ):
        reasons.append("Missing or unconfirmed dose, water volume, waiting days, or source page.")
    if not med.get("expert_signed_off"):
        reasons.append("Not yet checked and signed off by an agriculture expert.")

    return len(reasons) == 0, reasons


def get_approved_medicine_for_diagnosis(crop: str, disease: str) -> dict | None:
    """Return the first medicine that passes ALL 4 checks, or None (triggers Krishi Bhavan fallback)."""
    if not disease or disease.lower() in ("healthy", "not sure"):
        return None

    with get_db() as conn:
        rows = conn.execute(
            "SELECT * FROM medicines WHERE crop = ? AND LOWER(disease) = LOWER(?)",
            (crop, disease),
        ).fetchall()
        for row in rows:
            med = dict(row)
            ok, _ = check_medicine_eligibility(med, conn)
            if ok:
                return med
    return None


def get_staleness_warnings() -> list[dict]:
    """Warn admin if any medicine entry has not been rechecked for 3 months (90 days)."""
    cutoff = datetime.now(timezone.utc) - timedelta(days=90)
    warnings = []
    with get_db() as conn:
        rows = conn.execute("SELECT * FROM medicines").fetchall()
        for r in rows:
            med = dict(r)
            last = med.get("last_verified_at")
            if not last:
                warnings.append({"id": med["id"], "crop": med["crop"], "disease": med["disease"], "reason": "Never verified"})
            else:
                try:
                    dt = datetime.fromisoformat(last.replace("Z", "+00:00"))
                    if dt < cutoff:
                        warnings.append({"id": med["id"], "crop": med["crop"], "disease": med["disease"], "reason": "Not rechecked in >90 days"})
                except ValueError:
                    pass
    return warnings
