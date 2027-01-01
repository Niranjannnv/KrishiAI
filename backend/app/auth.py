"""Authentication, role-based access control, and OTP rate limiting."""

import hashlib
import hmac
import logging
import secrets
import time
import uuid
from collections import defaultdict
from datetime import datetime, timezone
from fastapi import Depends, Header, HTTPException, status

from app.config import settings
from app.db import get_db

# Simple in-memory OTP & Admin brute-force rate limiters
_otp_requests: dict[str, list[float]] = defaultdict(list)
_otp_codes: dict[str, dict] = {}
_admin_failed_attempts: list[float] = []


def multi_hash_password(password: str, salt_hex: str | None = None) -> str:
    """
    Uncrackable multi-stage password hash:
    Stage 1: scrypt (memory-hard, N=16384, r=8, p=1)
    Stage 2: PBKDF2-HMAC-SHA512 (600,000 iterations) with secret pepper
    Stage 3: HMAC-SHA512 keyed with secret pepper
    Format: v1$<salt_hex>$<digest_hex>
    """
    salt = bytes.fromhex(salt_hex) if salt_hex else secrets.token_bytes(32)
    pepper = settings.signing_key
    pw_bytes = password.encode("utf-8")

    stage1 = hashlib.scrypt(pw_bytes, salt=salt, n=16384, r=8, p=1, dklen=64)
    stage2 = hashlib.pbkdf2_hmac("sha512", stage1 + pepper, salt, 600_000, dklen=64)
    stage3 = hmac.new(pepper, stage2, hashlib.sha512).hexdigest()
    return f"v1${salt.hex()}${stage3}"


def verify_multi_hash_password(password: str, stored_hash: str) -> bool:
    """Constant-time verification of a multi-stage hashed password."""
    try:
        version, salt_hex, _ = stored_hash.split("$", 2)
        if version != "v1":
            return False
        candidate = multi_hash_password(password, salt_hex=salt_hex)
        return hmac.compare_digest(candidate, stored_hash)
    except Exception:
        return False


def admin_hash_key() -> str:
    """Name of the stored hash. It changes with the signing key, so a new key starts from the new password."""
    return f"admin_password_hash_{hashlib.sha256(settings.signing_key).hexdigest()[:12]}"


def get_or_init_admin_hash() -> str:
    """Load the stored multi-hashed admin password from DB, or initialize it on first run."""
    with get_db() as conn:
        row = conn.execute("SELECT value FROM app_settings WHERE key = ?", (admin_hash_key(),)).fetchone()
        if row:
            return row["value"]
        hashed = multi_hash_password(settings.first_admin_password)
        conn.execute(
            "INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)",
            (admin_hash_key(), hashed),
        )
        return hashed


def _sign(payload: str) -> str:
    return hmac.new(settings.signing_key, payload.encode("utf-8"), hashlib.sha256).hexdigest()


def _create_token(kind: str, uid: str, seconds: int) -> str:
    payload = f"{kind}.{uid}.{int(time.time()) + seconds}.{secrets.token_hex(16)}"
    return f"{payload}.{_sign(payload)}"


def create_session_token(uid: str) -> str:
    """Issue a signed login for a user, valid for 30 days."""
    return _create_token("usr", uid, 30 * 24 * 3600)


def create_admin_session_token() -> str:
    """Issue a signed admin login, valid for 12 hours."""
    return _create_token("adm", "demo-admin", 12 * 3600)


def verify_session_token(token: str) -> str | None:
    """Return the user ID from a signed user or admin login, or None."""
    payload, _, sig = token.rpartition(".")
    if not hmac.compare_digest(sig.encode(), _sign(payload).encode()):
        return None
    _, uid, expires_at, _ = payload.split(".")
    return uid if int(expires_at) > time.time() else None


def check_admin_rate_limit() -> None:
    """Lock out admin login after 5 failed attempts in 15 minutes."""
    now = time.time()
    recent = [t for t in _admin_failed_attempts if now - t < 900]
    _admin_failed_attempts[:] = recent
    if len(recent) >= 5:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many failed admin login attempts. Locked for 15 minutes.",
        )


def record_admin_failure() -> None:
    _admin_failed_attempts.append(time.time())

