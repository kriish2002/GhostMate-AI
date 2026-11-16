import os
from pathlib import Path
from pydantic import BaseModel
from dotenv import load_dotenv

# Base paths
BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)

load_dotenv(BASE_DIR / ".env")

class Settings(BaseModel):
    PROJECT_NAME: str = "GhostMate AI"
    VERSION: str = "2.0.0"
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development")
    
    # Database (SQLite default, PostgreSQL ready)
    DATABASE_URL: str = os.getenv("DATABASE_URL", f"sqlite:///{DATA_DIR / 'ghostmate.db'}")
    
    # Gemini AI configuration
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    DEFAULT_GEMINI_MODEL: str = os.getenv("DEFAULT_GEMINI_MODEL", "gemini-2.5-flash")
    
    # Autonomous Control Modes: "off", "assisted", "autonomous"
    DEFAULT_MODE: str = os.getenv("DEFAULT_MODE", "autonomous")
    GLOBAL_AI_ENABLED: bool = os.getenv("GLOBAL_AI_ENABLED", "true").lower() == "true"
    EMERGENCY_STOP: bool = False
    
    # WhatsApp Business Cloud API Configuration (Official Meta Graph API)
    WHATSAPP_PHONE_NUMBER_ID: str = os.getenv("WHATSAPP_PHONE_NUMBER_ID", "")
    WHATSAPP_ACCESS_TOKEN: str = os.getenv("WHATSAPP_ACCESS_TOKEN", "")
    WHATSAPP_VERIFY_TOKEN: str = os.getenv("WHATSAPP_VERIFY_TOKEN", "ghostmate_webhook_secret_2026")
    WHATSAPP_APP_SECRET: str = os.getenv("WHATSAPP_APP_SECRET", "")
    WHATSAPP_API_VERSION: str = os.getenv("WHATSAPP_API_VERSION", "v21.0")
    
    # Snapchat Platform Credentials (Snap Kit - Login Kit / Creative Kit)
    SNAPCHAT_CLIENT_ID: str = os.getenv("SNAPCHAT_CLIENT_ID", "")
    SNAPCHAT_CLIENT_SECRET: str = os.getenv("SNAPCHAT_CLIENT_SECRET", "")
    SNAPCHAT_REDIRECT_URI: str = os.getenv("SNAPCHAT_REDIRECT_URI", "http://127.0.0.1:8000/api/platform/snapchat/callback")
    SNAPCHAT_SCOPE: str = os.getenv(
        "SNAPCHAT_SCOPE",
        "https://auth.snapchat.com/oauth2/api/user.display_name https://auth.snapchat.com/oauth2/api/user.bitmoji.avatar https://auth.snapchat.com/oauth2/api/user.external_id"
    )
    FRONTEND_URL: str = os.getenv("FRONTEND_URL", "http://localhost:5173")
    
    # Safety and approval settings
    SENSITIVE_APPROVAL_REQUIRED: bool = True
    AUTO_ESCALATE_KEYWORDS: list[str] = [
        "otp", "password", "bank", "account number", "credit card", "debit card",
        "pin", "cvv", "transfer money", "send money", "emergency", "hospital",
        "accident", "police", "court", "legal", "lawyer", "promise", "guarantee",
        "paise bhejo", "upi", "khata", "bimar", "madad chahiye paise", "loan", "borrow"
    ]
    
    # Quiet hours
    QUIET_HOURS_ENABLED: bool = False
    QUIET_HOURS_START: str = "23:00"
    QUIET_HOURS_END: str = "07:00"
    
    # Response settings
    # Personalities: friendly, funny, professional, casual, romantic, short_direct, custom
    DEFAULT_PERSONALITY: str = "casual"
    DEFAULT_RESPONSE_LENGTH: str = "short"  # short, medium, detailed
    DISCLOSE_AI_RESPONSES: bool = False  # append [AI-Assisted] badge
    
    # Server / WebSocket
    HOST: str = "127.0.0.1"
    PORT: int = 8000
    CORS_ORIGINS: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:3000"]

settings = Settings()
