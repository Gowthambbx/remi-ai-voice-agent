"""Remi relay server · Level 1.

Run (from H:\\remi\\server):  ..\\.venv\\Scripts\\python.exe -m uvicorn main:app --port 8000 --reload
"""
from __future__ import annotations

import json

import io
import wave

from fastapi import FastAPI, HTTPException, Request, WebSocket, WebSocketDisconnect
from google.genai import types
from pydantic import BaseModel

from call_session import LIVE_MODEL, TEXT_MODEL, CallSession, Peer, hub, text_client
import asyncio

import hosting
import usage as gcp_usage

from payer_agent import PayerAgent
from payer_sim import PayerSim, SCENARIOS, prewarm, scenario_list
from store import PLAYBOOKS, store

app = FastAPI(title="Remi relay", version="0.2.0")


@app.on_event("startup")
async def _startup():
    asyncio.create_task(prewarm())  # rep voices for the AI payer simulator


@app.get("/api/scenarios")
async def scenarios():
    return scenario_list()


@app.get("/api/usage")
async def cloud_usage(period: str = "month"):
    """Google Cloud usage for the Settings page (Cloud Monitoring, cached 2 min)."""
    if period not in ("today", "7d", "month"):
        raise HTTPException(400, "period must be today, 7d or month")
    try:
        return await asyncio.to_thread(gcp_usage.usage, period)
    except Exception as e:  # most often: the service account lacks Monitoring Viewer
        msg = str(e)
        if "403" in msg:
            msg = "No permission to read Cloud Monitoring. Grant the Monitoring Viewer role to the service account."
        raise HTTPException(503, f"Usage is unavailable right now: {msg[:200]}")


@app.get("/api/health")
async def health():
    return {"ok": True, "liveModel": LIVE_MODEL, "textModel": TEXT_MODEL, "payerConnected": hub.payer is not None,
            "specialists": len(hub.specialists), "call": hub.call.id if hub.call else None}


@app.get("/api/claims")
async def claims():
    return list(store.claims.values())


@app.get("/api/claims/{claim_id}")
async def claim(claim_id: str):
    c = store.get_claim(claim_id)
    if not c:
        raise HTTPException(404, "claim not found")
    return c


@app.get("/api/playbooks")
async def playbooks():
    return list(PLAYBOOKS.values())


@app.get("/api/notes")
async def notes():
    """Every call note Remi has written (newest first per claim)."""
    return store.all_notes()


@app.get("/api/audit")
async def audit():
    return {"audit": store.audit[-200:], "tasks": store.tasks}


COMMAND_PROMPT = """An India-based AR (accounts receivable) specialist just spoke a voice command to Remi, an AI agent that phones US
insurance payers. They may speak Hinglish, Tanglish, Kanglish (Kannada+English), Hindi, Tamil, Kannada or English. Return JSON with:
- transcript: what they said, verbatim, in Roman script
- language: one of Hinglish, Tanglish, Kanglish, Hindi, Tamil, Kannada, English
- intent: one of claim_status, eligibility, other
- payer: insurance company named (Aetna, Cigna, UnitedHealthcare, Humana, BCBS...) or null
- status: claim status they asked about (denied, in review, pending) or null
- claim_id: claim number if spoken, formatted like CLM-4471, else null
- reply: a short spoken-style confirmation in the SAME language mix, max 14 words (e.g. "Theek hai, Aetna ke denied claim ka call shuru kar raha hoon.")
- english: the command's meaning in plain English
- scenario_id: the id of the work item below that best matches the command (payer + problem), or null if none fits
If there is no speech, set transcript to "" and intent to "other".

Work items (id: payer · claim · problem):
{catalog}"""


def _wav(pcm: bytes, rate: int = 16000) -> bytes:
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(pcm)
    return buf.getvalue()


@app.post("/api/command")
async def voice_command(request: Request):
    """Voice command from the specialist (raw 16 kHz PCM16) → intent → matching claim + scenario."""
    pcm = await request.body()
    if len(pcm) < 16000:  # under half a second
        raise HTTPException(400, "Recording too short. Hold the button and speak.")
    r = await text_client.aio.models.generate_content(
        model=TEXT_MODEL,
        contents=[types.Part.from_bytes(data=_wav(pcm), mime_type="audio/wav"),
                  COMMAND_PROMPT.replace("{catalog}", "\n".join(f"{sid}: {sc['payer']} · {sc['claimId']} · {sc['title']}" for sid, sc in SCENARIOS.items()))],
        config=types.GenerateContentConfig(response_mime_type="application/json", temperature=0.1),
    )
    data = json.loads(r.text or "{}")
    payer = (data.get("payer") or "").lower()
    status = (data.get("status") or "").lower().replace("_", " ")
    cid = (data.get("claim_id") or "").upper()
    claims = list(store.claims.values())
    if cid and store.get_claim(cid):
        matched = [store.get_claim(cid)]
    else:
        matched = [c for c in claims
                   if (not payer or payer in c["payer"].lower() or c["payer"].lower().split()[0] in payer)
                   and (not status or status.split()[0] in c["status"].lower())]
    picked = data.get("scenario_id")
    if picked in SCENARIOS:  # Gemini matched the problem, not just the payer
        scenario = picked
        matched = [store.get_claim(SCENARIOS[picked]["claimId"])] + [c for c in matched if c["id"] != SCENARIOS[picked]["claimId"]]
    else:
        scenario = next((sid for sid, sc in SCENARIOS.items() for c in matched if sc["claimId"] == c["id"]), None)
    return {**data, "matched": [{"id": c["id"], "payer": c["payer"], "status": c["status"], "billed": c["billed"]} for c in matched], "scenario": scenario}