# Optional Firebase Admin SDK initialization
_firebase_app = None
if settings.firebase_credentials_json or settings.firebase_credentials_path:
    try:
        import json
        import firebase_admin
        from firebase_admin import credentials

        if settings.firebase_credentials_json:
            raw = settings.firebase_credentials_json.strip()
            info = json.loads(raw, strict=False)
            if isinstance(info.get("private_key"), str):
                info["private_key"] = info["private_key"].replace("\\n", "\n")
            cred = credentials.Certificate(info)
        else:
            cred = credentials.Certificate(settings.firebase_credentials_path)
        try:
            _firebase_app = firebase_admin.get_app()
        except ValueError:
            _firebase_app = firebase_admin.initialize_app(cred)
    except Exception as exc:
        _firebase_app = None
        logging.getLogger(__name__).error("Firebase setup failed: %s", type(exc).__name__)


def check_otp_rate_limit(phone: str) -> None:
    """Restrict OTP requests to Indian numbers (+91) and enforce hourly cap."""
    cleaned = phone.strip()
    if not cleaned.startswith("+91") or len(cleaned) != 13 or not cleaned[1:].isdigit():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only valid Indian mobile numbers (+91XXXXXXXXXX) are supported.",
        )
    _count_otp_request(cleaned)


def _count_otp_request(key: str) -> None:
    now = time.time()
    window = [t for t in _otp_requests[key] if now - t < 3600]
    _otp_requests[key] = window
    if len(window) >= settings.otp_rate_limit_per_hour:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many OTP requests. Please wait an hour before trying again.",
        )
    _otp_requests[key].append(now)


def issue_dev_otp(phone: str) -> tuple[str, bool]:
    """Generate a 6-digit OTP valid for 5 minutes; send real SMS via Fast2SMS if configured."""
    check_otp_rate_limit(phone)
    cleaned = phone.strip()
    code = f"{secrets.randbelow(900000) + 100000}"
    _otp_codes[cleaned] = {
        "code": code,
        "expires_at": time.time() + 300,
        "attempts": 0,
    }

    if settings.whatsapp_token and settings.whatsapp_phone_number_id:
        import httpx

        to_number = cleaned.lstrip("+")
        url = f"https://graph.facebook.com/v25.0/{settings.whatsapp_phone_number_id}/messages"
        headers = {
            "Authorization": f"Bearer {settings.whatsapp_token}",
            "Content-Type": "application/json",
        }
        try:
            resp = httpx.post(
                url,
                headers=headers,
                json={
                    "messaging_product": "whatsapp",
                    "to": to_number,
                    "type": "text",
                    "text": {"body": f"Your AI Farm Assistant OTP is: {code} (valid for 5 minutes)."},
                },
                timeout=8.0,
            )
            if resp.status_code in (200, 201):
                return code, True
        except Exception:
            pass
        # If WhatsApp token expired or failed, fall through to local/fallback mode instead of blocking login

    if settings.fast2sms_api_key:
        import httpx

        number_10 = cleaned.removeprefix("+91")
        resp = httpx.post(
            "https://www.fast2sms.com/dev/bulkV2",
            headers={"authorization": settings.fast2sms_api_key},
            json={"route": "otp", "variables_values": code, "numbers": number_10},
            timeout=8.0,
        )
        if resp.status_code != 200:
            raise HTTPException(status_code=502, detail="Failed to send SMS via Fast2SMS.")
        return code, True

    _refuse_unsent_code(cleaned)
    return code, False


def _refuse_unsent_code(key: str) -> None:
    """A code that was not delivered is useless, and must never be shown, outside demo mode."""
    if not settings.demo_mode:
        _otp_codes.pop(key, None)
        raise HTTPException(
            status_code=503, detail="We could not send your code. Please try Google sign-in or try again later."
        )


