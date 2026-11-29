"""One live call: browser tabs <-> relay <-> Gemini Live.

Audio frames over WebSocket are raw PCM16 mono with a 1-byte prefix:
  0x01 Remi voice (24 kHz)   0x02 payer voice (16 kHz)   0x03 specialist voice (16 kHz)
Upstream (browser -> relay) frames are plain PCM16 16 kHz with no prefix.
"""
from __future__ import annotations

import array
import asyncio
import re
import json
import math
import random
import time
from typing import Any

from fastapi import WebSocket
from google import genai
from google.genai import types

import prompts
import tools
from store import store

PROJECT = "supernova-516007"
import os
LIVE_MODEL = os.environ.get("REMI_LIVE_MODEL", "gemini-3.8-live")  # fallback: gemini-live-2.5-flash-native-audio
LIVE_LOCATION = "us-central1"
TEXT_MODEL = "gemini-3.8-flash"

live_client = genai.Client(vertexai=True, project=PROJECT, location=LIVE_LOCATION)
text_client = genai.Client(vertexai=True, project=PROJECT, location="global")

REMI, PAYER_AUDIO, SPECIALIST_AUDIO = b"\x01", b"\x02", b"\x03"
VOICE_RMS = 700  # int16 RMS above this counts as someone speaking
SILENCE_MS = 800  # how long the rep must pause before Remi answers (shorter = Remi jumps into mid-sentence pauses)
IDLE_END_S = 120  # end the call after this much silence on the payer line


def rms(pcm: bytes) -> float:
    a = array.array("h")
    a.frombytes(pcm[: len(pcm) - len(pcm) % 2])
    if not a:
        return 0.0
    return math.sqrt(sum(x * x for x in a[::4]) / max(1, len(a[::4])))


class Peer:
    """A browser socket with a send lock (several tasks write to it)."""

    def __init__(self, ws: WebSocket, role: str) -> None:
        self.ws, self.role, self.lock, self.alive = ws, role, asyncio.Lock(), True
        self.client = "console"

    async def send_json(self, data: dict[str, Any]) -> None:
        await self._send(lambda: self.ws.send_text(json.dumps(data)))

    async def send_bytes(self, data: bytes) -> None:
        await self._send(lambda: self.ws.send_bytes(data))

    async def _send(self, fn) -> None:
        if not self.alive:
            return
        try:
            async with self.lock:
                await fn()
        except Exception:
            self.alive = False


class Hub:
    """Who is connected right now. Level 1 supports one active call."""

    def __init__(self) -> None:
        self.specialists: set[Peer] = set()
        self.payer: Peer | None = None
        self.call: CallSession | None = None

    async def to_specialists(self, data: dict[str, Any] | bytes) -> None:
        for p in list(self.specialists):
            await (p.send_bytes(data) if isinstance(data, bytes) else p.send_json(data))
            if not p.alive:
                self.specialists.discard(p)

    async def to_payer(self, data: dict[str, Any] | bytes) -> None:
        if self.payer:
            await (self.payer.send_bytes(data) if isinstance(data, bytes) else self.payer.send_json(data))

    async def to_all(self, data: dict[str, Any]) -> None:
        await self.to_specialists(data)
        await self.to_payer(data)


hub = Hub()


