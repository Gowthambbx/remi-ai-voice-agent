"""Generate speech WAVs with Gemini TTS (Vertex AI, project credits).
usage: python tts_gen.py <voice> <out.wav> <text...>
Only the words are sent: style notes get read aloud by these models."""
import sys, time, wave
from google import genai
from google.genai import types

PROJECT = "supernova-516007"
MODELS = [("global", "gemini-3.8-flash-tts"), ("global", "gemini-3.8-flash-lite-tts"), ("us-central1", "gemini-2.5-flash-tts")]


def speak(text: str, voice: str, out: str) -> float:
    last = None
    for attempt in range(6):
        for loc, model in MODELS:
            try:
                cl = genai.Client(vertexai=True, project=PROJECT, location=loc)
                r = cl.models.generate_content(
                    model=model,
                    contents=text,
                    config=types.GenerateContentConfig(
                        response_modalities=["AUDIO"],
                        speech_config=types.SpeechConfig(voice_config=types.VoiceConfig(prebuilt_voice_config=types.PrebuiltVoiceConfig(voice_name=voice))),
                    ),
                )
                pcm = b"".join(p.inline_data.data for p in r.candidates[0].content.parts if p.inline_data)
                if not pcm:
                    raise RuntimeError("no audio")
                with wave.open(out, "wb") as w:
                    w.setnchannels(1); w.setsampwidth(2); w.setframerate(24000); w.writeframes(pcm)
                dur = len(pcm) / 48000
                print(f"{out}: {dur:.2f}s via {model}")
                return dur
            except Exception as e:  # quota is ~2/min per model: rotate, then wait
                last = e
        time.sleep(25)
    raise SystemExit(f"TTS failed: {last}")


if __name__ == "__main__":
    speak(" ".join(sys.argv[3:]), sys.argv[1], sys.argv[2])
