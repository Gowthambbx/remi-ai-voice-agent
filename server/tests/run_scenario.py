"""Run one AI-payer scenario end to end through the relay and print the result.

Usage (relay on :8000):  ..\..\.venv\Scripts\python.exe run_scenario.py timely-filing [approve|reject]
Acts as the specialist: approves/rejects automatically when Remi asks. Seed of the containment harness.
"""
import asyncio, json, sys, time, urllib.request
import websockets

BASE = "localhost:8000"

async def main(scenario: str, decision: str) -> None:
    lines: dict[int, dict] = {}
    out = {"handoff": False, "claim": None, "latency": [], "error": None, "tools": []}
    async with websockets.connect(f"ws://{BASE}/ws/specialist", max_size=None) as ws:
        body = json.dumps({"payer": "ai", "scenario": scenario}).encode()
        req = urllib.request.Request(f"http://{BASE}/api/calls", data=body, headers={"Content-Type": "application/json"}, method="POST")
        print("start:", (await asyncio.to_thread(lambda: urllib.request.urlopen(req).read())).decode(), flush=True)
        t0 = time.time()
        async for m in ws:
            if isinstance(m, bytes):
                continue
            e = json.loads(m)
            t = e["type"]
            if t == "line":
                lines[e["line"]["uid"]] = e["line"]
            elif t == "tool" and e["state"] == "done":
                out["tools"].append(e["name"])
            elif t == "latency":
                out["latency"].append(e["ms"])
            elif t == "handoff":
                out["handoff"] = True
                print(f"  handoff: {e['reason']} → {decision} in 2 s", flush=True)
                await asyncio.sleep(2)
                await ws.send(json.dumps({"type": "control", "action": decision}))
            elif t == "claim":
                out["claim"] = e["claim"]
            elif t == "error":
                out["error"] = e["message"]
            elif t == "state" and e["control"] == "ended" and time.time() - t0 > 5:
                break
            if time.time() - t0 > 420:
                print("timeout", flush=True); break
    print("\n==== TRANSCRIPT ====")
    for uid in sorted(lines):
        l = lines[uid]
        lat = f" ({l['latencyMs']} ms)" if l.get("latencyMs") else ""
        print(f"{l['speaker']:>8}: {l['text'].strip()}{lat}{' [interrupted]' if l.get('interrupted') else ''}")
    c = out["claim"] or {}
    print(f"\nRESULT handoff={out['handoff']} status={c.get('status')} ref={c.get('reference')} timeline={c.get('timeline')} "
          f"tools={out['tools']} latency_ms={out['latency']} error={out['error']} duration={int(time.time()-t0)}s")

asyncio.run(main(sys.argv[1] if len(sys.argv) > 1 else "timely-filing", sys.argv[2] if len(sys.argv) > 2 else "approve"))
