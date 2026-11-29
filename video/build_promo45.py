"""45 s explanatory promo. Same beat grid as the 30 s cut; adds the money moment with real call audio, the whisper scene, decide and result scenes."""
import json, wave

import numpy as np

SR = 48000
MUSIC = "music/promo128.wav"
P, PHASE = None, None
prev = json.load(open("promo/timeline.json"))
P, PHASE = prev["P"], prev["phase"]
VO = {**json.load(open("promo/vo.json"))["lines"], **json.load(open("promo/vo45.json"))["lines"]}
WHISPER_WAV = "raw/run1/speak/1795933419.402.wav"


def wdur(p):
    w = wave.open(p)
    return w.getnframes() / w.getframerate()


B = lambda n: round(n * P, 4)
SC = []
cur = [0]


def scene(id_, beats, **kw):
    b0 = cur[0]; b1 = b0 + beats; cur[0] = b1
    SC.append({"id": id_, "start": B(b0), "dur": round(B(b1) - B(b0), 4), "beats": [b0, b1], **kw})


scene("hook", 9)
scene("stats", 8)
scene("meet", 7)
scene("speak", 9, headline="Speak in your language.", hl=1, sub="Hinglish · Tanglish · Kanglish", clips=[
    {"src": 12.0, "dur": B(5), "zoom": [[0, 120, 40, 1100], [B(5), 160, 60, 1000]], "spot": [330, 145, 700, 203]},
    {"src": 48.4, "dur": B(4), "zoom": [[0, 300, 60, 1500], [B(4), 360, 90, 1350]], "spot": [326, 200, 1890, 378],
     "pop": {"at": 0.35, "text": "Hinglish understood ✓", "anchor": [1120, 234]}}])
scene("call", 8, headline="Remi calls the payer. Live.", hl=1, live=True, clips=[
    {"src": 66.2, "dur": B(8), "zoom": [[0, 381, 321, 1350], [B(8), 520, 400, 1080]],
     "bubble": [{"at": 0.0, "dur": 1.6, "who": "Aetna rep", "text": "Aetna provider services, how can I help?"},
                {"at": 1.9, "dur": 1.8, "who": "Remi", "text": "Hi, this is Remi, calling about a claim."}]}])
scene("prove", 5, headline="Grounded in the real claim.", hl=2, clips=[
    {"src": 97.2, "dur": B(5), "zoom": [[0, 381, 321, 1350], [B(5), 440, 360, 1220]],
     "toasts": [{"at": 0.0, "t": "✓  get_claim · filed Sep 2, inside 90 days"}, {"at": 0.3, "t": "✓  lookup_playbook · Aetna timely filing"}]}])
scene("money", 11, headline="Money on the line? Remi never decides.", hl=3, warn=True, live=True, clips=[
    {"src": 114.6, "dur": B(5), "zoom": [[0, 381, 321, 1350], [B(5), 470, 380, 1180]],
     "bubble": [{"at": 0.05, "dur": 2.25, "who": "Aetna rep", "text": "Do you approve reprocessing on this claim?"}]},
    {"src": 119.3, "dur": B(6), "zoom": [[0, 470, 380, 1180], [B(6), 381, 321, 1350]],
     "bubble": [{"at": 0.0, "dur": 2.7, "who": "Remi", "text": "One moment, let me bring in my billing specialist."}]}])
scene("whisper", 13, headline="Remi whispers to you. In your language.", hl=3, warn=True, clips=[
    {"src": 131.0, "hold": True, "dur": B(13), "zoom": [[0, 270, 170, 1650], [0.9, 300, 360, 1100], [B(13), 360, 400, 1000]], "spot": [365, 556, 1150, 630],
     "whisper": {"at": 0.35, "dur": 6.5, "text": "Gowtham, payer ko aapki zaroorat hai: reprocessing approval. Kya aap abhi join kar sakte ho?",
                 "en": "“Gowtham, the payer needs you: reprocessing approval. Can you join now?”"}}])
scene("decide", 7, headline="Approve, reject, or take over.", hl=2, clips=[
    {"src": 134.0, "dur": B(7), "zoom": [[0, 900, 150, 1020], [B(7), 1000, 180, 900]], "stamp": {"at": 1.2, "text": "APPROVED · by Gowtham R"}}])
