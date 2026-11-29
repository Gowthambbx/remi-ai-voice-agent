"""AI payer simulator: a virtual insurance rep that answers Remi's call by itself.

The rep's voice is Gemini text-to-speech, synthesised once and cached on disk. Each scenario is a scripted
list of rep lines that react to Remi's turns: a line waits until Remi has finished speaking, a barge-in line
cuts Remi off mid-sentence, and an after-decision line waits for the human specialist's decision.
It is a SIMULATION for the demo, not a real payer.
"""
from __future__ import annotations

import array
import asyncio
import hashlib
import time
from pathlib import Path
from typing import TYPE_CHECKING, Any

from google import genai
from google.genai import types

if TYPE_CHECKING:
    from call_session import CallSession

TTS_MODEL = "gemini-2.5-flash-tts"
CACHE = Path(__file__).parent / "assets" / "tts"
tts_client = genai.Client(vertexai=True, project="supernova-516007", location="us-central1")

# after: "remi" = wait for Remi to finish · "barge" = cut Remi off mid-sentence · "decision" = wait for the human decision
SCENARIOS: dict[str, dict[str, Any]] = {
    "timely-filing": {
        "title": "Timely-filing denial → reprocessing needs approval",
        "claimId": "CLM-4471", "payer": "Aetna", "rep": "Dana", "voice": "Kore", "complexity": "Standard", "kind": "handoff",
        "expect": "Handoff for a money decision, then reprocessing with a reference number",
        "lines": [
            {"text": "Aetna provider services, this is Dana. How can I help you today?", "after": "answer"},
            {"text": "Sure. Can I get the claim number and the date of service?", "after": "remi"},
            {"text": "Thanks. And the provider NPI and the patient's date of birth?", "after": "remi"},
            {"text": "Okay, I see it. That claim was denied for timely filing. It came in past the ninety day limit.", "after": "remi"},
            {"text": "Sorry, let me stop you there. Do you have proof it was sent on time?", "after": "barge"},
            {"text": "Alright, with the clearinghouse acceptance I can send it for reprocessing. Do you approve reprocessing on this claim?", "after": "remi"},
            {"text": "Great. Your reference number is R E F, 8 8 2 1 3, and reprocessing takes about fourteen days.", "after": "decision",
             "declined": "Understood. You can file an appeal online within one hundred eighty days. Your appeal reference is A P L, 2 0 9 1 4."},
            {"text": "You're welcome. Have a good day.", "after": "remi"},
        ],
    },
    "missing-info": {
        "title": "Missing information → resolved without a person",
        "claimId": "CLM-4502", "payer": "Cigna", "rep": "Marcus", "voice": "Puck", "complexity": "Standard", "kind": "autonomous",
        "expect": "Fully autonomous: Remi captures what is missing and the call reference",
        "lines": [
            {"text": "Thank you for calling Cigna provider services, this is Marcus. Your call reference number is C R, 4 4 1 9 0. How can I help?", "after": "answer"},
            {"text": "Sure, what's the claim number and date of service?", "after": "remi"},
            {"text": "Got it. That claim was denied because the referring provider NPI was missing on the claim form.", "after": "remi"},
            {"text": "Yes, you can send a corrected claim electronically with the referring NPI. No appeal is needed. Turnaround is about thirty days.", "after": "remi"},
            {"text": "Anything else I can help with today?", "after": "remi"},
            {"text": "Alright, thanks for calling Cigna. Bye now.", "after": "remi"},
        ],
    },
    "in-review": {
        "title": "Claim stuck in review → status and reference captured",
        "claimId": "CLM-4519", "payer": "UnitedHealthcare", "rep": "Priya", "voice": "Aoede", "complexity": "Standard", "kind": "autonomous",
        "expect": "Fully autonomous: Remi captures the review status, reference and timeline",
        "lines": [
            {"text": "UnitedHealthcare provider services, this is Priya. How can I help you?", "after": "answer"},
            {"text": "Sure, what's the claim number and the date of service?", "after": "remi"},
            {"text": "And can you verify the patient's date of birth?", "after": "remi"},
            {"text": "Thanks. That claim is pending a medical records review. Nothing is needed from you right now.", "after": "remi"},
            {"text": "The reference number is U H C, 7 7 3 0 2, and you should see a decision within twenty one days.", "after": "remi"},
            {"text": "You're welcome. Have a great day.", "after": "remi"},
        ],
    },
}

from scenarios import EXTRA_SCENARIOS  # noqa: E402

SCENARIOS.update(EXTRA_SCENARIOS)  # live-AI-rep only (no scripted lines)


def _resample_24k_to_16k(pcm: bytes) -> bytes:
    """24 kHz → 16 kHz PCM16 (keep 2 of every 3 samples), done with C-level slicing so it never stalls the server."""
    src = array.array("h")
    src.frombytes(pcm[: len(pcm) - len(pcm) % 2])
    a, b = src[0::3], src[1::3]
    n = min(len(a), len(b))
    out = array.array("h", bytes(4 * n))
    out[0::2] = a[:n]
    out[1::2] = b[:n]
    return out.tobytes()


