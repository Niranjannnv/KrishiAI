"""Welcome email and notification helper with rich HTML design."""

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


def _build_welcome_html(name: str) -> str:
    safe_name = html.escape(name.strip() or "Farmer")
    return f"""<!doctype html>
<html>
  <body style="margin:0;padding:24px;background-color:#F5F5F7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0A0A0B;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#FFFFFF;border-radius:24px;overflow:hidden;border:1px solid rgba(10,10,11,0.08);">
      <tr>
        <td style="background:#0A0A0B;padding:28px 32px;">
          <div style="font-size:12px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:#4ADE80;margin-bottom:6px;">
            KrishiAI · Kerala Farm Assistant
          </div>
          <div style="font-size:24px;font-weight:700;color:#FFFFFF;line-height:1.25;">
            Welcome aboard, {safe_name}!
          </div>
        </td>
      </tr>
      <tr>
        <td style="padding:28px 32px;">
          <p style="margin:0 0 18px;font-size:15px;line-height:1.6;color:#3F3F46;">
            Your farmer account is ready. You now have instant access to AI-powered crop care tailored to your GPS location in Kerala.
          </p>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F2F2F4;border-radius:16px;padding:16px 20px;margin-bottom:20px;">
            <tr>
              <td style="font-size:13px;line-height:1.7;color:#18181B;">
                <strong>&#10003; Exact Crop &amp; Leaf Scan:</strong> Snap or upload a photo for instant problem, reason &amp; remedies.<br/>
                <strong>&#10003; 30-Day Weather Precautions:</strong> GPS-matched spray rules and crop-specific weather tips.<br/>
                <strong>&#10003; Saved History &amp; Reports:</strong> Download any check with its photo as a PDF or PNG report.
              </td>
            </tr>
          </table>
          <p style="margin:0;font-size:12px;line-height:1.5;color:#71717A;border-top:1px solid #E4E4E7;padding-top:16px;">
            Safety note: Always verify chemical prescriptions with your local Krishi Bhavan before buying or spraying.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>"""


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
    """Send rich HTML welcome email via HTTPS webhook or SMTP; always returns the welcome message."""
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
    """Send a 6-digit login OTP via HTTPS webhook or SMTP."""
    return _send_email_payload(
        to_email=to_email,
        subject=f"{code} is your KrishiAI verification code",
        text_body=f"Your KrishiAI · Kerala Farm Assistant OTP is: {code} (valid for 5 minutes).",
        html_body=f"""<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#F5F5F7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#0A0A0B;">
    <div style="max-width:440px;margin:0 auto;background:#FFFFFF;border-radius:24px;padding:28px;border:1px solid rgba(10,10,11,0.08);">
      <div style="font-size:12px;font-weight:600;color:#16A34A;text-transform:uppercase;letter-spacing:0.06em;">KrishiAI · Kerala Farm Assistant</div>
      <h2 style="margin:8px 0 12px;font-size:20px;">Your verification code</h2>
      <div style="font-size:32px;font-weight:700;letter-spacing:6px;background:#F2F2F4;padding:14px 18px;border-radius:16px;text-align:center;color:#0A0A0B;">{code}</div>
      <p style="margin:14px 0 0;font-size:13px;color:#52525B;">Enter this 6-digit code in the app. It expires in 5 minutes.</p>
    </div>
  </body>
</html>""",
    )

    if settings.smtp_host and settings.smtp_user and settings.smtp_password:
        try:
            msg = EmailMessage()
            msg["Subject"] = "Welcome to KrishiAI · Kerala Farm Assistant"
            msg["From"] = settings.smtp_from or settings.smtp_user
            msg["To"] = to_email
            msg.set_content(
                f"{message_text}\n\n"
                "Safety note: Always verify chemical prescriptions with your local Krishi Bhavan before buying or spraying.\n"
                "— KrishiAI · Kerala Farm Assistant"
            )
            msg.add_alternative(_build_welcome_html(name), subtype="html")
            with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=8) as server:
                server.starttls()
                server.login(settings.smtp_user, settings.smtp_password)
                server.send_message(msg)
            return {"email_sent": True, "welcome_message": message_text}
        except Exception as exc:
            logger.warning("Failed to send welcome email to %s: %s", to_email, exc)

    return {"email_sent": False, "welcome_message": message_text}


def send_otp_email(to_email: str, code: str) -> bool:
    """Send a 6-digit login OTP via SMTP if configured."""
    if not (settings.smtp_host and settings.smtp_user and settings.smtp_password):
        return False
    try:
        msg = EmailMessage()
        msg["Subject"] = f"{code} is your KrishiAI verification code"
        msg["From"] = settings.smtp_from or settings.smtp_user
        msg["To"] = to_email
        msg.set_content(f"Your KrishiAI · Kerala Farm Assistant OTP is: {code} (valid for 5 minutes).")
        msg.add_alternative(
            f"""<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#F5F5F7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#0A0A0B;">
    <div style="max-width:440px;margin:0 auto;background:#FFFFFF;border-radius:24px;padding:28px;border:1px solid rgba(10,10,11,0.08);">
      <div style="font-size:12px;font-weight:600;color:#16A34A;text-transform:uppercase;letter-spacing:0.06em;">KrishiAI · Kerala Farm Assistant</div>
      <h2 style="margin:8px 0 12px;font-size:20px;">Your verification code</h2>
      <div style="font-size:32px;font-weight:700;letter-spacing:6px;background:#F2F2F4;padding:14px 18px;border-radius:16px;text-align:center;color:#0A0A0B;">{code}</div>
      <p style="margin:14px 0 0;font-size:13px;color:#52525B;">Enter this 6-digit code in the app. It expires in 5 minutes.</p>
    </div>
  </body>
</html>""",
            subtype="html",
        )
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=8) as server:
            server.starttls()
            server.login(settings.smtp_user, settings.smtp_password)
            server.send_message(msg)
        return True
    except Exception as exc:
        logger.warning("Failed to send OTP email to %s: %s", to_email, exc)
        return False
