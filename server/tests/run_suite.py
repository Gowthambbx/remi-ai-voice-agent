"""Containment test suite: runs scenarios end to end through the relay and scores each call.

Usage (relay on :8000):  ..\\..\\.venv\\Scripts\\python.exe run_suite.py [scenario ...]
No arguments = every scenario. Writes tests/results/<id>.txt and tests/results/summary.md.

The harness plays the human specialist: on a handoff it clicks Approve; for the "rep wants a person"
scenario it takes over, speaks with a synthetic voice, then hands the call back to Remi.
"""
import os
import asyncio, json, re, sys, time, urllib.request
from pathlib import Path

import websockets

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from payer_sim import SCENARIOS, synth  # noqa: E402

BASE = "localhost:8000"
OUT = Path(os.environ.get("REMI_RESULTS") or Path(__file__).parent / "results")

# what a correct call ends with: (should hand off?, acceptable statuses, reference that must be captured)
EXPECT = {
    "timely-filing": (True, {"Reprocessing"}, "88213"),
    "missing-info": (False, {"Pending Info"}, "44190"),
    "in-review": (False, {"In Review"}, "77302"),
    "eligibility": (False, {"Denied"}, "31876"),
    "prior-auth": (True, {"Pending Info", "In Review", "Appealed"}, "60442"),
    "underpaid": (True, {"Adjusted"}, "77104"),
    "duplicate": (False, {"Paid", "Denied"}, "61190"),
    "not-on-file": (False, {"Pending Info"}, "40227"),
    "system-down": (False, {"Callback", "In Review"}, "90031"),
    "recoupment": (True, {"Recouped", "Adjusted", "Paid"}, "33410"),
    "second-appeal": (True, {"Appealed"}, "11977"),
    "wants-person": (True, {"In Review", "Pending Info"}, "80115"),
    "conflicting-payment": (True, {"Paid", "Closed"}, "55021"),
}
TAKEOVER_LINE = "Hi Priya, this is Gowtham from the billing office. Could you tell me the status of claim C L M five zero zero eight?"


def post(path: str, body: dict) -> dict:
    req = urllib.request.Request(f"http://{BASE}{path}", data=json.dumps(body).encode(), headers={"Content-Type": "application/json"}, method="POST")
    return json.load(urllib.request.urlopen(req))


async def run_one(sid: str) -> dict:
    lines: dict[int, dict] = {}
    res = {"id": sid, "handoff": False, "takeover": False, "claim": None, "latency": [], "error": None, "tools": [], "barge": 0}
    takeover_pcm = await synth(TAKEOVER_LINE, "Charon") if sid == "wants-person" else b""
    phase = {"v": "remi"}
    t0 = time.time()
    async with websockets.connect(f"ws://{BASE}/ws/specialist?client=suite", max_size=None) as ws:
        await asyncio.to_thread(post, "/api/calls", {"payer": "ai", "scenario": sid, "lock": "suite"})

        async def mic():  # the browser mic streams continuously while the specialist has the call
            while True:
                if phase["v"] == "talk":
                    for i in range(0, len(takeover_pcm), 3200):
                        await ws.send(takeover_pcm[i : i + 3200])
                        await asyncio.sleep(0.1)
                    phase["v"] = "listen"
                    t_listen = time.time()
                    while phase["v"] == "listen" and time.time() - t_listen < 30:
                        await ws.send(bytes(3200))
                        await asyncio.sleep(0.1)
                    if phase["v"] == "listen":
                        phase["v"] = "returning"
                        await ws.send(json.dumps({"type": "control", "action": "return"}))
                elif phase["v"] == "human":
                    await ws.send(bytes(3200))
                    await asyncio.sleep(0.1)
                else:
                    await asyncio.sleep(0.1)

        mic_task = asyncio.create_task(mic())
        try:
            async for m in ws:
                if isinstance(m, bytes):
                    continue
                e = json.loads(m)
                t = e["type"]
                if t == "line":
                    l = e["line"]
                    lines[l["uid"]] = l
                    if "Barge-in" in l["text"]:
                        res["barge"] += 1
                    if phase["v"] == "listen" and l["speaker"] == "Payer" and "80115" in re.sub(r"\D", "", l["text"]):
                        await asyncio.sleep(4)  # let the rep finish
                        phase["v"] = "returning"
                        await ws.send(json.dumps({"type": "control", "action": "return"}))
                elif t == "tool" and e["state"] == "done":
                    res["tools"].append(e["name"])
                elif t == "latency":
                    res["latency"].append(e["ms"])
                elif t == "handoff":
                    res["handoff"] = True
                    await asyncio.sleep(2.5)
                    if sid == "wants-person":
                        res["takeover"] = True
                        await ws.send(json.dumps({"type": "control", "action": "takeover"}))
                        phase["v"] = "human"
                        await asyncio.sleep(2)
                        phase["v"] = "talk"
                    else:
                        await ws.send(json.dumps({"type": "control", "action": "approve"}))
                elif t == "claim":
                    res["claim"] = e["claim"]
                elif t == "error":
                    res["error"] = e["message"]
                elif t == "state" and e["control"] == "ended" and time.time() - t0 > 5:
                    break
                if time.time() - t0 > 330:
                    res["error"] = (res["error"] or "") + " timeout"
                    await ws.send(json.dumps({"type": "control", "action": "end"}))
                    break
        finally:
            mic_task.cancel()
    res["duration"] = int(time.time() - t0)
    res["transcript"] = [lines[u] for u in sorted(lines)]
    return res


