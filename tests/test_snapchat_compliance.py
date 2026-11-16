import pytest
from unittest.mock import patch, MagicMock
from fastapi.testclient import TestClient
from backend.main import app
from backend.integrations.snapchat_adapter import snapchat_adapter

client = TestClient(app)

@pytest.mark.asyncio
async def test_snapchat_send_message_honest_rejection():
    """
    CRITICAL TEST: Ensures GhostMate AI NEVER fakes personal Snapchat messaging.
    Snap Kit lacks private DM APIs, and automating personal accounts violates Snap ToS.
    """
    result = await snapchat_adapter.send_message(
        recipient_id="rohit_snapchat",
        content="Hey, are you free tonight?"
    )
    assert result["success"] is False
    assert result["status"] == "failed"
    assert "Personal DM access is unavailable through the official Snap Kit API" in result["error"]
    assert "Terms of Service" in result["error"]
    assert result["platform_message_id"] is None

def test_snapchat_login_url_generation():
    """Verifies that Login Kit uses official Snap OAuth 2.0 parameters."""
    login_info = snapchat_adapter.get_login_url(state="test_state_123")
    assert "accounts.snapchat.com" in login_info["login_url"]
    assert "client_id=" in login_info["login_url"]
    assert "response_type=code" in login_info["login_url"]
    assert "user.display_name" in login_info["scope"]
    assert login_info["state"] == "test_state_123"
    assert login_info["official"] is True

def test_snapchat_csrf_state_generation_and_validation():
    """Verifies cryptographic state generation, validation, and replay protection."""
    # 1. Generate state
    state = snapchat_adapter.create_oauth_state()
    assert len(state) >= 32

    # 2. Tampered state should fail
    tampered_valid, tampered_msg = snapchat_adapter.validate_and_consume_state("invalid_state_xyz")
    assert tampered_valid is False
    assert "CSRF" in tampered_msg

    # 3. Valid state should succeed
    valid, msg = snapchat_adapter.validate_and_consume_state(state)
    assert valid is True

    # 4. Replay attack should fail because state was consumed
    replay_valid, replay_msg = snapchat_adapter.validate_and_consume_state(state)
    assert replay_valid is False
    assert "CSRF" in replay_msg

def test_snapchat_creative_kit_content_sharing():
    """Verifies that supported content sharing targets Snapchat Camera and Stories, not private inboxes."""
    share_payload = snapchat_adapter.generate_creative_kit_share(
        content="Testing GhostMate AI integration",
        attachment_url="https://ghostmate.ai/lens",
        caption="GhostMate AI Story"
    )
    assert share_payload["platform"] == "snapchat"
    assert share_payload["official"] is True
    assert share_payload["share_destination"] == "Snapchat Camera & Stories"
    assert "snapchat.com/scan?attachmentUrl=" in share_payload["web_share_url"]
    assert "snapchat://creativekit?" in share_payload["deep_link"]
    assert "not support sending directly to private direct message inboxes" in share_payload["instructions"]

def test_snapchat_capability_matrix():
    """Verifies that the capability matrix explicitly reports personal DM access as unavailable."""
    status = snapchat_adapter.get_connection_status()
    assert status["platform"] == "snapchat"
    assert status["official"] is True
    assert status["login_kit_supported"] is True
    assert status["creative_kit_supported"] is True
    assert status["personal_dm_supported"] is False
    assert status["supports_outgoing_messages"] is False
    assert status["supports_incoming_webhooks"] is False

    dm_cap = next(c for c in status["capabilities"] if "Direct Messages" in c["name"])
    assert dm_cap["supported"] is False
    assert "UNAVAILABLE" in dm_cap["description"]
    assert "Terms of Service" in status["terms_of_service_notice"]

