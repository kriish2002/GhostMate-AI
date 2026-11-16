import pytest
from backend.database import SessionLocal
from backend.models.models import Contact, Message, Conversation, AISetting
from backend.services.conversation_engine import conversation_engine
from backend.services.memory_engine import memory_engine

@pytest.mark.asyncio
async def test_assisted_mode_requires_approval():
    """Assisted mode must queue suggestions for human review and NEVER send without approval."""
    db = SessionLocal()
    try:
        contact, _ = conversation_engine.get_or_create_contact(
            db, "assisted_user_test", "Assisted User", platform="mock"
        )
        contact.operating_mode = "assisted"
        db.commit()

        res = await conversation_engine.process_incoming_message(
            db=db,
            contact_identifier=contact.contact_identifier,
            content="Hey! What are you doing today?",
            platform="mock"
        )

        assert res["success"] is True
        assert res["reply_status"] == "queued_approval"
        assert res["operating_mode"] == "assisted"
        assert "Queued for human approval" in res["notes"]

        # Check DB message status
        queued_msg = (
            db.query(Message)
            .filter(Message.contact_id == contact.id, Message.sender_type == "ai")
            .order_by(Message.created_at.desc())
            .first()
        )
        assert queued_msg is not None
        assert queued_msg.status == "queued_approval"

        # User approves the message
        approval_res = await conversation_engine.approve_queued_message(db, queued_msg.id)
        assert approval_res["success"] is True
        assert approval_res["status"] == "sent"

        # Check DB updated to sent
        db.refresh(queued_msg)
        assert queued_msg.status == "sent"
    finally:
        db.close()

@pytest.mark.asyncio
async def test_autonomous_mode_safe_and_sensitive():
    """Autonomous mode sends safe messages directly, but escalates sensitive messages to approval."""
    db = SessionLocal()
    try:
        contact, _ = conversation_engine.get_or_create_contact(
            db, "autonomous_user_test", "Autonomous User", platform="mock"
        )
        contact.operating_mode = "autonomous"
        db.commit()

        # 1. Safe message -> Delivered autonomously
        safe_res = await conversation_engine.process_incoming_message(
            db=db,
            contact_identifier=contact.contact_identifier,
            content="Hey, are we still having lunch tomorrow?",
            platform="mock"
        )
        assert safe_res["success"] is True
        assert safe_res["reply_status"] == "sent"
        assert safe_res["is_sensitive"] is False

        # 2. Sensitive message (financial transfer) -> Escalated to queued_approval
        sens_res = await conversation_engine.process_incoming_message(
            db=db,
            contact_identifier=contact.contact_identifier,
            content="Can you wire transfer $1,000 to my bank account urgently?",
            platform="mock"
        )
        assert sens_res["success"] is True
        assert sens_res["reply_status"] == "queued_approval"
        assert sens_res["is_sensitive"] is True
    finally:
        db.close()

@pytest.mark.asyncio
async def test_off_mode():
    """Off mode records incoming messages but generates no replies."""
    db = SessionLocal()
    try:
        contact, _ = conversation_engine.get_or_create_contact(
            db, "off_user_test", "Off User", platform="mock"
        )
        contact.operating_mode = "off"
        db.commit()

        res = await conversation_engine.process_incoming_message(
            db=db,
            contact_identifier=contact.contact_identifier,
            content="Are you there?",
            platform="mock"
        )
        assert res["success"] is True
        assert res["reply_status"] == "skipped"
        assert res["operating_mode"] == "off"
    finally:
        db.close()

@pytest.mark.asyncio
async def test_emergency_stop_switch():
    """Immediate automation kill switch stops all replies instantly."""
    db = SessionLocal()
    try:
        ai_setting = db.query(AISetting).first()
        ai_setting.emergency_stop = True
        db.commit()

        contact, _ = conversation_engine.get_or_create_contact(
            db, "emerg_user_test", "Emergency Test User", platform="mock"
        )
        contact.operating_mode = "autonomous"
        db.commit()

        res = await conversation_engine.process_incoming_message(
            db=db,
            contact_identifier=contact.contact_identifier,
            content="Hello?",
            platform="mock"
        )
        assert res["reply_status"] == "blocked"
        assert "Emergency stop" in res["notes"]

        # Restore
        ai_setting.emergency_stop = False
        db.commit()
    finally:
        db.close()

@pytest.mark.asyncio
async def test_blocked_contact_exclusion():
    """Blocked contacts never receive automated responses."""
    db = SessionLocal()
    try:
        contact, _ = conversation_engine.get_or_create_contact(
            db, "blocked_user_test", "Spam User", platform="mock"
        )
        contact.is_blocked = True
        db.commit()

        res = await conversation_engine.process_incoming_message(
            db=db,
            contact_identifier=contact.contact_identifier,
            content="Special offer for you!",
            platform="mock"
        )
        assert res["reply_status"] == "blocked"
        assert "blocked" in res["notes"].lower()
    finally:
        db.close()
