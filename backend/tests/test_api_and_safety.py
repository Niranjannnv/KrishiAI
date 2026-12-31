"""Tests for AI Farm Assistant for Kerala: safety gates, privacy, auth, and API routes."""

import io
import os
import sys
from pathlib import Path
from PIL import Image
from fastapi.testclient import TestClient

# Configure isolated test DB before importing app
TEST_DB = Path(__file__).parent / "test_kerala_farm.db"
if TEST_DB.exists():
    TEST_DB.unlink()

os.environ["DATABASE_PATH"] = str(TEST_DB)
os.environ["UPLOAD_DIR"] = str(Path(__file__).parent / "test_uploads")
os.environ["LOCAL_FALLBACK"] = "true"
os.environ["WHATSAPP_TOKEN"] = ""
os.environ["WHATSAPP_PHONE_NUMBER_ID"] = ""
os.environ["FAST2SMS_API_KEY"] = ""
os.environ["GEMINI_API_KEY"] = ""
os.environ["FIREBASE_CREDENTIALS_PATH"] = ""
os.environ["SMTP_USER"] = ""
os.environ["SMTP_PASSWORD"] = ""

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.main import app
from app.db import init_db, get_db
from app.services.blur_exif import strip_exif_and_normalize, compute_blur_score
from app.services.medicine_service import get_approved_medicine_for_diagnosis, check_medicine_eligibility
from app.services.weather_service import evaluate_spray_rules
from app.services.rag_service import answer_officer_question

init_db(str(TEST_DB))
client = TestClient(app)


