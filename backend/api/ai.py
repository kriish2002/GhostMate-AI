from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from backend.database import get_db
from backend.models.models import AISetting, Contact
from backend.schemas.schemas import (
    AISettingResponse, AISettingUpdate,
    AIGenerateRequest, AIGenerateResponse
)
from backend.services.ai_engine import gemini_engine
from backend.services.personality_engine import personality_engine
from backend.services.language_engine import language_engine
from backend.services.memory_engine import memory_engine
from backend.services.safety_engine import safety_engine
from backend.websocket.connection_manager import manager

router = APIRouter(prefix="/api/ai", tags=["ai"])

@router.get("/settings", response_model=AISettingResponse)
def get_ai_settings(db: Session = Depends(get_db)):
    settings_obj = db.query(AISetting).first()
    if not settings_obj:
        settings_obj = AISetting()
        db.add(settings_obj)
        db.commit()
        db.refresh(settings_obj)
    return settings_obj

@router.post("/settings", response_model=AISettingResponse)
async def update_ai_settings(update: AISettingUpdate, db: Session = Depends(get_db)):
    settings_obj = db.query(AISetting).first()
    if not settings_obj:
        settings_obj = AISetting()
        db.add(settings_obj)
        db.flush()
        
    for k, v in update.model_dump(exclude_unset=True).items():
        setattr(settings_obj, k, v)
        
    safety_engine.log_event(
        db,
        event_type="ai_settings_updated",
        actor="user",
        details=f"Updated settings: mode={settings_obj.operating_mode}, personality={settings_obj.personality}, emergency_stop={settings_obj.emergency_stop}"
    )
    db.commit()
    db.refresh(settings_obj)
    
    # Broadcast setting changes
    await manager.broadcast({
        "type": "settings_updated",
        "settings": {
            "global_ai_enabled": settings_obj.global_ai_enabled,
            "operating_mode": settings_obj.operating_mode,
            "personality": settings_obj.personality,
            "response_length": settings_obj.response_length,
            "emergency_stop": settings_obj.emergency_stop
        }
    })
    
    return settings_obj

@router.post("/emergency-stop")
async def toggle_emergency_stop(db: Session = Depends(get_db)):
    """
    Immediate Automation Kill Switch.
    Toggles the global emergency stop flag, instantly halting all automated responses.
    """
    settings_obj = db.query(AISetting).first()
    if not settings_obj:
        settings_obj = AISetting()
        db.add(settings_obj)
        
    settings_obj.emergency_stop = not settings_obj.emergency_stop
    state_str = "ACTIVATED" if settings_obj.emergency_stop else "DEACTIVATED"
    
    safety_engine.log_event(
        db,
        event_type="emergency_stop_toggled",
        actor="user",
        details=f"Emergency stop was {state_str} by user"
    )
    db.commit()
    db.refresh(settings_obj)
    
    await manager.broadcast({
        "type": "emergency_stop_toggled",
        "emergency_stop": settings_obj.emergency_stop
    })
    
    return {
        "success": True,
        "emergency_stop": settings_obj.emergency_stop,
        "message": f"Emergency stop {state_str}"
    }

@router.get("/personalities")
def list_personalities():
    """Returns all available AI personality profiles and their descriptive prompts."""
    return personality_engine.get_all_personalities()

@router.post("/generate", response_model=AIGenerateResponse)
def test_ai_generation(request: AIGenerateRequest, db: Session = Depends(get_db)):
    contact = db.query(Contact).filter(Contact.id == request.contact_id).first()
    if not contact:
        raise HTTPException(status_code=404, detail="Contact not found")
        
    ai_settings = db.query(AISetting).first()
    personality = request.personality_override or (ai_settings.personality if ai_settings else "casual")
    user_prompt = request.user_prompt or "Hey, what are you doing?"
    
    detected_lang, _ = language_engine.detect(user_prompt)
    if request.language_override:
        detected_lang = request.language_override
        
    history = memory_engine.get_context_history(db, contact.id, limit=10)
    facts = memory_engine.get_contact_facts(db, contact.id)
    
    result = gemini_engine.generate_response(
        prompt=user_prompt,
        conversation_history=history,
        detected_language=detected_lang,
        personality=personality,
        custom_system_prompt=ai_settings.custom_system_prompt if ai_settings else None,
        response_length=ai_settings.response_length if ai_settings else "short",
        contact_name=contact.display_name,
        contact_facts=facts,
        contact_instructions=contact.custom_instructions,
        model_name=ai_settings.model_name if ai_settings else None
    )
    
    return AIGenerateResponse(
        generated_text=result["text"],
        detected_language=detected_lang,
        latency_ms=result["latency_ms"],
        model_used=result["model_used"]
    )
