"""30 s promo timeline. Scene boundaries sit on the music's beat grid (period P), and the music is offset so its beats land there.
Writes promo/timeline.js (visuals) and promo/timeline.json (audio)."""
import json, wave

import numpy as np

SR = 48000
MUSIC = "music/promo128.wav"
VO = json.load(open("promo/vo.json"))["lines"]


def wdur(p):
    w = wave.open(p)
    return w.getnframes() / w.getframerate()


# --- beat grid of the music: period by autocorrelation, phase by best fit
w = wave.open(MUSIC)
x = np.frombuffer(w.readframes(w.getnframes()), "<i2").reshape(-1, 2).mean(1) / 32768
hop = 240
env = np.sqrt(np.convolve(x**2, np.ones(hop) / hop, "same")[::hop])
on = np.maximum(0, np.diff(env))
fps = SR / hop
ac = np.correlate(on[:6000], on[:6000], "full")[5999:]
lags = np.arange(len(ac)) / fps
m = (lags > 0.4) & (lags < 0.55)
P = float(lags[np.argmax(np.where(m, ac, 0))])
# refine P around the peak and find the phase with the strongest onsets
best = (0, 0, P)
for p in np.linspace(P - 0.004, P + 0.004, 17):
    for ph in np.arange(0, p, 1 / fps):
        idx = ((ph + np.arange(0, 60 / p) * p) * fps).astype(int)
        idx = idx[idx < len(on)]
        sc = on[idx].sum()
        if sc > best[0]:
            best = (sc, ph, p)
_, PHASE, P = best
print(f"beat period {P:.4f}s ({60 / P:.1f} BPM), phase {PHASE:.3f}s")

B = lambda n: round(n * P, 4)  # beat n → seconds in the promo
SC = []


def scene(id_, b0, b1, **kw):
    SC.append({"id": id_, "start": B(b0), "dur": round(B(b1) - B(b0), 4), "beats": [b0, b1], **kw})


ORB = [1056, 755]
scene("hook", 0, 9)
scene("stats", 9, 17)
scene("meet", 17, 22)
scene("speak", 22, 31, headline="Speak in your language.", sub="Hinglish · Tanglish · Kanglish", clips=[
    {"src": 12.0, "dur": B(5), "zoom": [[0, 120, 40, 1100], [B(5), 160, 60, 1000]], "spot": [330, 145, 700, 203]},
    {"src": 48.4, "dur": B(4), "zoom": [[0, 300, 60, 1500], [B(4), 360, 90, 1350]], "spot": [326, 200, 1890, 378],
     "pop": {"at": 0.35, "text": "Hinglish understood ✓", "anchor": [1120, 234]}}])
scene("call", 31, 39, headline="Remi calls the payer. Live.", live=True, clips=[
    {"src": 66.2, "dur": B(8), "zoom": [[0, 381, 321, 1350], [B(8), 520, 400, 1080]],
     "bubble": [{"at": 0.0, "dur": 1.6, "who": "Aetna rep", "text": "Aetna provider services, how can I help?"},
                {"at": 1.9, "dur": 1.8, "who": "Remi", "text": "Hi, this is Remi, calling about a claim."}]}])
scene("prove", 39, 45, headline="Proves the claim. Gets the reference.", clips=[
    {"src": 97.2, "dur": B(3), "zoom": [[0, 381, 321, 1350]],
     "toasts": [{"at": 0.0, "t": "✓  Claim record · filed Sep 2"}, {"at": 0.25, "t": "✓  Aetna playbook · timely filing"}]},
    {"src": 176.4, "dur": B(3), "zoom": [[0, 1120, 120, 820], [B(3), 1180, 150, 720]], "spot": [1460, 222, 1780, 272],
     "pop": {"at": 0.2, "text": "REF88213 captured ✓", "anchor": [1612, 247]}}])
scene("money", 45, 51, headline="Money on the line? You decide.", warn=True, clips=[
    {"src": 121.6, "dur": B(2), "zoom": [[0, 381, 321, 1350]]},
    {"src": 134.0, "dur": B(4), "zoom": [[0, 900, 150, 1020], [B(4), 1000, 180, 900]], "stamp": {"at": 1.2, "text": "APPROVED · by Gowtham R"}}])
scene("tech", 51, 57)
scene("outro", 57, 65)
TOTAL = B(65)

narr = []
for k, sc, off in [("v1", "hook", 0.15), ("v2", "stats", 0.12), ("v3", "meet", 0.12), ("v4", "speak", 0.1), ("v5", "call", 0.12),
                   ("v6", "prove", 0.17), ("v7", "money", 0.12), ("v8", "tech", 0.1), ("v9", "outro", 0.22)]:
    s = next(z for z in SC if z["id"] == sc)
    p = f"promo/vo/{k}.wav"
    narr.append({"at": round(s["start"] + off, 3), "dur": round(wdur(p), 3), "wav": p, "text": VO[k]})
for a, b in zip(narr, narr[1:]):
    if a["at"] + a["dur"] > b["at"] - 0.05:
        print(f"WARNING overlap {a['text'][:30]} → {b['text'][:20]}  by {a['at'] + a['dur'] - b['at']:.2f}s")

log = json.load(open("raw/run1/log.json"))
T0 = log["marks"]["overview"]
frames = sorted((float(a) - T0, b.replace("\\", "/")) for a, b in log["frames"])
CURSOR = {"path": [[0.0, 980, 640], [8.25, 147, 268, 0.95], [11.5, 416, 174, 0.8], [19.75, 380, 173, 0.5], [51.8, 1792, 341, 0.9],
                   [53.6, 1560, 1000, 1.0], [123.8, 157, 313, 0.9], [135.0, 1790, 354, 0.9], [137.9, 147, 268, 0.9], [139.5, 1560, 1000, 1.0],
                   [172.95, 147, 358, 0.9], [174.55, 419, 546, 0.75], [176.6, 1500, 760, 1.0]],
          "clicks": [8.25, 11.5, 19.75, 51.8, 123.8, 135.0, 137.9, 174.55]}

TL = {"total": TOTAL, "P": P, "scenes": SC, "narr": narr, "cursor": CURSOR, "frames": [[round(a, 3), "../" + b] for a, b in frames]}
open("promo/timeline.js", "w", encoding="utf-8").write("window.TL = " + json.dumps(TL) + ";")
json.dump({"total": TOTAL, "P": P, "phase": PHASE, "music": MUSIC, "scenes": SC, "narr": narr}, open("promo/timeline.json", "w"), indent=1)
print(f"total {TOTAL:.2f}s")
for s in SC:
    print(f"{s['start']:6.2f} {s['dur']:5.2f}  {s['id']}")
for n in narr:
    print(f"  vo {n['at']:6.2f}-{n['at'] + n['dur']:6.2f}  {n['text']}")
