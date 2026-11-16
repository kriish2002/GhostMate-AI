import datetime
from sqlalchemy import (
    Column, Integer, String, Boolean, DateTime,
    Text, ForeignKey, Float
)
from sqlalchemy.orm import relationship
from backend.database import Base

class User(Base):
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(100), unique=True, index=True, nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=True)
    full_name = Column(String(200), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.datetime.now(datetime.timezone.utc))

class Contact(Base):
    """
    Represents an authorized messaging contact across platforms (WhatsApp, Snapchat, Mock).
    Maintains independent conversation context, preferences, and automation policies.
    """
    __tablename__ = "contacts"
    
    id = Column(Integer, primary_key=True, index=True)
    contact_identifier = Column(String(100), unique=True, index=True, nullable=False)
    display_name = Column(String(200), nullable=False)
    platform = Column(String(50), default="mock")  # whatsapp, snapchat, mock
    phone_or_handle = Column(String(100), nullable=True)
    avatar_url = Column(String(500), nullable=True)
    
    # Per-contact AI controls & automation modes
    is_ai_enabled = Column(Boolean, default=True)
    is_paused = Column(Boolean, default=False)
    is_blocked = Column(Boolean, default=False)  # Blocked from any automated messaging
    is_takeover = Column(Boolean, default=False)  # Manual takeover active
    operating_mode = Column(String(50), default="inherit")  # inherit, autonomous, assisted, off
    
    # Contact-specific personality and language settings
    preferred_language = Column(String(50), default="auto")  # auto, english, hindi, hinglish, mixed
    preferred_personality = Column(String(50), default="inherit")  # inherit, friendly, funny, professional, casual, romantic, short_direct, custom
    custom_instructions = Column(Text, nullable=True)  # Contact-specific AI instructions
    notes = Column(Text, nullable=True)
    last_interaction = Column(DateTime, default=lambda: datetime.datetime.now(datetime.timezone.utc))
    created_at = Column(DateTime, default=lambda: datetime.datetime.now(datetime.timezone.utc))
    
    conversation = relationship("Conversation", back_populates="contact", uselist=False, cascade="all, delete-orphan")
    preference = relationship("ContactPreference", back_populates="contact", uselist=False, cascade="all, delete-orphan")
    messages = relationship("Message", back_populates="contact", cascade="all, delete-orphan")

class Conversation(Base):
    __tablename__ = "conversations"
    
    id = Column(Integer, primary_key=True, index=True)
    contact_id = Column(Integer, ForeignKey("contacts.id", ondelete="CASCADE"), unique=True, nullable=False)
    status = Column(String(50), default="active")  # active, paused, closed
    unread_count = Column(Integer, default=0)
    total_messages = Column(Integer, default=0)
    last_message_at = Column(DateTime, default=lambda: datetime.datetime.now(datetime.timezone.utc))
    created_at = Column(DateTime, default=lambda: datetime.datetime.now(datetime.timezone.utc))
    
    contact = relationship("Contact", back_populates="conversation")
    messages = relationship("Message", back_populates="conversation", cascade="all, delete-orphan")

class Message(Base):
    __tablename__ = "messages"
    
    id = Column(Integer, primary_key=True, index=True)
    conversation_id = Column(Integer, ForeignKey("conversations.id", ondelete="CASCADE"), nullable=False)
    contact_id = Column(Integer, ForeignKey("contacts.id", ondelete="CASCADE"), nullable=False)
    sender_type = Column(String(50), nullable=False)  # contact, user, ai
    content = Column(Text, nullable=False)
    
    # Intelligence metadata
    detected_language = Column(String(50), default="unknown")  # english, hindi, hinglish, mixed
    confidence_score = Column(Float, default=1.0)
    
    # Processing and Approval status: received, queued_approval, approved, rejected, sent, failed
    status = Column(String(50), default="received")
    error_message = Column(Text, nullable=True)  # Honest platform delivery failure details
    platform = Column(String(50), default="mock")  # Platform through which message was received/sent
    platform_message_id = Column(String(200), nullable=True)  # External platform ID (e.g. Meta wamid)
    
    is_sensitive = Column(Boolean, default=False)
    sensitivity_reason = Column(String(255), nullable=True)
    
    latency_ms = Column(Integer, default=0)
    tokens_used = Column(Integer, default=0)
    created_at = Column(DateTime, default=lambda: datetime.datetime.now(datetime.timezone.utc))
    
    conversation = relationship("Conversation", back_populates="messages")
    contact = relationship("Contact", back_populates="messages")

class ContactPreference(Base):
    __tablename__ = "contact_preferences"
    
    id = Column(Integer, primary_key=True, index=True)
    contact_id = Column(Integer, ForeignKey("contacts.id", ondelete="CASCADE"), unique=True, nullable=False)
    tone_preference = Column(String(50), default="casual")
    emoji_frequency = Column(String(50), default="moderate")  # none, low, moderate, high
    custom_instructions = Column(Text, nullable=True)
    facts_memory = Column(Text, default="{}")  # JSON encoded key-value isolated facts
    updated_at = Column(DateTime, default=lambda: datetime.datetime.now(datetime.timezone.utc), onupdate=lambda: datetime.datetime.now(datetime.timezone.utc))
    
    contact = relationship("Contact", back_populates="preference")

class AISetting(Base):
    __tablename__ = "ai_settings"
    
    id = Column(Integer, primary_key=True, index=True)
    global_ai_enabled = Column(Boolean, default=True)
    operating_mode = Column(String(50), default="autonomous")  # off, assisted, autonomous
    personality = Column(String(50), default="casual")  # friendly, funny, professional, casual, romantic, short_direct, custom
    custom_system_prompt = Column(Text, nullable=True)
    response_length = Column(String(50), default="short")  # short, medium, detailed
    model_name = Column(String(100), default="gemini-2.5-flash")
    
    quiet_hours_enabled = Column(Boolean, default=False)
    quiet_hours_start = Column(String(20), default="23:00")
    quiet_hours_end = Column(String(20), default="07:00")
    
    sensitive_approval_required = Column(Boolean, default=True)
    disclose_ai_responses = Column(Boolean, default=False)
    emergency_stop = Column(Boolean, default=False)  # Immediate automation kill switch
    updated_at = Column(DateTime, default=lambda: datetime.datetime.now(datetime.timezone.utc), onupdate=lambda: datetime.datetime.now(datetime.timezone.utc))

class AuditLog(Base):
    __tablename__ = "audit_logs"
    
    id = Column(Integer, primary_key=True, index=True)
    event_type = Column(String(100), nullable=False)  # message_received, ai_reply_generated, message_approved, message_rejected, message_delivered, delivery_failed, emergency_stop_triggered
    actor = Column(String(100), default="system")  # contact, ai, user, system
    details = Column(Text, nullable=True)
    timestamp = Column(DateTime, default=lambda: datetime.datetime.now(datetime.timezone.utc))
