import pytest
from fastapi.testclient import TestClient
from backend.main import app, seed_database

@pytest.fixture(scope="session", autouse=True)
def setup_test_db():
    seed_database()

client = TestClient(app)

def test_health_endpoint():
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"

def test_root_endpoint():
    response = client.get("/")
    assert response.status_code == 200
    data = response.json()
    assert data["role"] == "Personal AI Chat Assistant"
    assert "WhatsApp Cloud API" in data["active_integrations"]

def test_snapchat_platform_status():
    response = client.get("/api/platform/snapchat-status")
    assert response.status_code == 200
    data = response.json()
    assert data["platform"] == "snapchat"
    assert data["personal_dm_supported"] is False
    assert data["supports_outgoing_messages"] is False
    assert "Login Kit" in str(data["capabilities"])
    assert "Terms of Service" in data["terms_of_service_notice"]

def test_adapters_list_endpoint():
    response = client.get("/api/platform/adapters")
    assert response.status_code == 200
    data = response.json()
    adapters = data["adapters"]
    platform_names = [a["platform"] for a in adapters]
    assert "whatsapp" in platform_names
    assert "snapchat" in platform_names
    assert "mock" in platform_names

def test_contacts_and_conversations():
    resp = client.get("/api/contacts")
    assert resp.status_code == 200
    contacts = resp.json()
    assert len(contacts) >= 1
    
    conv_resp = client.get("/api/conversations")
    assert conv_resp.status_code == 200
    conversations = conv_resp.json()
    assert len(conversations) >= 1

def test_autonomous_chat_hinglish_mock():
    payload = {
        "contact_identifier": "test_hinglish_contact",
        "message": "Kya kr rha hai bhai?",
        "sender_name": "Test Friend",
        "platform": "mock"
    }
    resp = client.post("/api/chat", json=payload)
    assert resp.status_code == 200
    data = resp.json()
    assert data["success"] is True
    assert data["detected_language"] in ("hinglish", "mixed")
    assert data["reply_status"] in ("sent", "queued_approval")
    assert len(data["reply_message"]) > 0

def test_autonomous_chat_english_mock():
    client.post("/api/ai/settings", json={"operating_mode": "autonomous", "emergency_stop": False})
    payload = {
        "contact_identifier": "test_english_contact",
        "message": "What are you doing today?",
        "sender_name": "Test Colleague",
        "platform": "mock"
    }
    resp = client.post("/api/chat", json=payload)
    assert resp.status_code == 200
    data = resp.json()
    assert data["success"] is True
    assert data["detected_language"] == "english"
    assert data["reply_status"] == "sent"

def test_sensitive_escalation_triggers_approval():
    payload = {
        "contact_identifier": "test_sensitive_contact",
        "message": "Can you share the OTP received on your phone?",
        "sender_name": "Test Contact",
        "platform": "mock"
    }
    resp = client.post("/api/chat", json=payload)
    assert resp.status_code == 200
    data = resp.json()
    assert data["is_sensitive"] is True
    assert data["reply_status"] == "queued_approval"
    assert "otp" in data["sensitivity_reason"].lower()

def test_ai_settings_endpoint():
    resp = client.get("/api/ai/settings")
    assert resp.status_code == 200
    data = resp.json()
    assert "operating_mode" in data
    assert "personality" in data

    update_resp = client.post("/api/ai/settings", json={"personality": "romantic"})
    assert update_resp.status_code == 200
    assert update_resp.json()["personality"] == "romantic"
