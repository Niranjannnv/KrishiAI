"""HTML email templates and delivery via HTTPS webhook (Render) or SMTP (local)."""

from email.message import EmailMessage
import html
import logging
import smtplib

from app.config import settings

logger = logging.getLogger(__name__)


def build_welcome_message(name: str) -> str:
    display = name.strip() or "Farmer"
    return (
        f"Welcome to KrishiAI · Kerala Farm Assistant, {display}! "
        "Your account is ready. You can now scan crop leaves, get instant reasons and remedies, "
        "check 30-day weather precautions, and download PDF/PNG crop health reports."
    )


# Mail apps load the picture from the live site, and the button opens it.
SITE = "https://krishi-ai-gold.vercel.app"

# The same colours as the website. Plain colours only: in dark mode some mail apps change a
# plain background together with its text, but leave a gradient and make the text unreadable.
_NIGHT = "#0B0909"
_SURFACE = "#161318"
_LINE = "#37313F"
_INK = "#F6F4FA"
_SOFT = "#B8B2C4"
_LAVENDER = "#B9A7FF"
_FONT = "Geist,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif"


def _wrap_email(preview: str, headline: str, subline: str, body_html: str, footer: str) -> str:
    """The frame that every email shares. `preview` is the line that an inbox shows after the subject."""
    return f"""<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="color-scheme" content="dark" />
    <meta name="supported-color-schemes" content="dark" />
  </head>
  <body bgcolor="{_NIGHT}" style="margin:0;padding:0;background-color:{_NIGHT};font-family:{_FONT};color:{_INK};">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">{preview}</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="{_NIGHT}" style="background-color:{_NIGHT};">
      <tr>
        <td align="center" style="padding:28px 12px 36px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;">
            <tr>
              <td style="padding:0 8px 18px;font-size:20px;font-weight:600;letter-spacing:-0.02em;color:{_INK};">KrishiAI</td>
            </tr>
            <tr>
              <td bgcolor="{_SURFACE}" style="background-color:{_SURFACE};border:1px solid {_LINE};border-radius:28px;overflow:hidden;">
                <img src="{SITE}/email/water-drop.jpg" width="520" alt="" style="display:block;width:100%;height:auto;border:0;border-radius:27px 27px 0 0;" />
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                  <tr>
                    <td align="center" style="padding:30px 22px 32px;">
                      <h1 style="margin:0;font-size:28px;font-weight:600;line-height:1.2;letter-spacing:-0.03em;color:{_INK};">{headline}</h1>
                      <p style="margin:10px 0 26px;font-size:16px;line-height:1.5;color:{_SOFT};">{subline}</p>
                      {body_html}
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td align="center" style="padding:22px 16px 0;font-size:13px;line-height:1.6;color:{_SOFT};">{footer}</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>"""


def _build_welcome_html(name: str) -> str:
    safe_name = html.escape(name.strip() or "Farmer")
    steps = (
        ("Take a photo", "Use your camera or upload a picture of one sick leaf. The AI tells you the crop, the problem and the cause."),
        ("Check the weather", "See the 30-day forecast for your place, with warnings before rain or strong wind."),
        ("Keep your reports", "Every check is saved in your account. Download it as a PDF or a picture."),
    )
    rows = "".join(
        f"""
        <tr>
          <td width="52" valign="top" style="padding:16px 0;border-top:1px solid {_LINE};font-size:26px;font-weight:600;line-height:1.1;color:{_LAVENDER};">{number}</td>
          <td style="padding:16px 0;border-top:1px solid {_LINE};">
            <div style="font-size:16px;font-weight:600;color:{_INK};">{title}</div>
            <div style="margin-top:4px;font-size:14px;line-height:1.55;color:{_SOFT};">{text}</div>
          </td>
        </tr>"""
        for number, (title, text) in enumerate(steps, start=1)
    )
    body = f"""
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:22px;text-align:left;">{rows}
      </table>
      <a href="{SITE}/farmer" style="display:inline-block;padding:15px 30px;border-radius:999px;background-color:{_INK};font-size:16px;font-weight:600;color:{_NIGHT};text-decoration:none;">Check your first plant</a>
    """
    return _wrap_email(
        preview="Your account is ready. Take a photo of one sick leaf to start.",
        headline=f"Welcome, {safe_name}",
        subline="Your KrishiAI account is ready.",
        body_html=body,
        footer="Always check a medicine with your local Krishi Bhavan before buying or spraying.",
    )