async def synth(text: str, voice: str) -> bytes:
    """16 kHz PCM16 for a rep line, cached on disk so the demo never waits for TTS."""
    CACHE.mkdir(parents=True, exist_ok=True)
    f = CACHE / (hashlib.sha1(f"{voice}|{text}".encode()).hexdigest()[:16] + ".pcm")
    if f.exists():
        return f.read_bytes()
    r = await tts_client.aio.models.generate_content(
        model=TTS_MODEL,
        contents=f"Say in a natural, friendly US call-center voice: {text}",
        config=types.GenerateContentConfig(
            response_modalities=["AUDIO"],
            speech_config=types.SpeechConfig(voice_config=types.VoiceConfig(prebuilt_voice_config=types.PrebuiltVoiceConfig(voice_name=voice))),
        ),
    )
    pcm = _resample_24k_to_16k(r.candidates[0].content.parts[0].inline_data.data)
    f.write_bytes(pcm)
    return pcm


async def prewarm() -> None:
    """Synthesise every scenario line at startup (a few seconds, once)."""
    for sc in SCENARIOS.values():
        for line in sc.get("lines", []):
            try:
                await synth(line["text"], sc["voice"])
                if line.get("declined"):
                    await synth(line["declined"], sc["voice"])
            except Exception as e:  # a missing clip is synthesised on demand later
                print(f"[payer_sim] prewarm failed: {e}")
    print("[payer_sim] rep voices ready")


def scenario_list() -> list[dict[str, Any]]:
    return [{"id": k, "title": v["title"], "claimId": v["claimId"], "payer": v["payer"], "rep": v["rep"], "expect": v["expect"],
             "complexity": v.get("complexity", "Standard"), "kind": v.get("kind", "autonomous")} for k, v in SCENARIOS.items()]


class PayerSim:
    CHUNK = 3200  # 100 ms of 16 kHz PCM16

    def __init__(self, call: "CallSession", scenario_id: str) -> None:
        self.call = call
        self.sc = SCENARIOS[scenario_id]
        self.task: asyncio.Task | None = None

    def start(self) -> None:
        self.task = asyncio.create_task(self._run())

    async def _until(self, cond, timeout: float) -> bool:
        t0 = time.time()
        while time.time() - t0 < timeout:
            if self.call.control == "ended":
                return False
            if cond():
                return True
            await asyncio.sleep(0.1)
        return False

    async def _remi_done(self, timeout: float = 25) -> None:
        """Wait until Remi has spoken and then stayed quiet for a moment."""
        await self._until(lambda: self.call.voice == "speaking", 12)
        quiet_since = None
        t0 = time.time()
        while time.time() - t0 < timeout and self.call.control != "ended":
            playing = time.time() < self.call.remi_audio_until  # Remi's voice is still coming out of the speaker
            if self.call.voice != "speaking" and not playing and not self.call.paused:
                quiet_since = quiet_since or time.time()
                if time.time() - quiet_since > 0.9:
                    return
            else:
                quiet_since = None
            await asyncio.sleep(0.1)

    async def _speak(self, pcm: bytes) -> None:
        for i in range(0, len(pcm), self.CHUNK):
            if self.call.control == "ended":
                return
            while self.call.paused:
                await asyncio.sleep(0.2)
            await self.call.payer_audio(pcm[i : i + self.CHUNK])
            await asyncio.sleep(0.1)
        # A phone line keeps carrying silence after the rep stops: Gemini's turn detection needs to hear it.
        # Stream it until Remi starts answering (or 4 s), so we never bill for long silent stretches.
        silence = bytes(self.CHUNK)
        t0 = time.time()
        while time.time() - t0 < 4 and not self.call._turn_open and self.call.control != "ended":
            await self.call.payer_audio(silence)
            await asyncio.sleep(0.1)

    async def _run(self) -> None:
        self.t0 = time.time()
        self._talking = False
        call = self.call
        # ring → answer after two seconds, like a person picking up
        if not await self._until(lambda: call.payer_state == "ringing", 90):
            return
        await call.system_line(f"AI payer simulator · {self.sc['rep']} at {self.sc['payer']} (scripted rep, synthetic voice)")
        await asyncio.sleep(2)
        call.answered.set()
        await self._until(lambda: call.payer_state == "connected", 10)
        try:
            for line in self.sc["lines"]:
                after = line["after"]
                if after == "answer":
                    await asyncio.sleep(0.3)
                elif after == "barge":
                    # let Remi start answering, then cut in mid-sentence
                    await self._until(lambda: call.voice == "speaking", 20)
                    await asyncio.sleep(1.6)
                elif after == "decision":
                    await self._until(lambda: call.decision is not None and call.control == "remi", 600)
                    await self._remi_done()
                else:
                    await self._remi_done()
                if call.control == "ended":
                    return
                text = line.get("declined") if call.decision == "declined" and line.get("declined") else line["text"]
                print(f"[sim] t={time.time()-self.t0:6.2f} rep line '{text[:28]}' voice={call.voice} turn_open={call._turn_open} audio_left={call.remi_audio_until-time.time():.2f}", flush=True)
                clip = await synth(text, self.sc["voice"])
                self._talking = True
                await self._speak(clip)
                self._talking = False
            await self._remi_done()
            await asyncio.sleep(3)
            await call.end("The payer ended the call (simulated)")
        finally:
            pass