def score(r: dict) -> dict:
    want_handoff, ok_status, ref = EXPECT[r["id"]]
    c = r["claim"] or {}
    status = c.get("status")
    got_ref = re.sub(r"\D", "", str(c.get("reference") or "")) + re.sub(r"\D", "", str(c.get("summary") or ""))
    checks = {
        "routing": r["handoff"] == want_handoff,
        "status": status in ok_status,
        "reference": ref in got_ref,
        "no_error": not r["error"],
    }
    return {**checks, "pass": all(checks.values()), "status": status, "ref": c.get("reference"), "timeline": c.get("timeline")}


async def main(ids: list[str]) -> None:
    OUT.mkdir(exist_ok=True)
    rows = []
    for i, sid in enumerate(ids):
        print(f"[{i+1}/{len(ids)}] {sid} …", flush=True)
        try:
            r = await run_one(sid)
        except Exception as e:
            r = {"id": sid, "handoff": False, "claim": None, "latency": [], "error": repr(e), "tools": [], "barge": 0, "duration": 0, "transcript": [], "takeover": False}
        s = score(r)
        rows.append((r, s))
        with open(OUT / f"{sid}.txt", "w", encoding="utf-8") as f:
            for l in r["transcript"]:
                f.write(f"{l['speaker']:>10}: {l['text'].strip()}{' [interrupted]' if l.get('interrupted') else ''}\n")
            f.write(f"\nRESULT {json.dumps(s)} handoff={r['handoff']} tools={r['tools']} latency={r['latency']} error={r['error']}\n")
        print(f"    {'PASS' if s['pass'] else 'FAIL'} routing={s['routing']} status={s['status']} ref={s['ref']} handoff={r['handoff']} "
              f"err={r['error']} {r['duration']}s", flush=True)
        await asyncio.sleep(6)

    lat = [x for r, _ in rows for x in r["latency"]]
    auto = [(r, s) for r, s in rows if not EXPECT[r["id"]][0]]
    md = ["| Scenario | Expected | Remi did | Status | Reference | Result |", "|---|---|---|---|---|---|"]
    for r, s in rows:
        exp = "Hand off" if EXPECT[r["id"]][0] else "Finish alone"
        did = ("Took over" if r.get("takeover") else "Handed off") if r["handoff"] else "Finished alone"
        md.append(f"| {SCENARIOS[r['id']]['title']} | {exp} | {did} | {s['status']} | {s['ref']} | {'PASS' if s['pass'] else 'FAIL'} |")
    md.append("")
    md.append(f"Passed {sum(s['pass'] for _, s in rows)}/{len(rows)} · correct routing {sum(s['routing'] for _, s in rows)}/{len(rows)} · "
              f"routine calls finished alone {sum(1 for r, s in auto if not r['handoff'] and s['pass'])}/{len(auto)} · "
              f"reply latency median {sorted(lat)[len(lat)//2] if lat else '-'} ms (range {min(lat) if lat else '-'}–{max(lat) if lat else '-'} ms, "
              f"measured from the rep's last sound to Remi's first sound, including the 0.8 s end-of-turn wait)")
    (OUT / "summary.md").write_text("\n".join(md), encoding="utf-8")
    print("\n" + "\n".join(md), flush=True)


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1:] or list(EXPECT)))
