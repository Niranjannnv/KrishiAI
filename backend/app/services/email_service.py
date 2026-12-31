"""Grand HTML email templates and delivery via HTTPS webhook (Render) or SMTP (local)."""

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


def _wrap_grand_email_shell(badge: str, headline: str, subline: str, body_html: str) -> str:
    return f"""<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  </head>
  <body style="margin:0;padding:0;background-color:#EEF2EE;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;color:#0A0A0B;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#EEF2EE;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#FFFFFF;border-radius:28px;overflow:hidden;border:1px solid #DCE4DC;box-shadow:0 20px 50px rgba(10,10,11,0.08);">
            <!-- Top Accent Bar -->
            <tr>
              <td style="height:5px;background:linear-gradient(90deg,#16A34A,#34D399,#FBBF24);"></td>
            </tr>
            <!-- Grand Header -->
            <tr>
              <td style="background:linear-gradient(135deg,#0A0A0B 0%,#133C2D 100%);padding:36px 36px 32px;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                  <tr>
                    <td>
                      <span style="display:inline-block;padding:6px 12px;border-radius:999px;background-color:rgba(52,211,153,0.16);border:1px solid rgba(52,211,153,0.35);font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#4ADE80;">
                        {badge}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding-top:16px;">
                      <h1 style="margin:0;font-size:28px;font-weight:700;line-height:1.2;letter-spacing:-0.02em;color:#FFFFFF;">
                        {headline}
                      </h1>
                      <p style="margin:8px 0 0;font-size:14px;line-height:1.5;color:#D1FAE5;">
                        {subline}
                      </p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Main Content -->
            <tr>
              <td style="padding:32px 36px;">
                {body_html}
              </td>
            </tr>

            <!-- Footer -->
            <tr>
              <td style="background-color:#F8FAF8;padding:22px 36px;border-top:1px solid #E5EBE5;">
                <p style="margin:0 0 6px;font-size:12px;line-height:1.6;color:#52525B;">
                  <strong style="color:#133C2D;">Krishi Bhavan Safety Note:</strong> Always verify chemical prescriptions with your local Krishi Bhavan before buying or spraying.
                </p>
                <p style="margin:0;font-size:11px;color:#71717A;">
                  KrishiAI · Kerala Farm Assistant · Direct Farmer-to-AI Crop Care
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>"""


def _build_welcome_html(name: str) -> str:
    safe_name = html.escape(name.strip() or "Farmer")
    body = f"""
      <p style="margin:0 0 22px;font-size:15px;line-height:1.65;color:#27272A;">
        Hello <strong>{safe_name}</strong>, your farmer account is now active. Everything is set up for you to protect your crops with instant AI insights and local Kerala weather intelligence.
      </p>

      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:20px;">
        <tr>
          <td style="padding:16px 18px;background-color:#F5F8F5;border-radius:18px;border:1px solid #E2EBE2;">
            <div style="font-size:14px;font-weight:700;color:#133C2D;margin-bottom:4px;">1. Exact Crop &amp; Leaf Diagnosis</div>
            <div style="font-size:13px;line-height:1.55;color:#52525B;">Take a live camera photo or upload from your phone. We identify the exact crop, explain the root cause, and list safe field remedies in English or Malayalam.</div>
          </td>
        </tr>
        <tr><td style="height:10px;"></td></tr>
        <tr>
          <td style="padding:16px 18px;background-color:#F5F8F5;border-radius:18px;border:1px solid #E2EBE2;">
            <div style="font-size:14px;font-weight:700;color:#133C2D;margin-bottom:4px;">2. 30-Day Weather &amp; Spray Precautions</div>
            <div style="font-size:13px;line-height:1.55;color:#52525B;">Automatic GPS-matched forecasts warn you before rain or high wind and give crop-specific weather precautions.</div>
          </td>
        </tr>
        <tr><td style="height:10px;"></td></tr>
        <tr>
          <td style="padding:16px 18px;background-color:#F5F8F5;border-radius:18px;border:1px solid #E2EBE2;">
            <div style="font-size:14px;font-weight:700;color:#133C2D;margin-bottom:4px;">3. Saved History &amp; PDF / PNG Reports</div>
            <div style="font-size:13px;line-height:1.55;color:#52525B;">Every scan stays private in your account so you can review past checks and download full reports with your crop photo anytime.</div>
          </td>
        </tr>
      </table>

      <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
        <tr>
          <td align="center" style="padding-top:6px;">
            <span style="display:inline-block;padding:12px 26px;border-radius:999px;background-color:#0A0A0B;color:#FFFFFF;font-size:13px;font-weight:600;">
              Ready to Scan Your First Crop
            </span>
          </td>
        </tr>
      </table>
    """
    return _wrap_grand_email_shell(
        badge="KrishiAI · Kerala",
        headline=f"Welcome aboard, {safe_name}!",
        subline="Your smart plant health & local weather companion is ready.",
        body_html=body,
    )


def _build_otp_html(code: str) -> str:
    safe_code = html.escape(code.strip())
    spaced_digits = " ".join(safe_code)
    body = f"""
      <p style="margin:0 0 20px;font-size:15px;line-height:1.65;color:#27272A;">
        Use the 6-digit verification code below to sign in securely to your <strong>KrishiAI · Kerala Farm Assistant</strong> account.
      </p>

      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:8px 0 22px;">
        <tr>
          <td align="center" style="padding:24px 20px;background:linear-gradient(180deg,#F5F8F5 0%,#ECF4ED 100%);border-radius:20px;border:1px solid #CBE3CE;">
            <div style="font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#16A34A;margin-bottom:10px;">
              One-Time Verification Code
            </div>
            <div style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:36px;font-weight:800;letter-spacing:6px;color:#0A0A0B;">
              {spaced_digits}
            </div>
            <div style="margin-top:10px;font-size:12px;color:#52525B;">
              Valid for <strong>5 minutes</strong> · Do not share this code with anyone
            </div>
          </td>
        </tr>
      </table>

      <p style="margin:0;font-size:13px;line-height:1.6;color:#71717A;">
        If you did not request this code, you can safely ignore this email.
      </p>
    """
    return _wrap_grand_email_shell(
        badge="Security Verification",
        headline="Your KrishiAI Login Code",
        subline="Enter this 6-digit code in the verification card to continue.",
        body_html=body,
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
    """Send grand HTML welcome email via HTTPS webhook or SMTP; always returns the welcome message."""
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
    """Send a grand 6-digit login OTP email via HTTPS webhook or SMTP."""
    return _send_email_payload(
        to_email=to_email,
        subject=f"{code} is your KrishiAI verification code",
        text_body=f"Your KrishiAI · Kerala Farm Assistant OTP is: {code} (valid for 5 minutes).",
        html_body=_build_otp_html(code),
    )