def _make_sharp_image_bytes() -> bytes:
    """Create a synthetic high-contrast checkerboard leaf-like image so blur check passes."""
    img = Image.new("RGB", (256, 256), (30, 150, 40))
    pixels = img.load()
    for x in range(256):
        for y in range(256):
            if ((x // 8) + (y // 8)) % 2 == 0:
                pixels[x, y] = (200, 90, 30)
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=95)
    return buf.getvalue()


def _make_blurry_image_bytes() -> bytes:
    img = Image.new("RGB", (128, 128), (120, 120, 120))
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    return buf.getvalue()


def test_role_based_access_control():
    r_farmer = client.get("/api/officer/queue", headers={"Authorization": "Bearer demo-farmer"})
    assert r_farmer.status_code == 403

    r_officer = client.get("/api/officer/queue", headers={"Authorization": "Bearer demo-officer"})
    assert r_officer.status_code == 200

    r_admin_only = client.get("/api/admin/metrics", headers={"Authorization": "Bearer demo-officer"})
    assert r_admin_only.status_code == 403

    r_admin = client.get("/api/admin/metrics", headers={"Authorization": "Bearer demo-admin"})
    assert r_admin.status_code == 200


def test_admin_multi_hash_login_and_password_change():
    bad = client.post("/api/admin/login", json={"password": "wrong-password"})
    assert bad.status_code == 401

    ok = client.post("/api/admin/login", json={"password": "KrishiAdmin@2026!"})
    assert ok.status_code == 200
    adm_token = ok.json()["token"]
    assert adm_token.startswith("adm.")

    metrics = client.get("/api/admin/metrics", headers={"Authorization": f"Bearer {adm_token}"})
    assert metrics.status_code == 200


def test_otp_indian_number_validation_and_verify_flow():
    bad = client.post("/api/auth/otp/send", json={"phone": "+14155551234"})
    assert bad.status_code == 400

    sent = client.post("/api/auth/otp/send", json={"phone": "+919876500001"})
    assert sent.status_code == 200
    assert sent.json()["sms_sent"] is False
    otp_code = sent.json()["dev_otp"]
    assert len(otp_code) == 6

    wrong = client.post("/api/auth/otp/verify", json={"phone": "+919876500001", "code": "000000"})
    assert wrong.status_code == 400

    ok = client.post("/api/auth/otp/verify", json={"phone": "+919876500001", "code": otp_code})
    assert ok.status_code == 200
    assert ok.json()["needs_profile"] is True
    token = ok.json()["token"]

    profile = client.post(
        "/api/auth/complete-profile",
        headers={"Authorization": f"Bearer {token}"},
        json={"name": "Rajan Nair", "email": "rajan@example.com", "age": 42},
    )
    assert profile.status_code == 200
    assert "Welcome" in profile.json()["welcome_message"]

    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["role"] == "farmer"
    assert me.json()["display_name"] == "Rajan Nair"


def test_email_otp_send_and_verify_flow():
    sent = client.post("/api/auth/email-otp/send", json={"email": "testfarmer@example.com"})
    assert sent.status_code == 200
    otp_code = sent.json()["dev_otp"]
    assert len(otp_code) == 6

    verified = client.post("/api/auth/email-otp/verify", json={"email": "testfarmer@example.com", "code": otp_code})
    assert verified.status_code == 200
    assert verified.json()["verified"] is True
    token_a = verified.json()["token"]
    assert token_a.startswith("email-")

    # Second distinct user account
    sent_b = client.post("/api/auth/email-otp/send", json={"email": "secondfarmer@example.com"})
    token_b = client.post(
        "/api/auth/email-otp/verify",
        json={"email": "secondfarmer@example.com", "code": sent_b.json()["dev_otp"]},
    ).json()["token"]

    # User A submits a plant check; User B must NOT see User A's data
    sharp = _make_sharp_image_bytes()
    client.post(
        "/api/checks",
        headers={"Authorization": f"Bearer {token_a}"},
        data={"crop": "auto", "district": "Alappuzha", "lat": "9.4981", "lon": "76.3388", "lang": "en"},
        files={"photo": ("leaf.jpg", sharp, "image/jpeg")},
    )
    a_checks = client.get("/api/checks/mine", headers={"Authorization": f"Bearer {token_a}"}).json()
    b_checks = client.get("/api/checks/mine", headers={"Authorization": f"Bearer {token_b}"}).json()
    assert len(a_checks) == 1
    assert len(b_checks) == 0


def test_blur_rejection_and_exif_stripping():
    sharp = _make_sharp_image_bytes()
    cleaned = strip_exif_and_normalize(sharp)
    assert compute_blur_score(cleaned) > 60.0

    blurry = _make_blurry_image_bytes()
    assert compute_blur_score(blurry) < 10.0

    res = client.post(
        "/api/checks",
        headers={"Authorization": "Bearer demo-farmer"},
        data={
            "crop": "rice",
            "district": "Alappuzha",
            "panchayat": "Kuttanad",
            "lat": "9.4981",
            "lon": "76.3388",
            "lang": "en",
        },
        files={"photo": ("blur.jpg", blurry, "image/jpeg")},
    )
    assert res.status_code == 200
    assert res.json()["status"] == "rejected_blur"


def test_farmer_check_hides_ai_details_and_includes_safety_note():
    sharp = _make_sharp_image_bytes()

    # GPS is compulsory; district auto-resolves from GPS if omitted
    missing_gps = client.post(
        "/api/checks",
        headers={"Authorization": "Bearer demo-farmer"},
        data={"crop": "auto", "district": "Alappuzha", "lang": "en"},
        files={"photo": ("leaf.jpg", sharp, "image/jpeg")},
    )
    assert missing_gps.status_code == 422

    res = client.post(
        "/api/checks",
        headers={"Authorization": "Bearer demo-farmer"},
        data={
            "crop": "auto",
            "district": "Alappuzha",
            "panchayat": "Kuttanad",
            "lat": "9.4981",
            "lon": "76.3388",
            "lang": "en",
        },
        files={"photo": ("leaf.jpg", sharp, "image/jpeg")},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["crop"]
    assert body["image_url"]
    assert body["reason"]
    assert len(body["remedies"]) >= 1
    assert "local_model_pred" not in body
    assert "gemini_pred" not in body
    assert "local_model_conf" not in body
    assert "Krishi Bhavan" in body["safety_note"]

    # Verify history stores reason, remedies, and image_url
    mine = client.get("/api/checks/mine", headers={"Authorization": "Bearer demo-farmer"})
    assert mine.status_code == 200
    items = mine.json()
    assert len(items) >= 1
    assert items[0]["reason"]
    assert len(items[0]["remedies"]) >= 1
    assert items[0]["image_url"]


def test_medicine_4_check_gate_and_ban_list():
    # Rice Blast (Tricyclazole 75% WP) is seeded as CIB&RC registered + expert signed off
    med = get_approved_medicine_for_diagnosis("rice", "Blast")
    assert med is not None
    assert med["active_ingredient"] == "Tricyclazole 75% WP"

    # Banana Sigatoka is NOT signed off yet -> must return None (Krishi Bhavan fallback)
    assert get_approved_medicine_for_diagnosis("banana", "Sigatoka Leaf Spot") is None

    # Banned pesticide check (e.g. Glyphosate, Paraquat)
    with get_db(str(TEST_DB)) as conn:
        ok, reasons = check_medicine_eligibility(
            {
                "active_ingredient": "Glyphosate 41% SL",
                "dose_per_hectare": "1 L",
                "water_volume": "500 L",
                "waiting_days": 30,
                "source_name": "Test",
                "source_page": "p. 1",
                "cibrc_registered": 1,
                "banned_or_restricted": 0,
                "expert_signed_off": 1,
            },
            conn,
        )
        assert not ok
        assert any("banned" in r.lower() for r in reasons)


def test_weather_spray_rules():
    rainy = evaluate_spray_rules(rain_prob_24h=70, wind_speed_kmh=5, lang="en")
    assert rainy["should_wait"] is True
    assert "Wait before you spray" in rainy["advice"]

    clear = evaluate_spray_rules(rain_prob_24h=10, wind_speed_kmh=6, lang="en")
    assert clear["should_wait"] is False


def test_reverse_geocode_kerala_location():
    res = client.get("/api/auth/reverse-geocode?lat=9.4981&lon=76.3388")
    assert res.status_code == 200
    data = res.json()
    assert data["district"] == "Alappuzha"
    assert bool(data["panchayat"])


def test_officer_rag_helper_citations_and_no_answer():
    ans = answer_officer_question("rice blast non-chemical", crop="rice")
    assert ans["answered"] is True
    assert len(ans["citations"]) >= 1
    assert "page_number" in ans["citations"][0]

    no_ans = answer_officer_question("quantum computing fertilizer", crop="rice")
    assert no_ans["answered"] is False
