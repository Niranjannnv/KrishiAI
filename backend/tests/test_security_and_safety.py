"""Each test here is a hole that was open on the live app."""

import asyncio
import hashlib
import hmac
import io
import time

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app import auth
from app.config import Settings, settings
from app.db import get_db, init_db
from app.main import app
from app.routers import checks
from app.services import gemini_service, weather_service
from app.services.local_model import predict_local_model
from app.services.medicine_service import get_approved_medicine_for_diagnosis

client = TestClient(app)
GOOD_KEY = "k" * 40
GOOD_PASSWORD = "a-long-private-password"


def bearer(token):
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture(autouse=True)
def fresh_limits():
    auth._otp_requests.clear()
    auth._admin_failed_attempts.clear()


@pytest.fixture
def production(monkeypatch):
    monkeypatch.setattr(settings, "env", "production")
    monkeypatch.setattr(settings, "admin_secret_pepper", GOOD_KEY)
    monkeypatch.setattr(settings, "admin_initial_password", GOOD_PASSWORD)


def photo():
    img = Image.effect_noise((256, 256), 90).convert("RGB")
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    return buf.getvalue()


def send_photo(token="demo-farmer", lang="en"):
    return client.post(
        "/api/checks",
        headers=bearer(token),
        data={"lat": "9.4981", "lon": "76.3388", "lang": lang},
        files={"photo": ("leaf.jpg", photo(), "image/jpeg")},
    )


@pytest.fixture
def ai_says(monkeypatch):
    def _set(crop="Rice (Paddy)", problem="Blast", local=("not sure", 0.0)):
        monkeypatch.setattr(
            checks, "analyze_plant_with_ai",
            lambda *a, **k: {
                "crop": crop, "crop_confident": True, "problem": problem, "reason": "Spots.",
                "remedies": ["Remove sick leaves."], "model_used": "test", "tokens_in": 1,
                "tokens_out": 1, "estimated_cost_usd": 0.0,
            },
        )
        monkeypatch.setattr(checks, "predict_local_model", lambda *a, **k: local)
    return _set


# Login


@pytest.mark.parametrize("token", ["demo-admin", "demo-officer", "demo-farmer"])
def test_demo_logins_are_refused_in_production(production, token):
    assert client.get("/api/auth/me", headers=bearer(token)).status_code == 401


def test_demo_logins_are_refused_on_render_even_if_env_was_forgotten(monkeypatch):
    monkeypatch.setattr(settings, "render", True)
    monkeypatch.setattr(settings, "admin_secret_pepper", GOOD_KEY)
    assert client.get("/api/auth/me", headers=bearer("demo-admin")).status_code == 401


def test_demo_mode_is_off_unless_asked_for(monkeypatch):
    monkeypatch.delenv("LOCAL_FALLBACK")
    assert Settings(_env_file=None).demo_mode is False


def test_user_id_alone_is_not_a_login():
    sent = client.post("/api/auth/email-otp/send", json={"email": "idonly@example.com"}).json()
    done = client.post(
        "/api/auth/email-otp/verify", json={"email": "idonly@example.com", "code": sent["dev_otp"]}
    ).json()
    assert client.get("/api/auth/me", headers=bearer(done["user"]["uid"])).status_code == 401
    assert client.get("/api/auth/me", headers=bearer(done["token"])).status_code == 200


def test_user_token_cannot_be_changed_or_turned_into_admin():
    token = auth.create_session_token("demo-farmer")
    assert client.get("/api/auth/me", headers=bearer(token)).status_code == 200
    swapped = token.replace("demo-farmer", "demo-admin")
    assert client.get("/api/auth/me", headers=bearer(swapped)).status_code == 401
    assert client.get("/api/auth/me", headers=bearer("adm" + token[3:])).status_code == 401


def test_old_user_token_expires(monkeypatch):
    token = auth.create_session_token("demo-farmer")
    later = time.time() + 31 * 24 * 3600
    monkeypatch.setattr(auth.time, "time", lambda: later)
    assert client.get("/api/auth/me", headers=bearer(token)).status_code == 401


def test_admin_token_signed_with_the_old_public_key_is_refused():
    old_public_key = b"krishiai-kerala-admin-pepper-2026-x9q"
    payload = f"demo-admin.{int(time.time()) + 999}.abc"
    sig = hmac.new(old_public_key, payload.encode(), hashlib.sha256).hexdigest()
    assert client.get("/api/auth/me", headers=bearer(f"adm.{payload}.{sig}")).status_code == 401


def test_new_key_lets_the_owner_in_with_the_new_password(production):
    """The stored hash from the old key must not lock the owner out."""
    assert client.post("/api/admin/login", json={"password": "KrishiAdmin@2026!"}).status_code == 401
    ok = client.post("/api/admin/login", json={"password": GOOD_PASSWORD})
    assert ok.status_code == 200
    assert client.get("/api/admin/metrics", headers=bearer(ok.json()["token"])).status_code == 200


