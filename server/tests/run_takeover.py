"""Voice command + takeover test: a synthetic 'specialist' voice gives a Hinglish command, takes over at the
handoff, talks to the live AI rep, then approves. Run with the relay on :8000:
    ..\\..\\.venv\\Scripts\\python.exe run_takeover.py
"""
import asyncio, json, sys, time, urllib.request
from pathlib import Path

import websockets

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from payer_sim import synth  # noqa: E402  (cached Gemini TTS)

BASE = "localhost:8000"
COMMAND = "Aetna ke denied claims ka status nikalo."
SPECIALIST = "Hi Dana, this is Gowtham, the billing specialist. Yes, we approve the reprocessing. Could you give me the reference number?"


def post(path: str, data: bytes, ctype: str) -> dict:
    req = urllib.request.Request(f"http://{BASE}{path}", data=data, headers={"Content-Type": ctype}, method="POST")
    return json.load(urllib.request.urlopen(req))


async def main() -> None:
    cmd_pcm = await synth(COMMAND, "Charon")
    spec_pcm = await synth(SPECIALIST, "Charon")
    silence = bytes(3200)

    cmd = await asyncio.to_thread(post, "/api/command", cmd_pcm, "application/octet-stream")
    print("COMMAND →", json.dumps({k: cmd.get(k) for k in ("transcript", "language", "intent", "payer", "status", "reply", "scenario", "matched")}, ensure_ascii=False), flush=True)
    scenario = cmd.get("scenario") or "timely-filing"

    lines: dict[int, dict] = {}
    out = {"claim": None, "phase": "remi"}
    async with websockets.connect(f"ws://{BASE}/ws/specialist", max_size=None) as ws:
        print("start:", await asyncio.to_thread(post, "/api/calls", json.dumps({"payer": "ai", "scenario": scenario}).encode(), "application/json"), flush=True)

        async def mic() -> None:  # the browser mic streams continuously while the specialist has the call
            while True:
                if out["phase"] == "talk":
                    for i in range(0, len(spec_pcm), 3200):
                        await ws.send(spec_pcm[i : i + 3200])
                        await asyncio.sleep(0.1)
                    out["phase"] = "listen"
                elif out["phase"] in ("listen", "human"):
                    await ws.send(silence)
                    await asyncio.sleep(0.1)
                else:
                    await asyncio.sleep(0.1)

        mic_task = asyncio.create_task(mic())
        t0 = time.time()
        async for m in ws:
            if isinstance(m, bytes):
                continue
            e = json.loads(m)
            t = e["type"]
            if t == "line":
                lines[e["line"]["uid"]] = e["line"]
                l = e["line"]
                if out["phase"] == "listen" and l["speaker"] == "Payer" and "88213" in l["text"].replace(" ", "").replace("-", ""):
                    out["phase"] = "decided"
                    await asyncio.sleep(3)
                    print("  specialist → approve (button)", flush=True)
                    await ws.send(json.dumps({"type": "control", "action": "approve"}))
            elif t == "handoff":
                print("  handoff:", e["reason"], "→ take over", flush=True)
                await asyncio.sleep(2)
                await ws.send(json.dumps({"type": "control", "action": "takeover"}))
                out["phase"] = "human"
                await asyncio.sleep(2)
                out["phase"] = "talk"
            elif t == "whisper":
                w = e["whisper"]
                print("  whisper:", (w.get("hinglish") or {}).get("key"), "|", (w.get("hinglish") or {}).get("next"), flush=True)
            elif t == "claim":
                out["claim"] = e["claim"]
            elif t == "state" and e["control"] == "ended" and time.time() - t0 > 5:
                break
            if time.time() - t0 > 400:
                print("timeout"); break
        mic_task.cancel()

    print("\n==== TRANSCRIPT ====")
    for uid in sorted(lines):
        l = lines[uid]
        print(f"{l['speaker']:>10}: {l['text'].strip()}{' [interrupted]' if l.get('interrupted') else ''}")
    c = out["claim"] or {}
    print(f"\nRESULT status={c.get('status')} ref={c.get('reference')} timeline={c.get('timeline')} decision={c.get('decision')} duration={int(time.time()-t0)}s")


asyncio.run(main())
