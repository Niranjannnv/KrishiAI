"""Every new farmer is welcomed once, by name."""

import pytest
from fastapi.testclient import TestClient

from app import auth
from app.main import app
from app.services import email_service

client = TestClient(app)


@pytest.fixture
def sent(monkeypatch):
    """Collect the emails instead of sending them."""
    emails = []

    def collect(**email):
        emails.append(email)
        return "code" not in email["subject"]  # an unsent code is shown in practice mode

    monkeypatch.setattr(email_service, "_send_email_payload", collect)
    return emails


def welcomes(sent):
    return [e for e in sent if e["subject"].startswith("Welcome")]


def test_a_code_sign_up_is_welcomed_once_with_the_typed_name(sent):
    email = "welcome-code@example.com"
    code = client.post("/api/auth/email-otp/send", json={"email": email}).json()["dev_otp"]
    login = client.post("/api/auth/email-otp/verify", json={"email": email, "code": code}).json()
    assert login["needs_profile"] is True
    assert welcomes(sent) == []  # the name is not known yet

    headers = {"Authorization": f"Bearer {login['token']}"}
    profile = {"name": "Asha", "email": email, "age": 40}
    first = client.post("/api/auth/complete-profile", json=profile, headers=headers).json()
    assert first["welcome_message"].startswith("Welcome to KrishiAI, Asha!")
    [mail] = welcomes(sent)
    assert mail["to_email"] == email
    assert "Welcome to KrishiAI, Asha" in mail["html_body"]

    again = client.post("/api/auth/complete-profile", json=profile, headers=headers).json()
    assert again["welcome_message"] == ""
    assert len(welcomes(sent)) == 1


def test_a_google_sign_up_is_welcomed_once_with_the_google_name(sent, monkeypatch):
    from firebase_admin import auth as fb_auth

    user = {"uid": "google-welcome", "email": "welcome-google@example.com", "email_verified": True, "name": "Ravi Menon"}
    monkeypatch.setattr(auth, "_firebase_app", object())
    monkeypatch.setattr(fb_auth, "verify_id_token", lambda *a, **k: user)

    first = client.post("/api/auth/firebase-login", json={"id_token": "x"}).json()
    assert first["welcome_message"].startswith("Welcome to KrishiAI, Ravi Menon!")
    [mail] = welcomes(sent)
    assert mail["to_email"] == user["email"]
    assert "Welcome to KrishiAI, Ravi Menon" in mail["html_body"]

    again = client.post("/api/auth/firebase-login", json={"id_token": "x"}).json()
    assert again["welcome_message"] == ""
    assert len(welcomes(sent)) == 1
