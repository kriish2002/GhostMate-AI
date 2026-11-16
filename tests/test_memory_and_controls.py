from backend.database import SessionLocal
from backend.models.models import Contact, Message, Conversation
from backend.services.memory_engine import memory_engine
from backend.services.conversation_engine import conversation_engine

def test_memory_engine_isolation():
    db = SessionLocal()
    try:
        # Create two separate test contacts
        c1, _ = conversation_engine.get_or_create_contact(db, "contact_user_1", "User One")
        c2, _ = conversation_engine.get_or_create_contact(db, "contact_user_2", "User Two")

        # Save facts
        memory_engine.update_contact_facts(db, c1.id, {"hobby": "cricket", "city": "Mumbai"})
        memory_engine.update_contact_facts(db, c2.id, {"hobby": "coding", "city": "Bangalore"})

        f1 = memory_engine.get_contact_facts(db, c1.id)
        f2 = memory_engine.get_contact_facts(db, c2.id)

        assert f1["hobby"] == "cricket"
        assert f2["hobby"] == "coding"
        assert f1["city"] != f2["city"]

        # Insert test message for contact 1
        m1 = Message(
            conversation_id=c1.conversation.id,
            contact_id=c1.id,
            sender_type="contact",
            content="Message specifically for user 1"
        )
        db.add(m1)
        db.commit()

        # Ensure contact 2's context history does NOT have contact 1's message
        h2 = memory_engine.get_context_history(db, c2.id)
        assert not any("user 1" in item["content"] for item in h2)

        # Export test
        export_data = memory_engine.export_conversation(db, c1.id)
        assert export_data["contact_identifier"] == "contact_user_1"
        assert "messages" in export_data
    finally:
        db.close()

def test_duplicate_prevention():
    # Calling duplicate check twice within 1 second should return True on second call
    is_dup1 = conversation_engine._is_duplicate_message("dup_test_user", "Testing duplicate message 123")
    assert is_dup1 is False
    is_dup2 = conversation_engine._is_duplicate_message("dup_test_user", "Testing duplicate message 123")
    assert is_dup2 is True
