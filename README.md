# GhostMate AI 👻
### Personal AI Chat Assistant

GhostMate AI is an autonomous, context-aware Personal AI Chat Assistant that communicates with real people through authorized messaging platforms on behalf of the account owner.

---

## 1. System Architecture

```
                 Incoming Messages (Meta WhatsApp Cloud API / Webhook)
                                       │
                                       ▼
                     ┌───────────────────────────────────┐
                     │  HMAC-SHA256 Signature Validator  │ (X-Hub-Signature-256)
                     └─────────────────┬─────────────────┘
                                       │
                                       ▼
                     ┌───────────────────────────────────┐
                     │   Adaptive Language Engine        │ (English, Hindi, Hinglish)
                     └─────────────────┬─────────────────┘
                                       │
                                       ▼
                     ┌───────────────────────────────────┐
                     │   Safety & Sensitive Risk Gating  │ (OTP, Banking, Legal, Crisis)
                     └─────────────────┬─────────────────┘
                                       │
                                       ▼
                        Operating Mode Evaluation
              ┌────────────────────────┼────────────────────────┐
              ▼                        ▼                        ▼
     ┌─────────────────┐      ┌─────────────────┐      ┌─────────────────┐
     │    OFF MODE     │      │  ASSISTED MODE  │      │ AUTONOMOUS MODE │
     │ Record message, │      │ Draft reply,    │      │ Auto-respond to │
     │ No AI reply     │      │ Queue for review│      │ safe messages   │
     └─────────────────┘      └────────┬────────┘      └────────┬────────┘
                                       │                        │
                                       │ User Approves          │ (If Sensitive -> Queue)
                                       ▼                        │
                     ┌───────────────────────────────────┐      │
                     │  Authorized Platform Dispatcher   │◄─────┘
                     │  (WhatsApp Cloud API / Simulator) │
                     └─────────────────┬─────────────────┘
                                       │
                                       ▼
                     ┌───────────────────────────────────┐
                     │  Honest Delivery Status Reporting │ (Sent wamid / Error reason)
                     └───────────────────────────────────┘
```

---

## 2. Core Capabilities

### Multi-Platform Authorized Messaging
- **Meta WhatsApp Business Platform / Cloud API**:
  - Official Webhook receiver (`/api/webhooks/whatsapp`) with `X-Hub-Signature-256` HMAC-SHA256 verification.
  - Authorized text message delivery via Meta Graph API (`https://graph.facebook.com/v21.0/{phone_number_id}/messages`).
  - Transparent error propagation: unconfigured credentials or Meta API rejections (e.g. outside 24h conversation window, rate limits) are recorded as `failed` with exact API details.
- **Snapchat Developer Platform Assessment**:
  - Official evaluation of Snap Kit (Login Kit, Creative Kit, Camera Kit, Bitmoji Kit).
  - Explicit compliance documentation: Snap Inc. does NOT provide APIs for personal inbox direct messages (@username).
  - Automating personal Snapchat accounts violates Snap Terms of Service (§4 & §9). Calling `send_message` honestly fails without faking success.
- **Mock Simulator**:
  - Clearly designated local simulator for safe, offline development and verification.

### Three Chat Operating Modes
1. **Assisted Mode**:
   - Ingests incoming messages and generates AI suggested replies.
   - Saves replies as `status="queued_approval"`.
   - Never dispatches to messaging platform until the owner explicitly approves or edits & approves.
2. **Autonomous Mode**:
   - Automatically generates and sends replies to safe messages via the authorized adapter.
   - Enforces safety filters: any message involving financial transactions, OTPs, passwords, legal promises, or crises is immediately escalated to `queued_approval`.
   - Respects contact-specific rules, blocked contacts, and excluded conversations.
3. **Off Mode**:
   - Halts all automated responses while continuing to record incoming messages.

### Immediate Emergency Stop
- Single-click global emergency kill switch immediately stops all automated AI text generation and outgoing message dispatch.

### Multilingual & Contextual Intelligence
- Automatically detects conversational language:
  - **Hinglish**: Natural colloquial texting using the Latin alphabet (e.g. *"Bas yaar thoda kaam chal raha hai, tu bata kya scene?"*).
  - **Hindi**: Natural Devanagari script.
  - **English**: Fluent, natural messaging cadence.
  - **Mixed**: Seamless code-switching.
- Configurable personalities:
  - Friendly & Warm
  - Funny & Witty
  - Professional & Crisp
  - Casual & Chill
  - Romantic & Sweet
  - Short & Direct
  - Custom user prompt

### Contact Management Dashboard
- Contact name, platform badge, phone number or handle, last interaction timestamp.
- Isolated context window and memory for each contact (conversations between contacts are never mixed).
- Per-contact operating mode override (Inherit, Autonomous, Assisted, Off).
- Per-contact personality override and custom AI instructions.
- Contact blocking: blocked contacts are completely excluded from automation.

---

## 3. Technology Stack

- **Backend**: FastAPI (Python 3.14 / 3.12+), SQLAlchemy 2.0, SQLite (PostgreSQL-ready), Uvicorn.
- **AI Core**: Google Gemini API via `google-genai` SDK with adaptive local fallback.
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, Lucide icons.
- **Real-Time Updates**: Native WebSockets for instant message streaming, approval triggers, and delivery status updates.

---

## 4. Setup & Running

### 1. Environment Configuration
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
Add your credentials:
```ini
GEMINI_API_KEY=your_gemini_api_key_here
WHATSAPP_PHONE_NUMBER_ID=your_phone_number_id
WHATSAPP_ACCESS_TOKEN=your_meta_system_user_access_token
WHATSAPP_VERIFY_TOKEN=ghostmate_webhook_secret_2026
WHATSAPP_APP_SECRET=your_meta_app_secret
```

### 2. Backend Setup & Startup
```bash
# Activate virtual environment
.\.venv\Scripts\Activate.ps1

# Run database seed & start server
uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload
```
API docs available at: `http://127.0.0.1:8000/docs`

### 3. Frontend Setup & Startup
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173/` in your browser.

### 4. Running the Test Suite
Exhaustive test suite verifying WhatsApp Cloud API, Snapchat compliance, chat modes, safety escalation, isolated memory, and multilingual generation:
```bash
pytest -v
```
All 34 tests run in ~4.5 seconds.