def verify_dev_otp(phone: str, code: str) -> dict:
    """Verify the 6-digit OTP and return/create the farmer user record."""
    cleaned = phone.strip()
    entry = _otp_codes.get(cleaned)
    if not entry:
        raise HTTPException(status_code=400, detail="No OTP requested for this number. Please send OTP first.")
    if time.time() > entry["expires_at"]:
        _otp_codes.pop(cleaned, None)
        raise HTTPException(status_code=400, detail="OTP expired. Please request a new one.")
    entry["attempts"] += 1
    if entry["attempts"] > 5:
        _otp_codes.pop(cleaned, None)
        raise HTTPException(status_code=429, detail="Too many wrong OTP attempts. Please request a new OTP.")
    if code.strip() != entry["code"]:
        raise HTTPException(status_code=400, detail="Invalid OTP code. Please check and try again.")

    _otp_codes.pop(cleaned, None)
    now = datetime.now(timezone.utc).isoformat()
    with get_db() as conn:
        row = conn.execute("SELECT * FROM users WHERE phone = ?", (cleaned,)).fetchone()
        if row:
            return dict(row)
        uid = f"phone-{uuid.uuid4().hex[:12]}"
        conn.execute(
            """
            INSERT INTO users (uid, phone, email, display_name, role, preferred_lang, consent_given, consent_at, created_at)
            VALUES (?, ?, NULL, ?, 'farmer', 'en', 1, ?, ?)
            """,
            (uid, cleaned, f"Farmer ({cleaned[-4:]})", now, now),
        )
        return dict(conn.execute("SELECT * FROM users WHERE uid = ?", (uid,)).fetchone())


def issue_email_otp(email: str) -> tuple[str, bool]:
    """Generate a 6-digit OTP for any email address and send it via SMTP if configured."""
    from app.services.email_service import send_otp_email

    cleaned = email.strip().lower()
    if "@" not in cleaned or "." not in cleaned:
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")
    _count_otp_request(f"email:{cleaned}")

    code = f"{secrets.randbelow(900000) + 100000}"
    _otp_codes[f"email:{cleaned}"] = {
        "code": code,
        "expires_at": time.time() + 300,
        "attempts": 0,
    }
    sent = send_otp_email(cleaned, code)
    if not sent:
        _refuse_unsent_code(f"email:{cleaned}")
    return code, sent


def verify_email_otp(email: str, code: str) -> tuple[dict, bool]:
    """Verify email OTP and return (user_dict, is_new_user)."""
    cleaned = email.strip().lower()
    key = f"email:{cleaned}"
    entry = _otp_codes.get(key)
    if not entry:
        raise HTTPException(status_code=400, detail="No OTP requested for this email. Please send OTP first.")
    if time.time() > entry["expires_at"]:
        _otp_codes.pop(key, None)
        raise HTTPException(status_code=400, detail="OTP expired. Please request a new one.")
    entry["attempts"] += 1
    if entry["attempts"] > 5:
        _otp_codes.pop(key, None)
        raise HTTPException(status_code=429, detail="Too many wrong OTP attempts. Please request a new OTP.")
    if code.strip() != entry["code"]:
        raise HTTPException(status_code=400, detail="Invalid OTP code. Please check and try again.")

    _otp_codes.pop(key, None)
    now = datetime.now(timezone.utc).isoformat()
    with get_db() as conn:
        row = conn.execute("SELECT * FROM users WHERE LOWER(email) = ?", (cleaned,)).fetchone()
        if row:
            return dict(row), False
        uid = f"email-{uuid.uuid4().hex[:12]}"
        name_guess = cleaned.split("@")[0].replace(".", " ").title()
        conn.execute(
            """
            INSERT INTO users (uid, phone, email, display_name, profile_completed, role, preferred_lang, consent_given, consent_at, created_at)
            VALUES (?, NULL, ?, ?, 0, 'farmer', 'en', 1, ?, ?)
            """,
            (uid, cleaned, name_guess, now, now),
        )
        return dict(conn.execute("SELECT * FROM users WHERE uid = ?", (uid,)).fetchone()), True


def get_current_user(authorization: str | None = Header(default=None)) -> dict:
    """Accept a signed login from this server, or a demo login in demo mode, and look up the user."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing authentication token.")

    token = authorization.removeprefix("Bearer ").strip()
    if settings.demo_mode and token in ("demo-farmer", "demo-officer", "demo-admin"):
        uid = token
    else:
        uid = verify_session_token(token)
    if not uid:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Please sign in again.")

    with get_db() as conn:
        row = conn.execute("SELECT * FROM users WHERE uid = ?", (uid,)).fetchone()
        if not row:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="User account not registered.")
        user = dict(row)
        if user["role"] in ("officer", "admin") and uid.startswith("phone-"):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Officers and admins cannot sign in with a phone number.",
            )
        return user


def require_role(*allowed_roles: str):
    """Dependency enforcing that the authenticated user holds one of the allowed roles."""

    def _guard(user: dict = Depends(get_current_user)) -> dict:
        if user["role"] not in allowed_roles:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions.")
        return user

    return _guard
