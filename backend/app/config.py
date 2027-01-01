"""Application configuration loaded from environment variables."""

import hashlib

from pydantic_settings import BaseSettings, SettingsConfigDict

# SHA-256 of the admin key and password that were once published in this repository.
_PUBLISHED_SECRETS = {
    "f06a54023b72b81865788fc7b834beaf82790703bd5a7434c0c823527193ab1d",
    "78c4da10d1f2b2e5bffce96b254d3959a114db0c071fb00a649b850e65b3f0f9",
}
_DEMO_KEY = "local-demo-key-not-for-production"
_DEMO_PASSWORD = "local-demo-admin"


class Settings(BaseSettings):
    env: str = "development"
    # Demo logins, on-screen codes and sample data. Never active in production: see demo_mode.
    local_fallback: bool = False
    render: bool = False  # Render sets RENDER=true on every service
    database_path: str = "./kerala_farm.db"
    upload_dir: str = "./uploads"

    # Second-opinion AI (configurable behind one setting)
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"

    # Firebase Auth
    firebase_project_id: str = ""
    firebase_credentials_path: str = ""
    firebase_credentials_json: str = ""

    # Optional Indian SMS Gateway (Fast2SMS) for direct SMS OTP
    fast2sms_api_key: str = ""

    # Optional Meta WhatsApp Cloud API (free for test numbers)
    whatsapp_token: str = ""
    whatsapp_phone_number_id: str = ""

    # Optional SMTP Email (local) & HTTPS Email (for Render free tier where SMTP ports are blocked)
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from: str = ""
    email_webhook_url: str = ""

    # Admin login. Both are required outside demo mode and must never be written in the code.
    admin_secret_pepper: str = ""
    admin_initial_password: str = ""

    # Supabase / Live PostgreSQL (when set, replaces local SQLite & local uploads)
    database_url: str = ""
    supabase_url: str = ""
    supabase_service_key: str = ""

    # PyTorch local model checkpoint (optional; uses heuristic fallback if missing)
    local_model_path: str = "../ml/checkpoints/crop_disease_efficientnet.pt"

    # Thresholds & safety rules
    blur_threshold: float = 60.0
    local_confidence_threshold: float = 0.75
    otp_rate_limit_per_hour: int = 5
    max_spray_wind_kmh: float = 15.0
    rain_wait_probability: int = 40

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    @property
    def demo_mode(self) -> bool:
        return self.local_fallback and self.env != "production" and not self.render

    @property
    def signing_key(self) -> bytes:
        key = self.admin_secret_pepper or (_DEMO_KEY if self.demo_mode else "")
        if not key:
            raise RuntimeError("ADMIN_SECRET_PEPPER is not set.")
        return key.encode("utf-8")

    @property
    def first_admin_password(self) -> str:
        return self.admin_initial_password or (_DEMO_PASSWORD if self.demo_mode else "")

    def require_private_secrets(self) -> None:
        """Refuse to start a real server with a missing, short or published admin secret."""
        if self.demo_mode:
            return
        for name, value, shortest in (
            ("ADMIN_SECRET_PEPPER", self.admin_secret_pepper, 32),
            ("ADMIN_INITIAL_PASSWORD", self.admin_initial_password, 12),
        ):
            if len(value) < shortest or hashlib.sha256(value.encode()).hexdigest() in _PUBLISHED_SECRETS:
                raise RuntimeError(
                    f"Set {name} to a new private value of at least {shortest} characters. "
                    "For local practice, set LOCAL_FALLBACK=true instead."
                )


settings = Settings()
