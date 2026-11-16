import json
import html
import urllib.parse
from typing import Optional
from fastapi import APIRouter, Query, Body, HTTPException, Request
from fastapi.responses import HTMLResponse, JSONResponse

from backend.config import settings
from backend.database import SessionLocal
from backend.models.models import AuditLog
from backend.websocket.connection_manager import manager
from backend.integrations import list_all_adapters, whatsapp_adapter, snapchat_adapter

router = APIRouter(prefix="/api/platform", tags=["platform"])

@router.get("/adapters")
def list_adapters():
    """Returns genuine status, capabilities, and health for all messaging adapters."""
    return {"adapters": list_all_adapters()}

@router.get("/whatsapp/verify")
async def verify_whatsapp_credentials():
    """Verifies WhatsApp Cloud API credentials against Meta's Graph API."""
    return await whatsapp_adapter.verify_credentials()

# ==============================================================================
# SNAPCHAT OFFICIAL SNAP KIT INTEGRATION ENDPOINTS
# ==============================================================================

@router.get("/snapchat-status")
def snapchat_status():
    """
    Returns official architectural, legal, and API status for Snapchat integration.
    Clearly shows Login Kit & Creative Kit capabilities and explicitly displays
    personal DM access as unavailable through official Snap Kit APIs.
    """
    return snapchat_adapter.get_connection_status()

@router.get("/snapchat/login/url")
def get_snapchat_login_url(state: Optional[str] = Query(None)):
    """
    Generates official Snap Kit OAuth 2.0 authorization URL for user login.
    GhostMate never asks for or stores Snapchat passwords.
    """
    return snapchat_adapter.get_login_url(state=state)

@router.get("/snapchat/callback")
async def snapchat_oauth_callback(
    request: Request,
    code: Optional[str] = Query(None),
    state: Optional[str] = Query(None),
    error: Optional[str] = Query(None),
    error_description: Optional[str] = Query(None),
    format: Optional[str] = Query(None)
):
    """
    Handles redirect callback from Snapchat OAuth 2.0 login.
    Validates CSRF state, exchanges authorization code for access token via official Snap Kit token endpoint,
    fetches display name & avatar, logs audit record, and notifies UI via WebSockets.
    """
    accept_header = request.headers.get("accept", "")
    wants_json = (format == "json") or ("application/json" in accept_header and "text/html" not in accept_header)

    frontend_base = settings.FRONTEND_URL.rstrip("/")
    frontend_redirect_url = f"{frontend_base}/integrations"

    # 1. Handle user cancellation or provider OAuth errors
    if error:
        err_msg = f"Snapchat OAuth Error: {error}"
        if error_description:
            err_msg += f" - {error_description}"
        if error == "access_denied":
            err_msg = "OAuth authorization cancelled by user."

        if wants_json:
            return JSONResponse(status_code=400, content={"success": False, "error": err_msg})
        return HTMLResponse(
            status_code=400,
            content=_render_oauth_error_html(err_msg, frontend_redirect_url)
        )

    # 2. Validate state parameter (CSRF verification)
    state_valid, state_err = snapchat_adapter.validate_and_consume_state(state)
    if not state_valid:
        if wants_json:
            return JSONResponse(status_code=400, content={"success": False, "error": state_err})
        return HTMLResponse(
            status_code=400,
            content=_render_oauth_error_html(state_err, frontend_redirect_url)
        )

    # 3. Validate code presence
    if not code:
        err_msg = "Missing authorization code from Snapchat OAuth callback."
        if wants_json:
            return JSONResponse(status_code=400, content={"success": False, "error": err_msg})
        return HTMLResponse(
            status_code=400,
            content=_render_oauth_error_html(err_msg, frontend_redirect_url)
        )

    # 4. Exchange code for access token & fetch profile
    result = await snapchat_adapter.exchange_code_for_token(code=code)
    if not result.get("success"):
        err_msg = result.get("error", "Failed to exchange Snapchat authorization code.")
        if wants_json:
            return JSONResponse(status_code=400, content={"success": False, "error": err_msg})
        return HTMLResponse(
            status_code=400,
            content=_render_oauth_error_html(err_msg, frontend_redirect_url)
        )

    connected_user = result.get("connected_user", {})
    display_name = connected_user.get("display_name") or "Snapchat User"

    # 5. Record Audit Log in database
    db = SessionLocal()
    try:
        db.add(AuditLog(
            event_type="snapchat_connected",
            actor="user",
            details=f"Snapchat account connected successfully: {display_name}"
        ))
        db.commit()
    except Exception:
        pass
    finally:
        db.close()

    # 6. Broadcast real-time WebSocket event to all connected dashboard clients
    await manager.broadcast({
        "type": "snapchat_session_updated",
        "platform": "snapchat",
        "is_connected": True,
        "display_name": display_name,
        "avatar_url": connected_user.get("avatar_url"),
        "external_id": connected_user.get("external_id")
    })

    if wants_json:
        return JSONResponse(status_code=200, content=result)

    return HTMLResponse(
        status_code=200,
        content=_render_oauth_success_html(connected_user, frontend_redirect_url)
    )

