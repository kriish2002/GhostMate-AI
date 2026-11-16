import os
import logging
import datetime
from contextlib import asynccontextmanager
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from backend.config import settings
from backend.database import engine, Base, SessionLocal
from backend.models.models import (
    Contact, Conversation, ContactPreference, AISetting, AuditLog
)
from backend.api import api_router
from backend.websocket.connection_manager import manager

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("ghostmate.main")

def seed_database():
    """Initializes schema and seeds realistic test contacts and settings."""
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        # Check / create AI settings
        ai_settings = db.query(AISetting).first()
        if not ai_settings:
            ai_settings = AISetting(
                global_ai_enabled=True,
                operating_mode="autonomous",
                personality="casual",
                response_length="short",
                model_name=settings.DEFAULT_GEMINI_MODEL,
                quiet_hours_enabled=False,
                sensitive_approval_required=True,
                disclose_ai_responses=False,
                emergency_stop=False
            )
            db.add(ai_settings)
            db.commit()
            logger.info("Initialized default AI settings.")

        # Seed sample contacts if empty
        if db.query(Contact).count() == 0:
            sample_contacts = [
                {
                    "identifier": "aarav_919876543210",
                    "name": "Aarav Sharma",
                    "platform": "whatsapp",
                    "phone": "+91 98765 43210",
                    "mode": "inherit",
                    "lang": "hinglish",
                    "personality": "casual",
                    "instructions": "Talk casually like an old college buddy. Use natural Hinglish words like yaar, bhai.",
                    "notes": "College friend, texts in Hinglish."
                },
                {
                    "identifier": "rohit_v",
                    "name": "Rohit Verma",
                    "platform": "whatsapp",
                    "phone": "+91 91234 56789",
                    "mode": "autonomous",
                    "lang": "hindi",
                    "personality": "friendly",
                    "instructions": "Prefers Hindi responses. Be warm and supportive.",
                    "notes": "Project collaborator, mixes Hindi and English."
                },
                {
                    "identifier": "sarah_j",
                    "name": "Sarah Jenkins",
                    "platform": "whatsapp",
                    "phone": "+1 415 555 0199",
                    "mode": "inherit",
                    "lang": "english",
                    "personality": "professional",
                    "instructions": "Design lead at partner studio. Keep responses crisp, polite, and professional.",
                    "notes": "Design colleague from SF office."
                },
                {
                    "identifier": "priya_m",
                    "name": "Priya Malhotra",
                    "platform": "mock",
                    "phone": "@priya_m",
                    "mode": "assisted",
                    "lang": "auto",
                    "personality": "friendly",
                    "instructions": "Assisted mode testing contact. Always generate suggestions for review.",
                    "notes": "Assisted mode verification contact."
                },
                {
                    "identifier": "kunal_snap",
                    "name": "Kunal Roy",
                    "platform": "snapchat",
                    "phone": "@kunal_roy",
                    "mode": "off",
                    "lang": "auto",
                    "personality": "casual",
                    "instructions": "Snapchat contact for platform restriction and policy compliance testing.",
                    "notes": "Snapchat contact. Personal account messaging restricted by Snap Terms of Service."
                }
            ]
            
            for sc in sample_contacts:
                contact = Contact(
                    contact_identifier=sc["identifier"],
                    display_name=sc["name"],
                    platform=sc["platform"],
                    phone_or_handle=sc["phone"],
                    operating_mode=sc["mode"],
                    preferred_language=sc["lang"],
                    preferred_personality=sc.get("personality", "inherit"),
                    custom_instructions=sc.get("instructions"),
                    notes=sc["notes"],
                    is_ai_enabled=True,
                    is_blocked=False
                )
                db.add(contact)
                db.flush()
                
                conv = Conversation(contact_id=contact.id)
                pref = ContactPreference(
                    contact_id=contact.id,
                    custom_instructions=sc.get("instructions")
                )
                db.add(conv)
                db.add(pref)
                
            db.add(AuditLog(
                event_type="system_boot",
                actor="system",
                details="GhostMate AI initialized as a clean Personal AI Chat Assistant."
            ))
            db.commit()
            logger.info("Database seeded with clean initial chat contacts.")
    finally:
        db.close()

@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Starting GhostMate AI Chat Assistant Backend...")
    seed_database()
    yield
    logger.info("Shutting down GhostMate AI Chat Assistant Backend...")

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="GhostMate AI - Personal AI Chat Assistant Backend API",
    lifespan=lifespan
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS + ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount API routers
app.include_router(api_router)

@app.get("/")
def root():
    return {
        "app": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "role": "Personal AI Chat Assistant",
        "status": "online",
        "documentation": "/docs",
        "active_integrations": ["WhatsApp Cloud API", "Snapchat (Compliance)", "Mock Simulator"]
    }

@app.get("/health")
def health():
    return {
        "status": "healthy",
        "service": "ghostmate-ai-chat-assistant",
        "version": settings.VERSION
    }

@app.websocket("/ws/live")
async def websocket_live_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            data = await websocket.receive_text()
            logger.debug(f"Received WS text: {data}")
    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception as e:
        logger.warning(f"WebSocket connection exception: {e}")
        manager.disconnect(websocket)
