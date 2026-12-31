"""Application configuration loaded from environment variables."""

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    env: str = "development"
    local_fallback: bool = True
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

    # Admin multi-hash security
    admin_secret_pepper: str = "krishiai-kerala-admin-pepper-2026-x9q"
    admin_initial_password: str = "KrishiAdmin@2026!"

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


settings = Settings()