@router.get("/snapchat/profile")
def get_snapchat_profile():
    """Returns the currently connected Snapchat session profile, if authenticated."""
    status = snapchat_adapter.get_connection_status()
    return status.get("session", {})

@router.post("/snapchat/disconnect")
async def disconnect_snapchat():
    """Disconnects the active Snapchat session."""
    res = snapchat_adapter.disconnect_session()
    
    # Broadcast WS update
    await manager.broadcast({
        "type": "snapchat_session_updated",
        "platform": "snapchat",
        "is_connected": False
    })

    # Log audit
    db = SessionLocal()
    try:
        db.add(AuditLog(
            event_type="snapchat_disconnected",
            actor="user",
            details="Snapchat account disconnected by user."
        ))
        db.commit()
    except Exception:
        pass
    finally:
        db.close()

    return res

@router.post("/snapchat/share")
def create_creative_kit_share(
    content: str = Body(..., embed=True),
    attachment_url: Optional[str] = Body(None, embed=True),
    caption: Optional[str] = Body(None, embed=True)
):
    """
    Generates official Creative Kit share payload and web share deep links.
    Shares content to Snapchat Camera or Stories. Does NOT deliver to private inboxes.
    """
    return snapchat_adapter.generate_creative_kit_share(
        content=content,
        attachment_url=attachment_url,
        caption=caption
    )

# ==============================================================================
# HTML TEMPLATES FOR OAUTH BROWSER FLOW (POPUP & REDIRECT)
# ==============================================================================

def _render_oauth_success_html(user: dict, frontend_url: str) -> str:
    user_json = json.dumps(user)
    display_name = html.escape(user.get("display_name") or "Snapchat User")
    avatar_url = user.get("avatar_url")
    avatar_html = (
        f'<img src="{html.escape(avatar_url)}" alt="Bitmoji" class="avatar" />'
        if avatar_url
        else '<div class="avatar-placeholder">👻</div>'
    )

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Snapchat Connected — GhostMate AI</title>
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body {{
      background-color: #0b0f19;
      color: #f4f4f5;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      margin: 0;
      padding: 16px;
    }}
    .card {{
      background-color: #111726;
      border: 1px solid #10b981;
      border-radius: 16px;
      padding: 32px 28px;
      max-width: 420px;
      width: 100%;
      text-align: center;
      box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.5), 0 8px 10px -6px rgba(0, 0, 0, 0.5);
    }}
    .avatar {{
      width: 80px;
      height: 80px;
      border-radius: 50%;
      margin: 0 auto 16px;
      border: 2px solid #10b981;
      background-color: #1e293b;
    }}
    .avatar-placeholder {{
      width: 80px;
      height: 80px;
      border-radius: 50%;
      margin: 0 auto 16px;
      border: 2px solid #10b981;
      background-color: #1e293b;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 36px;
    }}
    h1 {{
      font-size: 18px;
      font-weight: 700;
      margin: 0 0 8px;
      color: #10b981;
    }}
    p {{
      font-size: 13px;
      color: #94a3b8;
      line-height: 1.5;
      margin: 0 0 24px;
    }}
    .btn {{
      display: inline-block;
      background-color: #10b981;
      color: #0b0f19;
      font-weight: 600;
      font-size: 13px;
      padding: 10px 20px;
      border-radius: 10px;
      text-decoration: none;
      transition: background-color 0.2s;
    }}
    .btn:hover {{
      background-color: #059669;
    }}
  </style>
