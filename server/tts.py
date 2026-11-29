"""Spoken whispers: Gemini text-to-speech, cached on disk.

Each TTS model has its own small per-minute quota on this project, so we try two and cache every clip.
"""
from __future__ import annotations

import hashlib
import io
import wave
from pathlib import Path

from google import genai
from google.genai import types

CACHE = Path(__file__).parent / "assets" / "whisper2"  # v2: clips without the spoken style note
global_client = genai.Client(vertexai=True, project="supernova-516007", location="global")
us_client = genai.Client(vertexai=True, project="supernova-516007", location="us-central1")
# fastest first (~2.5-3 s for a sentence); each model has its own small quota
MODELS = [(global_client, "gemini-3.8-flash-lite-tts"), (global_client, "gemini-3.8-flash-tts"), (us_client, "gemini-2.5-flash-tts")]

STYLE = {
    "Hinglish": "a warm Indian accent, natural Hindi-English code-mix",
    "Tanglish": "a warm Chennai Indian accent, natural Tamil-English code-mix",
    "Kanglish": "a warm Bengaluru Indian accent, natural Kannada-English code-mix",
}


def _wav(pcm: bytes, rate: int = 24000) -> bytes:
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(pcm)
    return buf.getvalue()


async def speak(text: str, lang: str) -> bytes:
    """WAV bytes of Remi quietly whispering `text` to the specialist."""
    CACHE.mkdir(parents=True, exist_ok=True)
    f = CACHE / (hashlib.sha1(f"{lang}|{text}".encode()).hexdigest()[:16] + ".wav")
    if f.exists():
        return f.read_bytes()
    prompt = text  # words only: a style note in the prompt gets read aloud by the newer TTS models
    last: Exception | None = None
    for cl, model in MODELS:
        try:
            r = await cl.aio.models.generate_content(
                model=model,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_modalities=["AUDIO"],
                    speech_config=types.SpeechConfig(voice_config=types.VoiceConfig(prebuilt_voice_config=types.PrebuiltVoiceConfig(voice_name="Leda"))),
                ),
            )
            data = _wav(r.candidates[0].content.parts[0].inline_data.data)
            f.write_bytes(data)
            return data
        except Exception as e:  # quota or model unavailable: try the next one
            last = e
    raise RuntimeError(f"TTS unavailable: {last}")
