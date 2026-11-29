"""The edit: which parts of the recording play, at what speed, with which zoom, narration and captions.
Source times are seconds from the recording's start (mark "overview")."""
import json, wave

RUN = "raw/run1"
FULL = [0, 0, 0, 1920]


def dur(p):
    w = wave.open(p)
    return w.getnframes() / w.getframerate()


S = []  # segments


def rec(name, a, b, speed=1.0, zoom=None, **kw):
    S.append({"name": name, "kind": "rec", "src": [a, b], "speed": speed, "zoom": zoom or [FULL], **kw})


def hold(name, at, d, zoom=None, **kw):
    S.append({"name": name, "kind": "hold", "at": at, "dur": d, "zoom": zoom or [FULL], **kw})


def card(name, img, d, **kw):
    S.append({"name": name, "kind": "card", "img": img, "dur": d, **kw})


CALLCHIP = "Real call audio · AI payer plays the Aetna rep"

card("intro", "assets/intro.png", 8.3)
rec("overview", 0.4, 11.4, trans="zoom", zoom=[[0, 0, 0, 1920], [5.6, 0, 0, 1920], [7.4, 0, 120, 1350], [8.2, 0, 120, 1350], [9.6, 0, 10, 1200]])
rec("command", 11.4, 20.0, zoom=[[0, 0, 10, 1200]], chip="Specialist speaks a command")
rec("understand", 20.0, 48.0, speed=9.0, zoom=[[0, 0, 10, 1200]])
rec("result", 48.0, 53.0, zoom=[[0, 0, 10, 1200], [2.3, 0, 10, 1200], [3.5, 720, 10, 1200], [4.2, 720, 10, 1200], [5.0, 400, 0, 1500]])
rec("prep", 53.0, 64.5, speed=1.3, zoom=[[0, 400, 0, 1500], [2.0, 0, 0, 1920], [8.8, 380, 300, 1350]])
hold("dial", 64.5, 0.5, zoom=[[0, 380, 300, 1350]])
rec("greet", 64.5, 75.0, zoom=[[0, 380, 300, 1350]], chip=CALLCHIP)
rec("verify", 75.0, 109.9, speed=8.0, whoosh=True, zoom=[[0, 380, 300, 1350], [4.3, 0, 0, 1920]])
rec("ask", 109.9, 121.3, zoom=[[0, 0, 0, 1920], [2.5, 380, 300, 1350]], chip=CALLCHIP)
rec("handoff", 121.3, 131.0, zoom=[[0, 380, 300, 1350], [1.6, 0, 0, 1920], [4.2, 0, 0, 1920], [6.0, 280, 200, 1250]])
hold("whisper", 131.0, 7.2, zoom=[[0, 280, 200, 1250]], chip="Whisper voice · Hinglish")
rec("approve", 133.4, 139.7, zoom=[[0, 280, 200, 1250], [0.9, 670, 120, 1250], [2.4, 670, 120, 1250], [3.6, 0, 0, 1920]])
rec("reference", 143.4, 154.2, zoom=[[0, 0, 0, 1920], [1.5, 380, 300, 1350]], chip=CALLCHIP)
rec("claims", 173.6, 182.6, trans="zoom", zoom=[[0, 0, 150, 1300], [1.6, 0, 150, 1300], [3.2, 900, 330, 1020], [9.0, 900, 330, 1020]])
card("outro", "assets/outro.png", 5.3, trans="zoom")

# output start of each segment
t, start = 0.0, {}
for s in S:
    start[s["name"]] = t
    t += s["dur"] if s["kind"] in ("card", "hold") else (s["src"][1] - s["src"][0]) / s["speed"]
TOTAL = t


def out(seg, src_t):
    s = next(x for x in S if x["name"] == seg)
    return start[seg] + (src_t - s["src"][0]) / s["speed"]


N = json.load(open("narration.json"))["lines"]
narr = [
    ("n1_intro", start["intro"] + 0.35),
    ("n2_overview", start["overview"] + 0.25),
    ("n3_command", start["understand"] - 0.4),
    ("n4_call", start["prep"] + 0.45),
    ("n5_handoff", start["handoff"] + 1.1),
    ("n6_approve", start["approve"] + 0.4),
    ("n7_claims", start["claims"] + 0.4),
    ("n9_outro", start["outro"] + 0.9),
]
narration = [{"at": round(a, 3), "wav": f"narr/{k}.wav", "text": N[k]} for k, a in narr]

