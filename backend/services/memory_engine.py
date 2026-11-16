import json
from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session
from sqlalchemy import desc
from backend.models.models import Contact, Conversation, Message, ContactPreference

class MemoryEngine:
    """
    Persistent Contact-Wise Isolated Memory System.
    Guarantees strict isolation between contacts and manages context windows.
    """
    
    @classmethod
    def get_context_history(
        cls, db: Session, contact_id: int, limit: int = 15
    ) -> List[Dict[str, str]]:
        """
        Retrieves the isolated conversation history for a specific contact.
        Formats messages into a structured role-based dialogue list:
        [{'role': 'user' (from contact) or 'assistant' (from GhostMate), 'content': '...'}]
        """
        # Fetch latest messages in ascending order
        messages = (
            db.query(Message)
            .filter(Message.contact_id == contact_id)
            .order_by(desc(Message.created_at))
            .limit(limit)
            .all()
        )
        
        # Reverse to chronological order
        ordered = list(reversed(messages))
        
        history: List[Dict[str, str]] = []
        for msg in ordered:
            # Map sender_type: 'contact' is the other person (user prompt in LLM sense),
            # 'ai' is GhostMate assistant, 'user' is owner manual takeover
            if msg.sender_type == "contact":
                role = "user"
            elif msg.sender_type in ("ai", "user"):
                role = "assistant"
            else:
                role = "user"
                
            history.append({
                "role": role,
                "content": msg.content
            })
            
        return history

    @classmethod
    def get_contact_facts(cls, db: Session, contact_id: int) -> Dict[str, Any]:
        """
        Retrieves custom memory facts saved for this specific contact.
        """
        pref = db.query(ContactPreference).filter(ContactPreference.contact_id == contact_id).first()
        if pref and pref.facts_memory:
            try:
                return json.loads(pref.facts_memory)
            except Exception:
                return {}
        return {}

    @classmethod
    def update_contact_facts(cls, db: Session, contact_id: int, facts: Dict[str, Any]) -> None:
        """
        Updates isolated facts memory for a contact.
        """
        pref = db.query(ContactPreference).filter(ContactPreference.contact_id == contact_id).first()
        if not pref:
            pref = ContactPreference(contact_id=contact_id, facts_memory=json.dumps(facts))
            db.add(pref)
        else:
            pref.facts_memory = json.dumps(facts)
        db.commit()

    @classmethod
    def delete_conversation(cls, db: Session, contact_id: int) -> bool:
        """
        Wipes all message history for a contact while keeping contact details intact.
        """
        db.query(Message).filter(Message.contact_id == contact_id).delete()
        conv = db.query(Conversation).filter(Conversation.contact_id == contact_id).first()
        if conv:
            conv.total_messages = 0
            conv.unread_count = 0
        db.commit()
        return True

    @classmethod
    def export_conversation(cls, db: Session, contact_id: int) -> Dict[str, Any]:
        """
        Exports full conversation transcript and metadata for a contact.
        """
        contact = db.query(Contact).filter(Contact.id == contact_id).first()
        if not contact:
            return {"error": "Contact not found"}
            
        messages = (
            db.query(Message)
            .filter(Message.contact_id == contact_id)
            .order_by(Message.created_at.asc())
            .all()
        )
        
        return {
            "contact_identifier": contact.contact_identifier,
            "display_name": contact.display_name,
            "platform": contact.platform,
            "preferred_language": contact.preferred_language,
            "total_messages": len(messages),
            "messages": [
                {
                    "id": m.id,
                    "sender_type": m.sender_type,
                    "content": m.content,
                    "detected_language": m.detected_language,
                    "status": m.status,
                    "timestamp": m.created_at.isoformat() if m.created_at else None
                }
                for m in messages
            ]
        }

memory_engine = MemoryEngine()