def test_snapchat_api_endpoints():
    """Tests the official Snapchat API routes via TestClient."""
    # 1. Login URL route
    url_resp = client.get("/api/platform/snapchat/login/url")
    assert url_resp.status_code == 200
    assert "accounts.snapchat.com" in url_resp.json()["login_url"]
    assert "client_id_configured" in url_resp.json()

    # 2. Status route
    status_resp = client.get("/api/platform/snapchat-status")
    assert status_resp.status_code == 200
    assert status_resp.json()["personal_dm_supported"] is False
    assert "redirect_uri" in status_resp.json()

    # 3. Creative Kit share route
    share_resp = client.post(
        "/api/platform/snapchat/share",
        json={"content": "Check out this AI update!", "attachment_url": "https://ghostmate.ai"}
    )
    assert share_resp.status_code == 200
    share_data = share_resp.json()
    assert "web_share_url" in share_data
    assert "deep_link" in share_data

    # 4. Profile & Disconnect route
    prof_resp = client.get("/api/platform/snapchat/profile")
    assert prof_resp.status_code == 200

    disc_resp = client.post("/api/platform/snapchat/disconnect")
    assert disc_resp.status_code == 200
    assert disc_resp.json()["success"] is True

def test_snapchat_oauth_callback_cancellation():
    """Verifies graceful handling when the user denies consent on Snapchat."""
    resp = client.get(
        "/api/platform/snapchat/callback?error=access_denied&error_description=User%20denied%20access&format=json"
    )
    assert resp.status_code == 400
    data = resp.json()
    assert data["success"] is False
    assert "cancelled by user" in data["error"]

def test_snapchat_oauth_callback_invalid_state():
    """Verifies CSRF state rejection in the callback."""
    resp = client.get(
        "/api/platform/snapchat/callback?code=mock_code_123&state=unregistered_state&format=json"
    )
    assert resp.status_code == 400
    data = resp.json()
    assert data["success"] is False
    assert "CSRF" in data["error"]

def test_snapchat_oauth_callback_missing_code():
    """Verifies that missing code is rejected cleanly."""
    state = snapchat_adapter.create_oauth_state()
    resp = client.get(
        f"/api/platform/snapchat/callback?state={state}&format=json"
    )
    assert resp.status_code == 400
    data = resp.json()
    assert data["success"] is False
    assert "Missing authorization code" in data["error"]

@pytest.mark.asyncio
async def test_snapchat_token_exchange_simulation():
    """
    Verifies that when Snapchat Login Kit authorization succeeds,
    user display name and Bitmoji avatar are securely retrieved and stored.
    """
    state = snapchat_adapter.create_oauth_state()
    
    # Mock httpx response for access token and GraphQL profile
    mock_token_resp = MagicMock()
    mock_token_resp.status_code = 200
    mock_token_resp.json.return_value = {
        "access_token": "mock_snap_access_token_xyz",
        "token_type": "Bearer",
        "expires_in": 3600
    }

    mock_profile_resp = MagicMock()
    mock_profile_resp.status_code = 200
    mock_profile_resp.json.return_value = {
        "data": {
            "me": {
                "displayName": "Alex Snap",
                "bitmoji": {
                    "avatar": "https://images.snapchat.com/avatar/alex_snap.png"
                },
                "externalId": "snap-user-external-uuid-1234"
            }
        }
    }

    # Temporarily supply test credentials
    with patch.object(snapchat_adapter, "client_id", "test_snap_client_id"), \
         patch.object(snapchat_adapter, "client_secret", "test_snap_client_secret"):
        
        async def mock_post(url, **kwargs):
            if "oauth2/token" in str(url):
                return mock_token_resp
            elif "kit.snapchat.com" in str(url):
                return mock_profile_resp
            return MagicMock(status_code=404)

        with patch("httpx.AsyncClient.post", side_effect=mock_post):
            res = await snapchat_adapter.exchange_code_for_token(code="valid_auth_code_123")
            assert res["success"] is True
            assert res["connected_user"]["display_name"] == "Alex Snap"
            assert res["connected_user"]["is_connected"] is True
            assert res["connected_user"]["avatar_url"] == "https://images.snapchat.com/avatar/alex_snap.png"

            # Check status reflection
            status = snapchat_adapter.get_connection_status()
            assert status["session"]["is_connected"] is True
            assert status["session"]["display_name"] == "Alex Snap"

            # Disconnect
            disc = snapchat_adapter.disconnect_session()
            assert disc["success"] is True
            assert snapchat_adapter.get_connection_status()["session"]["is_connected"] is False
