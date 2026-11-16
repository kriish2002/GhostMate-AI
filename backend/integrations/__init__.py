from typing import Dict, List, Any
from backend.integrations.base_adapter import BaseMessagingAdapter
from backend.integrations.whatsapp_adapter import whatsapp_adapter, WhatsAppAdapter
from backend.integrations.snapchat_adapter import snapchat_adapter, SnapchatAdapter
from backend.integrations.mock_adapter import mock_chat_adapter, MockChatAdapter

_ADAPTERS: Dict[str, BaseMessagingAdapter] = {
    "whatsapp": whatsapp_adapter,
    "snapchat": snapchat_adapter,
    "mock": mock_chat_adapter,
}

def get_adapter(platform: str) -> BaseMessagingAdapter:
    """
    Returns the appropriate messaging adapter for a given platform name.
    Defaults to MockChatAdapter if platform is unknown.
    """
    key = (platform or "mock").lower().strip()
    return _ADAPTERS.get(key, mock_chat_adapter)

def list_all_adapters() -> List[Dict[str, Any]]:
    """Returns the current connection and capability status of all registered adapters."""
    return [adapter.get_connection_status() for adapter in _ADAPTERS.values()]

__all__ = [
    "BaseMessagingAdapter",
    "WhatsAppAdapter",
    "whatsapp_adapter",
    "SnapchatAdapter",
    "snapchat_adapter",
    "MockChatAdapter",
    "mock_chat_adapter",
    "get_adapter",
    "list_all_adapters"
]
