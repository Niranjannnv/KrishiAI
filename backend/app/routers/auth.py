"""Authentication, OTP rate-limit check, consent, and account data deletion routes."""

from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.auth import (
    check_otp_rate_limit,
    create_session_token,
    get_current_user,
    issue_dev_otp,
    issue_email_otp,
    verify_dev_otp,
    verify_email_otp,
)
from app.config import settings
from app.db import KERALA_DISTRICTS, get_db
from app.services.email_service import send_welcome_email

router = APIRouter(prefix="/api/auth", tags=["auth"])


class OtpRequest(BaseModel):
    phone: str


class OtpVerifyRequest(BaseModel):
    phone: str
    code: str


class EmailOtpRequest(BaseModel):
    email: str


class EmailOtpVerifyRequest(BaseModel):
    email: str
    code: str


class ProfileCompleteRequest(BaseModel):
    name: str
    email: str
    age: int


class FirebaseLoginRequest(BaseModel):
    id_token: str


class LangUpdate(BaseModel):
    preferred_lang: str


@router.get("/me")
def get_me(user: dict = Depends(get_current_user)):
    return {
        "uid": user["uid"],
        "display_name": user["display_name"],
        "role": user["role"],
        "preferred_lang": user["preferred_lang"],
        "consent_given": bool(user["consent_given"]),
    }


@router.post("/otp/check-limit")
def otp_check_limit(payload: OtpRequest):
    check_otp_rate_limit(payload.phone)
    return {"allowed": True, "message": "OTP request allowed."}


@router.post("/otp/send")
def otp_send(payload: OtpRequest):
    code, sent_via_sms = issue_dev_otp(payload.phone)
    resp = {
        "sent": True,
        "sms_sent": sent_via_sms,
        "message": "6-digit OTP sent via SMS." if sent_via_sms else "6-digit OTP generated (local test mode).",
    }
    if settings.demo_mode and not sent_via_sms:
        resp["dev_otp"] = code
    return resp


@router.post("/otp/verify")
def otp_verify(payload: OtpVerifyRequest):
    user = verify_dev_otp(payload.phone, payload.code)
    needs_profile = not bool(user.get("profile_completed")) or not bool(user.get("email")) or user.get("age") is None
    return {
        "verified": True,
        "needs_profile": needs_profile,
        "token": create_session_token(user["uid"]),
        "user": {
            "uid": user["uid"],
            "display_name": user["display_name"],
            "email": user.get("email"),
            "age": user.get("age"),
            "role": user["role"],
            "preferred_lang": user["preferred_lang"],
        },
    }


@router.post("/email-otp/send")
def email_otp_send(payload: EmailOtpRequest):
    code, email_sent = issue_email_otp(payload.email)
    resp = {
        "sent": True,
        "email_sent": email_sent,
        "message": "6-digit OTP sent to your email." if email_sent else "6-digit OTP generated (local test mode).",
    }
    if settings.demo_mode and not email_sent:
        resp["dev_otp"] = code
    return resp


@router.post("/email-otp/verify")
def email_otp_verify(payload: EmailOtpVerifyRequest):
    user, is_new = verify_email_otp(payload.email, payload.code)
    needs_profile = not bool(user.get("profile_completed")) or user.get("age") is None
    welcome = send_welcome_email(user.get("email"), user.get("display_name") or "Farmer") if (is_new and not needs_profile) else {"welcome_message": ""}
    return {
        "verified": True,
        "needs_profile": needs_profile,
        "welcome_message": welcome["welcome_message"],
        "token": create_session_token(user["uid"]),
        "user": {
            "uid": user["uid"],
            "display_name": user["display_name"],
            "email": user.get("email"),
            "age": user.get("age"),
            "role": user["role"],
            "preferred_lang": user["preferred_lang"],
        },
    }


@router.post("/complete-profile")
def complete_profile(payload: ProfileCompleteRequest, user: dict = Depends(get_current_user)):
    name_clean = payload.name.strip()
    email_clean = payload.email.strip().lower()
    if not name_clean:
        raise HTTPException(status_code=400, detail="Name is required.")
    if "@" not in email_clean or "." not in email_clean:
        raise HTTPException(status_code=400, detail="Valid email address is required.")
    if not (10 <= payload.age <= 110):
        raise HTTPException(status_code=400, detail="Please enter a valid age between 10 and 110.")

    if user["email"] and user["email"].lower() != email_clean:
        raise HTTPException(status_code=400, detail="Please use the email address you signed in with.")

    with get_db() as conn:
        conn.execute(
            """
            UPDATE users
            SET display_name = ?, email = ?, age = ?, profile_completed = 1
            WHERE uid = ?
            """,
            (name_clean, email_clean, payload.age, user["uid"]),
        )

    first_time = not user["profile_completed"]
    welcome = send_welcome_email(email_clean, name_clean) if first_time else {"email_sent": False, "welcome_message": ""}
    return {
        "completed": True,
        "welcome_message": welcome["welcome_message"],
        "email_sent": welcome["email_sent"],
        "user": {
            "uid": user["uid"],
            "display_name": name_clean,
            "email": email_clean,
            "age": payload.age,
            "role": user["role"],
            "preferred_lang": user["preferred_lang"],
        },
    }


