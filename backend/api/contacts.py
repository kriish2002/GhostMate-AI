from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models.models import Contact, Conversation, ContactPreference, AuditLog
from backend.schemas.schemas import ContactCreate, ContactUpdate, ContactResponse
from backend.services.safety_engine import safety_engine
from backend.websocket.connection_manager import manager

router = APIRouter(prefix="/api/contacts", tags=["contacts"])

@router.get("", response_model=List[ContactResponse])
def get_contacts(db: Session = Depends(get_db)):
    contacts = db.query(Contact).order_by(Contact.last_interaction.desc()).all()
    return contacts

@router.post("", response_model=ContactResponse)
async def create_contact(contact_data: ContactCreate, db: Session = Depends(get_db)):
    existing = db.query(Contact).filter(Contact.contact_identifier == contact_data.contact_identifier).first()
    if existing:
        raise HTTPException(status_code=400, detail="Contact with this identifier already exists")
        
    contact = Contact(**contact_data.model_dump())
    db.add(contact)
    db.flush()
    
    # Init conversation & preferences
    conv = Conversation(contact_id=contact.id)
    pref = ContactPreference(contact_id=contact.id)
    db.add(conv)
    db.add(pref)
    
    safety_engine.log_event(
        db,
        event_type="contact_created",
        actor="user",
        details=f"User added new contact {contact.display_name} ({contact.contact_identifier}) on {contact.platform}"
    )
    db.commit()
    db.refresh(contact)
    
    await manager.broadcast({
        "type": "contact_created",
        "contact": {
            "id": contact.id,
            "display_name": contact.display_name,
            "identifier": contact.contact_identifier,
            "platform": contact.platform
        }
    })
    
    return contact

@router.put("/{contact_id}", response_model=ContactResponse)
async def update_contact(contact_id: int, update_data: ContactUpdate, db: Session = Depends(get_db)):
    contact = db.query(Contact).filter(Contact.id == contact_id).first()
    if not contact:
        raise HTTPException(status_code=404, detail="Contact not found")
        
    for k, v in update_data.model_dump(exclude_unset=True).items():
        setattr(contact, k, v)
        
    safety_engine.log_event(
        db,
        event_type="contact_updated",
        actor="user",
        details=f"Updated settings for contact {contact.display_name}"
    )
    db.commit()
    db.refresh(contact)
    
    await manager.broadcast({
        "type": "contact_updated",
        "contact_id": contact.id,
        "is_ai_enabled": contact.is_ai_enabled,
        "is_blocked": contact.is_blocked,
        "operating_mode": contact.operating_mode,
        "preferred_personality": contact.preferred_personality
    })
    
    return contact

@router.delete("/{contact_id}")
async def delete_contact(contact_id: int, db: Session = Depends(get_db)):
    contact = db.query(Contact).filter(Contact.id == contact_id).first()
    if not contact:
        raise HTTPException(status_code=404, detail="Contact not found")
        
    name = contact.display_name
    db.delete(contact)
    safety_engine.log_event(
        db,
        event_type="contact_deleted",
        actor="user",
        details=f"Deleted contact {name}"
    )
    db.commit()
    
    await manager.broadcast({
        "type": "contact_deleted",
        "contact_id": contact_id
    })
    
    return {"success": True, "message": f"Deleted contact {name}"}

@router.post("/{contact_id}/block")
async def toggle_block_contact(contact_id: int, db: Session = Depends(get_db)):
    contact = db.query(Contact).filter(Contact.id == contact_id).first()
    if not contact:
        raise HTTPException(status_code=404, detail="Contact not found")
        
    contact.is_blocked = not contact.is_blocked
    status_str = "blocked" if contact.is_blocked else "unblocked"
    safety_engine.log_event(
        db,
        event_type=f"contact_{status_str}",
        actor="user",
        details=f"Contact {contact.display_name} was {status_str}"
    )
    db.commit()
    
    await manager.broadcast({
        "type": "contact_block_toggled",
        "contact_id": contact.id,
        "is_blocked": contact.is_blocked
    })
    
    return {"success": True, "is_blocked": contact.is_blocked}
