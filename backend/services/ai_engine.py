import os
import time
import logging
from typing import List, Dict, Any, Optional
from backend.config import settings
from backend.services.language_engine import language_engine
from backend.services.personality_engine import personality_engine

logger = logging.getLogger("ghostmate.ai")

class GeminiAIEngine:
    """
    Google Gemini AI Engine for GhostMate AI Personal Chat Assistant.
    Integrates via google-genai SDK with adaptive model selection,
    multilingual fluency (English, Hindi, Hinglish), context memory injection,
    contact-specific instructions, personality tailoring, and resilient conversational fallback.
    """
    
    def __init__(self):
        self.api_key = settings.GEMINI_API_KEY or os.getenv("GEMINI_API_KEY", "")
        self.client = None
        self._init_client()

    def _init_client(self):
        if self.api_key:
            try:
                from google import genai
                self.client = genai.Client(api_key=self.api_key)
                logger.info("Initialized google-genai client successfully.")
            except Exception as e:
                logger.warning(f"Could not initialize google-genai client: {e}")
                self.client = None
        else:
            self.client = None

    def update_api_key(self, api_key: str):
        self.api_key = api_key
        self._init_client()

    def generate_response(
        self,
        prompt: str,
        conversation_history: List[Dict[str, str]],
        detected_language: str = "english",
        personality: str = "casual",
        custom_system_prompt: Optional[str] = None,
        response_length: str = "short",
        contact_name: str = "Friend",
        contact_facts: Optional[Dict[str, Any]] = None,
        contact_instructions: Optional[str] = None,
        model_name: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Executes context-aware response generation.
        Returns: {
            'text': str,
            'latency_ms': int,
            'model_used': str,
            'tokens_used': int
        }
        """
        start_time = time.time()
        chosen_model = model_name or settings.DEFAULT_GEMINI_MODEL
        
        # 1. Assemble system instructions
        system_instructions = self._build_system_instruction(
            detected_language=detected_language,
            personality=personality,
            custom_system_prompt=custom_system_prompt,
            response_length=response_length,
            contact_name=contact_name,
            contact_facts=contact_facts,
            contact_instructions=contact_instructions
        )
        
        # 2. If client is available with valid API key, call Gemini API
        if self.client and self.api_key:
            try:
                # Format conversation context
                formatted_contents = []
                for turn in conversation_history[-10:]:
                    role_label = "User" if turn["role"] == "user" else "Model"
                    formatted_contents.append(f"{role_label}: {turn['content']}")
                formatted_contents.append(f"User: {prompt}")
                
                full_query = "\n".join(formatted_contents)
                
                response = self.client.models.generate_content(
                    model=chosen_model,
                    contents=full_query,
                    config={
                        "system_instruction": system_instructions,
                        "temperature": 0.75,
                        "max_output_tokens": 150 if response_length == "short" else 350
                    }
                )
                
                reply_text = response.text.strip() if response and response.text else ""
                
                # Strip markdown quotes if LLM wraps in quotes
                if reply_text.startswith('"') and reply_text.endswith('"'):
                    reply_text = reply_text[1:-1].strip()
                    
                latency_ms = int((time.time() - start_time) * 1000)
                
                return {
                    "text": reply_text,
                    "latency_ms": latency_ms,
                    "model_used": chosen_model,
                    "tokens_used": 60
                }
            except Exception as e:
                logger.error(f"Gemini API generation failed ({e}); falling back to local conversational simulation.")
                
        # 3. Smart local conversational fallback for testing & offline mode
        simulated_text = self._generate_simulated_reply(
            prompt=prompt,
            detected_language=detected_language,
            personality=personality,
            contact_name=contact_name
        )
        latency_ms = int((time.time() - start_time) * 1000)
        
        return {
            "text": simulated_text,
            "latency_ms": max(latency_ms, 85),
            "model_used": f"{chosen_model} (Simulation/Dev)",
            "tokens_used": 35
        }

    def _build_system_instruction(
        self,
        detected_language: str,
        personality: str,
        custom_system_prompt: Optional[str],
        response_length: str,
        contact_name: str,
        contact_facts: Optional[Dict[str, Any]],
        contact_instructions: Optional[str] = None
    ) -> str:
        lang_instruction = language_engine.get_system_prompt_instruction(detected_language)
        pers_instruction = personality_engine.get_personality_instruction(personality, custom_system_prompt or "")
        len_instruction = personality_engine.get_length_instruction(response_length)
        
        facts_summary = ""
        if contact_facts:
            facts_list = [f"{k}: {v}" for k, v in contact_facts.items()]
            facts_summary = f"Known facts about {contact_name}: " + ", ".join(facts_list)
            
        instructions = [
            f"You are GhostMate AI, a personalized AI chat assistant messaging on behalf of the account owner with {contact_name}.",
            "PRIMARY RULE: You participate in real-time direct chats. Speak naturally like a real human texting back.",
            "NEVER sound like a customer support bot, robotic AI, or formal assistant.",
            "NEVER confirm financial transfers, share OTPs, passwords, or make binding legal/financial commitments.",
            f"PERSONALITY: {pers_instruction}",
            f"LANGUAGE RULE: {lang_instruction}",
            f"{len_instruction}",
            f"{facts_summary}",
            f"CONTACT-SPECIFIC RULES: {contact_instructions}" if contact_instructions else "",
            "Keep punctuation and emojis natural for mobile messaging. Avoid echoing or repeating the other person's prompt."
        ]
        
        return "\n".join([i for i in instructions if i])

    def _generate_simulated_reply(
        self,
        prompt: str,
        detected_language: str,
        personality: str,
        contact_name: str
    ) -> str:
        """
        Smart context-aware conversational fallback generator.
        Provides natural, human-like responses in Hinglish, Hindi, and English
        matching specific personality tones when testing without external API tokens.
        """
        lower = prompt.lower().strip()
        pers = personality.lower().replace(" ", "_").replace("-", "_")
        if pers == "short_and_direct":
            pers = "short_direct"

        # Short & direct personality override
        if pers == "short_direct":
            if "meet" in lower or "milte" in lower:
                return "Can't today. Tomorrow."
            if "kya kr" in lower or "doing" in lower:
                return "Working right now."
            if "kaisa" in lower or "how are" in lower:
                return "All good."
            return "Got it. Talk soon."

        # Romantic personality
        if pers == "romantic":
            if detected_language in ("hinglish", "mixed"):
                return f"Hey sweetheart ❤️ bas tumhare baare mein soch raha tha... sab theek?"
            if detected_language == "hindi":
                return "बस आपकी याद आ रही थी ❤️ सब ठीक है ना?"
            return f"Hey love ❤️ was just thinking about you. Hope you're having the sweetest day!"

        # Hinglish patterns
        if detected_language in ("hinglish", "mixed"):
            if "kya kr rha" in lower or "kya kar raha" in lower or "kya kr rhe" in lower:
                if pers == "funny":
                    return "Bas yaar memes dekh raha tha aur productive hone ka natak kar raha tha 😂 tu bata?"
                return "Bas yaar thoda kaam kar raha hu, tu bata kya scene?"
            if "kal milte" in lower or "milte hain" in lower or "milega" in lower:
                return "Haan bilkul, kal shaam ka plan bana lete hain!"
            if "kaisa hai" in lower or "kaise ho" in lower:
                return "Sab mast bhai! Tu bata kaisa chal raha sab?"
            if "khaana" in lower or "khana" in lower:
                return "Haan bas abhi khaya! Tune lunch kiya?"
            if "sahi hai" in lower or "mast" in lower:
                return "Haha haan yaar, ekdum set!"
            if pers == "funny":
                return "Haha arre bhai, ye kya scene chal raha hai 😂"
            if pers == "friendly":
                return f"Arre {contact_name}! Sab badhiya yaar, tu bata kaisa hai?"
            if pers == "professional":
                return "Haan ji, bilkul theek. Kripya bataiye kya update hai?"
            return "Haan yaar bilkul! Tu bata kya haal chaal?"

        # Devanagari Hindi patterns
        if detected_language == "hindi":
            if "क्या कर रहे" in lower:
                return "बस थोड़ा काम निपटा रहा हूँ, आप बताइए?"
            if "कैसे हो" in lower or "कैसा है" in lower:
                return "सब बढ़िया है! आप बताइए सब कैसा चल रहा है?"
            if "मिलते हैं" in lower:
                return "हाँ बिल्कुल, कल मिलते हैं!"
            if pers == "funny":
                return "हाहा बिल्कुल, यह तो मजेदार बात है!"
            return "हाँ बिल्कुल! और बताइए क्या हाल-चाल?"

        # English patterns
        if "what are you doing" in lower or "what's up" in lower or "whats up" in lower:
            if pers == "funny":
                return "Pretending to be super busy while scrolling memes 😂 what's up with you?"
            if pers == "friendly":
                return f"Hey {contact_name}! Just wrapping up a few things. How's your day going?"
            if pers == "professional":
                return f"Hello {contact_name}. I am currently attending to pending tasks. How may I assist you?"
            return "Just working on some things. What are you up to?"
            
        if "how are you" in lower or "how are u" in lower:
            if pers == "friendly":
                return f"Doing really well, thanks for asking! How have things been with you?"
            if pers == "professional":
                return "I am doing well, thank you. I hope you are having a productive day."
            return "Doing great! How have you been?"
            
        if "meet" in lower or "see you" in lower or "catch up" in lower:
            return "Definitely! Let's lock in a time to catch up."
            
        if pers == "friendly":
            return f"Always great hearing from you, {contact_name}! What's on your mind?"
        elif pers == "funny":
            return "Haha that's hilarious! Tell me everything 😂"
        elif pers == "professional":
            return f"Thank you for reaching out, {contact_name}. How can I assist you with this?"
            
        return "Sounds good! Tell me more about it."

gemini_engine = GeminiAIEngine()
