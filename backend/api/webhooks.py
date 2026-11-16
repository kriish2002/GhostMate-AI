import logging
from typing import Optional
from fastapi import APIRouter, Request, Depends, HTTPException, Query, Response
from fastapi.responses import PlainTextResponse
from sqlalchemy.orm import Session

from backend.config import settings
from backend.database import get_db
from backend.services.safety_engine import safety_engine
from backend.services.conversation_engine import conversation_engine
from backend.integrations.whatsapp_adapter import whatsapp_adapter, WhatsAppAdapter

logger = logging.getLogger("ghostmate.webhooks")

router = APIRouter(prefix="/api/webhooks", tags=["webhooks"])

@router.get("/whatsapp")
def verify_whatsapp_webhook(
    hub_mode: Optional[str] = Query(None, alias="hub.mode"),
    hub_verify_token: Optional[str] = Query(None, alias="hub.verify_token"),
    hub_challenge: Optional[str] = Query(None, alias="hub.challenge"),
):
    """
    Official Meta WhatsApp Webhook Handshake Verification.
    Meta's Graph API sends a GET request with hub.mode, hub.verify_token, and hub.challenge
    when configuring the webhook callback URL in the Meta App Dashboard.
    Must respond with hub.challenge as plain text and HTTP 200.
    """
    logger.info(f"[Webhook] WhatsApp challenge received: mode={hub_mode}, verify_token={hub_verify_token}")
    
    if hub_mode == "subscribe" and hub_verify_token == settings.WHATSAPP_VERIFY_TOKEN:
        logger.info("[Webhook] WhatsApp Webhook successfully verified with Meta!")
        return PlainTextResponse(content=hub_challenge or "", status_code=200)
    else:
        logger.warning("[Webhook] WhatsApp verification token mismatch or invalid mode.")
        raise HTTPException(status_code=403, detail="Verification token mismatch")

@router.post("/whatsapp")
async def receive_whatsapp_webhook(
    request: Request,
    db: Session = Depends(get_db)
):
    """
    Official Meta WhatsApp Incoming Message & Status Notification Intake.
    1. Validates Meta's cryptographic HMAC SHA-256 signature (X-Hub-Signature-256).
    2. Parses incoming messages from Meta payload.
    3. Feeds messages directly into GhostMate AI conversation engine.
    """
    raw_body = await request.body()
    signature_header = request.headers.get("X-Hub-Signature-256")
    
    # 1. Cryptographic Signature Validation
    if not safety_engine.validate_whatsapp_signature(raw_body, signature_header):
        logger.warning("[Webhook] Rejected WhatsApp payload with invalid signature")
        raise HTTPException(status_code=401, detail="Invalid webhook signature")
        
    try:
        payload = await request.json()
    except Exception as e:
        logger.error(f"[Webhook] Failed to parse JSON body: {e}")
        raise HTTPException(status_code=400, detail="Invalid JSON")

    # 2. Parse incoming text messages
    incoming_messages = WhatsAppAdapter.parse_webhook_payload(payload)
    results = []
    
    # 3. Ingest into conversational intelligence pipeline
    for msg in incoming_messages:
        res = await conversation_engine.process_incoming_message(
            db=db,
            contact_identifier=msg["sender_id"],
            content=msg["text"],
            sender_name=msg.get("sender_name"),
            platform="whatsapp",
            platform_message_id=msg.get("message_id")
        )
        results.append(res)
        
    return {
        "status": "EVENT_RECEIVED",
        "processed_count": len(incoming_messages),
        "results": results
    }

@router.get("/whatsapp/status")
def whatsapp_webhook_status():
    """Returns Meta WhatsApp Webhook setup instructions and current verification status."""
    return {
        "webhook_url": f"http://<your-public-host>:{settings.PORT}/api/webhooks/whatsapp",
        "verify_token_configured": bool(settings.WHATSAPP_VERIFY_TOKEN),
        "app_secret_configured": bool(settings.WHATSAPP_APP_SECRET),
        "phone_number_id_configured": bool(settings.WHATSAPP_PHONE_NUMBER_ID),
        "access_token_configured": bool(settings.WHATSAPP_ACCESS_TOKEN),
        "instructions": (
            "1. In Meta Developer Portal > WhatsApp > Configuration, set Callback URL to: "
            "https://<your-domain>/api/webhooks/whatsapp\n"
            f"2. Set Verify Token to your configured WHATSAPP_VERIFY_TOKEN.\n"
            "3. Subscribe to the 'messages' webhook field."
        )
    }
