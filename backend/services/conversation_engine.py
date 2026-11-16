import time
import datetime
import logging
from typing import Dict, Any, Optional, Tuple
from sqlalchemy.orm import Session

from backend.config import settings
from backend.models.models import (
    Contact, Conversation, Message, AISetting,
    ContactPreference, AuditLog
)
from backend.services.language_engine import language_engine
from backend.services.personality_engine import personality_engine
from backend.services.safety_engine import safety_engine
from backend.services.memory_engine import memory_engine
from backend.services.ai_engine import gemini_engine
from backend.integrations import get_adapter
from backend.websocket.connection_manager import manager

logger = logging.getLogger("ghostmate.conversation_engine")

def now_utc():
    return datetime.datetime.now(datetime.timezone.utc)

class ConversationEngine:
    """
    Central Personal Chat Assistant Engine.
    Coordinates incoming message intake, language detection (English, Hindi, Hinglish),
    isolated per-contact memory retrieval, contextual AI generation, safety gating,
    and genuine platform dispatch (WhatsApp, Snapchat, Mock) with honest delivery reporting.
    """
    
    def __init__(self):
        # Cache for debouncing rapid duplicate webhook notifications
        self._recent_messages_cache: Dict[str, list] = {}
        
    def _is_duplicate_message(self, contact_identifier: str, content: str) -> bool:
        """Prevents processing identical duplicate messages received within a 4-second window."""
        now = time.time()
        cache = self._recent_messages_cache.setdefault(contact_identifier, [])
        self._recent_messages_cache[contact_identifier] = [
            (c, t) for c, t in cache if now - t < 4.0
        ]
        
        for c, t in self._recent_messages_cache[contact_identifier]:
            if c.strip() == content.strip():
                return True
                
        self._recent_messages_cache[contact_identifier].append((content.strip(), now)) 
        return False

    def get_or_create_contact(
        self,
        db: Session,
        contact_identifier: str,
        display_name: Optional[str] = None, 
        platform: str = "mock"
    ) -> Tuple[Contact, Conversation]:
        contact = db.query(Contact).filter(Contact.contact_identifier == contact_identifier).first()
        if not contact:
            name = display_name or contact_identifier
            contact = Contact( 
                contact_identifier=contact_identifier,
                display_name=name,
                platform=platform,
                phone_or_handle=contact_identifier,
                is_ai_enabled=True,
                is_blocked=False,
                operating_mode="inherit"
            )
            db.add(contact)
            db.flush()
            
            # Create default preferences
            pref = ContactPreference(contact_id=contact.id)
            db.add(pref)
            
            # Create initial conversation record
            conversation = Conversation(
                contact_id=contact.id,
                status="active"
            )
            db.add(conversation)
            db.commit()
            db.refresh(contact)
            db.refresh(conversation)
            
            safety_engine.log_event(
                db,
                event_type="contact_created",
                actor="system",
                details=f"Created contact {contact.display_name} ({contact.contact_identifier}) on {platform}"
            )
        else:
            # Update display name or platform if new info provided
            if display_name and contact.display_name == contact.contact_identifier:
                contact.display_name = display_name
            if platform and contact.platform != platform:
                contact.platform = platform
                
            conversation = db.query(Conversation).filter(Conversation.contact_id == contact.id).first()
            if not conversation:
                conversation = Conversation(contact_id=contact.id, status="active")
                db.add(conversation)
                db.commit()
                db.refresh(conversation)
                
        return contact, conversation

    def get_effective_ai_settings(self, db: Session, contact: Contact) -> Dict[str, Any]:
        """
        Merges global AI operating settings with per-contact rules and personality overrides.
        """
        global_ai = db.query(AISetting).first()
        if not global_ai:
            global_ai = AISetting()
            db.add(global_ai)
            db.commit()
            db.refresh(global_ai)
            
        # Determine operating mode:
        # If contact overrides operating_mode != 'inherit', use it; else global mode
        if contact.operating_mode and contact.operating_mode != "inherit":
            effective_mode = contact.operating_mode
        else:
            effective_mode = global_ai.operating_mode
            
        # Determine personality:
        if contact.preferred_personality and contact.preferred_personality != "inherit":
            personality = contact.preferred_personality
        else:
            personality = global_ai.personality
            
        return {
            "global_ai_enabled": global_ai.global_ai_enabled,
            "emergency_stop": global_ai.emergency_stop,
            "operating_mode": effective_mode,
            "personality": personality,
            "custom_system_prompt": global_ai.custom_system_prompt,
            "response_length": global_ai.response_length,
            "model_name": global_ai.model_name,
            "quiet_hours_enabled": global_ai.quiet_hours_enabled,
            "quiet_hours_start": global_ai.quiet_hours_start,
            "quiet_hours_end": global_ai.quiet_hours_end,
            "sensitive_approval_required": global_ai.sensitive_approval_required,
            "disclose_ai_responses": global_ai.disclose_ai_responses,
            "contact_instructions": contact.custom_instructions
        }

    async def process_incoming_message(
        self,
        db: Session,
        contact_identifier: str,
        content: str,
        sender_name: Optional[str] = None,
        platform: str = "mock",
        platform_message_id: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Primary incoming message ingestion pipeline.
        Steps:
        1. Debounce and deduplicate.
        2. Identify contact & isolated conversation.
        3. Detect language (English, Hindi, Hinglish).
        4. Evaluate safety and sensitive keywords.
        5. Persist incoming message to DB.
        6. Check operating modes (OFF, ASSISTED, AUTONOMOUS) & Emergency Stop.
        7. Generate response via AI engine using isolated contact context.
        8. Dispatch or queue based on mode and risk level.
        """
        # 1. Deduplication
        if self._is_duplicate_message(contact_identifier, content):
            logger.info(f"Debounced duplicate incoming message from {contact_identifier}")
            return {
                "success": False,
                "reply_status": "duplicate_ignored",
                "notes": "Duplicate message detected within debounce window"
            }
            
        # 2. Contact & Conversation lookup
        contact, conversation = self.get_or_create_contact(
            db, contact_identifier, display_name=sender_name, platform=platform
        )
        
        # 3. Adaptive Language Detection
        detected_lang, confidence = language_engine.detect(content)
        
        # 4. Safety & Sensitive Check on incoming content
        is_sensitive, sens_reason = safety_engine.check_sensitivity(content)
        
        # 5. Save incoming message record
        incoming_msg = Message(
            conversation_id=conversation.id,
            contact_id=contact.id,
            sender_type="contact",
            content=content,
            detected_language=detected_lang,
            confidence_score=confidence,
            status="received",
            platform=platform,
            platform_message_id=platform_message_id,
            is_sensitive=is_sensitive,
            sensitivity_reason=sens_reason
        )
        db.add(incoming_msg)
        
        # Update conversation stats
        conversation.total_messages = (conversation.total_messages or 0) + 1
        conversation.unread_count = (conversation.unread_count or 0) + 1
        conversation.last_message_at = now_utc()
        contact.last_interaction = now_utc()
        db.commit()
        db.refresh(incoming_msg)
        
        safety_engine.log_event(
            db,
            event_type="incoming_message",
            actor=contact.display_name,
            details=f"Received message on {platform} (lang: {detected_lang}, sensitive: {is_sensitive})"
        )
        
        # Broadcast incoming message over WebSocket
        await manager.broadcast({
            "type": "new_message",
            "message": {
                "id": incoming_msg.id,
                "conversation_id": conversation.id,
                "contact_id": contact.id,
                "sender_type": "contact",
                "content": content,
                "detected_language": detected_lang,
                "is_sensitive": is_sensitive,
                "sensitivity_reason": sens_reason,
                "status": "received",
                "platform": platform,
                "created_at": incoming_msg.created_at.isoformat()
            }
        })
        
        # 6. Evaluate Controls, Safety & Operating Modes
        effective_settings = self.get_effective_ai_settings(db, contact)
        
        # Check Emergency Stop (Immediate disable switch)
        if effective_settings["emergency_stop"]:
            logger.warning("Emergency Stop active. Skipping AI response generation.")
            return {
                "success": True,
                "message_id": incoming_msg.id,
                "reply_status": "blocked",
                "detected_language": detected_lang,
                "is_sensitive": is_sensitive,
                "operating_mode": effective_settings["operating_mode"],
                "notes": "Emergency stop is active - all automated replies halted"
            }

        # Check if contact is explicitly blocked
        if contact.is_blocked:
            logger.info(f"Contact {contact.display_name} is blocked. Skipping AI response.")
            return {
                "success": True,
                "message_id": incoming_msg.id,
                "reply_status": "blocked",
                "detected_language": detected_lang,
                "is_sensitive": is_sensitive,
                "operating_mode": effective_settings["operating_mode"],
                "notes": "Contact is blocked from automated responses"
            }
            
        # Check Global or Contact AI switch
        if not effective_settings["global_ai_enabled"] or not contact.is_ai_enabled:
            return {
                "success": True,
                "message_id": incoming_msg.id,
                "reply_status": "skipped",
                "detected_language": detected_lang,
                "is_sensitive": is_sensitive,
                "operating_mode": effective_settings["operating_mode"],
                "notes": "AI disabled globally or for this contact"
            }
            
        # Check if conversation is paused or under manual takeover
        if contact.is_paused or contact.is_takeover:
            return {
                "success": True,
                "message_id": incoming_msg.id,
                "reply_status": "skipped",
                "detected_language": detected_lang,
                "is_sensitive": is_sensitive,
                "operating_mode": effective_settings["operating_mode"],
                "notes": "Conversation is paused or under manual owner takeover"
            }
            
        # Check Quiet Hours
        if effective_settings["quiet_hours_enabled"]:
            if safety_engine.is_in_quiet_hours(
                effective_settings["quiet_hours_start"],
                effective_settings["quiet_hours_end"]
            ):
                is_sensitive = True
                sens_reason = "Received during configured Quiet Hours"

        # MODE CHECK: OFF MODE
        current_mode = effective_settings["operating_mode"]
        if current_mode == "off":
            logger.info(f"AI Operating Mode is OFF for contact {contact.display_name}. No reply generated.")
            return {
                "success": True,
                "message_id": incoming_msg.id,
                "reply_status": "skipped",
                "detected_language": detected_lang,
                "is_sensitive": is_sensitive,
                "operating_mode": "off",
                "notes": "AI operating mode is OFF"
            }

        # 7. Fetch isolated conversation context & contact memory
        history = memory_engine.get_context_history(db, contact.id, limit=12)
        facts = memory_engine.get_contact_facts(db, contact.id)
        
        # Broadcast typing indicator
        await manager.broadcast({
            "type": "typing_indicator",
            "contact_id": contact.id,
            "status": "ai_thinking"
        })
        
        # 8. Generate response via Gemini AI Engine
        ai_result = gemini_engine.generate_response(
            prompt=content,
            conversation_history=history,
            detected_language=detected_lang,
            personality=effective_settings["personality"],
            custom_system_prompt=effective_settings["custom_system_prompt"],
            response_length=effective_settings["response_length"],
            contact_name=contact.display_name,
            contact_facts=facts,
            contact_instructions=effective_settings["contact_instructions"],
            model_name=effective_settings["model_name"]
        )
        
        reply_text = ai_result["text"]
        
        # Optional AI disclosure tag
        if effective_settings["disclose_ai_responses"]:
            reply_text = f"{reply_text} [AI-Assisted]"
            
        # 9. Safety Re-check on the generated reply
        ai_sensitive, ai_sens_reason = safety_engine.check_sensitivity(reply_text)
        final_is_sensitive = is_sensitive or ai_sensitive
        final_reason = sens_reason or ai_sens_reason
        
        # 10. CHAT MODE EXECUTION:
        # If Mode is ASSISTED OR Message is Sensitive -> Queue for human approval
        if current_mode == "assisted" or final_is_sensitive:
            ai_msg = Message(
                conversation_id=conversation.id,
                contact_id=contact.id,
                sender_type="ai",
                content=reply_text,
                detected_language=detected_lang,
                status="queued_approval",
                platform=contact.platform,
                is_sensitive=final_is_sensitive,
                sensitivity_reason=final_reason,
                latency_ms=ai_result["latency_ms"],
                tokens_used=ai_result["tokens_used"]
            )
            db.add(ai_msg)
            conversation.total_messages = (conversation.total_messages or 0) + 1
            db.commit()
            db.refresh(ai_msg)
            
            safety_engine.log_event(
                db,
                event_type="approval_queued",
                actor="ai",
                details=f"Queued reply #{ai_msg.id} for {contact.display_name}. Reason: {final_reason or 'Assisted Mode'}"
            )
            
            # Broadcast approval request
            await manager.broadcast({
                "type": "approval_required",
                "message": {
                    "id": ai_msg.id,
                    "conversation_id": conversation.id,
                    "contact_id": contact.id,
                    "contact_name": contact.display_name,
                    "content": reply_text,
                    "status": "queued_approval",
                    "platform": contact.platform,
                    "reason": final_reason or "Assisted Mode - Human verification required",
                    "created_at": ai_msg.created_at.isoformat()
                }
            })
            
            return {
                "success": True,
                "message_id": incoming_msg.id,
                "reply_status": "queued_approval",
                "reply_message": reply_text,
                "detected_language": detected_lang,
                "is_sensitive": final_is_sensitive,
                "sensitivity_reason": final_reason,
                "operating_mode": current_mode,
                "notes": "Queued for human approval before sending"
            }
            
        # MODE: AUTONOMOUS -> Deliver through authorized platform adapter!
        adapter = get_adapter(contact.platform)
        delivery_result = await adapter.send_message(
            recipient_id=contact.contact_identifier,
            content=reply_text,
            metadata={"conversation_id": conversation.id, "platform": contact.platform}
        )
        
        is_delivered = delivery_result.get("success", False)
        status_val = "sent" if is_delivered else "failed"
        err_msg = delivery_result.get("error")
        wamid = delivery_result.get("platform_message_id")
        
        ai_msg = Message(
            conversation_id=conversation.id,
            contact_id=contact.id,
            sender_type="ai",
            content=reply_text,
            detected_language=detected_lang,
            status=status_val,
            error_message=err_msg,
            platform=contact.platform,
            platform_message_id=wamid,
            is_sensitive=False,
            latency_ms=ai_result["latency_ms"],
            tokens_used=ai_result["tokens_used"]
        )
        db.add(ai_msg)
        conversation.total_messages = (conversation.total_messages or 0) + 1
        db.commit()
        db.refresh(ai_msg)
        
        safety_engine.log_event(
            db,
            event_type="autonomous_reply_dispatched" if is_delivered else "autonomous_reply_failed",
            actor="ai",
            details=f"Dispatched via {contact.platform} to {contact.contact_identifier}. Status: {status_val}. Error: {err_msg}"
        )
        
        # Broadcast autonomous reply or failure event
        event_name = "ai_replied" if is_delivered else "delivery_failed"
        await manager.broadcast({
            "type": event_name,
            "message": {
                "id": ai_msg.id,
                "conversation_id": conversation.id,
                "contact_id": contact.id,
                "sender_type": "ai",
                "content": reply_text,
                "detected_language": detected_lang,
                "status": status_val,
                "error_message": err_msg,
                "platform": contact.platform,
                "latency_ms": ai_result["latency_ms"],
                "created_at": ai_msg.created_at.isoformat()
            }
        })
        
        return {
            "success": is_delivered,
            "message_id": incoming_msg.id,
            "reply_status": status_val,
            "reply_message": reply_text,
            "error_message": err_msg,
            "detected_language": detected_lang,
            "is_sensitive": False,
            "operating_mode": "autonomous",
            "notes": f"Dispatched via {contact.platform} adapter" if is_delivered else f"Delivery failed: {err_msg}"
        }

    async def approve_queued_message(
        self,
        db: Session,
        message_id: int,
        edited_content: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Approves a queued AI suggestion and dispatches it through the contact's platform adapter.
        Accurately reports platform delivery success or failure.
        """
        msg = db.query(Message).filter(Message.id == message_id).first()
        if not msg or msg.status != "queued_approval":
            return {"success": False, "error": "Message not found or not in queued_approval status"}
            
        final_text = edited_content.strip() if edited_content and edited_content.strip() else msg.content
        msg.content = final_text
        
        contact = db.query(Contact).filter(Contact.id == msg.contact_id).first()
        recipient_id = contact.contact_identifier if contact else "unknown"
        platform = contact.platform if contact else (msg.platform or "mock")
        
        # Dispatch through platform adapter
        adapter = get_adapter(platform)
        delivery_result = await adapter.send_message(
            recipient_id=recipient_id,
            content=final_text,
            metadata={"message_id": msg.id, "platform": platform}
        )
        
        is_delivered = delivery_result.get("success", False)
        status_val = "sent" if is_delivered else "failed"
        err_msg = delivery_result.get("error")
        wamid = delivery_result.get("platform_message_id")
        
        msg.status = status_val
        msg.error_message = err_msg
        msg.platform_message_id = wamid
        db.commit()
        
        safety_engine.log_event(
            db,
            event_type="message_approved_sent" if is_delivered else "message_approved_delivery_failed",
            actor="user",
            details=f"User approved message #{msg.id} for {recipient_id} via {platform}. Status: {status_val}. Error: {err_msg}"
        )
        
        # Broadcast approval outcome
        await manager.broadcast({
            "type": "message_approved" if is_delivered else "delivery_failed",
            "message_id": msg.id,
            "contact_id": msg.contact_id,
            "content": final_text,
            "status": status_val,
            "error_message": err_msg,
            "platform": platform
        })
        
        return {
            "success": is_delivered,
            "status": status_val,
            "error": err_msg,
            "platform_message_id": wamid
        }

    async def reject_queued_message(self, db: Session, message_id: int) -> bool:
        """Rejects a queued suggestion without sending."""
        msg = db.query(Message).filter(Message.id == message_id).first()
        if not msg or msg.status != "queued_approval":
            return False
            
        msg.status = "rejected"
        db.commit()
        
        safety_engine.log_event(
            db,
            event_type="message_rejected",
            actor="user",
            details=f"User rejected AI suggestion #{msg.id}"
        )
        
        await manager.broadcast({
            "type": "message_rejected",
            "message_id": msg.id,
            "contact_id": msg.contact_id,
            "status": "rejected"
        })
        return True

    async def send_manual_message(
        self,
        db: Session,
        contact_id: int,
        content: str
    ) -> Dict[str, Any]:
        """
        Sends an outgoing message directly from the owner (manual takeover)
        through the contact's authorized messaging platform adapter.
        """
        contact = db.query(Contact).filter(Contact.id == contact_id).first()
        if not contact:
            return {"success": False, "error": "Contact not found"}
            
        conv = db.query(Conversation).filter(Conversation.contact_id == contact_id).first()
        if not conv:
            conv = Conversation(contact_id=contact_id)
            db.add(conv)
            db.flush()
            
        # Dispatch through adapter
        adapter = get_adapter(contact.platform)
        delivery_result = await adapter.send_message(
            recipient_id=contact.contact_identifier,
            content=content.strip(),
            metadata={"conversation_id": conv.id, "platform": contact.platform}
        )
        
        is_delivered = delivery_result.get("success", False)
        status_val = "sent" if is_delivered else "failed"
        err_msg = delivery_result.get("error")
        wamid = delivery_result.get("platform_message_id")
        
        msg = Message(
            conversation_id=conv.id,
            contact_id=contact.id,
            sender_type="user",
            content=content.strip(),
            detected_language="english",
            status=status_val,
            error_message=err_msg,
            platform=contact.platform,
            platform_message_id=wamid
        )
        db.add(msg)
        conv.total_messages = (conv.total_messages or 0) + 1
        conv.last_message_at = now_utc()
        contact.last_interaction = now_utc()
        db.commit()
        db.refresh(msg)
        
        safety_engine.log_event(
            db,
            event_type="manual_message_sent" if is_delivered else "manual_message_failed",
            actor="user",
            details=f"Owner sent manual message to {contact.contact_identifier} via {contact.platform}. Status: {status_val}"
        )
        
        # Broadcast over WebSocket
        await manager.broadcast({
            "type": "new_message",
            "message": {
                "id": msg.id,
                "conversation_id": conv.id,
                "contact_id": contact.id,
                "sender_type": "user",
                "content": msg.content,
                "detected_language": "english",
                "is_sensitive": False,
                "status": status_val,
                "error_message": err_msg,
                "platform": contact.platform,
                "created_at": msg.created_at.isoformat()
            }
        })
        
        return {
            "success": is_delivered,
            "message_id": msg.id,
            "status": status_val,
            "error": err_msg
        }

conversation_engine = ConversationEngine()
