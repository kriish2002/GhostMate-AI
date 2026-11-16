from abc import ABC, abstractmethod
from typing import Dict, Any, Optional

class BaseMessagingAdapter(ABC):
    """
    Abstract Messaging Adapter Interface.
    Enforces standardized integration boundaries for messaging platforms
    with explicit authorization, delivery status, and honest failure reporting.
    """
    
    @abstractmethod
    def get_platform_name(self) -> str:
        """Returns the platform key name (e.g. 'whatsapp', 'snapchat', 'mock')."""
        pass

    @abstractmethod
    async def send_message(
        self,
        recipient_id: str,
        content: str,
        metadata: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        """
        Sends a message to the target recipient through authorized platform API.
        Must return a structured dictionary:
        {
            "success": bool,
            "status": "sent" | "failed",
            "platform_message_id": Optional[str],
            "error": Optional[str]
        }
        """
        pass

    @abstractmethod
    async def verify_credentials(self) -> Dict[str, Any]:
        """
        Verifies if the platform's API keys / tokens are valid with the provider.
        Returns: {"valid": bool, "details": str}
        """
        pass

    @abstractmethod
    def get_connection_status(self) -> Dict[str, Any]:
        """Returns connection health, provider capabilities, and status details."""
        pass
