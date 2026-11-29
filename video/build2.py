"""v3 timeline: kinetic intro/stingers/outro + recorded footage with camera, cursor, spotlights, callouts.
Writes compose/timeline.js (for the HTML compositor) and timeline.json (for the audio mix)."""
import json, wave

RUN = "raw/run1"
log = json.load(open(f"{RUN}/log.json"))
T0 = log["marks"]["overview"]
FULL = [0, 0, 0, 1920]


def wdur(p):
    w = wave.open(p)
    return w.getnframes() / w.getframerate()


SC = []


def kin(id_, d, **kw):
    SC.append({"id": id_, "kind": "kinetic", "dur": d, **kw})


def rec(id_, a, b, speed=1.0, **kw):
    SC.append({"id": id_, "kind": "rec", "src": [a, b], "speed": speed, "dur": (b - a) / speed, **kw})


def hold(id_, at, d, **kw):
    SC.append({"id": id_, "kind": "hold", "at": at, "dur": d, **kw})


ORB = [1056, 755]
kin("intro", 7.6)
rec("overview", 2.3, 9.8, zoom=[[0, *FULL[1:]], [4.5, 0, 60, 1400], [6.6, 0, 10, 1300]],
    callouts=[{"at": 0.9, "dur": 3.0, "text": "Live operations console", "icon": "dot", "stage": [960, 120]}])
rec("command", 11.4, 20.0, zoom=[[0, 120, 40, 1100]], chip="Specialist speaks a command",
    spots=[{"a": 0.5, "b": 8.4, "r": [330, 145, 700, 203]}],
    callouts=[{"at": 1.0, "dur": 7.0, "text": "Speaking Hinglish", "icon": "mic", "anchor": [700, 174], "dx": 60, "dy": 30}])
rec("understand", 20.0, 48.0, speed=9.0, zoom=[[0, 120, 40, 1100]],
    callouts=[{"at": 0.1, "dur": 3.0, "text": "Gemini 3.8 Flash is understanding…", "icon": "spark", "stage": [960, 520]}])
rec("result", 48.0, 53.0, zoom=[[0, 120, 40, 1100], [1.0, 380, 60, 1500]],
    spots=[{"a": 0.5, "b": 2.8, "r": [326, 200, 1890, 378]}],
    callouts=[{"at": 0.8, "dur": 2.2, "text": "Language: Hinglish", "icon": "check", "anchor": [1120, 234], "dx": 0, "dy": -60, "tone": "ok"},
              {"at": 1.3, "dur": 1.9, "text": "Claim CLM-4471 found", "icon": "check", "anchor": [894, 296], "dx": -40, "dy": 80, "tone": "ok"}])
kin("modeA", 2.2, title="MODE A", sub="Remi makes the call. By itself.")
rec("prep", 53.0, 64.5, speed=1.6, zoom=[[0, 380, 60, 1500], [2.0, *FULL[1:]], [7.2, 381, 321, 1350]],
    toasts=[{"at": 3.8, "name": "get_claim", "text": "CLM-4471 · Aetna · $1,240 · timely filing"},
            {"at": 4.25, "name": "lookup_playbook", "text": "Aetna playbook · timely-filing appeal"},
            {"at": 4.5, "name": "dial_payer", "text": "Calling Aetna provider services…"}])
hold("dial", 64.5, 0.4, zoom=[[0, 381, 321, 1350]])
rec("greet", 64.6, 74.9, zoom=[[0, 381, 321, 1350], [10.3, 440, 360, 1240]], live=True,
    callouts=[{"at": 0.4, "dur": 3.2, "text": "AI payer (Gemini) plays the Aetna rep", "icon": "info", "stage": [960, 112]}])
