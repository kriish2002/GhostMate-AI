import re
from typing import Tuple

class LanguageEngine:
    """
    Adaptive Language Engine
    Detects English, Hindi (Devanagari), Hinglish (Romanized Hindi/Urdu),
    Mixed Hindi-English, and other languages.
    """
    
    # Common Hinglish Romanized keywords and patterns
    HINGLISH_KEYWORDS = {
        "kya", "kr", "kar", "karo", "kare", "kaha", "kahan", "kaise", "kaisa", "kaisi",
        "rha", "raha", "rahe", "rahi", "hai", "hain", "ho", "hu", "hoon", "tha", "the", "thi",
        "tu", "tum", "aap", "mai", "main", "hum", "yaar", "bhai", "bro", "dost",
        "accha", "achha", "sahi", "theek", "thik", "badhiya", "mast", "zabardast",
        "kal", "aaj", "parso", "ab", "abhi", "baad", "mein", "pe", "par", "se", "ko", "ka", "ki", "ke",
        "bata", "btao", "bolo", "bol", "sun", "suno", "samajh", "aaya", "aayi", "gaya", "gayi",
        "milte", "chal", "chale", "aao", "jao", "dekh", "dekho", "kuch", "kuchh", "koi",
        "nahi", "nhi", "na", "mat", "kyun", "kyu", "lekin", "magar", "par", "aur",
        "batao", "karenge", "chalega", "hoga", "hogi", "shukriya", "dhanyawad"
    }
    
    DEVANAGARI_REGEX = re.compile(r'[\u0900-\u097F]')
    
    @classmethod
    def detect(cls, text: str) -> Tuple[str, float]:
        """
        Analyzes the text and returns (language, confidence_score)
        Possible outputs: 'hinglish', 'hindi', 'english', 'mixed', 'unknown'
        """
        if not text or not text.strip():
            return ("unknown", 0.0)
            
        cleaned = text.strip()
        
        # Check for Devanagari script (pure Hindi / Marathi etc.)
        devanagari_chars = cls.DEVANAGARI_REGEX.findall(cleaned)
        if len(devanagari_chars) > len(cleaned) * 0.2:
            return ("hindi", 0.98)
            
        # Tokenize Roman words
        words = re.findall(r'\b[a-zA-Z]+\b', cleaned.lower())
        if not words:
            return ("unknown", 0.5)
            
        hinglish_count = sum(1 for w in words if w in cls.HINGLISH_KEYWORDS)
        total_words = len(words)
        
        ratio = hinglish_count / total_words if total_words > 0 else 0
        
        if ratio >= 0.25:
            if total_words > 3 and ratio < 0.6:
                return ("mixed", 0.88)
            return ("hinglish", 0.92)
            
        # Basic English check
        return ("english", 0.95)

    @classmethod
    def get_system_prompt_instruction(cls, language: str) -> str:
        """
        Returns natural language instructions to guide Gemini based on detected language.
        """
        if language == "hinglish":
            return (
                "The user is texting in Hinglish (Romanized Hindi + casual English). "
                "CRITICAL: Respond in authentic, natural Hinglish using the Latin alphabet (e.g. 'Bas yaar thoda kaam chal raha hai, tu bata?'). "
                "Never translate into formal Hindi script unless asked. "
                "Use colloquial words naturally (e.g., 'yaar', 'bhai', 'mast', 'sahi hai', 'bilkul'). "
                "Sound like a real Indian peer texting on chat, NOT an AI translator."
            )
        elif language == "hindi":
            return (
                "The user is texting in Hindi (Devanagari script). "
                "Respond naturally in Hindi using Devanagari script. Keep it conversational, warm, and authentic."
            )
        elif language == "mixed":
            return (
                "The user is using a blend of English and Hindi/Hinglish. "
                "Match their fluid bilingual style naturally, switching between English and colloquial Hindi words seamlessly."
            )
        elif language == "english":
            return (
                "The user is texting in English. "
                "Respond in natural, conversational, fluent English with a casual messaging cadence."
            )
        else:
            return "Respond naturally in the same language and conversational style the user is speaking."

language_engine = LanguageEngine()
