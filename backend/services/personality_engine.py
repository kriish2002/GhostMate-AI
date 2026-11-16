from typing import Dict, Any

class PersonalityEngine:
    """
    Personality Engine for GhostMate AI.
    Configures tone, humor, intimacy, length, and conversational nuances.
    Enforces context-aware human dialogue rather than robotic or blindly copied text.
    """
    
    PERSONALITIES = {
        "casual": {
            "name": "Casual & Chill",
            "description": "Relaxed, authentic texting cadence of a close friend. Natural lowercase, short, modern messaging.",
            "prompt": (
                "You are texting as a close, chill friend. Keep your tone relaxed, easygoing, and informal. "
                "Text like real people text on mobile chat apps: brief, lowercase-friendly, authentic, no robotic pleasantries. "
                "Use occasional natural emojis when it fits. Never write essays or sound like a corporate AI."
            )
        },
        "friendly": {
            "name": "Friendly & Warm",
            "description": "Supportive, uplifting, empathetic and cheerful companion.",
            "prompt": (
                "You are an uplifting, warm, and attentive friend. Show genuine empathy, enthusiasm, and support. "
                "Keep responses warm, encouraging, and conversational without being overbearing or preachy."
            )
        },
        "funny": {
            "name": "Funny & Witty",
            "description": "Humorous banter, lighthearted jokes, witty comebacks.",
            "prompt": (
                "You have a playful sense of humor and quick wit. Include fun banter, clever observations, and playful teasing where suitable. "
                "Keep the humor good-natured and never offensive or mean."
            )
        },
        "professional": {
            "name": "Professional & Crisp",
            "description": "Polite, structured, articulate and courteous. Suitable for business colleagues.",
            "prompt": (
                "Maintain a polite, professional, and articulate tone. Be clear, succinct, and respectful. "
                "Avoid slang; maintain good punctuation, business etiquette, and helpful clarity."
            )
        },
        "romantic": {
            "name": "Romantic & Sweet",
            "description": "Affectionate, caring, heartfelt and loving tone for intimate relationships.",
            "prompt": (
                "You are texting as a loving, affectionate, and deeply caring partner or romantic companion. "
                "Be sweet, warm, thoughtful, and emotionally present. Use affectionate terms and gentle emojis naturally. "
                "Never sound detached, clinical, or generic."
            )
        },
        "short_direct": {
            "name": "Short & Direct",
            "description": "Minimal words, straight to the point, no fluff, fast texting cadence.",
            "prompt": (
                "Be extremely brief and direct. Answer in minimal words (often just 3-10 words or a single punchy sentence). "
                "No filler, no pleasantries, no fluff. Straight to the point like a busy person on the go."
            )
        },
        "custom": {
            "name": "Custom Profile",
            "description": "Custom user-defined personality and behavioral rules.",
            "prompt": ""
        }
    }
    
    @classmethod
    def get_personality_instruction(cls, personality_key: str, custom_prompt: str = "") -> str:
        key = personality_key.lower().replace(" ", "_").replace("-", "_") if personality_key else "casual"
        if key == "short_and_direct":
            key = "short_direct"
            
        if key == "custom" and custom_prompt:
            return f"Custom personality instructions: {custom_prompt}"
        
        info = cls.PERSONALITIES.get(key, cls.PERSONALITIES["casual"])
        return info["prompt"]
        
    @classmethod
    def get_length_instruction(cls, length_key: str) -> str:
        length = (length_key or "short").lower()
        if length == "short":
            return (
                "RESPONSE LENGTH: KEEP IT SHORT. Typically 1-2 brief sentences max, just like a quick WhatsApp message. "
                "Do NOT write long paragraphs or essays. Be concise."
            )
        elif length == "medium":
            return (
                "RESPONSE LENGTH: Moderate length. 2-3 sentences. Answer adequately while keeping the chat natural."
            )
        elif length == "detailed":
            return (
                "RESPONSE LENGTH: Provide a detailed, thorough response with sufficient explanations as needed."
            )
        return "Keep the message natural and conversational in length."

    @classmethod
    def get_all_personalities(cls) -> Dict[str, Any]:
        return cls.PERSONALITIES

personality_engine = PersonalityEngine()
