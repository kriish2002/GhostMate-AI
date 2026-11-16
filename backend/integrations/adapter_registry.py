import logging
from typing import Dict, Any, Optional
from backend.integrations.base_adapter import BaseMessagingAdapter
from backend.integrations.whatsapp_adapter import whatsapp_adapter
from backend.integrations.snapchat_adapter import snapchat_adapter
from backend.integrations.mock_adapter import mock_chat_adapter

logger = logging.getLogger("ghostmate.adapter_registry")

class MessagingAdapterRegistry:
    """
    Modular Messaging Adapter Registry.
    Routes outbound messages and connection checks to the appropriate
    authorized messaging adapter based on the contact's platform.
    """

    def __init__(self):
        self._adapters: Dict[str, BaseMessagingAdapter] = {
            "whatsapp": whatsapp_adapter,
            "snapchat": snapchat_adapter,
            "mock": mock_chat_adapter
        }

    def register_adapter(self, platform_key: str, adapter: BaseMessagingAdapter):
        self._adapters[platform_key.lower()] = adapter
        logger.info(f"Registered messaging adapter for '{platform_key}'")

    def get_adapter(self, platform: Optional[str]) -> BaseMessagingAdapter:
        key = (platform or "mock").lower().strip()
        if key in self._adapters:
            return self._adapters[key]
        logger.warning(f"No specific adapter for platform '{platform}', defaulting to mock adapter.")
        return mock_chat_adapter

    def get_all_statuses(self) -> Dict[str, Any]:
        """Returns connection and capability status for all registered platforms."""
        return {
            platform: adapter.get_connection_status()
            for platform, adapter in self._adapters.items()
        }

    async def dispatch_message(
        self,
        platform: str,
        recipient_id: str,
        content: str,
        metadata: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        """
        Dispatches message through the appropriate authorized provider adapter.
        Returns a standardized execution receipt:
        {
            "success": bool,
            "status": "sent" | "failed",
            "platform_message_id": Optional[str],
            "error": Optional[str],
            "platform": str
        }
        """
        adapter = self.get_adapter(platform)
        res = await adapter.send_message(recipient_id, content, metadata)
        
        # Format response into standardized dict
        if isinstance(res, dict):
            res["platform"] = platform
            return res
        elif isinstance(res, bool):
            return {
                "success": res,
                "status": "sent" if res else "failed",
                "platform_message_id": None,
                "error": None if res else "Delivery failed through adapter",
                "platform": platform
            }
        else:
            return {
                "success": False,
                "status": "failed",
                "platform_message_id": None,
                "error": "Unknown adapter response",
                "platform": platform
            }

adapter_registry = MessagingAdapterRegistry()
