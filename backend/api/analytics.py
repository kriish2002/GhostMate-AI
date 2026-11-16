from typing import List, Dict, Any
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from backend.database import get_db
from backend.models.models import Message, Contact, Conversation, AuditLog
from backend.schemas.schemas import AuditLogResponse
from backend.services.memory_engine import memory_engine

router = APIRouter(prefix="/api/analytics", tags=["analytics"])

@router.get("")
def get_analytics(db: Session = Depends(get_db)):
    total_contacts = db.query(Contact).count()
    total_conversations = db.query(Conversation).count()
    total_messages = db.query(Message).count()
    
    # Message breakdown by sender_type
    incoming_count = db.query(Message).filter(Message.sender_type == "contact").count()
    ai_count = db.query(Message).filter(Message.sender_type == "ai").count()
    user_count = db.query(Message).filter(Message.sender_type == "user").count()
    
    # Queued / Sensitive
    sensitive_count = db.query(Message).filter(Message.is_sensitive == True).count()
    queued_count = db.query(Message).filter(Message.status == "queued_approval").count()
    
    # Language distribution
    lang_records = (
        db.query(Message.detected_language, func.count(Message.id))
        .filter(Message.detected_language != None)
        .group_by(Message.detected_language)
        .all()
    )
    language_distribution = {lang: count for lang, count in lang_records if lang}
    
    # Average latency
    avg_latency = (
        db.query(func.avg(Message.latency_ms))
        .filter(Message.sender_type == "ai", Message.latency_ms > 0)
        .scalar()
    )
    
    return {
        "total_contacts": total_contacts,
        "total_conversations": total_conversations,
        "total_messages": total_messages,
        "messages_received": incoming_count,
        "ai_replies_generated": ai_count,
        "manual_takeover_messages": user_count,
        "sensitive_escalations": sensitive_count,
        "pending_approvals": queued_count,
        "language_distribution": language_distribution,
        "avg_latency_ms": int(avg_latency or 0),
        "active_sessions": total_conversations
    }

@router.get("/audit-logs", response_model=List[AuditLogResponse])
def get_audit_logs(limit: int = 50, db: Session = Depends(get_db)):
    logs = (
        db.query(AuditLog)
        .order_by(AuditLog.timestamp.desc())
        .limit(limit)
        .all()
    )
    return logs

@router.get("/export/{contact_id}")
def export_chat(contact_id: int, db: Session = Depends(get_db)):
    return memory_engine.export_conversation(db, contact_id)