@pytest.mark.parametrize(
    "key,password",
    [
        ("", GOOD_PASSWORD),
        ("short", GOOD_PASSWORD),
        ("krishiai-kerala-admin-pepper-2026-x9q", GOOD_PASSWORD),
        (GOOD_KEY, ""),
        (GOOD_KEY, "short"),
        (GOOD_KEY, "KrishiAdmin@2026!"),
    ],
)
def test_server_refuses_to_start_with_missing_or_public_secrets(key, password):
    s = Settings(_env_file=None, env="production", admin_secret_pepper=key, admin_initial_password=password)
    with pytest.raises(RuntimeError, match="ADMIN_"):
        s.require_private_secrets()


def test_server_starts_with_private_secrets():
    Settings(
        _env_file=None, env="production", admin_secret_pepper=GOOD_KEY, admin_initial_password=GOOD_PASSWORD
    ).require_private_secrets()


@pytest.mark.parametrize(
    "path,body",
    [
        ("/api/auth/otp/send", {"phone": "+919876511111"}),
        ("/api/auth/email-otp/send", {"email": "someone@example.com"}),
    ],
)
def test_login_code_is_never_sent_back_in_production(production, path, body):
    res = client.post(path, json=body)
    assert res.status_code == 503
    assert "dev_otp" not in res.text


def test_email_codes_have_an_hourly_limit():
    body = {"email": "many@example.com"}
    codes = [client.post("/api/auth/email-otp/send", json=body).status_code for _ in range(6)]
    assert codes == [200] * 5 + [429]


def test_phone_only_account_cannot_act_as_officer(production):
    with get_db() as conn:
        conn.execute(
            "INSERT OR IGNORE INTO users (uid, display_name, role, created_at) VALUES ('phone-officer', 'P', 'officer', '2026')"
        )
    token = auth.create_session_token("phone-officer")
    assert client.get("/api/officer/queue", headers=bearer(token)).status_code == 403


def test_health_page_does_not_show_internal_errors():
    assert "firebase_error" not in client.get("/api/health").json()


def email_login(email):
    sent = client.post("/api/auth/email-otp/send", json={"email": email}).json()
    return client.post("/api/auth/email-otp/verify", json={"email": email, "code": sent["dev_otp"]}).json()


@pytest.mark.parametrize("verified,status", [(True, 200), (False, 403)])
def test_google_login_opens_an_existing_account_only_with_a_verified_email(monkeypatch, verified, status):
    from firebase_admin import auth as fb_auth

    email = f"google-{verified}@example.com".lower()
    uid = email_login(email)["user"]["uid"]
    monkeypatch.setattr(auth, "_firebase_app", object())
    monkeypatch.setattr(
        fb_auth, "verify_id_token", lambda *a, **k: {"uid": "g1", "email": email, "email_verified": verified}
    )
    res = client.post("/api/auth/firebase-login", json={"id_token": "x"})
    assert res.status_code == status
    if verified:
        assert client.get("/api/auth/me", headers=bearer(res.json()["token"])).json()["uid"] == uid


def test_verified_email_cannot_be_swapped_for_someone_elses():
    token = email_login("mine@example.com")["token"]
    body = {"name": "A", "email": "theirs@example.com", "age": 30}
    assert client.post("/api/auth/complete-profile", headers=bearer(token), json=body).status_code == 400
    body["email"] = "Mine@example.com"
    assert client.post("/api/auth/complete-profile", headers=bearer(token), json=body).status_code == 200


# Medicine


def test_no_medicine_is_approved_without_a_real_expert():
    assert get_approved_medicine_for_diagnosis("rice", "Blast") is None


def test_restart_removes_the_fake_approval_from_an_existing_database():
    with get_db() as conn:
        conn.execute(
            "UPDATE medicines SET expert_signed_off = 1, signed_off_by = 'demo-officer' WHERE id = 'med-rice-blast'"
        )
    init_db()
    with get_db() as conn:
        row = conn.execute("SELECT expert_signed_off FROM medicines WHERE id = 'med-rice-blast'").fetchone()
    assert row["expert_signed_off"] == 0


def test_tricyclazole_cannot_be_signed_off():
    res = client.post("/api/admin/medicines/med-rice-blast/sign-off", headers=bearer("demo-admin"))
    assert res.status_code == 400
    assert "banned" in res.json()["detail"].lower()