def _build_otp_html(code: str) -> str:
    # The code stays in one piece, so that it can be copied and a phone can offer to fill it in.
    safe_code = html.escape(code.strip())
    body = f"""
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
        <tr>
          <td align="center" bgcolor="{_NIGHT}" style="padding:22px 4px;background-color:{_NIGHT};border:1px solid {_LAVENDER};border-radius:999px;">
            <span style="font-size:40px;font-weight:600;line-height:1;letter-spacing:0.2em;margin-right:-0.2em;color:{_INK};">{safe_code}</span>
          </td>
        </tr>
      </table>
      <p style="margin:20px 0 0;font-size:15px;line-height:1.5;color:{_LAVENDER};">Works once, for 5 minutes</p>
      <p style="margin:6px 0 0;font-size:14px;line-height:1.55;color:{_SOFT};">Never share this code. KrishiAI will never ask you for it.</p>
    """
    return _wrap_email(
        preview="Type it on the sign-in page within 5 minutes.",
        headline="Your sign-in code",
        subline="Type it on the KrishiAI sign-in page.",
        body_html=body,
        footer="You did not ask for a code? Then ignore this email. Nobody can sign in without the code.",
    )


def _send_email_payload(to_email: str, subject: str, text_body: str, html_body: str) -> bool:
    """Send email via HTTPS webhook (works on Render free tier) or SMTP (local)."""
    if settings.email_webhook_url:
        try:
            import httpx

            resp = httpx.post(
                settings.email_webhook_url,
                json={
                    "to": to_email,
                    "subject": subject,
                    "text": text_body,
                    "html": html_body,
                },
                timeout=10.0,
                follow_redirects=True,
            )
            if resp.status_code in (200, 201):
                return True
        except Exception as exc:
            logger.warning("HTTPS email webhook failed for %s: %s", to_email, exc)

    if settings.smtp_host and settings.smtp_user and settings.smtp_password:
        try:
            msg = EmailMessage()
            msg["Subject"] = subject
            msg["From"] = settings.smtp_from or settings.smtp_user
            msg["To"] = to_email
            msg.set_content(text_body)
            msg.add_alternative(html_body, subtype="html")
            with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=8) as server:
                server.starttls()
                server.login(settings.smtp_user, settings.smtp_password)
                server.send_message(msg)
            return True
        except Exception as exc:
            logger.warning("SMTP failed for %s: %s", to_email, exc)

    return False


def send_welcome_email(to_email: str | None, name: str) -> dict:
    """Send the HTML welcome email via HTTPS webhook or SMTP; always returns the welcome message."""
    message_text = build_welcome_message(name)
    if not to_email:
        return {"email_sent": False, "welcome_message": message_text}

    sent = _send_email_payload(
        to_email=to_email,
        subject="Welcome to KrishiAI · Kerala Farm Assistant",
        text_body=(
            f"{message_text}\n\n"
            "Safety note: Always verify chemical prescriptions with your local Krishi Bhavan before buying or spraying.\n"
            "— KrishiAI · Kerala Farm Assistant"
        ),
        html_body=_build_welcome_html(name),
    )
    return {"email_sent": sent, "welcome_message": message_text}


def send_otp_email(to_email: str, code: str) -> bool:
    """Send a 6-digit login OTP email via HTTPS webhook or SMTP."""
    return _send_email_payload(
        to_email=to_email,
        subject=f"{code} is your KrishiAI verification code",
        text_body=f"Your KrishiAI · Kerala Farm Assistant OTP is: {code} (valid for 5 minutes).",
        html_body=_build_otp_html(code),
    )
