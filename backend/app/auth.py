"""Authentication, role-based access control, and OTP rate limiting."""

import hashlib
import hmac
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
    pepper = settings.admin_secret_pepper.encode("utf-8")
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


def get_or_init_admin_hash() -> str:
    """Load the stored multi-hashed admin password from DB, or initialize it on first run."""
    with get_db() as conn:
        row = conn.execute("SELECT value FROM app_settings WHERE key = 'admin_password_hash'").fetchone()
        if row:
            return row["value"]
        hashed = multi_hash_password(settings.admin_initial_password)
        conn.execute(
            "INSERT OR REPLACE INTO app_settings (key, value) VALUES ('admin_password_hash', ?)",
            (hashed,),
        )
        return hashed


def create_admin_session_token() -> str:
    """Issue a signed HMAC-SHA256 admin session token valid for 12 hours."""
    exp = int(time.time()) + 12 * 3600
    nonce = secrets.token_hex(16)
    payload = f"demo-admin.{exp}.{nonce}"
    sig = hmac.new(
        settings.admin_secret_pepper.encode("utf-8"),
        payload.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    return f"adm.{payload}.{sig}"


def verify_admin_session_token(token: str) -> str | None:
    """Verify signed admin session token and return 'demo-admin' if valid."""
    try:
        prefix, uid, exp_str, nonce, sig = token.split(".", 4)
        if prefix != "adm" or uid != "demo-admin":
            return None
        if int(exp_str) < int(time.time()):
            return None
        payload = f"{uid}.{exp_str}.{nonce}"
        expected = hmac.new(
            settings.admin_secret_pepper.encode("utf-8"),
            payload.encode("utf-8"),
            hashlib.sha256,
        ).hexdigest()
        if hmac.compare_digest(sig, expected):
            return uid
    except Exception:
        return None
    return None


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
_firebase_init_error = ""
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
        _firebase_init_error = str(exc)


def check_otp_rate_limit(phone: str) -> None:
    """Restrict OTP requests to Indian numbers (+91) and enforce hourly cap."""
    cleaned = phone.strip()
    if not cleaned.startswith("+91") or len(cleaned) != 13 or not cleaned[1:].isdigit():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only valid Indian mobile numbers (+91XXXXXXXXXX) are supported.",
        )
    now = time.time()
    window = [t for t in _otp_requests[cleaned] if now - t < 3600]
    _otp_requests[cleaned] = window
    if len(window) >= settings.otp_rate_limit_per_hour:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many OTP requests. Please wait an hour before trying again.",
        )
    _otp_requests[cleaned].append(now)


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

    return code, False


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

    code = f"{secrets.randbelow(900000) + 100000}"
    _otp_codes[f"email:{cleaned}"] = {
        "code": code,
        "expires_at": time.time() + 300,
        "attempts": 0,
    }
    sent = send_otp_email(cleaned, code)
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
    """Verify Firebase ID token or local demo bearer token and look up user role."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing authentication token.")

    token = authorization.removeprefix("Bearer ").strip()
    uid: str | None = None

    # 0. Signed Admin session token (from multi-hashed password login)
    if token.startswith("adm."):
        admin_uid = verify_admin_session_token(token)
        if not admin_uid:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired admin session.")
        uid = admin_uid
    # 1. Local dev fallback tokens (e.g. "demo-farmer", "demo-officer", "demo-admin", "phone-...", "email-...")
    elif settings.local_fallback and (token.startswith("demo-") or token.startswith("phone-") or token.startswith("email-")):
        uid = token
    elif _firebase_app is not None:
        try:
            from firebase_admin import auth as fb_auth

            decoded = fb_auth.verify_id_token(token, clock_skew_seconds=60)
            uid = decoded["uid"]
            # Enforce plan rule: officers and admins must use Google login, not phone-only OTP
            provider = decoded.get("firebase", {}).get("sign_in_provider")
        except Exception as exc:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=f"Invalid Firebase token: {exc}")
    else:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication provider not configured.")

    with get_db() as conn:
        row = conn.execute("SELECT * FROM users WHERE uid = ?", (uid,)).fetchone()
        if not row:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="User account not registered.")
        user = dict(row)
        if not settings.local_fallback and _firebase_app is not None:
            if user["role"] in ("officer", "admin") and provider == "phone":
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Officers and admins must sign in with Google, not phone-only OTP.",
                )
        return user


def require_role(*allowed_roles: str):
    """Dependency enforcing that the authenticated user holds one of the allowed roles."""

    def _guard(user: dict = Depends(get_current_user)) -> dict:
        if user["role"] not in allowed_roles:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions.")
        return user

    return _guard
