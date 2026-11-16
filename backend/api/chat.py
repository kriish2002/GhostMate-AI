from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models.models import Contact, Conversation, Message
from backend.schemas.schemas import (
    ChatRequest, ChatResponse, ApprovalActionRequest,
    MessageResponse
)
from backend.services.conversation_engine import conversation_engine
from backend.websocket.connection_manager import manager

router = APIRouter(tags=["chat"])

@router.get("/api/messages/{contact_id}", response_model=List[MessageResponse])
def get_messages(contact_id: int, db: Session = Depends(get_db)):
    """Retrieves chronological message history for a specific contact."""
    return (
        db.query(Message)
        .filter(Message.contact_id == contact_id)
        .order_by(Message.created_at.asc())
        .all()
    )

@router.get("/api/approvals", response_model=List[MessageResponse])
def get_pending_approvals(db: Session = Depends(get_db)):
    """Returns all queued messages awaiting user approval across all contacts."""
    return (
        db.query(Message)
        .filter(Message.status == "queued_approval")
        .order_by(Message.created_at.desc())
        .all()
    )

@router.post("/api/chat", response_model=ChatResponse)
async def incoming_chat(request: ChatRequest, db: Session = Depends(get_db)):
    """
    Primary incoming message intake endpoint.
    Passes message through the autonomous intelligence pipeline, evaluates mode,
    detects language, checks safety, and generates reply or queues for approval.
    """
    result = await conversation_engine.process_incoming_message(
        db=db,
        contact_identifier=request.contact_identifier,
        content=request.message,
        sender_name=request.sender_name,
        platform=request.platform or "mock"
    )
    
    if not result.get("success", False) and result.get("reply_status") == "duplicate_ignored":
        return ChatResponse(
            success=False,
            message_id=0,
            reply_status="duplicate_ignored",
            detected_language="unknown",
            is_sensitive=False,
            operating_mode="off",
            notes=result.get("notes")
        )
        
    return ChatResponse(
        success=result.get("success", True),
        message_id=result.get("message_id", 0),
        reply_status=result.get("reply_status", "sent"),
        reply_message=result.get("reply_message"),
        error_message=result.get("error_message"),
        detected_language=result.get("detected_language", "unknown"),
        is_sensitive=result.get("is_sensitive", False),
        sensitivity_reason=result.get("sensitivity_reason"),
        operating_mode=result.get("operating_mode", "autonomous"),
        notes=result.get("notes")
    )

@router.post("/api/chat/manual-send")
async def send_manual_message(
    contact_id: int,
    content: str,
    db: Session = Depends(get_db)
):
    """
    Sends a message directly from the user (manual takeover)
    through the contact's authorized platform adapter.
    """
    result = await conversation_engine.send_manual_message(
        db=db,
        contact_id=contact_id,
        content=content
    )
    
    if not result.get("success") and "not found" in result.get("error", "").lower():
        raise HTTPException(status_code=404, detail="Contact not found")
        
    return result

@router.post("/api/approvals/{message_id}")
async def handle_approval(
    message_id: int,
    action_data: ApprovalActionRequest,
    db: Session = Depends(get_db)
):
    """
    Handles user action on queued responses: 'approve', 'reject', or 'edit_and_approve'.
    Dispatches to the real messaging adapter upon approval and records delivery status honestly.
    """
    if action_data.action in ("approve", "edit_and_approve"):
        result = await conversation_engine.approve_queued_message(
            db, message_id, edited_content=action_data.edited_content
        )
        if not result.get("success") and result.get("error") == "Message not found or not in queued_approval status":
            raise HTTPException(status_code=400, detail=result.get("error"))
            
        return {
            "success": result.get("success", False),
            "action": "approved",
            "status": result.get("status"),
            "error": result.get("error"),
            "platform_message_id": result.get("platform_message_id")
        }
    elif action_data.action == "reject":
        success = await conversation_engine.reject_queued_message(db, message_id)
        if not success:
            raise HTTPException(status_code=400, detail="Unable to reject message")
        return {"success": True, "action": "rejected", "status": "rejected"}
    else:
        raise HTTPException(status_code=400, detail="Invalid action")
