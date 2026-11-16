from fastapi import APIRouter
from backend.api.contacts import router as contacts_router
from backend.api.conversations import router as conversations_router
from backend.api.chat import router as chat_router
from backend.api.ai import router as ai_router
from backend.api.analytics import router as analytics_router
from backend.api.platform import router as platform_router
from backend.api.webhooks import router as webhooks_router

api_router = APIRouter()
api_router.include_router(contacts_router)
api_router.include_router(conversations_router)
api_router.include_router(chat_router)
api_router.include_router(ai_router)
api_router.include_router(analytics_router)
api_router.include_router(platform_router)
api_router.include_router(webhooks_router)

__all__ = ["api_router"]