class Speak(BaseModel):
    text: str
    lang: str = "Hinglish"


@app.post("/api/speak")
async def speak_whisper(body: Speak):
    """Remi's whisper as speech (WAV). The browser falls back to its own voice if this fails."""
    from fastapi.responses import Response

    import tts

    if not body.text.strip() or len(body.text) > 400:
        raise HTTPException(400, "text must be 1-400 characters")
    try:
        return Response(await tts.speak(body.text.strip(), body.lang), media_type="audio/wav")
    except Exception as e:
        raise HTTPException(503, str(e)[:200])


class StartCall(BaseModel):
    claim_id: str = "CLM-4471"
    reset: bool = True
    payer: str = "ai"  # "ai" = live AI rep (Gemini) · "ai-scripted" = scripted TTS rep · "human" = someone in the /payer tab
    scenario: str = "timely-filing"
    lock: str | None = None  # automated tests lock the call so other consoles can watch but not control it


@app.post("/api/calls")
async def start_call(body: StartCall):
    if body.payer in ("ai", "ai-scripted"):
        if body.scenario not in SCENARIOS:
            raise HTTPException(404, "unknown scenario")
        body.claim_id = SCENARIOS[body.scenario]["claimId"]
    if not store.get_claim(body.claim_id):
        raise HTTPException(404, "claim not found")
    if hub.call and hub.call.control != "ended":
        if hub.call.locked_to and hub.call.locked_to != body.lock:
            if hub.call.locked_to == "suite":
                raise HTTPException(409, "An automated test call is running. Wait until it ends (about 2 minutes).")
            raise HTTPException(409, "Someone else is on a live call right now. You can watch it here; start your own call when it ends (about 2 minutes).")
        await hub.call.end("Replaced by a new call")
    if body.reset:
        store.reset_claim(body.claim_id)
    call = CallSession(body.claim_id)
    hub.call = call
    call.payer_mode = body.payer
    call.locked_to = body.lock
    call.scenario = body.scenario if body.payer != "human" else None
    await hub.to_all(call.snapshot())
    call.start()
    if body.payer == "ai":
        call.agent = PayerAgent(call, body.scenario)
        call.agent.start()
    elif body.payer == "ai-scripted":
        PayerSim(call, body.scenario).start()
    return {"id": call.id, "claimId": call.claim_id, "payer": body.payer, "scenario": call.scenario}


@app.websocket("/ws/specialist")
async def ws_specialist(ws: WebSocket):
    if not hosting.authed(ws.cookies):
        await ws.close(code=4401)
        return
    await ws.accept()
    peer = Peer(ws, "specialist")
    peer.client = ws.query_params.get("client", "console")
    hub.specialists.add(peer)
    await peer.send_json({"type": "hello", "payerConnected": hub.payer is not None})
    if hub.call:
        await peer.send_json(hub.call.snapshot())
    try:
        while True:
            msg = await ws.receive()
            if msg.get("type") == "websocket.disconnect":
                break
            locked = bool(hub.call and hub.call.locked_to and hub.call.locked_to != peer.client)
            if msg.get("bytes") is not None:
                if hub.call and not locked:
                    await hub.call.specialist_audio(msg["bytes"])
            elif msg.get("text"):
                data = json.loads(msg["text"])
                if data.get("type") == "control" and hub.call:
                    if locked:
                        msg_ = ("An automated test call is running. You can watch it, but the controls are locked until it ends." if hub.call.locked_to == "suite"
                                else "This call was started by someone else. You can watch and listen, but only they can control it.")
                        await peer.send_json({"type": "error", "message": msg_})
                    else:
                        who = "Test harness (automated)" if peer.client == "suite" else "Gowtham R"
                        await hub.call.control_action(data.get("action", ""), who)
    except WebSocketDisconnect:
        pass
    finally:
        hub.specialists.discard(peer)


@app.websocket("/ws/payer")
async def ws_payer(ws: WebSocket):
    if not hosting.authed(ws.cookies):
        await ws.close(code=4401)
        return
    await ws.accept()
    if hub.payer:
        await hub.payer.send_json({"type": "replaced"})
    peer = Peer(ws, "payer")
    hub.payer = peer
    await hub.to_specialists({"type": "payer", "connected": True})
    call = hub.call
    if call and call.payer_state == "ringing":
        await peer.send_json({"type": "ring", "callId": call.id, "claimId": call.claim_id, "payer": call.claim.get("payer")})
    try:
        while True:
            msg = await ws.receive()
            if msg.get("type") == "websocket.disconnect":
                break
            call = hub.call
            if msg.get("bytes") is not None:
                if call:
                    await call.payer_audio(msg["bytes"])
            elif msg.get("text"):
                data = json.loads(msg["text"])
                if data.get("type") == "answer" and call and call.payer_state == "ringing":
                    call.answered.set()
                elif data.get("type") == "hangup" and call:
                    await call.end("The payer hung up")
    except WebSocketDisconnect:
        pass
    finally:
        if hub.payer is peer:
            hub.payer = None
            await hub.to_specialists({"type": "payer", "connected": False})
            call = hub.call
            if call and call.payer_state == "connected" and call.control != "ended":
                await call.end("Payer line disconnected")  # never leave a Gemini session open


# website + passcode gate (registered last: the website route catches every other path)
hosting.install(app)
