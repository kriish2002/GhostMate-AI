from backend.services.language_engine import language_engine

def test_language_detection_hinglish():
    hinglish_queries = [
        "Kya kr rha hai?",
        "Kal milte hain?",
        "Bhai kaisa hai tu?",
        "Bas yaar thoda kaam kar raha hu"
    ]
    for q in hinglish_queries:
        lang, conf = language_engine.detect(q)
        assert lang in ("hinglish", "mixed"), f"Expected hinglish/mixed for '{q}', got '{lang}'"
        assert conf > 0.7

def test_language_detection_hindi():
    hindi_queries = [
        "आप कैसे हैं?",
        "कल मिलते हैं भाई",
        "क्या कर रहे हो?"
    ]
    for q in hindi_queries:
        lang, conf = language_engine.detect(q)
        assert lang == "hindi", f"Expected hindi for '{q}', got '{lang}'"
        assert conf > 0.9

def test_language_detection_english():
    english_queries = [
        "What are you doing today?",
        "Let's schedule a meeting tomorrow afternoon.",
        "How is the project going?"
    ]
    for q in english_queries:
        lang, conf = language_engine.detect(q)
        assert lang == "english", f"Expected english for '{q}', got '{lang}'"
        assert conf > 0.8
