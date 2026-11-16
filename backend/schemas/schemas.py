from typing import Optional, List, Dict, Any
from datetime import datetime
from pydantic import BaseModel, Field

# ==============================================================================
# CONTACT SCHEMAS
# ==============================================================================

class ContactBase(BaseModel):
    contact_identifier: str
    display_name: str
    platform: Optional[str] = "mock"  # whatsapp, snapchat, mock
    phone_or_handle: Optional[str] = None
    avatar_url: Optional[str] = None
    is_ai_enabled: Optional[bool] = True
    is_paused: Optional[bool] = False
    is_blocked: Optional[bool] = False
    is_takeover: Optional[bool] = False
    operating_mode: Optional[str] = "inherit"  # inherit, autonomous, assisted, off
    preferred_language: Optional[str] = "auto"
    preferred_personality: Optional[str] = "inherit"
    custom_instructions: Optional[str] = None
    notes: Optional[str] = None

class ContactCreate(ContactBase):
    pass

class ContactUpdate(BaseModel):
    display_name: Optional[str] = None
    is_ai_enabled: Optional[bool] = None
    is_paused: Optional[bool] = None
    is_blocked: Optional[bool] = None
    is_takeover: Optional[bool] = None
    operating_mode: Optional[str] = None
    preferred_language: Optional[str] = None
    preferred_personality: Optional[str] = None
    custom_instructions: Optional[str] = None
    notes: Optional[str] = None

class ContactResponse(ContactBase):
    id: int
    last_interaction: Optional[datetime] = None
    created_at: Optional[datetime] = None
    
    model_config = {"from_attributes": True}

# ==============================================================================
# MESSAGE SCHEMAS
# ==============================================================================

class MessageBase(BaseModel):
    content: str

class MessageCreate(MessageBase):
    contact_id: int
    sender_type: str = "contact"
    detected_language: Optional[str] = None
    platform: Optional[str] = "mock"

class MessageResponse(BaseModel):
    id: int
    conversation_id: int
    contact_id: int
    sender_type: str  # contact, ai, user
    content: str
    detected_language: Optional[str] = "unknown"
    confidence_score: Optional[float] = 1.0
    status: str  # received, queued_approval, approved, rejected, sent, failed
    error_message: Optional[str] = None
    platform: Optional[str] = "mock"
    platform_message_id: Optional[str] = None
    is_sensitive: bool = False
    sensitivity_reason: Optional[str] = None
    latency_ms: int = 0
    tokens_used: int = 0
    created_at: datetime

    model_config = {"from_attributes": True}

# ==============================================================================
# CONVERSATION SCHEMAS
# ==============================================================================

class ConversationResponse(BaseModel):
    id: int
    contact_id: int
    contact: Optional[ContactResponse] = None
    status: str
    unread_count: int
    total_messages: int
    last_message_at: datetime
    created_at: datetime

    model_config = {"from_attributes": True}

# ==============================================================================
# AI SETTINGS SCHEMAS
# ==============================================================================

class AISettingBase(BaseModel):
    global_ai_enabled: bool = True
    operating_mode: str = "autonomous"  # off, assisted, autonomous
    personality: str = "casual"  # friendly, funny, professional, casual, romantic, short_direct, custom
    custom_system_prompt: Optional[str] = None
    response_length: str = "short"  # short, medium, detailed
    model_name: str = "gemini-2.5-flash"
    quiet_hours_enabled: bool = False
    quiet_hours_start: str = "23:00"
    quiet_hours_end: str = "07:00"
    sensitive_approval_required: bool = True
    disclose_ai_responses: bool = False
    emergency_stop: bool = False

class AISettingUpdate(BaseModel):
    global_ai_enabled: Optional[bool] = None
    operating_mode: Optional[str] = None
    personality: Optional[str] = None
    custom_system_prompt: Optional[str] = None
    response_length: Optional[str] = None
    model_name: Optional[str] = None
    quiet_hours_enabled: Optional[bool] = None
    quiet_hours_start: Optional[str] = None
    quiet_hours_end: Optional[str] = None
    sensitive_approval_required: Optional[bool] = None
    disclose_ai_responses: Optional[bool] = None
    emergency_stop: Optional[bool] = None

class AISettingResponse(AISettingBase):
    id: int
    updated_at: datetime

    model_config = {"from_attributes": True}

# ==============================================================================
# CHAT INTAKE & APPROVAL SCHEMAS
# ==============================================================================

class ChatRequest(BaseModel):
    contact_identifier: str
    message: str
    sender_name: Optional[str] = None
    platform: Optional[str] = "mock"

class ChatResponse(BaseModel):
    success: bool
    message_id: int
    reply_status: str  # sent, queued_approval, skipped, blocked, failed
    reply_message: Optional[str] = None
    error_message: Optional[str] = None
    detected_language: str = "unknown"
    is_sensitive: bool = False
    sensitivity_reason: Optional[str] = None
    operating_mode: str = "autonomous"
    notes: Optional[str] = None

class AIGenerateRequest(BaseModel):
    contact_id: int
    user_prompt: Optional[str] = None
    personality_override: Optional[str] = None
    language_override: Optional[str] = None

class AIGenerateResponse(BaseModel):
    generated_text: str
    detected_language: str
    latency_ms: int
    model_used: str

class ApprovalActionRequest(BaseModel):
    action: str  # approve, reject, edit_and_approve
    edited_content: Optional[str] = None

class AuditLogResponse(BaseModel):
    id: int
    event_type: str
    actor: str
    details: Optional[str] = None
    timestamp: datetime

    model_config = {"from_attributes": True}
