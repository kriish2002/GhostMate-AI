import hmac
import hashlib
import json
import pytest
from unittest.mock import patch, AsyncMock
from fastapi.testclient import TestClient
from backend.main import app
from backend.config import settings
from backend.integrations.whatsapp_adapter import whatsapp_adapter, WhatsAppAdapter

client = TestClient(app)

def test_whatsapp_webhook_get_verification_success():
    """Verifies that Meta's webhook challenge handshake succeeds when verify_token matches."""
    challenge_str = "1122334455"
    response = client.get(
        f"/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token={settings.WHATSAPP_VERIFY_TOKEN}&hub.challenge={challenge_str}"
    )
    assert response.status_code == 200
    assert response.text == challenge_str

def test_whatsapp_webhook_get_verification_failure():
    """Verifies that unauthorized verify_token is rejected with 403 Forbidden."""
    response = client.get(
        "/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=wrong_secret_token&hub.challenge=1234"
    )
    assert response.status_code == 403

def test_whatsapp_webhook_payload_parser():
    """Tests parsing incoming WhatsApp messages from Meta's complex webhook JSON."""
    meta_payload = {
        "object": "whatsapp_business_account",
        "entry": [{
            "id": "100234567890",
            "changes": [{
                "value": {
                    "messaging_product": "whatsapp",
                    "metadata": {"display_phone_number": "15551234567", "phone_number_id": "999888"},
                    "contacts": [{"profile": {"name": "Aarav Sharma"}, "wa_id": "919876543210"}],
                    "messages": [{
                        "from": "919876543210",
                        "id": "wamid.HBgLMTE5ODc2NTQzMjEwFQIAEhgWM0VCMDAwMDAwMDAwMDAwMDAwMDAwAA==",
                        "timestamp": "1731745678",
                        "text": {"body": "Kya kr rha hai bhai?"},
                        "type": "text"
                    }]
                },
                "field": "messages"
            }]
        }]
    }
    parsed = WhatsAppAdapter.parse_webhook_payload(meta_payload)
    assert len(parsed) == 1
    assert parsed[0]["sender_id"] == "919876543210"
    assert parsed[0]["sender_name"] == "Aarav Sharma"
    assert parsed[0]["text"] == "Kya kr rha hai bhai?"
    assert "wamid" in parsed[0]["message_id"]

@pytest.mark.asyncio
async def test_whatsapp_adapter_unconfigured_honest_failure():
    """Verifies that when WhatsApp credentials are not set, adapter returns honest failure rather than faking success."""
    adapter = WhatsAppAdapter()
    adapter.access_token = ""
    adapter.phone_number_id = ""
    
    result = await adapter.send_message(
        recipient_id="919876543210",
        content="Test reply message"
    )
    assert result["success"] is False
    assert result["status"] == "failed"
    assert "not configured" in result["error"].lower()

@pytest.mark.asyncio
async def test_whatsapp_adapter_meta_api_success_mock():
    """Tests outgoing message sending when Meta Graph API returns HTTP 200 OK with wamid."""
    adapter = WhatsAppAdapter()
    adapter.access_token = "EAABtest_token_sample"
    adapter.phone_number_id = "10987654321"

    mock_meta_response = {
        "messaging_product": "whatsapp",
        "contacts": [{"input": "919876543210", "wa_id": "919876543210"}],
        "messages": [{"id": "wamid.HBgLTEST_MESSAGE_ID_SUCCESS"}]
    }

    class MockResponse:
        status_code = 200
        def json(self):
            return mock_meta_response
        @property
        def text(self):
            return json.dumps(mock_meta_response)

    with patch("httpx.AsyncClient.post", new_callable=AsyncMock) as mock_post:
        mock_post.return_value = MockResponse()
        
        result = await adapter.send_message(
            recipient_id="+91 98765 43210",
            content="Hello from GhostMate AI WhatsApp!"
        )
        assert result["success"] is True
        assert result["status"] == "sent"
        assert result["platform_message_id"] == "wamid.HBgLTEST_MESSAGE_ID_SUCCESS"
        assert result["error"] is None

@pytest.mark.asyncio
async def test_whatsapp_adapter_meta_api_error_handling():
    """Tests that Meta Graph API errors (e.g. 401 Unauthorized or window expired) are honestly captured."""
    adapter = WhatsAppAdapter()
    adapter.access_token = "expired_token"
    adapter.phone_number_id = "10987654321"

    mock_error_json = {
        "error": {
            "message": "Invalid OAuth access token - Cannot parse access token",
            "type": "OAuthException",
            "code": 190,
            "fbtrace_id": "A1B2C3D4"
        }
    }

    class MockErrResponse:
        status_code = 401
        def json(self):
            return mock_error_json
        @property
        def text(self):
            return json.dumps(mock_error_json)

    with patch("httpx.AsyncClient.post", new_callable=AsyncMock) as mock_post:
        mock_post.return_value = MockErrResponse()
        
        result = await adapter.send_message(
            recipient_id="919876543210",
            content="Testing failure propagation"
        )
        assert result["success"] is False
        assert result["status"] == "failed"
        assert "Meta WhatsApp API Error [190]" in result["error"]
        assert "Invalid OAuth access token" in result["error"]

def test_whatsapp_webhook_post_end_to_end_flow():
    """
    Tests complete end-to-end webhook intake:
    1. Meta sends signed POST payload.
    2. Webhook route authenticates signature.
    3. GhostMate ingests message, creates contact, generates response.
    """
    secret = "test_webhook_secret_key_123"
    meta_payload = {
        "object": "whatsapp_business_account",
        "entry": [{
            "id": "100234567890",
            "changes": [{
                "value": {
                    "messaging_product": "whatsapp",
                    "contacts": [{"profile": {"name": "Vikram Singh"}, "wa_id": "919988776655"}],
                    "messages": [{
                        "from": "919988776655",
                        "id": "wamid.TEST_END_TO_END_001",
                        "timestamp": "1731745999",
                        "text": {"body": "Kya haal hai bhai?"},
                        "type": "text"
                    }]
                },
                "field": "messages"
            }]
        }]
    }
    raw_bytes = json.dumps(meta_payload).encode("utf-8")
    signature = "sha256=" + hmac.new(secret.encode("utf-8"), raw_bytes, hashlib.sha256).hexdigest()

    with patch.object(settings, "WHATSAPP_APP_SECRET", secret):
        headers = {
            "Content-Type": "application/json",
            "X-Hub-Signature-256": signature
        }
        response = client.post("/api/webhooks/whatsapp", content=raw_bytes, headers=headers)
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "EVENT_RECEIVED"
        assert data["processed_count"] == 1
        assert len(data["results"]) == 1
        assert data["results"][0]["detected_language"] in ("hinglish", "mixed")