</head>
<body>
  <div class="card">
    {avatar_html}
    <h1>Snapchat Connected!</h1>
    <p>Signed in successfully as <strong>{display_name}</strong> via official Snap Kit Login Kit.</p>
    <a href="{html.escape(frontend_url)}?snapchat_status=connected" class="btn" id="returnBtn">Return to GhostMate</a>
  </div>
  <script>
    const userPayload = {user_json};
    if (window.opener && !window.opener.closed) {{
      try {{
        window.opener.postMessage({{
          type: 'SNAPCHAT_AUTH_SUCCESS',
          user: userPayload
        }}, '*');
        setTimeout(() => {{ window.close(); }}, 1000);
      }} catch (e) {{
        console.error('postMessage error:', e);
      }}
    }} else {{
      setTimeout(() => {{
        window.location.href = "{html.escape(frontend_url)}?snapchat_status=connected";
      }}, 1500);
    }}
  </script>
</body>
</html>"""

def _render_oauth_error_html(error_message: str, frontend_url: str) -> str:
    escaped_error = html.escape(error_message)
    json_error = json.dumps(error_message)

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Snapchat Connection Failed — GhostMate AI</title>
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body {{
      background-color: #0b0f19;
      color: #f4f4f5;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      margin: 0;
      padding: 16px;
    }}
    .card {{
      background-color: #111726;
      border: 1px solid #ef4444;
      border-radius: 16px;
      padding: 32px 28px;
      max-width: 440px;
      width: 100%;
      text-align: center;
      box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.5), 0 8px 10px -6px rgba(0, 0, 0, 0.5);
    }}
    .icon {{
      font-size: 40px;
      margin-bottom: 16px;
    }}
    h1 {{
      font-size: 18px;
      font-weight: 700;
      margin: 0 0 8px;
      color: #ef4444;
    }}
    .error-box {{
      background-color: rgba(239, 68, 68, 0.1);
      border: 1px solid rgba(239, 68, 68, 0.2);
      border-radius: 8px;
      padding: 12px;
      font-size: 12px;
      color: #fca5a5;
      line-height: 1.4;
      margin-bottom: 24px;
      word-break: break-word;
      text-align: left;
    }}
    .btn {{
      display: inline-block;
      background-color: #3b82f6;
      color: #ffffff;
      font-weight: 600;
      font-size: 13px;
      padding: 10px 20px;
      border-radius: 10px;
      text-decoration: none;
      transition: background-color 0.2s;
    }}
    .btn:hover {{
      background-color: #2563eb;
    }}
  </style>
</head>
<body>
  <div class="card">
    <div class="icon">⚠️</div>
    <h1>Snapchat Connection Failed</h1>
    <div class="error-box">{escaped_error}</div>
    <a href="{html.escape(frontend_url)}?snapchat_error={urllib.parse.quote(error_message)}" class="btn">Return to Dashboard</a>
  </div>
  <script>
    const errText = {json_error};
    if (window.opener && !window.opener.closed) {{
      try {{
        window.opener.postMessage({{
          type: 'SNAPCHAT_AUTH_ERROR',
          error: errText
        }}, '*');
      }} catch (e) {{
        console.error('postMessage error:', e);
      }}
    }}
  </script>
</body>
</html>"""
