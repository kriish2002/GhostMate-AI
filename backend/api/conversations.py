from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models.models import Conversation, Contact, Message
from backend.schemas.schemas import ConversationResponse, MessageResponse
from backend.services.memory_engine import memory_engine
from backend.services.safety_engine import safety_engine
from backend.websocket.connection_manager import manager

router = APIRouter(prefix="/api/conversations", tags=["conversations"])

@router.get("", response_model=List[ConversationResponse])
def get_conversations(db: Session = Depends(get_db)):
    conversations = (
        db.query(Conversation)
        .order_by(Conversation.last_message_at.desc())
        .all()
    )
    return conversations

@router.get("/{contact_id}/messages", response_model=List[MessageResponse])
def get_conversation_messages(contact_id: int, db: Session = Depends(get_db)):
    messages = (
        db.query(Message)
        .filter(Message.contact_id == contact_id)
        .order_by(Message.created_at.asc())
        .all()
    )
    return messages

@router.post("/{contact_id}/pause")
async def pause_conversation(contact_id: int, db: Session = Depends(get_db)):
    contact = db.query(Contact).filter(Contact.id == contact_id).first()
    if not contact:
        raise HTTPException(status_code=404, detail="Contact not found")
        
    contact.is_paused = True
    conv = db.query(Conversation).filter(Conversation.contact_id == contact_id).first()
    if conv:
        conv.status = "paused"
        
    safety_engine.log_event(
        db,
        event_type="conversation_paused",
        actor="user",
        details=f"Conversation paused for contact {contact.display_name}"
    )
    db.commit()
    
    await manager.broadcast({
        "type": "conversation_state_changed",
        "contact_id": contact_id,
        "is_paused": True,
        "is_takeover": contact.is_takeover
    })
    return {"success": True, "message": "Conversation paused"}

@router.post("/{contact_id}/resume")
async def resume_conversation(contact_id: int, db: Session = Depends(get_db)):
    contact = db.query(Contact).filter(Contact.id == contact_id).first()
    if not contact:
        raise HTTPException(status_code=404, detail="Contact not found")
        
    contact.is_paused = False
    conv = db.query(Conversation).filter(Conversation.contact_id == contact_id).first()
    if conv:
        conv.status = "active"
        
    safety_engine.log_event(
        db,
        event_type="conversation_resumed",
        actor="user",
        details=f"Conversation resumed for contact {contact.display_name}"
    )
    db.commit()
    
    await manager.broadcast({
        "type": "conversation_state_changed",
        "contact_id": contact_id,
        "is_paused": False,
        "is_takeover": contact.is_takeover
    })
    return {"success": True, "message": "Conversation resumed"}

@router.post("/{contact_id}/takeover")
async def toggle_manual_takeover(contact_id: int, db: Session = Depends(get_db)):
    contact = db.query(Contact).filter(Contact.id == contact_id).first()
    if not contact:
        raise HTTPException(status_code=404, detail="Contact not found")
        
    contact.is_takeover = not contact.is_takeover
    safety_engine.log_event(
        db,
        event_type="manual_takeover_toggled",
        actor="user",
        details=f"Manual takeover {'activated' if contact.is_takeover else 'deactivated'} for {contact.display_name}"
    )
    db.commit()
    
    await manager.broadcast({
        "type": "conversation_state_changed",
        "contact_id": contact_id,
        "is_paused": contact.is_paused,
        "is_takeover": contact.is_takeover
    })
    return {
        "success": True,
        "is_takeover": contact.is_takeover,
        "message": f"Manual takeover {'activated' if contact.is_takeover else 'deactivated'}"
    }

@router.delete("/{contact_id}")
async def delete_conversation(contact_id: int, db: Session = Depends(get_db)):
    contact = db.query(Contact).filter(Contact.id == contact_id).first()
    if not contact:
        raise HTTPException(status_code=404, detail="Contact not found")
        
    memory_engine.delete_conversation(db, contact_id)
    safety_engine.log_event(
        db,
        event_type="conversation_memory_wiped",
        actor="user",
        details=f"Conversation memory cleared for contact {contact.display_name}"
    )
    
    await manager.broadcast({
        "type": "conversation_cleared",
        "contact_id": contact_id
    })
    return {"success": True, "message": "Conversation history deleted"}