def test_old_check_no_longer_shows_a_medicine_that_lost_approval(ai_says):
    ai_says(local=("Blast", 0.9))
    check_id = send_photo().json()["id"]
    with get_db() as conn:
        conn.execute("UPDATE photo_checks SET medicine_id = 'med-rice-blast' WHERE id = ?", (check_id,))
    mine = client.get("/api/checks/mine", headers=bearer("demo-farmer")).json()
    assert "Tricyclazole" not in str(next(c for c in mine if c["id"] == check_id))


# Photo answers


def test_missing_model_gives_no_opinion():
    assert predict_local_model(photo(), "rice") == ("not sure", 0.0)


def test_no_invented_answer_when_the_ai_key_is_missing(production):
    token = auth.create_session_token("demo-farmer")
    res = send_photo(token)
    assert res.status_code == 503
    assert "Gemini" not in res.text


def test_ai_error_does_not_reach_the_farmer(monkeypatch):
    monkeypatch.setattr(settings, "gemini_api_key", "not-a-real-key")

    def broken(*a, **k):
        raise ValueError("secret detail")

    from google import genai
    monkeypatch.setattr(genai, "Client", broken)
    with pytest.raises(Exception) as err:
        gemini_service.analyze_plant_with_ai(photo())
    assert "secret detail" not in str(err.value.detail)
    assert "Gemini" not in str(err.value.detail)


@pytest.mark.parametrize(
    "crop,local",
    [
        ("Rice (Paddy)", ("not sure", 0.0)),
        ("Rice (Paddy)", ("Brown Spot", 0.95)),
        ("Rice (Paddy)", ("Blast", 0.5)),
        ("Tomato", ("not sure", 0.0)),
    ],
)
def test_doubtful_photo_goes_to_an_officer(ai_says, crop, local):
    ai_says(crop=crop, local=local)
    body = send_photo().json()
    assert body["status"] == "pending_officer"
    assert "not confirmed" in body["problem"]
    assert body["treatment"]["type"] == "pending_officer"
    queue = client.get("/api/officer/queue", headers=bearer("demo-officer")).json()
    assert body["id"] in [q["id"] for q in queue]


def test_unconfirmed_healthy_is_not_shown_as_all_clear(ai_says):
    ai_says(problem="Healthy")
    body = send_photo().json()
    assert body["treatment"]["type"] == "pending_officer"


def test_answer_is_confirmed_when_both_ais_agree_and_are_sure(ai_says):
    ai_says(local=("Blast", 0.9))
    body = send_photo().json()
    assert body["status"] == "auto_approved"
    assert body["problem"] == "Blast"


def test_officer_can_answer_a_rice_photo_and_old_advice_is_dropped(ai_says):
    ai_says()
    check_id = send_photo().json()["id"]
    url = f"/api/officer/queue/{check_id}/resolve"
    assert client.post(url, headers=bearer("demo-officer"), json={"final_diagnosis": "Nonsense"}).status_code == 400
    assert client.post(url, headers=bearer("demo-officer"), json={"final_diagnosis": "Brown Spot"}).status_code == 200
    mine = client.get("/api/checks/mine", headers=bearer("demo-farmer")).json()
    row = next(c for c in mine if c["id"] == check_id)
    assert row["status"] == "officer_resolved"
    assert row["problem"] == "Brown Spot"
    assert row["reason"] == "" and row["remedies"] == []


def test_officer_can_answer_other_crops_from_the_choices_given(ai_says):
    ai_says(crop="Tomato", problem="Early Blight")
    check_id = send_photo().json()["id"]
    queue = client.get("/api/officer/queue", headers=bearer("demo-officer")).json()
    choices = next(q for q in queue if q["id"] == check_id)["choices"]
    assert choices == ["Early Blight", "Healthy", "Not on our list", "Photo not clear"]
    res = client.post(
        f"/api/officer/queue/{check_id}/resolve",
        headers=bearer("demo-officer"), json={"final_diagnosis": "Early Blight"},
    )
    assert res.status_code == 200
    mine = client.get("/api/checks/mine", headers=bearer("demo-farmer")).json()
    assert next(c for c in mine if c["id"] == check_id)["remedies"] == ["Remove sick leaves."]


# Weather


class _Down:
    def __init__(self, *a, **k): ...
    async def __aenter__(self): raise OSError("no network")
    async def __aexit__(self, *a): ...


@pytest.mark.parametrize("lang,text", [("en", "not available"), ("ml", "ലഭ്യമല്ല")])
def test_weather_failure_is_never_called_clear(monkeypatch, lang, text):
    monkeypatch.setattr(weather_service.httpx, "AsyncClient", _Down)
    got = asyncio.run(weather_service.fetch_weather_advice(9.5, 76.3, lang=lang))
    assert got["should_wait"] is True
    assert text in got["advice"]
    assert got["monthly_summary"] == ""
    assert weather_service.build_crop_weather_precautions("Rice", got, lang=lang) == ""
