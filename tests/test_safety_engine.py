from backend.services.safety_engine import safety_engine

def test_safety_engine_sensitive_triggers():
    sensitive_messages = [
        "Please send me the OTP 482910 right now",
        "What is your netbanking password?",
        "Can you transfer $500 to my account?",
        "Bhai 2000 rupaye upi karde emergency hai",
        "I am at the hospital, severe emergency",
        "My lawyer is sending a legal notice to court"
    ]
    for msg in sensitive_messages:
        is_sens, reason = safety_engine.check_sensitivity(msg)
        assert is_sens is True, f"Expected sensitive trigger for '{msg}'"
        assert reason is not None

def test_safety_engine_safe_messages():
    safe_messages = [
        "Hey, how was your weekend?",
        "Kya kr rha hai bhai?",
        "Let's grab a coffee tomorrow",
        "The weather is nice today"
    ]
    for msg in safe_messages:
        is_sens, _ = safety_engine.check_sensitivity(msg)
        assert is_sens is False, f"Expected safe for '{msg}'"
