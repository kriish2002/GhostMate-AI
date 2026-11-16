import logging
import secrets
import time
import datetime
import urllib.parse
from typing import Dict, Any, Optional, Tuple
import httpx

from backend.config import settings
from backend.integrations.base_adapter import BaseMessagingAdapter

logger = logging.getLogger("ghostmate.snapchat_adapter")

class SnapchatAdapter(BaseMessagingAdapter):
    """
    Official Snapchat Snap Kit Adapter & Architectural Evaluation.
    
    OFFICIAL SNAP KIT SPECIFICATION:
    1. Login Kit:
       - Uses OAuth 2.0 authorization code flow.
       - Authorization Endpoint: https://accounts.snapchat.com/accounts/oauth2/auth
       - Token Endpoint: https://accounts.snapchat.com/accounts/oauth2/token
       - User Info Endpoint: https://kit.snapchat.com/v1/me (GraphQL: displayName, bitmoji avatar, externalId)
       
    2. Creative Kit:
       - Supports sharing media, stickers, captions, and links to the Snapchat Camera and Stories.
       - Web Share / Deep Link protocol: snapchat://creativekit / https://www.snapchat.com/scan
       - Does NOT deliver to private inboxes or direct message threads.
       
    3. Direct Messaging (DM) Restriction:
       - Snap Inc. DOES NOT offer public or developer APIs for reading personal inboxes or
         sending automated direct messages on behalf of individual user accounts (@username).
       - Automating personal Snapchat accounts using reverse-engineered private endpoints
         violates Snap Terms of Service (§4 & §9) and results in permanent account bans.
       - GhostMate AI NEVER uses unauthorized scraping, reverse-engineered private endpoints,
         session-cookie theft, or account passwords.
    """

    AUTH_ENDPOINT = "https://accounts.snapchat.com/accounts/oauth2/auth"
    TOKEN_ENDPOINT = "https://accounts.snapchat.com/accounts/oauth2/token"
    ME_ENDPOINT = "https://kit.snapchat.com/v1/me"

    def __init__(self):
        self.client_id = settings.SNAPCHAT_CLIENT_ID
        self.client_secret = settings.SNAPCHAT_CLIENT_SECRET
        self.redirect_uri = settings.SNAPCHAT_REDIRECT_URI
        self.scope = settings.SNAPCHAT_SCOPE
        
        # State tracking for CSRF mitigation: state -> expire_timestamp
        self._pending_states: Dict[str, float] = {}

        # In-memory store for active connected Snapchat session
        self._connected_session: Dict[str, Any] = {
            "is_connected": False,
            "display_name": None,
            "avatar_url": None,
            "external_id": None,
            "access_token": None,
            "connected_at": None
        }

    def get_platform_name(self) -> str:
        return "snapchat"

    # ==========================================================================
    # 1. SNAPCHAT LOGIN KIT (OAUTH 2.0)
    # ==========================================================================

    def create_oauth_state(self) -> str:
        """Generates a cryptographically secure random state string with a 15-minute TTL."""
        self._clean_expired_states()
        state = secrets.token_urlsafe(32)
        self._pending_states[state] = time.time() + 900  # 15 minutes TTL
        return state

    def validate_and_consume_state(self, state: Optional[str]) -> Tuple[bool, str]:
        """
        Validates the state parameter returned by Snapchat against pending states.
        Consumes the state upon successful verification to prevent replay attacks.
        """
        if not state:
            return False, "Missing OAuth state parameter (CSRF verification failed)."
        
        self._clean_expired_states()
        
        if state not in self._pending_states:
            return False, "Invalid or expired OAuth state parameter (CSRF verification failed)."
        
        del self._pending_states[state]
        return True, "Valid state."

    def _clean_expired_states(self) -> None:
        """Removes expired states from the pending states dictionary."""
        now = time.time()
        expired = [s for s, expiry in self._pending_states.items() if expiry < now]
        for s in expired:
            self._pending_states.pop(s, None)

    def get_login_url(self, state: Optional[str] = None) -> Dict[str, Any]:
        """
        Generates the official Snap Kit OAuth 2.0 authorization URL.
        Users authenticate securely through Snapchat's official login page.
        GhostMate never asks for or stores Snapchat account passwords.
        """
        if state:
            csrf_state = state
            self._pending_states[csrf_state] = time.time() + 900
        else:
            csrf_state = self.create_oauth_state()

        client_id_val = self.client_id or "SNAPCHAT_CLIENT_ID_PLACEHOLDER"
        params = {
            "client_id": client_id_val,
            "redirect_uri": self.redirect_uri,
            "response_type": "code",
            "scope": self.scope,
            "state": csrf_state
        }
        query_string = urllib.parse.urlencode(params)
        auth_url = f"{self.AUTH_ENDPOINT}?{query_string}"
        
        return {
            "login_url": auth_url,
            "raw_auth_url": auth_url,
            "client_id_configured": bool(self.client_id),
            "client_secret_configured": bool(self.client_secret),
            "redirect_uri": self.redirect_uri,
            "scope": self.scope,
            "state": csrf_state,
            "official": True,
            "note": "Authenticates securely via official Snapchat OAuth 2.0. Passwords are never collected."
        }

    async def exchange_code_for_token(self, code: str, redirect_uri: Optional[str] = None) -> Dict[str, Any]:
        """
        Exchanges authorization code for access token via official Snap Kit token endpoint.
        """
        r_uri = redirect_uri or self.redirect_uri
        if not self.client_id or not self.client_secret:
            logger.warning("[SnapchatAdapter] Missing SNAPCHAT_CLIENT_ID or SNAPCHAT_CLIENT_SECRET.")
            return {
                "success": False,
                "error": "Snapchat developer credentials (SNAPCHAT_CLIENT_ID / SNAPCHAT_CLIENT_SECRET) are not configured."
            }

        payload = {
            "client_id": self.client_id,
            "client_secret": self.client_secret,
            "grant_type": "authorization_code",
            "code": code,
            "redirect_uri": r_uri
        }
        headers = {
            "Content-Type": "application/x-www-form-urlencoded"
        }

        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                res = await client.post(self.TOKEN_ENDPOINT, data=payload, headers=headers)
                if res.status_code == 200:
                    token_data = res.json()
                    access_token = token_data.get("access_token")
                    
                    # Fetch user profile using access token via GraphQL
                    profile = await self.fetch_user_profile(access_token)
                    self._connected_session = {
                        "is_connected": True,
                        "display_name": profile.get("display_name", "Snapchat User"),
                        "avatar_url": profile.get("avatar_url"),
                        "external_id": profile.get("external_id"),
                        "access_token": access_token,
                        "connected_at": datetime.datetime.now(datetime.timezone.utc).isoformat()
                    }
                    return {
                        "success": True,
                        "connected_user": {
                            "is_connected": True,
                            "display_name": self._connected_session["display_name"],
                            "avatar_url": self._connected_session["avatar_url"],
                            "external_id": self._connected_session["external_id"],
                            "connected_at": self._connected_session["connected_at"]
                        }
                    }
                else:
                    try:
                        err_body = res.json()
                        err_desc = err_body.get("error_description") or err_body.get("error") or res.text
                    except Exception:
                        err_desc = res.text[:200]
                    logger.warning(f"[SnapchatAdapter] Token exchange error HTTP {res.status_code}: {err_desc}")
                    return {
                        "success": False,
                        "error": f"Snapchat token exchange failed (HTTP {res.status_code}): {err_desc}"
                    }
        except Exception as e:
            logger.error(f"[SnapchatAdapter] Token exchange network error: {e}")
            return {
                "success": False,
                "error": f"Connection error contacting Snapchat OAuth service: {str(e)}"
            }

    async def fetch_user_profile(self, access_token: str) -> Dict[str, Any]:
        """
        Queries official Snap Kit User Info API (Login Kit Me endpoint).
        """
        query = "{ me { displayName bitmoji { avatar } externalId } }"
        headers = {
            "Authorization": f"Bearer {access_token}",
            "Content-Type": "application/json"
        }
        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                res = await client.post(self.ME_ENDPOINT, headers=headers, json={"query": query})
                if res.status_code == 200:
                    data = res.json().get("data", {}).get("me", {})
                    return {
                        "display_name": data.get("displayName") or "Snapchat User",
                        "avatar_url": data.get("bitmoji", {}).get("avatar"),
                        "external_id": data.get("externalId")
                    }
        except Exception as e:
            logger.warning(f"[SnapchatAdapter] Could not fetch user profile: {e}")
            
        return {"display_name": "Snapchat User", "avatar_url": None, "external_id": None}

    def disconnect_session(self) -> Dict[str, Any]:
        """Disconnects the authenticated Snapchat session."""
        self._connected_session = {
            "is_connected": False,
            "display_name": None,
            "avatar_url": None,
            "external_id": None,
            "access_token": None,
            "connected_at": None
        }
        return {"success": True, "message": "Snapchat account disconnected."}

    # ==========================================================================
    # 2. CREATIVE KIT (SUPPORTED CONTENT SHARING)
    # ==========================================================================

    def generate_creative_kit_share(
        self,
        content: str,
        attachment_url: Optional[str] = None,
        caption: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Builds official Snap Kit Creative Kit share payload and deep links.
        Creative Kit allows sharing content to Snapchat Camera or Stories.
        Does NOT deliver to private inboxes or direct message threads.
        """
        target_caption = caption or content
        target_url = attachment_url or "https://ghostmate.ai"
        
        encoded_caption = urllib.parse.quote(target_caption)
        encoded_url = urllib.parse.quote(target_url)
        
        web_share_url = f"https://www.snapchat.com/scan?attachmentUrl={encoded_url}"
        deep_link = f"snapchat://creativekit?attachmentUrl={encoded_url}&caption={encoded_caption}"
        
        return {
            "platform": "snapchat",
            "feature": "Creative Kit Content Sharing",
            "official": True,
            "share_destination": "Snapchat Camera & Stories",
            "web_share_url": web_share_url,
            "deep_link": deep_link,
            "caption": target_caption,
            "attachment_url": target_url,
            "instructions": (
                "Open the web share URL or deep link to preview and share this content "
                "to your Snapchat Camera or Story using official Snap Kit. "
                "Note: Snap Kit does not support sending directly to private direct message inboxes."
            )
        }

    # ==========================================================================
    # 3. DIRECT MESSAGING (EXPLICIT RESTRICTION REPORTING)
    # ==========================================================================

    async def send_message(
        self,
        recipient_id: str,
        content: str,
        metadata: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        """
        Refuses to simulate, fake, or attempt unauthorized personal Snapchat messaging.
        Accurately reports the official platform constraint.
        Keeps standard adapter interface so GhostMate is prepared for future official APIs.
        """
        err_msg = (
            "Personal DM access is unavailable through the official Snap Kit API. "
            "Snap Inc. does not provide endpoints to read personal inboxes or send automated "
            "direct messages on behalf of individual user accounts (@username). "
            "Automating personal Snapchat direct messages violates Snap Terms of Service (§4 & §9). "
            "Use official Creative Kit for Camera/Story content sharing or Login Kit for authentication."
        )
        logger.warning(f"[SnapchatAdapter] send_message rejected: {err_msg}")
        return {
            "success": False,
            "status": "failed",
            "platform_message_id": None,
            "error": err_msg
        }

    async def verify_credentials(self) -> Dict[str, Any]:
        if not self.client_id or not self.client_secret:
            return {
                "valid": False,
                "details": "SNAPCHAT_CLIENT_ID or SNAPCHAT_CLIENT_SECRET is missing."
            }
        return {
            "valid": True,
            "details": "Snap Kit OAuth credentials configured for Login Kit and Creative Kit."
        }

    def get_connection_status(self) -> Dict[str, Any]:
        """Returns comprehensive, honest capability and compliance breakdown."""
        sanitized_session = {
            "is_connected": self._connected_session["is_connected"],
            "display_name": self._connected_session["display_name"],
            "avatar_url": self._connected_session["avatar_url"],
            "external_id": self._connected_session["external_id"],
            "connected_at": self._connected_session["connected_at"]
        }
        return {
            "platform": "snapchat",
            "name": "Snapchat (Official Snap Kit)",
            "official": True,
            "configured": bool(self.client_id and self.client_secret),
            "client_id_configured": bool(self.client_id),
            "client_secret_configured": bool(self.client_secret),
            "client_id": self.client_id if self.client_id else "Not Set",
            "redirect_uri": self.redirect_uri,
            "scope": self.scope,
            "login_kit_supported": True,
            "creative_kit_supported": True,
            "personal_dm_supported": False,
            "supports_incoming_webhooks": False,
            "supports_outgoing_messages": False,
            "session": sanitized_session,
            "capabilities": [
                {
                    "name": "Snapchat Login (Login Kit)",
                    "supported": True,
                    "description": "Authenticate via official Snap OAuth 2.0 without exposing passwords."
                },
                {
                    "name": "Content Sharing (Creative Kit)",
                    "supported": True,
                    "description": "Share media, stickers, lenses, and captions to Snapchat Camera and Stories."
                },
                {
                    "name": "Camera Kit (AR Lenses)",
                    "supported": True,
                    "description": "Embed Snap AR camera lenses into applications."
                },
                {
                    "name": "Bitmoji Kit (User Avatars)",
                    "supported": True,
                    "description": "Display 2D/3D user Bitmoji avatars after Login Kit approval."
                },
                {
                    "name": "Personal Direct Messages (DMs)",
                    "supported": False,
                    "description": "UNAVAILABLE: Snap Inc. does NOT provide developer APIs for personal account messaging. Automated chatting violates Snap ToS §4 & §9."
                }
            ],
            "terms_of_service_notice": (
                "Snap Inc. Terms of Service (§4 & §9) strictly forbid automating personal accounts "
                "or accessing services through unauthorized means. GhostMate AI adheres strictly to "
                "platform compliance and never asks for account passwords or uses unauthorized private APIs."
            )
        }

snapchat_adapter = SnapchatAdapter()
