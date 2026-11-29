"""Robot payer: plays an insurance rep with Gemini text-to-speech and drives one full call through the relay.

Usage (relay running on :8000):  ..\\..\\.venv\\Scripts\\python.exe sim_payer.py
This is the seed of the containment test harness: each scenario = a list of rep lines.
"""
from __future__ import annotations

import array
import asyncio
import json
import sys
import time
import urllib.request

import websockets
from google import genai
from google.genai import types

BASE = "localhost:8000"
TTS_MODEL = "gemini-2.5-flash-tts"
tts = genai.Client(vertexai=True, project="supernova-516007", location="us-central1")

SCENARIO = [
    "Aetna provider services, this is Dana. How can I help you today?",
    "Sure. Can I get the claim number and the date of service?",
    "Okay, I see it. That claim was denied for timely filing. It came in past the ninety day limit.",
    "Alright, if you have the clearinghouse acceptance from September second, I can send it for reprocessing. Do you approve reprocessing on this claim?",
    "Great. Your reference number is R E F 8 8 2 1 3, and reprocessing takes about fourteen days.",
    "You're welcome. Have a good day.",
]


def synth(text: str) -> bytes:
    """TTS -> 24 kHz PCM16 -> resampled to 16 kHz PCM16."""
    r = tts.models.generate_content(
        model=TTS_MODEL,
        contents=f"Say in a friendly, professional call-center voice: {text}",
        config=types.GenerateContentConfig(
            response_modalities=["AUDIO"],
            speech_config=types.SpeechConfig(voice_config=types.VoiceConfig(prebuilt_voice_config=types.PrebuiltVoiceConfig(voice_name="Kore"))),
        ),
    )
    pcm = r.candidates[0].content.parts[0].inline_data.data
    src = array.array("h")
    src.frombytes(pcm[: len(pcm) - len(pcm) % 2])
    n = int(len(src) * 16000 / 24000)
    out = array.array("h", (src[min(len(src) - 1, int(i * 1.5))] for i in range(n)))
    return out.tobytes()


async def main() -> None:
    print("Synthesising rep lines…", flush=True)
    clips = [synth(t) for t in SCENARIO]
    print(f"  {len(clips)} clips ready", flush=True)

    events: list[dict] = []
    voice = {"v": "processing"}
    state = {"control": "remi", "payer": "idle"}

    async with websockets.connect(f"ws://{BASE}/ws/specialist", max_size=None) as spec, websockets.connect(f"ws://{BASE}/ws/payer", max_size=None) as payer:
        UI = "--ui" in sys.argv
        if UI:
            print("UI mode: start the call from the Remi console (Live Gemini)…", flush=True)
        req = None if UI else urllib.request.Request(f"http://{BASE}/api/calls", data=json.dumps({"claim_id": "CLM-4471"}).encode(), headers={"Content-Type": "application/json"}, method="POST")
        if req:
            print("Start call:", (await asyncio.to_thread(lambda: urllib.request.urlopen(req).read())).decode(), flush=True)

        async def read_spec() -> None:
            async for m in spec:
                if isinstance(m, bytes):
                    continue
                e = json.loads(m)
                events.append(e)
                t = e["type"]
                if t == "state":
                    voice["v"], state["control"] = e["voice"], e["control"]
                elif t == "tool":
                    print(f"  [tool] {e['name']} {e['state']}", flush=True)
                    if e["name"] == "request_transfer" and e["state"] == "done" and "--ui" not in sys.argv:
                        print("  [specialist] approving in 2 s…", flush=True)
                        await asyncio.sleep(2)
                        await spec.send(json.dumps({"type": "control", "action": "approve"}))
                elif t == "latency":
                    print(f"  [latency] {e['ms']} ms", flush=True)
                elif t == "handoff":
                    print(f"  [handoff] {e['reason']}", flush=True)
                elif t == "whisper":
                    print(f"  [whisper] {json.dumps(e['whisper'], ensure_ascii=False)[:300]}", flush=True)
                elif t == "claim":
                    c = e["claim"]
                    print(f"  [claim] {c['id']} -> {c['status']} ref={c.get('reference')} timeline={c.get('timeline')}", flush=True)
                elif t == "error":
                    print(f"  [ERROR] {e['message']}", flush=True)

        async def read_payer() -> None:
          try:
            async for m in payer:
                if isinstance(m, bytes):
                    continue
                e = json.loads(m)
                if e["type"] == "ring":
                    print("  [payer] ringing → answer", flush=True)
                    await payer.send(json.dumps({"type": "answer"}))
                    state["payer"] = "connected"
          except Exception as ex:
            print("  [payer task crashed]", repr(ex), flush=True)

        tasks = [asyncio.create_task(read_spec()), asyncio.create_task(read_payer())]

        async def wait_quiet(timeout: float = 40) -> None:
            """Wait until Remi has spoken and gone back to listening."""
            t0 = time.time()
            while time.time() - t0 < timeout:
                if voice["v"] == "speaking":
                    break
                await asyncio.sleep(0.2)
            while time.time() - t0 < timeout and voice["v"] == "speaking":
                await asyncio.sleep(0.2)
            await asyncio.sleep(0.8)

        async def say(pcm: bytes) -> None:
            chunk = 3200  # 100 ms at 16 kHz
            for i in range(0, len(pcm), chunk):
                await payer.send(pcm[i : i + chunk])
                await asyncio.sleep(0.1)
            silence = bytes(chunk)
            for _ in range(12):  # 1.2 s trailing silence so VAD ends the turn
                await payer.send(silence)
                await asyncio.sleep(0.1)

        t0 = time.time()
        while state["payer"] != "connected" and time.time() - t0 < (300 if "--ui" in sys.argv else 60):
            await asyncio.sleep(0.2)
        await asyncio.sleep(1.5)

        for i, pcm in enumerate(clips):
            if i == 4:  # wait for the specialist decision to reach Remi
                t1 = time.time()
                while state["control"] != "remi" and time.time() - t1 < (240 if "--ui" in sys.argv else 30):
                    await asyncio.sleep(0.2)
            print(f"\nREP: {SCENARIO[i]}", flush=True)
            await say(pcm)
            await wait_quiet()
            # keep silence flowing so the session sees a live line
        await asyncio.sleep(6)
        for t in tasks:
            t.cancel()

    print("\n==== TRANSCRIPT (from relay) ====")
    lines: dict[int, dict] = {}
    for e in events:
        if e["type"] == "line":
            lines[e["line"]["uid"]] = e["line"]
        elif e["type"] == "snapshot":
            for l in e["call"]["lines"]:
                lines[l["uid"]] = l
    for uid in sorted(lines):
        l = lines[uid]
        lat = f" ({l['latencyMs']} ms)" if l.get("latencyMs") else ""
        print(f"{l['speaker']:>10}: {l['text'].strip()}{lat}{' [interrupted]' if l.get('interrupted') else ''}")


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
