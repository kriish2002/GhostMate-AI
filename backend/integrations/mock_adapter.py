import asyncio
import uuid
import logging
from typing import Dict, Any, Optional
from backend.integrations.base_adapter import BaseMessagingAdapter

logger = logging.getLogger("ghostmate.mock_adapter")

class MockChatAdapter(BaseMessagingAdapter):
    """
    Mock Messaging Adapter for Local Development and Simulation.
    Clearly designated as a local development tool to test the AI conversational engine,
    approval flows, Hinglish/Hindi/English language detection, and context memory without external network calls.
    """
    
    def __init__(self):
        self.is_connected = True
        self.sent_messages_log = []

    def get_platform_name(self) -> str:
        return "mock"

    async def send_message(
        self,
        recipient_id: str,
        content: str,
        metadata: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        # Simulate slight local dispatch latency (40ms)
        await asyncio.sleep(0.04)
        
        mock_id = f"mock_{uuid.uuid4().hex[:10]}"
        entry = {
            "recipient_id": recipient_id,
            "content": content,
            "platform_message_id": mock_id,
            "metadata": metadata or {},
            "status": "delivered"
        }
        self.sent_messages_log.append(entry)
        logger.info(f"[MockChatAdapter] Dispatched message to {recipient_id} ({mock_id}): {content[:45]}...")
        
        return {
            "success": True,
            "status": "sent",
            "platform_message_id": mock_id,
            "error": None
        }

    async def verify_credentials(self) -> Dict[str, Any]:
        return {
            "valid": True,
            "details": "Local mock simulator operational."
        }

    def get_connection_status(self) -> Dict[str, Any]:
        return {
            "platform": "mock",
            "name": "Local Test Simulator",
            "official": False,
            "configured": True,
            "status": "operational",
            "messages_dispatched": len(self.sent_messages_log),
            "supports_incoming_webhooks": False,
            "supports_outgoing_messages": True,
            "notes": "Designated development simulator for offline AI conversation and safety pipeline testing."
        }

mock_chat_adapter = MockChatAdapter()