class CallSession:
    def __init__(self, claim_id: str) -> None:
        self.id = f"CALL-{random.randint(91000, 99999)}"
        self.claim_id = claim_id
        self.claim = store.get_claim(claim_id) or {}
        self.started = time.time()
        self.control = "remi"  # remi | handoff | human | ended
        self.voice = "processing"  # listening | processing | speaking | idle
        self.stage = "Preparing"
        self.payer_state = "idle"  # idle | ringing | connected | ended
        self.paused = False
        self.decision: str | None = None  # "approved" | "declined", set ONLY by a human
        self.session: Any = None
        self.session_started = False
        self.answered = asyncio.Event()
        self.lines: list[dict[str, Any]] = []
        self.tools: dict[str, str] = {d.name: "pending" for d in tools.DECLARATIONS}
        self.source: dict[str, str] | None = None
        self.whisper: dict[str, Any] | None = None
        self.latencies: list[int] = []
        self._uid = 0
        self._payer_line: dict[str, Any] | None = None
        self._remi_line: dict[str, Any] | None = None
        self._turn_open = False
        self._drop_turn = False
        self._last_voice = 0.0
        self._await_latency = False
        self._payer_turns = 0
        self._pending_latency: int | None = None
        self.remi_audio_until = 0.0  # wall-clock time when Remi's already-sent audio finishes playing
        self._turn_seq = 0
        self._last_payer_line: dict[str, Any] | None = None
        self._payer_closed_at = 0.0
        self.task: asyncio.Task | None = None
        self.payer_mode = "ai"
        self.scenario: str | None = None
        self.agent: Any = None
        self.locked_to: str | None = None  # live AI payer (payer_agent.PayerAgent) when the rep is simulated
        self._takeover_idx = 0
        self.handoff_reason = ""
        self.decided_by: str | None = None
        self._in_greeting = False  # rep is greeting: Remi must not hear or talk yet
        self._greeting_text = ""
        self._greeting_turn_done = False
        self._whisper_task: asyncio.Task | None = None

    # ---------- state broadcast ----------
    def elapsed(self) -> int:
        return int(time.time() - self.started)

    def snapshot(self) -> dict[str, Any]:
        return {
            "type": "snapshot",
            "call": {
                "id": self.id, "claimId": self.claim_id, "payer": self.claim.get("payer"), "startedAt": self.started,
                "control": self.control, "voice": self.voice, "stage": self.stage, "payerState": self.payer_state,
                "paused": self.paused, "decision": self.decision, "tools": self.tools, "lines": [l for l in self.lines if self._visible(l)],
                "source": self.source, "whisper": self.whisper, "latencies": self.latencies,
                "claim": self.claim, "claimWritten": bool(self.claim.get("summary")),
                "payerMode": self.payer_mode, "scenario": self.scenario, "locked": bool(self.locked_to), "handoffReason": self.handoff_reason,
            },
        }

    async def state(self, **kw: Any) -> None:
        for k, v in kw.items():
            setattr(self, k, v)
        await hub.to_all({"type": "state", "control": self.control, "voice": self.voice, "stage": self.stage,
                          "payerState": self.payer_state, "paused": self.paused, "decision": self.decision})

    @staticmethod
    def _clean(text: str) -> str:
        """Drop transcription markers like <no speech> and {pause}."""
        return re.sub(r"<[^>]*>|\{[^}]*\}", "", text)

    @staticmethod
    def _shown(text: str) -> str:
        return re.sub(r"<[^>]*$", "", text)

    @classmethod
    def _visible(cls, line: dict[str, Any]) -> bool:
        return line["speaker"] == "System" or bool(re.search(r"[A-Za-z0-9]", cls._shown(line["text"])))

    async def _upsert(self, line: dict[str, Any]) -> None:
        if self._visible(line):
            await hub.to_all({"type": "line", "line": {**line, "text": self._shown(line["text"])}})
            if line["speaker"] in ("Remi", "Payer"):
                self._maybe_wrap_up()

    def _new_line(self, speaker: str, text: str = "", **extra: Any) -> dict[str, Any]:
        self._uid += 1
        line = {"uid": self._uid, "speaker": speaker, "text": text, "at": self.elapsed(), "stage": self.stage, **extra}
        self.lines.append(line)
        return line

    def _active(self, speaker: str) -> dict[str, Any] | None:
        """Transcripts lag the audio, so text joins the speaker's line until the other side speaks."""
        for l in reversed(self.lines):
            if l["speaker"] == "System":
                if l.get("boundary"):
                    return None
                continue
            return l if l["speaker"] == speaker else None
        return None

    async def system_line(self, text: str, boundary: bool = False) -> None:
        await self._upsert(self._new_line("System", text, **({"boundary": True} if boundary else {})))

    async def set_source(self, label: str, body: str) -> None:
        self.source = {"label": label, "body": body}
        await hub.to_specialists({"type": "source", "source": self.source})

    async def claim_written(self, claim: dict[str, Any]) -> None:
        self.claim = claim
        await self.state(stage="Wrap-up")
        await hub.to_specialists({"type": "claim", "claim": claim})

    # ---------- Gemini Live ----------
    def _config(self) -> types.LiveConnectConfig:
        return types.LiveConnectConfig(
            response_modalities=["AUDIO"],
            system_instruction=prompts.SYSTEM_PROMPT,
            tools=[types.Tool(function_declarations=tools.DECLARATIONS)],
            input_audio_transcription=types.AudioTranscriptionConfig(),
            output_audio_transcription=types.AudioTranscriptionConfig(),
            thinking_config=types.ThinkingConfig(thinking_budget=0) if "2.5" in LIVE_MODEL else None,  # newer models refuse this setting
            realtime_input_config=types.RealtimeInputConfig(
                automatic_activity_detection=types.AutomaticActivityDetection(
                    silence_duration_ms=SILENCE_MS,
                    prefix_padding_ms=100,
                )
            ),
        )

    def start(self) -> None:
        self.task = asyncio.create_task(self._run())
        asyncio.create_task(self._watchdog())

    async def _watchdog(self) -> None:
        """Close idle calls so a forgotten tab never holds a Gemini Live session (they are scarce and billed)."""
        nudges, last_nudge = 0, 0.0
        while self.control != "ended":
            await asyncio.sleep(3)
            quiet = time.time() - max(self._last_voice, self.started)
            if quiet > IDLE_END_S and self.control != "human":
                await self.end(f"Ended automatically after {IDLE_END_S // 60} minutes of silence")
                break
            # dead air: both sides waiting for the other. Nudge Remi (privately) to repeat its last question, at most twice.
            since_any = time.time() - max(self._last_voice, self.remi_audio_until, self.started, last_nudge)
            if (self.control == "remi" and self.payer_state == "connected" and since_any > 9 and nudges < 2 and not self._turn_open):
                nudges += 1
                last_nudge = time.time()
                await self._send_text("PRIVATE: the line has been quiet for several seconds. If the rep said they would hold or did not answer, "
                                      "politely repeat your last question in one short sentence. Do not mention this message.")

    async def _run(self) -> None:
        try:
            await self.system_line(f"Connecting to Gemini Live · {LIVE_MODEL}")
            for attempt in range(1, 5):
                try:
                    await self._session_loop()
                    break
                except Exception as e:
                    busy = "exhausted" in str(e).lower() or "1011" in str(e)
                    if not busy or self.session_started or attempt == 4 or self.control == "ended":
                        raise
                    await self.system_line(f"Gemini is busy (quota) · retrying in 15 s ({attempt}/3)")
                    await asyncio.sleep(15)
        except Exception as e:  # surface every failure to the UI (a normal close after hang-up is not a failure)
            if self.control == "ended" or str(e).startswith("1000"):
                return
            await hub.to_specialists({"type": "error", "message": f"Gemini Live: {e}"})
            await self.system_line(f"Error · {str(e)[:160]}")
        finally:
            self.session = None
            if self.control != "ended":
                await self.end("Gemini session closed")

    async def _session_loop(self) -> None:
        async with live_client.aio.live.connect(model=LIVE_MODEL, config=self._config()) as s:
            self.session = s
            await self.system_line("Gemini Live connected · Remi is preparing the call")
            await self._send_text(prompts.KICKOFF.format(claim_id=self.claim_id))
            while self.control != "ended":
                got = False
                async for m in s.receive():
                    got = True
                    self.session_started = True
                    await self._handle(m)
                    if self.control == "ended":
                        break
                if not got:  # socket closed by the server
                    break

    async def _send_text(self, text: str) -> None:
        if self.session:
            await self.session.send_client_content(turns=types.Content(role="user", parts=[types.Part(text=text)]), turn_complete=True)

    async def _handle(self, m: types.LiveServerMessage) -> None:
        if m.tool_call:
            for fc in m.tool_call.function_calls or []:
                asyncio.create_task(self._tool(fc))
        if m.go_away:
            await self.system_line("Gemini session ending soon (time limit)")
        sc = m.server_content
        if not sc:
            return
        if sc.input_transcription and sc.input_transcription.text and self.control != "human":
            line = self._active("Payer")
            if not line:
                line = self._new_line("Payer")
                self._payer_turns += 1
                if self.stage == "Verification" and self._payer_turns >= 3:
                    await self.state(stage="Status capture")
            line["text"] = self._clean(line["text"] + sc.input_transcription.text)
            await self._upsert(line)
        if sc.model_turn:
            for p in sc.model_turn.parts or []:
                if p.inline_data and p.inline_data.data:
                    await self._model_audio(p.inline_data.data)
        if sc.output_transcription and sc.output_transcription.text:
            line = self._active("Remi")
            if not line:
                line = self._new_line("Remi")
            if self._pending_latency and not line.get("latencyMs"):
                line["latencyMs"] = self._pending_latency
                self._pending_latency = None
            line["text"] = self._clean(line["text"] + sc.output_transcription.text)
            await self._upsert(line)
        if sc.interrupted:
            line = self._active("Remi")
            if self._turn_open and line and re.search(r"[A-Za-z0-9]", self._shown(line["text"])):
                line["interrupted"] = True
                await self._upsert(line)
                await self.system_line("Barge-in · the rep spoke and Remi stopped talking")
            await hub.to_all({"type": "flush"})
            if self.agent:
                self.agent.remi_interrupted()
            await self._close_turn(interrupted=True)
        if sc.turn_complete:
            await self._close_turn()
            self._maybe_wrap_up()

    def _maybe_wrap_up(self) -> None:
        """Hang up a few seconds after Remi says goodbye, once the claim has been written."""
        if self.control != "remi" or not self.claim.get("summary") or getattr(self, "_wrapping", False):
            return
        remi = [l for l in self.lines if l["speaker"] == "Remi" and re.search(r"[A-Za-z]", self._shown(l["text"]))][-3:]
        if any(re.search(r"\b(bye|goodbye|good day|great day|take care)\b", l["text"], re.I) for l in remi):
            self._wrapping = True

            async def hang_up() -> None:
                await asyncio.sleep(max(4.0, self.remi_audio_until - time.time() + 3.0))  # let the rep say goodbye too
                await self.end("Call wrapped up · Remi said goodbye after recording the result")

            asyncio.create_task(hang_up())

    async def _close_turn(self, interrupted: bool = False) -> None:
        self._turn_open = False
        self._drop_turn = False
        self._turn_seq += 1
        if interrupted:
            self.remi_audio_until = time.time()
        if self.control in ("remi", "handoff"):
            seq, wait = self._turn_seq, max(0.0, self.remi_audio_until - time.time())
            async def later() -> None:
                await asyncio.sleep(wait)
                if seq == self._turn_seq and not self._turn_open and self.control in ("remi", "handoff"):
                    await self.state(voice="listening")
            asyncio.create_task(later())

    async def _model_audio(self, pcm: bytes) -> None:
        if not self._turn_open:
            self._turn_open = True
            if self._await_latency and self._last_voice and time.time() - self._last_voice > 0.2:
                ms = int((time.time() - self._last_voice) * 1000)
                self.latencies = (self.latencies + [ms])[-20:]
                self._await_latency = False
                self._pending_latency = ms
                await hub.to_all({"type": "latency", "ms": ms})

            if self.control in ("remi", "handoff"):
                await self.state(voice="speaking")
        if self._drop_turn or self.paused or self.control == "human":
            return
        self.remi_audio_until = max(time.time(), self.remi_audio_until) + len(pcm) / 2 / 24000
        frame = REMI + pcm
        await hub.to_specialists(frame)
        if self.payer_state == "connected":
            await hub.to_payer(frame)
            if self.agent:
                self.agent.remi_said(pcm)

    async def _tool(self, fc: types.FunctionCall) -> None:
        name, args = fc.name or "", dict(fc.args or {})
        self.tools[name] = "executing"
        await hub.to_specialists({"type": "tool", "name": name, "state": "executing", "args": args})
        try:
            result = await tools.execute(self, name, args)
            if name in ("write_claim_status", "create_task"):
                self._maybe_wrap_up()  # Remi may have said goodbye before recording the result
        except Exception as e:
            result = {"error": str(e)}
        self.tools[name] = "done"
        await hub.to_specialists({"type": "tool", "name": name, "state": "done", "result": result})
        if self.session:
            try:
                await self.session.send_tool_response(function_responses=[types.FunctionResponse(id=fc.id, name=name, response=result)])
            except Exception as e:
                await self.system_line(f"Tool response failed · {e}")

    # ---------- tool hooks ----------
    async def dial(self) -> dict[str, Any]:
        await self.state(stage="Dialing", payer_state="ringing")
        await self.system_line(f"Dialing {self.claim.get('payer', 'payer')} · simulated payer line")
        await hub.to_payer({"type": "ring", "callId": self.id, "claimId": self.claim_id, "payer": self.claim.get("payer")})
        try:
            await asyncio.wait_for(self.answered.wait(), timeout=180)
        except asyncio.TimeoutError:
            await self.state(payer_state="idle")
            await self.system_line("No answer on the payer line after 3 minutes")
            return {"status": "no_answer"}
        if self.agent:
            # Hold the tool call open while the rep greets, so Remi cannot talk over the greeting.
            self._in_greeting = True
            await self.state(stage="Verification", payer_state="connected", voice="listening")
            await self.system_line("Payer line answered · representative on the call")
            t0 = time.time()
            while time.time() - t0 < 12 and self.control != "ended":
                out = self.agent.out
                if self._greeting_turn_done and out is not None and not out.busy:
                    break
                await asyncio.sleep(0.1)
            await asyncio.sleep(0.4)
            self._in_greeting = False
            greeting = self._greeting_text.strip() or "Provider services, how can I help you?"
            return {"status": "connected", "rep_greeting": greeting,
                    "note": "The representative has just greeted you with rep_greeting. Reply to it now, briefly."}
        await self.state(stage="Verification", payer_state="connected", voice="listening")
        await self.system_line("Payer line answered · representative on the call")
        return {"status": "connected", "note": "A representative picked up. Wait for them to greet you, then reply briefly."}

    async def request_transfer(self, reason: str, summary: str) -> dict[str, Any]:
        if self.control in ("handoff", "human") and self.decision is None:
            return {"status": "already_requested", "instruction": "The specialist is already being brought in. Keep the rep company briefly and wait for the SPECIALIST DECISION message."}
        store.log("remi", "request_transfer", reason)
        self.handoff_reason = reason
        await self.state(control="handoff", stage="Approval required")
        await hub.to_specialists({"type": "handoff", "reason": reason, "summary": summary})
        await self.system_line(f"Handoff requested · {reason}", boundary=True)
        asyncio.create_task(self._make_whisper(reason))
        return {"status": "specialist_notified", "instruction": "Ask the rep to hold briefly. Do not answer the money question yourself. Wait for a SPECIALIST DECISION message."}

    async def _make_whisper(self, reason: str) -> None:
        transcript = "\n".join(f"{l['speaker']}: {l['text']}" for l in self.lines if l["speaker"] in ("Payer", "Remi", "Specialist"))
        prompt = prompts.WHISPER_PROMPT.format(reason=reason, claim=json.dumps(self.claim), transcript=transcript[-4000:])
        try:
            r = await text_client.aio.models.generate_content(
                model=TEXT_MODEL, contents=prompt, config=types.GenerateContentConfig(response_mime_type="application/json", temperature=0.3)
            )
            self.whisper = json.loads(r.text or "{}")
            await hub.to_specialists({"type": "whisper", "whisper": self.whisper})
        except Exception as e:
            await hub.to_specialists({"type": "error", "message": f"Whisper: {e}"})

    # ---------- audio in ----------
    async def payer_audio(self, pcm: bytes) -> None:
        if self.payer_state != "connected" or self.control == "ended":
            return
        level = rms(pcm)
        if level > VOICE_RMS:
            self._last_voice = time.time()
            self._await_latency = time.time() > self.remi_audio_until  # not a barge-in
        if level > 25:  # pure silence only matters to Gemini's turn detection, not to your ears
            await hub.to_specialists(PAYER_AUDIO + pcm)
        if self._in_greeting:
            self._await_latency = False
            return
        if self.control == "human":
            if rms(pcm) > VOICE_RMS and not self.agent:
                await self._human_line("Payer")
            return
        if self.session and not self.paused:
            try:
                await self.session.send_realtime_input(audio=types.Blob(data=pcm, mime_type="audio/pcm;rate=16000"))
            except Exception:
                pass

    async def specialist_audio(self, pcm: bytes) -> None:
        if self.control == "human" and self.payer_state == "connected":
            if self.agent:
                await self.agent.hear_live(pcm)  # you talk to the AI rep directly
                if rms(pcm) > VOICE_RMS:
                    self._last_voice = time.time()
                return
            await hub.to_payer(SPECIALIST_AUDIO + pcm)
            if rms(pcm) > VOICE_RMS:
                await self._human_line("Specialist")

    # ---------- AI rep transcripts (used while the specialist has the call) ----------
    async def agent_said(self, text: str) -> None:
        if self._in_greeting:
            self._greeting_text += text
            line = self._active("Payer") or self._new_line("Payer")
            line["text"] = self._clean(line["text"] + text)
            await self._upsert(line)
            return
        if self.control != "human":
            return  # Remi's own transcription already writes the rep's lines
        line = self._active("Payer") or self._new_line("Payer")
        line["text"] = self._clean(line["text"] + text)
        await self._upsert(line)

    async def agent_heard(self, text: str) -> None:
        if self.control != "human":
            return
        line = self._active("Specialist") or self._new_line("Specialist")
        line["text"] = self._clean(line["text"] + text)
        await self._upsert(line)

    async def agent_turn_done(self) -> None:
        if self._in_greeting and self._greeting_text.strip():
            self._greeting_turn_done = True
        self._maybe_wrap_up()
        if self.control == "human" and not (self._whisper_task and not self._whisper_task.done()):
            self._whisper_task = asyncio.create_task(self._make_whisper("The specialist is talking with the rep. Coach their next step."))

    def _human_segment(self) -> str:
        said = [f"{l['speaker']}: {l['text'].strip()}" for l in self.lines[self._takeover_idx:] if l["speaker"] in ("Payer", "Specialist") and l["text"].strip()]
        return ("\nWhile the specialist had the call, this was said:\n" + "\n".join(said)) if said else ""

    async def _human_line(self, who: str) -> None:
        # Level 1: human-to-human talk is not transcribed; show one marker line per speaker turn.
        last = self.lines[-1] if self.lines else None
        if not last or last["speaker"] != who:
            await self._upsert(self._new_line(who, "(speaking directly, not transcribed in Level 1)"))

    # ---------- specialist controls ----------
    async def control_action(self, action: str, who: str = "Gowtham R") -> None:
        if action == "interrupt" and self.control == "remi":
            self._drop_turn = True
            await hub.to_all({"type": "flush"})
            await self.system_line("Specialist interrupted Remi · Remi's turn was cut")
            await self.state(voice="listening")
        elif action == "pause":
            await self.state(paused=not self.paused)
            await self.system_line("Call paused by specialist" if self.paused else "Call resumed")
        elif action == "takeover" and self.control in ("remi", "handoff"):
            await hub.to_all({"type": "flush"})
            store.log(who, "takeover", self.claim_id)
            self._takeover_idx = len(self.lines)
            if self.agent:
                self.agent.remi_interrupted()
            await self.state(control="human", voice="listening", stage="Specialist in control")
            await self.system_line(f"Warm transfer complete · {who} has the call", boundary=True)
            await hub.to_payer({"type": "speaker", "who": "specialist"})
        elif action == "return" and self.control == "human":
            await self.state(control="remi", stage="Status capture")
            await self.system_line("Specialist handed the call back to Remi", boundary=True)
            await hub.to_payer({"type": "speaker", "who": "remi"})
            await self._send_text(prompts.RESUME_MESSAGE + self._human_segment())
        elif action in ("approve", "reject") and self.decision is None and self.control in ("handoff", "human"):
            self.decision = "approved" if action == "approve" else "declined"
            self.decided_by = who
            store.log(who, "decision", f"{self.claim_id} {self.decision}: {self.handoff_reason}")
            await self.system_line(f"Decision recorded · {self.decision.upper()} by {who}", boundary=True)
            await self.state(control="remi", stage="Decision")
            await hub.to_payer({"type": "speaker", "who": "remi"})
            rep_said = next((l["text"] for l in reversed(self.lines) if l.get("speaker") == "Payer"), "")
            await self._send_text(prompts.decision_message(self.decision == "approved", self.claim_id, who, self.handoff_reason, self._clean(rep_said)[-400:]) + self._human_segment())
        elif action == "end":
            await self.end("Call ended by specialist")

    async def _write_call_note(self) -> None:
        """Summarise the whole conversation as a claim note (Gemini 3.8 Flash)."""
        talk = [f"{l['speaker']}: {self._shown(l['text']).strip()}" for l in self.lines if l["speaker"] != "System" and self._shown(l["text"]).strip()]
        if not talk:
            return
        events = [l["text"] for l in self.lines if l["speaker"] == "System" and any(k in l["text"] for k in ("Handoff", "Decision", "Warm transfer", "handed the call back", "Follow-up"))]
        decision = f"{self.decision} by {self.decided_by} ({self.handoff_reason})" if self.decision else "none"
        prompt = prompts.CALL_NOTE_PROMPT.format(
            claim=json.dumps({k: v for k, v in self.claim.items() if k != "call_notes"}, default=str),
            decision=decision,
            transcript="\n".join(talk + ["[events] " + e for e in events])[-6000:],
        )
        try:
            r = await text_client.aio.models.generate_content(model=TEXT_MODEL, contents=prompt, config=types.GenerateContentConfig(temperature=0.2))
            text = (r.text or "").strip()
        except Exception as e:
            text = f"Call note could not be generated ({str(e)[:80]}). {len(talk)} transcript lines saved."
        note = {"callId": self.id, "claimId": self.claim_id, "at": time.strftime("%Y-%m-%dT%H:%M:%S"), "author": "Remi",
                "text": text, "decisionBy": self.decided_by if self.decision else None, "tookOver": self._takeover_idx > 0,
                "durationSec": self.elapsed(), "transcript": talk}
        store.add_note(self.claim_id, note)
        await hub.to_specialists({"type": "note", "note": note})

    async def end(self, why: str) -> None:
        if self.control == "ended":
            return
        self.control = "ended"
        await self.system_line(why)
        await self.state(control="ended", voice="idle", stage="Call complete", payer_state="ended")
        await hub.to_payer({"type": "hangup"})
        if self.agent:
            self.agent.close()
        asyncio.create_task(self._write_call_note())
        s = self.session
        if s:
            try:
                await s.close()
            except Exception:
                pass
