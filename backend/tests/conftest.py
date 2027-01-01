"""Point the app at a throwaway database before any test imports it."""

import os
import sys
from pathlib import Path

HERE = Path(__file__).parent
TEST_DB = HERE / "test_kerala_farm.db"
TEST_DB.unlink(missing_ok=True)

os.environ.update(
    {
        "ENV": "development",
        "LOCAL_FALLBACK": "true",
        "DATABASE_PATH": str(TEST_DB),
        "DATABASE_URL": os.environ.get("TEST_DATABASE_URL", ""),
        "UPLOAD_DIR": str(HERE / "test_uploads"),
    }
)
for name in (
    "WHATSAPP_TOKEN", "WHATSAPP_PHONE_NUMBER_ID", "FAST2SMS_API_KEY", "GEMINI_API_KEY",
    "FIREBASE_CREDENTIALS_PATH", "FIREBASE_CREDENTIALS_JSON", "SMTP_USER", "SMTP_PASSWORD",
    "EMAIL_WEBHOOK_URL", "SUPABASE_URL", "SUPABASE_SERVICE_KEY",
    "ADMIN_SECRET_PEPPER", "ADMIN_INITIAL_PASSWORD",
):
    os.environ[name] = ""

sys.path.insert(0, str(HERE.parent))