scene("result", 6, headline="Claim updated. Note written.", hl=2, clips=[
    {"src": 176.4, "dur": B(3), "zoom": [[0, 1120, 120, 820], [B(3), 1180, 150, 720]], "spot": [1460, 222, 1780, 272],
     "pop": {"at": 0.15, "text": "REF88213 captured ✓", "anchor": [1612, 247]}},
    {"src": 177.2, "dur": B(3), "zoom": [[0, 1100, 520, 820], [B(3), 1130, 540, 780]],
     "pop": {"at": 0.15, "text": "AI call note ✓", "anchor": [1420, 640]}}])
scene("tech", 6)
scene("outro", 8)
TOTAL = B(cur[0])
by = {s["id"]: s for s in SC}

narr = []
for k, sc, off in [("v1", "hook", 0.05), ("v2", "stats", 0.12), ("m3", "meet", 0.1), ("v4", "speak", 0.1), ("v5", "call", 0.05),
                   ("m6", "prove", 0.12), ("m8", "decide", 0.9), ("m9", "result", 0.12), ("m10", "tech", 0.08), ("v9", "outro", 0.2)]:
    p = f"promo/vo/{k}.wav"
    narr.append({"at": round(by[sc]["start"] + off, 3), "dur": round(wdur(p), 3), "wav": p, "text": VO[k]})

m = by["money"]
real = [{"at": round(m["start"], 3), "src": [114.6, 116.9]},
        {"at": round(m["start"] + m["clips"][0]["dur"] - 0.02, 3), "src": [118.2, 121.1]}]
wavs = [{"at": round(by["whisper"]["start"] + 0.35, 3), "wav": WHISPER_WAV}]

events = sorted([(n["at"], n["at"] + n["dur"], "VO " + n["text"][:28]) for n in narr] +
                [(r["at"], r["at"] + r["src"][1] - r["src"][0], "CALL") for r in real] +
                [(w["at"], w["at"] + wdur(w["wav"]), "WHISPER") for w in wavs])
for a, b in zip(events, events[1:]):
    if a[1] > b[0] + 0.02:
        print(f"OVERLAP {a[2]} → {b[2]}: {a[1] - b[0]:.2f}s")

log = json.load(open("raw/run1/log.json"))
T0 = log["marks"]["overview"]
frames = sorted((float(a) - T0, b.replace("\\", "/")) for a, b in log["frames"])
CURSOR = {"path": [[0.0, 980, 640], [8.25, 147, 268, 0.95], [11.5, 416, 174, 0.8], [19.75, 380, 173, 0.5], [51.8, 1792, 341, 0.9],
                   [53.6, 1560, 1000, 1.0], [123.8, 157, 313, 0.9], [135.0, 1790, 354, 0.9], [137.9, 147, 268, 0.9], [139.5, 1560, 1000, 1.0],
                   [172.95, 147, 358, 0.9], [174.55, 419, 546, 0.75], [176.6, 1500, 760, 1.0]],
          "clicks": [8.25, 11.5, 19.75, 51.8, 123.8, 135.0, 137.9, 174.55]}
IMPACT = [["~23 min", "saved per call"], ["10×", "calls per specialist"], ["~₹0.5/min", "AI cost"]]
TL = {"total": TOTAL, "P": P, "impact": IMPACT, "scenes": SC, "narr": narr, "cursor": CURSOR, "frames": [[round(a, 3), "../" + b] for a, b in frames]}
open("promo/timeline.js", "w", encoding="utf-8").write("window.TL = " + json.dumps(TL) + ";")
json.dump({"total": TOTAL, "P": P, "phase": PHASE, "music": MUSIC, "scenes": SC, "narr": narr, "real": real, "wavs": wavs, "T0": T0},
          open("promo/timeline45.json", "w"), indent=1)
print(f"total {TOTAL:.2f}s")
for s in SC:
    print(f"{s['start']:6.2f} {s['dur']:5.2f}  {s['id']}")
for e in events:
    print(f"  {e[0]:6.2f}-{e[1]:6.2f}  {e[2]}")