# captions for the real voices (speech intervals measured from the call audio)
def line(seg, a, b, who, text):
    return {"at": round(out(seg, a), 3), "dur": round((b - a) / 1.0, 3), "who": who, "text": text}

cmd_at = out("command", 12.45)
dialog = [
    {"at": round(cmd_at, 3), "dur": 7.1, "who": "Specialist", "text": "Remi, Aetna ka timely filing denied claim hai, CLM 4471. Unko call karke status check karo."},
    line("greet", 64.8, 68.8, "Aetna rep", "Aetna provider services, this is Dana. How can I help you?"),
    line("greet", 70.3, 74.9, "Remi", "Hi, this is Remi calling on behalf of Sunrise Family Clinic about a claim."),
    {"at": round(start["verify"] + 0.3, 3), "dur": 4.2, "who": "", "text": "Remi gives the claim number and date of service, then proves the claim was filed on time."},
    line("ask", 110.5, 117.0, "Aetna rep", "Thank you for that proof. I can send this claim for reprocessing now. Do you approve reprocessing?"),
    line("ask", 118.2, 121.2, "Remi", "One moment please, let me bring in my billing specialist."),
    {"at": round(start["whisper"] + 0.25, 3), "dur": 6.7, "who": "Whisper", "text": "Gowtham, payer ko aapki zaroorat hai: reprocessing approval. Kya aap abhi join kar sakte ho?"},
    line("reference", 143.9, 147.6, "Aetna rep", "The reference number is REF88213."),
    line("reference", 149.1, 154.0, "Remi", "To confirm, that reference number is R E F 8 8 2 1 3. Thank you so much."),
]

sfx = [
    {"at": round(cmd_at, 3), "wav": "raw/command.wav", "gain": 0.95},
    {"at": round(start["whisper"] + 0.25, 3), "wav": f"{RUN}/speak/1795933419.402.wav", "gain": 0.95},
]

# check narration never overlaps featured real audio
for n in narration:
    a, b = n["at"], n["at"] + dur(n["wav"])
    for d in dialog:
        if d["who"] and d["at"] < b and a < d["at"] + d["dur"]:
            print(f"OVERLAP {n['wav']} {a:.1f}-{b:.1f} with {d['who']} {d['at']:.1f}")
    for i, x in enumerate(narration):
        pass

CURSOR = {
    "path": [
        [0.0, 980, 640], [8.25, 147, 268, 0.95], [11.5, 416, 174, 0.8], [19.75, 380, 173, 0.5],
        [51.8, 1792, 341, 0.9], [53.6, 1560, 1000, 1.0], [123.8, 157, 313, 0.9], [135.0, 1790, 354, 0.9],
        [137.9, 147, 268, 0.9], [139.5, 1560, 1000, 1.0], [172.95, 147, 358, 0.9], [174.55, 419, 546, 0.75], [176.6, 1500, 760, 1.0],
    ],
    "clicks": [8.25, 11.5, 19.75, 51.8, 123.8, 135.0, 137.9, 174.55],
}
CHAPTERS = [
    {"at": round(start["command"] + 0.3, 2), "num": "01", "title": "Voice command in Hinglish"},
    {"at": round(start["prep"] + 0.2, 2), "num": "02", "title": "Mode A · Remi calls the payer"},
    {"at": round(start["handoff"] + 0.2, 2), "num": "03", "title": "Mode B · The human decides"},
    {"at": round(start["claims"] + 0.5, 2), "num": "04", "title": "Claim updated with an AI note"},
]
json.dump({"run": RUN, "cursor": CURSOR, "chapters": CHAPTERS, "music": "music/bed1.wav", "music_free": 0.6, "music_under": 0.2, "segments": [{k: v for k, v in s.items() if k != "name"} for s in S], "narration": narration, "dialog": dialog, "sfx": sfx, "duck": 0.14}, open("edl.json", "w"), indent=1)
print(f"total {TOTAL:.1f}s")
for s in S:
    print(f"{start[s['name']]:6.1f}  {s['name']}")
for n in narration:
    print(f"  narr {n['at']:6.1f}-{n['at'] + dur(n['wav']):6.1f} {n['wav']}")
