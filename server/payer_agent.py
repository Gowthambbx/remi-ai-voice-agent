"""Live AI payer: a second Gemini Live voice agent that plays the insurance rep.

Unlike the scripted simulator (payer_sim.py), it answers whatever is said: Remi's questions, or the human
specialist's voice after a takeover. Each scenario gives it a persona and the facts it may disclose.
It is a SIMULATION for the demo (synthetic data, synthetic voice), not a real payer.
"""
from __future__ import annotations

import asyncio
import time
from typing import TYPE_CHECKING, Any

from google.genai import types

from payer_sim import SCENARIOS, _resample_24k_to_16k

if TYPE_CHECKING:
    from call_session import CallSession

CHUNK = 3200  # 100 ms of 16 kHz PCM16

COMMON = """You are role-playing a US health-insurance provider-services phone representative in a hackathon DEMO.
All data is synthetic. Speak like a real call-center rep: friendly, efficient, US English, 1-2 short sentences per turn,
one question at a time. Never mention that you are an AI or a role-play unless directly asked.

Rules:
- When the call connects, greet first: "{payer} provider services, this is {rep}. How can I help you?"
- Before giving claim status, verify the claim number and date of service. You may also ask for the provider NPI or patient date of birth.
- Only use the facts below. If asked something not covered, say you don't have that information.
- The caller may hand the call to a colleague (a billing specialist). Keep talking naturally with whoever is on the line.
- If you ask for a decision, wait for a clear yes or no before continuing.
- If the caller asks you to hold, say "Sure, I'll hold" once and then stay completely silent until they speak again.
- If the caller asks you a question (for example a reference number or a timeline), answer it. Never say you will hold unless the caller asked you to hold.
- When the caller says goodbye, say a short goodbye.

Facts for this call:
{facts}
"""

PERSONAS: dict[str, str] = {
    "timely-filing": """- Claim CLM-4471, date of service August 21 2026, billed $1,240, patient Jordan Sample (DOB March 12 1984), provider NPI 1999999984.
- Your system shows it DENIED for timely filing (CO-29): it looks like it arrived after the 90-day limit.
- If the caller says they have proof (a clearinghouse acceptance report, ACK-55120, accepted September 2 2026), accept it.
  Then offer to send the claim for reprocessing, and ASK: "Do you approve reprocessing on this claim?" Wait for yes or no.
- If they approve: give reference number REF-88213 and say reprocessing takes about 14 days.
- If they decline: say they can file an appeal online within 180 days and give appeal reference APL-20914.""",
    "missing-info": """- In your greeting also say: "Your call reference number is CR-44190."
- Claim CLM-4502, date of service September 5 2026, billed $865, patient Avery Testwell (DOB July 30 1991).
- DENIED because the referring provider NPI was missing on the claim form.
- Fix: send a corrected claim electronically with the referring provider NPI. No appeal is needed. Turnaround about 30 days.""",
    "in-review": """- Claim CLM-4519, date of service September 19 2026, billed $2,310, patient Morgan Demo (DOB November 2 1977).
- Status: IN REVIEW, pending a medical records review. Nothing is needed from the provider right now.
- Reference number UHC-77302. Expect a decision within 21 days.""",
}


class Pacer:
    """Plays a byte stream into a sink at real-time speed, then a little silence so turn detection can close the turn."""

    def __init__(self, sink, trailing_s: float = 1.5) -> None:
        self.sink, self.buf, self.trailing_s = sink, bytearray(), trailing_s
        self.last_audio = 0.0
        self.task = asyncio.create_task(self._run())

    def push(self, pcm16k: bytes) -> None:
        self.buf.extend(pcm16k)

    def clear(self) -> None:
        self.buf.clear()

    @property
    def busy(self) -> bool:
        return bool(self.buf)

    async def _run(self) -> None:
        silence = bytes(CHUNK)
        while True:
            if self.buf:
                chunk = bytes(self.buf[:CHUNK])
                del self.buf[:CHUNK]
                await self.sink(chunk)
                self.last_audio = time.time()
            elif time.time() - self.last_audio < self.trailing_s:
                await self.sink(silence)
            await asyncio.sleep(0.1)

    def stop(self) -> None:
        self.task.cancel()