rec("verify", 75.0, 109.9, speed=8.0, zoom=[[0, 440, 360, 1240], [4.3, *FULL[1:]]], ff="Remi proves the claim was filed on time")
rec("ask", 109.9, 121.3, zoom=[[0, *FULL[1:]], [2.0, 381, 321, 1350], [6.0, 440, 360, 1240]], live=True,
    callouts=[{"at": 6.7, "dur": 4.6, "text": "Money decision detected → human", "icon": "alert", "anchor": ORB, "dx": 0, "dy": -330, "tone": "warn"}])
kin("modeB", 2.2, title="MODE B", sub="Humans decide the money.")
rec("handoff", 121.3, 131.0, speed=1.2, zoom=[[0, 440, 360, 1240], [1.2, *FULL[1:]], [3.0, *FULL[1:]], [4.4, 270, 170, 1650]],
    spots=[{"a": 3.4, "b": 6.6, "r": [336, 284, 1900, 426]}],
    callouts=[{"at": 3.6, "dur": 3.4, "text": "Approval required · never automated", "icon": "shield", "anchor": [900, 284], "dx": 0, "dy": -50, "tone": "warn"}])
hold("whisper", 131.0, 7.0, zoom=[[0, 270, 170, 1650], [1.2, 260, 380, 1000]], live=True, chip="Whisper voice · Hinglish",
     spots=[{"a": 0.7, "b": 6.8, "r": [365, 556, 1150, 630]}])
rec("approve", 133.4, 139.7, zoom=[[0, 260, 380, 1000], [0.8, 700, 150, 1220], [2.6, 700, 150, 1220], [3.6, *FULL[1:]]],
    callouts=[{"at": 1.75, "dur": 2.6, "text": "Approved by Gowtham R · logged", "icon": "check", "anchor": [1790, 354], "dx": -260, "dy": 110, "tone": "ok"}])
rec("reference", 143.4, 154.2, zoom=[[0, *FULL[1:]], [1.5, 381, 321, 1350], [10.8, 440, 360, 1240]], live=True,
    callouts=[{"at": 4.4, "dur": 5.0, "text": "REF88213 captured", "icon": "check", "anchor": ORB, "dx": 0, "dy": -330, "tone": "ok"}])
rec("claims", 173.6, 182.6, zoom=[[0, 0, 150, 1300], [1.8, 0, 150, 1300], [3.0, 1100, 540, 820]],
    callouts=[{"at": 3.3, "dur": 5.0, "text": "AI call note · written by Remi", "icon": "spark", "stage": [700, 300], "tone": "accent"},
              {"at": 4.0, "dur": 4.4, "text": "Decision · approved by the specialist", "icon": "check", "stage": [760, 390], "tone": "ok"}])
kin("outro", 8.0)

t = 0.0
for s in SC:
    s["start"] = round(t, 4)
    t += s["dur"]
TOTAL = t
by = {s["id"]: s for s in SC}


def out(scene, src_t):
    s = by[scene]
    return s["start"] + (src_t - s["src"][0]) / s["speed"]


N = json.load(open("narration2.json"))["lines"]
narr = []
for k, sc, off in [("n1", "intro", 0.25), ("n2", "overview", 0.5), ("n3", "understand", 0.0), ("n4", "prep", 0.4),
                   ("n5", "handoff", 0.4), ("n6", "approve", 2.0), ("n7", "claims", 0.4), ("n8", "outro", 4.6)]:
    p = f"narr3/{k}.wav"
    narr.append({"at": round(by[sc]["start"] + off, 3), "dur": round(wdur(p), 3), "wav": p, "text": N[k]})