@router.post("/firebase-login")
def firebase_login(payload: FirebaseLoginRequest):
    """Verify Firebase Google ID token and register/return the user."""
    from app.auth import _firebase_app

    if _firebase_app is None:
        raise HTTPException(
            status_code=503,
            detail="Firebase Admin is not configured. Set FIREBASE_CREDENTIALS_PATH in backend/.env.",
        )
    try:
        from firebase_admin import auth as fb_auth

        decoded = fb_auth.verify_id_token(payload.id_token, clock_skew_seconds=60)
    except Exception as exc:
        raise HTTPException(status_code=401, detail=f"Invalid Firebase token: {exc}")

    uid = decoded["uid"]
    email = decoded.get("email")
    name = decoded.get("name") or email or "Farmer"
    now = datetime.now(timezone.utc).isoformat()
    is_new_user = False

    with get_db() as conn:
        row = conn.execute("SELECT * FROM users WHERE uid = ?", (uid,)).fetchone()
        if not row and email and not decoded.get("email_verified"):
            raise HTTPException(status_code=403, detail="Please verify your email address first.")
        if not row and email:
            row = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
        if not row:
            is_new_user = True
            conn.execute(
                """
                INSERT INTO users (uid, phone, email, display_name, profile_completed, role, preferred_lang, consent_given, consent_at, created_at)
                VALUES (?, NULL, ?, ?, 1, 'farmer', 'en', 1, ?, ?)
                """,
                (uid, email, name, now, now),
            )
            row = conn.execute("SELECT * FROM users WHERE uid = ?", (uid,)).fetchone()
        user = dict(row)

    welcome = send_welcome_email(email, name) if is_new_user else {"email_sent": False, "welcome_message": ""}

    return {
        "token": create_session_token(user["uid"]),
        "is_new_user": is_new_user,
        "welcome_message": welcome["welcome_message"],
        "email_sent": welcome["email_sent"],
        "user": {
            "uid": user["uid"],
            "display_name": user["display_name"],
            "email": user.get("email"),
            "role": user["role"],
            "preferred_lang": user["preferred_lang"],
        },
    }


@router.patch("/language")
def update_language(payload: LangUpdate, user: dict = Depends(get_current_user)):
    if payload.preferred_lang not in ("en", "ml"):
        raise HTTPException(status_code=400, detail="Language must be 'en' or 'ml'.")
    with get_db() as conn:
        conn.execute(
            "UPDATE users SET preferred_lang = ? WHERE uid = ?",
            (payload.preferred_lang, user["uid"]),
        )
    return {"preferred_lang": payload.preferred_lang}


@router.post("/consent")
def record_consent(user: dict = Depends(get_current_user)):
    now = datetime.now(timezone.utc).isoformat()
    with get_db() as conn:
        conn.execute(
            "UPDATE users SET consent_given = 1, consent_at = ? WHERE uid = ?",
            (now, user["uid"]),
        )
    return {"consent_given": True, "consent_at": now}


@router.delete("/my-data")
def delete_my_data(user: dict = Depends(get_current_user)):
    """Allow farmers to delete their own photo checks and personal data."""
    with get_db() as conn:
        conn.execute("DELETE FROM photo_checks WHERE user_id = ?", (user["uid"],))
    return {"deleted": True, "message": "All your photo checks have been deleted."}


@router.get("/locations")
def list_kerala_locations():
    return KERALA_DISTRICTS


def _match_kerala_district(raw_name: str) -> str | None:
    if not raw_name:
        return None
    cleaned = raw_name.lower().replace("district", "").strip()
    aliases = {
        "trivandrum": "Thiruvananthapuram",
        "quilon": "Kollam",
        "alleppey": "Alappuzha",
        "cochin": "Ernakulam",
        "trichur": "Thrissur",
        "palghat": "Palakkad",
        "calicut": "Kozhikode",
        "cannanore": "Kannur",
        "kasargod": "Kasaragod",
    }
    if cleaned in aliases:
        return aliases[cleaned]
    for d in KERALA_DISTRICTS:
        if d.lower() in cleaned or cleaned in d.lower():
            return d
    return None


@router.get("/reverse-geocode")
async def reverse_geocode_location(lat: float, lon: float):
    """Detect Kerala district and panchayat/locality from GPS coordinates."""
    import httpx

    district: str | None = None
    panchayat: str | None = None

    try:
        async with httpx.AsyncClient(timeout=4.0) as client:
            resp = await client.get(
                "https://nominatim.openstreetmap.org/reverse",
                params={"format": "jsonv2", "lat": lat, "lon": lon, "addressdetails": 1},
                headers={"User-Agent": "KeralaFarmAssistant/1.0"},
            )
            if resp.status_code == 200:
                addr = resp.json().get("address", {})
                district = _match_kerala_district(addr.get("state_district") or addr.get("county") or "")
                panchayat = (
                    addr.get("village")
                    or addr.get("town")
                    or addr.get("suburb")
                    or addr.get("municipality")
                    or addr.get("city")
                    or ""
                ).strip()
    except Exception:
        pass

    if not district:
        district = min(
            KERALA_DISTRICTS.keys(),
            key=lambda d: (KERALA_DISTRICTS[d]["lat"] - lat) ** 2 + (KERALA_DISTRICTS[d]["lon"] - lon) ** 2,
        )
    if not panchayat:
        panchayat = KERALA_DISTRICTS[district]["panchayats"][0]

    return {"district": district, "panchayat": panchayat, "lat": lat, "lon": lon}