class PayerAgent:
    def __init__(self, call: "CallSession", scenario_id: str) -> None:
        self.call = call
        self.sc: dict[str, Any] = SCENARIOS[scenario_id]
        self.persona = COMMON.format(payer=self.sc["payer"], rep=self.sc["rep"], facts=self.sc.get("facts") or PERSONAS[scenario_id])
        self.session: Any = None
        self.out: Pacer | None = None  # rep voice → call (as payer audio)
        self.inp: Pacer | None = None  # Remi voice → rep
        self.task: asyncio.Task | None = None

    def start(self) -> None:
        self.task = asyncio.create_task(self._run())

    # ---- audio in ----
    def remi_said(self, pcm24k: bytes) -> None:
        """Remi's voice (arrives faster than real time) is paced into the rep's ears."""
        if self.inp:
            self.inp.push(_resample_24k_to_16k(pcm24k))

    def remi_interrupted(self) -> None:
        if self.inp:
            self.inp.clear()

    async def hear_live(self, pcm16k: bytes) -> None:
        """Already real-time audio (the specialist's mic)."""
        await self._send(pcm16k)

    async def _send(self, pcm16k: bytes) -> None:
        if self.session and self.call.control != "ended":
            try:
                await self.session.send_realtime_input(audio=types.Blob(data=pcm16k, mime_type="audio/pcm;rate=16000"))
            except Exception:
                pass

    # ---- session ----
    async def _run(self) -> None:
        call = self.call
        t0 = time.time()
        while call.payer_state != "ringing" and call.control != "ended" and time.time() - t0 < 90:
            await asyncio.sleep(0.1)
        if call.control == "ended":
            return
        from call_session import LIVE_MODEL, live_client  # avoid an import cycle

        cfg = types.LiveConnectConfig(
            response_modalities=["AUDIO"],
            system_instruction=self.persona,
            speech_config=types.SpeechConfig(voice_config=types.VoiceConfig(prebuilt_voice_config=types.PrebuiltVoiceConfig(voice_name=self.sc["voice"]))),
            input_audio_transcription=types.AudioTranscriptionConfig(),
            output_audio_transcription=types.AudioTranscriptionConfig(),
            realtime_input_config=types.RealtimeInputConfig(
                automatic_activity_detection=types.AutomaticActivityDetection(silence_duration_ms=1000, prefix_padding_ms=100)
            ),
        )
        try:
            async with live_client.aio.live.connect(model=LIVE_MODEL, config=cfg) as s:
                self.session = s
                self.out = Pacer(call.payer_audio, trailing_s=2.0)
                self.inp = Pacer(self._send, trailing_s=1.5)
                await call.system_line(f"AI payer agent · {self.sc['rep']} at {self.sc['payer']} (Gemini voice, synthetic scenario)")
                await asyncio.sleep(1.5)  # the phone rings, then the rep picks up
                call.answered.set()
                await s.send_client_content(
                    turns=types.Content(role="user", parts=[types.Part(text="The phone rang and you just picked up. Greet the caller now.")]),
                    turn_complete=True,
                )
                while call.control != "ended":
                    got = False
                    async for m in s.receive():
                        got = True
                        await self._handle(m)
                        if call.control == "ended":
                            break
                    if not got:
                        break
        except Exception as e:
            await call.system_line(f"AI payer error · {str(e)[:140]}")
        finally:
            self.close()

    async def _handle(self, m: types.LiveServerMessage) -> None:
        sc = m.server_content
        if not sc:
            return
        if sc.model_turn:
            for p in sc.model_turn.parts or []:
                if p.inline_data and p.inline_data.data and self.out:
                    self.out.push(_resample_24k_to_16k(p.inline_data.data))
        if sc.output_transcription and sc.output_transcription.text:
            await self.call.agent_said(sc.output_transcription.text)
        if sc.input_transcription and sc.input_transcription.text:
            await self.call.agent_heard(sc.input_transcription.text)
        if sc.interrupted and self.out:
            self.out.clear()  # someone talked over the rep: the rep stops
        if sc.turn_complete:
            await self.call.agent_turn_done()

    def close(self) -> None:
        for p in (self.out, self.inp):
            if p:
                p.stop()
        s, self.session = self.session, None
        if s:
            asyncio.create_task(s.close())
