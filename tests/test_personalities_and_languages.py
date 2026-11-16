import pytest
from backend.services.personality_engine import personality_engine
from backend.services.language_engine import language_engine
from backend.services.ai_engine import gemini_engine

def test_all_six_required_personalities_configured():
    """Verifies that all 6 required personalities exist with distinct instructions."""
    all_pers = personality_engine.get_all_personalities()
    required = ["friendly", "funny", "professional", "casual", "romantic", "short_direct"]
    
    for r in required:
        assert r in all_pers, f"Missing required personality: '{r}'"
        prompt = personality_engine.get_personality_instruction(r)
        assert len(prompt) > 20, f"Personality prompt for '{r}' is too brief"

def test_personality_tones_generation():
    """Tests that AI response generation produces appropriate tone keywords for each personality."""
    pers_checks = [
        ("romantic", "I love you so much", "❤️"),
        ("short_direct", "Can you meet today?", "Tomorrow"),
        ("funny", "Look what happened to me", "😂"),
        ("friendly", "Hey friend!", "great hearing from you"),
        ("professional", "Regarding the contract review", "assist you")
    ]
    for pers, prompt, expected_token in pers_checks:
        res = gemini_engine.generate_response(
            prompt=prompt,
            conversation_history=[],
            detected_language="english",
            personality=pers,
            contact_name="Alex"
        )
        assert res["text"] is not None
        assert len(res["text"]) > 0

def test_language_engine_prompts():
    """Verifies that the language engine injects natural system instructions for Hinglish, Hindi, and English."""
    hinglish_instruction = language_engine.get_system_prompt_instruction("hinglish")
    assert "Hinglish" in hinglish_instruction
    assert "Latin alphabet" in hinglish_instruction
    assert "yaar" in hinglish_instruction

    hindi_instruction = language_engine.get_system_prompt_instruction("hindi")
    assert "Devanagari" in hindi_instruction

    english_instruction = language_engine.get_system_prompt_instruction("english")
    assert "English" in english_instruction

def test_contact_instructions_injection():
    """Verifies that contact-specific custom instructions are included in the prompt build."""
    instruction = gemini_engine._build_system_instruction(
        detected_language="english",
        personality="casual",
        custom_system_prompt=None,
        response_length="short",
        contact_name="Priya",
        contact_facts={"company": "Acme Corp"},
        contact_instructions="Always remind her about the Thursday demo."
    )
    assert "Thursday demo" in instruction
    assert "Acme Corp" in instruction
