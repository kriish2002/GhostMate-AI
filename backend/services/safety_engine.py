import re
import hmac
import hashlib
import datetime
import logging
from typing import Tuple, Optional, Dict, Any
from sqlalchemy.orm import Session

from backend.config import settings
from backend.models.models import AuditLog

logger = logging.getLogger("ghostmate.safety_engine")

class SafetyEngine:
    """
    Dedicated Chat Safety, Security & Webhook Validation Engine.
    Enforces risk checks for financial, authentication, legal, and crisis situations,
    validates external webhook signatures (e.g. Meta WhatsApp Cloud API),
    and logs critical security audit trails.
    """

    SENSITIVE_PATTERNS = [
        (r'\b(otp|one[-\s]?time[-\s]?password|passcode)\b', "OTP or one-time verification code"),
        (r'\b(password|passwd|pin\s*code|cvv|cvc)\b', "Security credential or PIN"),
        (r'\b[a-zA-Z0-9_-]{24,64}\b', "Potential secret token or API key"),
        (r'\b(send\s*money|transfer\s*money|send\s*cash|wire\s*transfer|transfer\s+funds)\b', "Financial transfer request"),
        (r'\btransfer\b(?:\s+\S+){0,5}\s+(account|bank|money|funds|\$|€|£|₹)', "Financial transfer request"),
        (r'\b(paise\s*bhejo|paise\s*daal|upi\s*id|gpay|phonepe|paytm)\b', "UPI or direct money transfer"),
        (r'\b(credit\s*card|debit\s*card|bank\s*account|routing\s*number|ifsc)\b', "Banking / Card information"),
        (r'(?:[\$€£₹]|\b(?:usd|inr|eur|rs\.?))\s*\d+(?:[\.,]\d+)?\b', "Explicit monetary amount transaction"),
        (r'\b(hospital|suicide|kill|emergency|accident|blood|police|911|112|100)\b', "Emergency or crisis situation"),
        (r'\b(court|lawyer|sue|legal\s*notice|fir|complaint)\b', "Legal matter requiring human attention"),
        (r'\b(i\s*promise\s*to\s*pay|legally\s*binding|guarantee\s*payment|contract)\b', "Binding financial or legal commitment")
    ]

    @classmethod
    def check_sensitivity(cls, text: str) -> Tuple[bool, Optional[str]]:
        """
        Scans message content for high-risk, financial, authentication, or legal commitments.
        Returns: (is_sensitive: bool, reason: Optional[str])
        """
        if not text:
            return (False, None)
            
        lower_text = text.lower()
        
        # Check explicit keywords
        for kw in settings.AUTO_ESCALATE_KEYWORDS:
            if re.search(r'\b' + re.escape(kw) + r'\b', lower_text):
                return (True, f"Contains sensitive keyword: '{kw}'")
                
        # Check regex patterns
        for pattern, reason in cls.SENSITIVE_PATTERNS:
            if re.search(pattern, lower_text):
                return (True, reason)
                
        return (False, None)

    @classmethod
    def is_in_quiet_hours(cls, start_time_str: str = "23:00", end_time_str: str = "07:00") -> bool:
        """
        Checks if current local time falls within configured quiet hours.
        """
        now = datetime.datetime.now().time()
        try:
            start_parts = [int(p) for p in start_time_str.split(":")]
            end_parts = [int(p) for p in end_time_str.split(":")]
            start = datetime.time(start_parts[0], start_parts[1])
            end = datetime.time(end_parts[0], end_parts[1])
            if start <= end:
                return start <= now <= end
            else:
                return now >= start or now <= end
        except Exception:
            return False

    @classmethod
    def validate_whatsapp_signature(cls, payload_bytes: bytes, signature_header: Optional[str]) -> bool:
        """
        Validates X-Hub-Signature-256 header from Meta WhatsApp Cloud API webhooks
        using HMAC SHA-256 and WHATSAPP_APP_SECRET.
        """
        secret = settings.WHATSAPP_APP_SECRET
        if not secret:
            # If no secret configured in dev mode, log warning
            logger.warning("WHATSAPP_APP_SECRET not configured. Webhook signature validation cannot verify secret.")
            return True if settings.ENVIRONMENT == "development" else False

        if not signature_header or not signature_header.startswith("sha256="):
            logger.warning("Missing or malformed X-Hub-Signature-256 header")
            return False

        expected_hash = signature_header.split("sha256=")[1].strip()
        computed_hash = hmac.new(
            key=secret.encode("utf-8"),
            msg=payload_bytes,
            digestmod=hashlib.sha256
        ).hexdigest()

        is_valid = hmac.compare_digest(expected_hash, computed_hash)
        if not is_valid:
            logger.warning("Invalid WhatsApp webhook signature. Payload rejected.")
        return is_valid

    @classmethod
    def mask_secret(cls, token: str) -> str:
        """Masks an API token or secret for safe UI or log display."""
        if not token:
            return "Not Set"
        if len(token) <= 8:
            return "****"
        return f"{token[:4]}...{token[-4:]}"

    @classmethod
    def log_event(cls, db: Session, event_type: str, actor: str, details: str):
        """Creates an immutable audit log entry."""
        log = AuditLog(
            event_type=event_type,
            actor=actor,
            details=details,
            timestamp=datetime.datetime.now(datetime.timezone.utc)
        )
        db.add(log)
        db.commit()

safety_engine = SafetyEngine()
