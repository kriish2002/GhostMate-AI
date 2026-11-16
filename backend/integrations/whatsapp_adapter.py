import logging
import httpx
from typing import Dict, Any, Optional, List
from backend.config import settings
from backend.integrations.base_adapter import BaseMessagingAdapter

logger = logging.getLogger("ghostmate.whatsapp_adapter")

class WhatsAppAdapter(BaseMessagingAdapter):
    """
    Official WhatsApp Business Platform / Cloud API Adapter.
    Interacts directly with Meta's Graph API endpoints:
    https://graph.facebook.com/{version}/{phone_number_id}/messages
    
    Handles:
    - Official Bearer token authorization
    - Text message transmission to WhatsApp users
    - Meta Graph API response parsing and error propagation
    - Webhook payload parsing for real-time incoming messages
    - Honest status reporting when credentials or permissions are missing
    """

    def __init__(self):
        self.api_version = settings.WHATSAPP_API_VERSION
        self.phone_number_id = settings.WHATSAPP_PHONE_NUMBER_ID
        self.access_token = settings.WHATSAPP_ACCESS_TOKEN
        self.base_url = f"https://graph.facebook.com/{self.api_version}"

    def get_platform_name(self) -> str:
        return "whatsapp"

    def is_configured(self) -> bool:
        return bool(self.phone_number_id and self.access_token)

    async def send_message(
        self,
        recipient_id: str,
        content: str,
        metadata: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        """
        Sends an authorized text message via Meta's WhatsApp Cloud API.
        Does NOT fake success if credentials are not configured or Meta returns an error.
        """
        # Ensure clean phone number (E.164 format without spaces or symbols)
        clean_recipient = recipient_id.replace("+", "").replace(" ", "").replace("-", "").strip()

        if not self.is_configured():
            err_msg = (
                "WhatsApp Cloud API credentials not configured. "
                "Set WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID in environment variables."
            )
            logger.warning(f"[WhatsAppAdapter] Message delivery blocked: {err_msg}")
            return {
                "success": False,
                "status": "failed",
                "platform_message_id": None,
                "error": err_msg
            }

        endpoint = f"{self.base_url}/{self.phone_number_id}/messages"
        headers = {
            "Authorization": f"Bearer {self.access_token}",
            "Content-Type": "application/json"
        }
        payload = {
            "messaging_product": "whatsapp",
            "recipient_type": "individual",
            "to": clean_recipient,
            "type": "text",
            "text": {
                "preview_url": False,
                "body": content
            }
        }

        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                response = await client.post(endpoint, headers=headers, json=payload)
                
                if response.status_code == 200:
                    data = response.json()
                    wamid = data.get("messages", [{}])[0].get("id")
                    logger.info(f"[WhatsAppAdapter] Successfully sent message to {clean_recipient}, wamid: {wamid}")
                    return {
                        "success": True,
                        "status": "sent",
                        "platform_message_id": wamid,
                        "error": None
                    }
                else:
                    try:
                        err_json = response.json()
                        error_detail = err_json.get("error", {}).get("message", response.text)
                        error_code = err_json.get("error", {}).get("code", response.status_code)
                        err_msg = f"Meta WhatsApp API Error [{error_code}]: {error_detail}"
                    except Exception:
                        err_msg = f"Meta WhatsApp API HTTP {response.status_code}: {response.text}"
                        
                    logger.error(f"[WhatsAppAdapter] Delivery failed: {err_msg}")
                    return {
                        "success": False,
                        "status": "failed",
                        "platform_message_id": None,
                        "error": err_msg
                    }
        except Exception as ex:
            err_msg = f"Network or connection error communicating with Meta Graph API: {str(ex)}"
            logger.error(f"[WhatsAppAdapter] Exception during send: {err_msg}")
            return {
                "success": False,
                "status": "failed",
                "platform_message_id": None,
                "error": err_msg
            }

    async def verify_credentials(self) -> Dict[str, Any]:
        """
        Verifies the phone number ID and access token against Meta Graph API.
        """
        if not self.is_configured():
            return {
                "valid": False,
                "details": "WHATSAPP_PHONE_NUMBER_ID or WHATSAPP_ACCESS_TOKEN is missing."
            }

        endpoint = f"{self.base_url}/{self.phone_number_id}"
        headers = {"Authorization": f"Bearer {self.access_token}"}
        
        try:
            async with httpx.AsyncClient(timeout=6.0) as client:
                res = await client.get(endpoint, headers=headers)
                if res.status_code == 200:
                    data = res.json()
                    display_phone = data.get("display_phone_number", "Verified")
                    name_status = data.get("name_status", "Approved")
                    return {
                        "valid": True,
                        "details": f"Connected to WhatsApp Business phone: {display_phone} (Status: {name_status})"
                    }
                else:
                    return {
                        "valid": False,
                        "details": f"Meta Graph API rejected credentials: HTTP {res.status_code} - {res.text[:120]}"
                    }
        except Exception as e:
            return {
                "valid": False,
                "details": f"Connection check failed: {str(e)}"
            }

    def get_connection_status(self) -> Dict[str, Any]:
        configured = self.is_configured()
        return {
            "platform": "whatsapp",
            "name": "WhatsApp Business Platform (Cloud API)",
            "official": True,
            "configured": configured,
            "status": "active" if configured else "credentials_required",
            "phone_number_id": self.phone_number_id if self.phone_number_id else "Not Set",
            "api_version": self.api_version,
            "supports_incoming_webhooks": True,
            "supports_outgoing_messages": True,
            "notes": (
                "Official Meta Cloud API. Incoming messages arrive via webhook at /api/webhooks/whatsapp. "
                "Outgoing messages are sent via Meta Graph API."
            )
        }

    @staticmethod
    def parse_webhook_payload(payload: Dict[str, Any]) -> List[Dict[str, Any]]:
        """
        Extracts incoming messages from Meta WhatsApp webhook JSON payload:
        {
          "object": "whatsapp_business_account",
          "entry": [{
            "changes": [{
              "value": {
                "contacts": [{"profile": {"name": "..."}, "wa_id": "..."}],
                "messages": [{
                  "from": "1234567890",
                  "id": "wamid.HBg...",
                  "timestamp": "1731745678",
                  "text": {"body": "Hello"},
                  "type": "text"
                }]
              }
            }]
          }]
        }
        """
        parsed_messages = []
        try:
            entries = payload.get("entry", [])
            for entry in entries:
                changes = entry.get("changes", [])
                for change in changes:
                    value = change.get("value", {})
                    contacts = {c.get("wa_id"): c.get("profile", {}).get("name") for c in value.get("contacts", [])}
                    messages = value.get("messages", [])
                    
                    for msg in messages:
                        if msg.get("type") == "text":
                            sender_id = msg.get("from")
                            text_body = msg.get("text", {}).get("body", "")
                            msg_id = msg.get("id")
                            sender_name = contacts.get(sender_id) or sender_id
                            
                            parsed_messages.append({
                                "sender_id": sender_id,
                                "sender_name": sender_name,
                                "text": text_body,
                                "message_id": msg_id,
                                "timestamp": msg.get("timestamp")
                            })
        except Exception as e:
            logger.error(f"[WhatsAppAdapter] Error parsing webhook payload: {e}")
            
        return parsed_messages

whatsapp_adapter = WhatsAppAdapter()