cmd_at = out("command", 12.45)
wh_at = by["whisper"]["start"] + 0.25
dialog = [
    {"at": cmd_at, "dur": 7.1, "who": "Specialist", "text": "Remi, Aetna ka timely filing denied claim hai, CLM 4471. Unko call karke status check karo.", "en": "Remi, there's a timely-filing denial with Aetna, CLM-4471. Call them and check the status."},
    {"at": out("greet", 64.8), "dur": 3.9, "who": "Aetna rep", "text": "Aetna provider services, this is Dana. How can I help you?"},
    {"at": out("greet", 70.3), "dur": 4.5, "who": "Remi", "text": "Hi, this is Remi calling on behalf of Sunrise Family Clinic about a claim."},
    {"at": out("ask", 110.5), "dur": 6.4, "who": "Aetna rep", "text": "Thank you for that proof. I can send this claim for reprocessing now. Do you approve reprocessing?"},
    {"at": out("ask", 118.2), "dur": 3.0, "who": "Remi", "text": "One moment please, let me bring in my billing specialist."},
    {"at": wh_at, "dur": 6.6, "who": "Whisper", "text": "Gowtham, payer ko aapki zaroorat hai: reprocessing approval. Kya aap abhi join kar sakte ho?", "en": "Gowtham, the payer needs you: reprocessing approval. Can you join now?"},
    {"at": out("reference", 143.9), "dur": 3.7, "who": "Aetna rep", "text": "The reference number is REF88213."},
    {"at": out("reference", 149.1), "dur": 4.9, "who": "Remi", "text": "To confirm, that reference number is R-E-F 8-8-2-1-3. Thank you so much."},
]
for d in dialog:
    d["at"] = round(d["at"], 3)

sfx = [{"at": round(cmd_at, 3), "wav": "raw/command.wav", "gain": 0.95},
       {"at": round(wh_at, 3), "wav": f"{RUN}/speak/1795933419.402.wav", "gain": 0.95}]

CURSOR = {
    "path": [[0.0, 980, 640], [8.25, 147, 268, 0.95], [11.5, 416, 174, 0.8], [19.75, 380, 173, 0.5],
             [51.8, 1792, 341, 0.9], [53.6, 1560, 1000, 1.0], [123.8, 157, 313, 0.9], [135.0, 1790, 354, 0.9],
             [137.9, 147, 268, 0.9], [139.5, 1560, 1000, 1.0], [172.95, 147, 358, 0.9], [174.55, 419, 546, 0.75], [176.6, 1500, 760, 1.0]],
    "clicks": [8.25, 11.5, 19.75, 51.8, 123.8, 135.0, 137.9, 174.55],
}
clicks_out = []
for c in CURSOR["clicks"]:
    for s in SC:
        if s["kind"] == "rec" and s["src"][0] <= c < s["src"][1]:
            clicks_out.append(round(out(s["id"], c), 3))
whoosh = [round(by["overview"]["start"] - 0.45, 3), round(by["modeA"]["start"] - 0.15, 3), round(by["modeB"]["start"] - 0.15, 3),
          round(by["verify"]["start"] - 0.3, 3), round(by["outro"]["start"] - 0.4, 3)]
impact = [round(3.55, 3), round(by["modeA"]["start"] + 0.12, 3), round(by["modeB"]["start"] + 0.12, 3), round(by["outro"]["start"] + 4.4, 3)]

frames = sorted((float(a) - T0, b.replace("\\", "/")) for a, b in log["frames"])
TL = {"total": TOTAL, "scenes": SC, "narr": narr, "dialog": dialog, "cursor": CURSOR,
      "frames": [[round(a, 3), "../" + b] for a, b in frames]}
open("compose/timeline.js", "w", encoding="utf-8").write("window.TL = " + json.dumps(TL) + ";")
json.dump({"run": RUN, "T0": T0, "total": TOTAL, "scenes": SC, "narr": narr, "dialog": dialog, "sfx": sfx,
           "clicks": clicks_out, "whoosh": whoosh, "impact": impact, "music": "music/launch42.wav"}, open("timeline.json", "w"), indent=1)
print(f"total {TOTAL:.1f}s")
for s in SC:
    print(f"{s['start']:6.1f} {s['dur']:5.1f}  {s['id']}")
for n in narr:
    print(f"  narr {n['at']:6.1f}-{n['at'] + n['dur']:6.1f}  {n['text'][:50]}")
