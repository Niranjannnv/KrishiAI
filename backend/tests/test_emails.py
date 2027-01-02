"""The emails that farmers receive."""

import re

from app.services.email_service import _build_otp_html, _build_welcome_html


def shown_text(page: str) -> str:
    return re.sub(r"<[^>]+>", "", page.split("<body", 1)[1])


def test_the_code_can_be_copied_in_one_piece():
    assert shown_text(_build_otp_html("482913")).count("482913") == 1


def test_the_code_email_says_only_what_a_sign_in_needs():
    text = shown_text(_build_otp_html("482913"))
    assert "5 minutes" in text
    assert "Never share" in text
    assert "spraying" not in text


def test_the_welcome_email_keeps_the_safety_note_and_opens_the_site():
    page = _build_welcome_html("Test Farmer")
    assert "before buying or spraying" in page
    assert 'href="https://krishi-ai-gold.vercel.app/farmer"' in page


def test_a_name_cannot_add_html_to_the_welcome_email():
    page = _build_welcome_html("<img src=x>")
    assert "<img src=x>" not in page
    assert "&lt;img src=x&gt;" in page
