"""Compose the demo video frame by frame: title cards, framed app footage with eased zooms,
caption band, narration + real call audio with ducking. Pipes raw frames into ffmpeg (H.264, 1080p30).
usage: python render.py edl.json out.mp4"""
import bisect, json, math, re, subprocess, sys, wave

import imageio_ffmpeg
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

import callaudio

FPS = 30
W, H = 1920, 1080
FX, FY, FW, FH = 144, 30, 1632, 918  # footage window on the stage
SR = callaudio.SR
FF = imageio_ffmpeg.get_ffmpeg_exe()

edl = json.load(open(sys.argv[1]))
OUT = sys.argv[2]
RUN = edl["run"]
log = json.load(open(f"{RUN}/log.json"))
T0 = log["marks"]["overview"]
frames = sorted((float(ts), p) for ts, p in log["frames"])
fts = [f[0] for f in frames]

F_REG = ImageFont.truetype(r"C:\Windows\Fonts\segoeui.ttf", 33)
F_BOLD = ImageFont.truetype(r"C:\Windows\Fonts\segoeuib.ttf", 33)
F_CHIP = ImageFont.truetype(r"C:\Windows\Fonts\segoeuib.ttf", 21)

# ---------- static layers ----------
BG = Image.open("assets/bg.png").convert("RGB")
mask = Image.new("L", (FW, FH), 0)
ImageDraw.Draw(mask).rounded_rectangle((0, 0, FW - 1, FH - 1), 18, fill=255)
shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
ImageDraw.Draw(shadow).rounded_rectangle((FX, FY + 14, FX + FW, FY + FH + 14), 22, fill=(0, 0, 0, 170))
shadow = shadow.filter(ImageFilter.GaussianBlur(26))
glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
ImageDraw.Draw(glow).rounded_rectangle((FX - 2, FY - 2, FX + FW + 1, FY + FH + 1), 20, outline=(150, 140, 255, 60), width=2)
STAGE = BG.convert("RGBA")
STAGE.alpha_composite(shadow)
STAGE = STAGE.convert("RGB")
cards = {}


def card(path):
    if path not in cards:
        cards[path] = Image.open(path).convert("RGB")
    return cards[path]


# ---------- timeline ----------
segs, t = [], 0.0
for s in edl["segments"]:
    if s["kind"] in ("card", "hold"):
        d = s["dur"]
    else:
        d = (s["src"][1] - s["src"][0]) / s.get("speed", 1.0)
    segs.append({**s, "start": t, "dur": d})
    t += d
TOTAL = t
print(f"total {TOTAL:.1f}s")

# ---------- captions ----------
caps = []  # (t0, t1, speaker|None, text)
narr = []
for n in edl["narration"]:
    w = wave.open(n["wav"])
    d = w.getnframes() / w.getframerate()
    narr.append((n["at"], d, n["wav"]))
    parts = [p.strip() for p in re.split(r"(?<=[.!?,;:])\s+", n["text"]) if p.strip()]
    # merge short fragments into ~60-90 char chunks
    chunks, cur = [], ""
    for p in parts:
        if cur and len(cur) + len(p) > 78:
            chunks.append(cur)
            cur = p
        else:
            cur = (cur + " " + p).strip()
    if cur:
        chunks.append(cur)
    total = sum(len(c) for c in chunks)
    a = n["at"]
    for c in chunks:
        b = a + d * len(c) / total
        caps.append((a, b, None, c))
        a = b
for c in edl.get("dialog", []):
    caps.append((c["at"], c["at"] + c["dur"], c["who"], c["text"]))


def caption_at(t):
    for a, b, who, text in caps:
        if a <= t < b:
            return who, text, min(1.0, (t - a) / 0.18, (b - t) / 0.18)
    return None


def wrap(text, font, maxw):
    words, lines, cur = text.split(), [], ""
    for w_ in words:
        test = (cur + " " + w_).strip()
        if font.getlength(test) > maxw and cur:
            lines.append(cur)
            cur = w_
        else:
            cur = test
    return lines + [cur] if cur else lines


def draw_caption(img, t):
    c = caption_at(t)
    if not c:
        return
    who, text, a = c
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    lines = wrap(text, F_REG, 1500 if not who else 1350)[:2]
    y0 = FY + FH + (H - FY - FH) // 2 - (len(lines) * 40) // 2 - 2
    alpha = int(255 * a)
    for i, ln in enumerate(lines):
        if who and i == 0:
            tag = who + "  "
            tw = F_BOLD.getlength(tag)
            lw = tw + F_REG.getlength(ln)
            x = (W - lw) / 2
            col = (139, 128, 255, alpha) if who == "Remi" else (77, 190, 255, alpha) if "rep" in who.lower() else (255, 196, 92, alpha)
            d.text((x, y0), tag, font=F_BOLD, fill=col)
            d.text((x + tw, y0), ln, font=F_REG, fill=(238, 241, 250, alpha))
        else:
            lw = F_REG.getlength(ln)
            d.text(((W - lw) / 2, y0 + i * 40), ln, font=F_REG, fill=(238, 241, 250, alpha))
    img.alpha_composite(layer)


# ---------- footage ----------
_cache = {}


def src_frame(sec):
    i = max(0, bisect.bisect_right(fts, T0 + sec) - 1)
    p = frames[i][1]
    if p not in _cache:
        if len(_cache) > 6:
            _cache.clear()
        im = Image.open(p).convert("RGB")
        if im.size != (1920, 1080):
            im = im.resize((1920, 1080), Image.LANCZOS)
        _cache[p] = im
    return _cache[p]


def ease(x):
    x = max(0.0, min(1.0, x))
    return x * x * (3 - 2 * x)


def zoom_rect(seg, lt):
    ks = seg.get("zoom") or [[0, 0, 0, 1920]]
    if lt <= ks[0][0]:
        k = ks[0]
    elif lt >= ks[-1][0]:
        k = ks[-1]
    else:
        for a, b in zip(ks, ks[1:]):
            if a[0] <= lt <= b[0]:
                e = ease((lt - a[0]) / max(1e-6, b[0] - a[0]))
                k = [0] + [a[i] + (b[i] - a[i]) * e for i in (1, 2, 3)]
                break
    x, y, w = k[1], k[2], k[3]
    h = w * 9 / 16
    x = max(0, min(1920 - w, x))
    y = max(0, min(1080 - h, y))
    return (x, y, x + w, y + h)


def chip(img, text):
    d = ImageDraw.Draw(img)
    tw = F_CHIP.getlength(text)
    x1, y1 = FX + FW - tw - 64, FY + 18
    d.rounded_rectangle((x1, y1, x1 + tw + 44, y1 + 40), 20, fill=(16, 20, 34, 235), outline=(139, 128, 255, 140))
    d.ellipse((x1 + 15, y1 + 15, x1 + 25, y1 + 25), fill=(57, 214, 160))
    d.text((x1 + 32, y1 + 6), text, font=F_CHIP, fill=(238, 241, 250))


def render_seg(seg, lt):
    if seg["kind"] == "card":
        im = card(seg["img"])
        # gentle push-in
        s = 1.0 + 0.025 * (lt / max(seg["dur"], 1e-6))
        w_, h_ = int(W * s), int(H * s)
        im = im.resize((w_, h_), Image.BICUBIC).crop(((w_ - W) // 2, (h_ - H) // 2, (w_ - W) // 2 + W, (h_ - H) // 2 + H))
        return im.convert("RGBA")
    sec = seg["at"] if seg["kind"] == "hold" else seg["src"][0] + lt * seg.get("speed", 1.0)
    f = src_frame(sec).crop(tuple(int(v) for v in zoom_rect(seg, lt))).resize((FW, FH), Image.LANCZOS)
    out = STAGE.copy()
    out.paste(f, (FX, FY), mask)
    out = out.convert("RGBA")
    out.alpha_composite(glow)
    if seg.get("chip"):
        chip(out, seg["chip"])
    if seg.get("speed", 1.0) > 1.05:
        chip(out, f"{seg['speed']:.0f}× speed")
    return out


def frame_at(t):
    for i, s in enumerate(segs):
        if s["start"] <= t < s["start"] + s["dur"] or i == len(segs) - 1:
            lt = t - s["start"]
            im = render_seg(s, lt)
            xf = s.get("xfade", 0.45)
            if i > 0 and lt < xf:
                p = segs[i - 1]
                prev = render_seg(p, p["dur"] - 1e-3)
                im = Image.blend(prev, im, ease(lt / xf))
            if i == 0 and lt < 0.6:
                im = Image.blend(Image.new("RGBA", (W, H), (0, 0, 0, 255)), im, ease(lt / 0.6))
            if i == len(segs) - 1 and s["dur"] - lt < 0.8:
                im = Image.blend(Image.new("RGBA", (W, H), (0, 0, 0, 255)), im, ease((s["dur"] - lt) / 0.8))
            return im


import os
if os.environ.get("STILLS"):
    for tt in [float(x) for x in os.environ["STILLS"].split(",")]:
        im = frame_at(tt); draw_caption(im, tt); im.convert("RGB").save(f"raw/still_{tt:05.1f}.jpg", quality=90)
    raise SystemExit("stills done")

# ---------- audio ----------
n_out = int(TOTAL * SR) + SR
call = np.zeros(n_out, np.float32)
src_end = max(s["src"][1] for s in segs if s["kind"] == "rec")
track = callaudio.build(RUN, T0, T0 + src_end + 2, speak=False)
for s in segs:
    if s["kind"] != "rec" or abs(s.get("speed", 1.0) - 1) > 0.01:
        continue
    g = s.get("callgain", 1.0)
    a, b = int(s["src"][0] * SR), int(s["src"][1] * SR)
    o = int(s["start"] * SR)
    seg_a = track[a:b] * g
    # short fades at cuts
    f = min(len(seg_a), int(0.08 * SR))
    if f:
        seg_a[:f] *= np.linspace(0, 1, f)
        seg_a[-f:] *= np.linspace(1, 0, f)
    call[o : o + len(seg_a)] += seg_a[: max(0, n_out - o)]

voice = np.zeros(n_out, np.float32)
duck = np.ones(n_out, np.float32)
for at, d, p in narr:
    w = wave.open(p)
    x = callaudio._to48(w.readframes(w.getnframes()), w.getframerate()) * 1.0
    i = int(at * SR)
    voice[i : i + len(x)] += x[: max(0, n_out - i)]
    a, b = max(0, int((at - 0.25) * SR)), min(n_out, int((at + d + 0.3) * SR))
    duck[a:b] = np.minimum(duck[a:b], edl.get("duck", 0.16))
# smooth the ducking envelope
k = int(0.2 * SR)
duck = np.convolve(duck, np.ones(k) / k, mode="same").astype(np.float32)
sfx = np.zeros(n_out, np.float32)
for fx in edl.get("sfx", []):
    w = wave.open(fx["wav"])
    x = callaudio._to48(w.readframes(w.getnframes()), w.getframerate()) * fx.get("gain", 1.0)
    i = int(fx["at"] * SR)
    sfx[i : i + len(x)] += x[: max(0, n_out - i)]
mix = voice * 1.0 + call * duck * 0.9 + sfx
peak = np.max(np.abs(mix)) or 1
mix = mix / max(1.0, peak / 0.97)
with wave.open("build_audio.wav", "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype("<i2").tobytes())

# ---------- video ----------
cmd = [FF, "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
       "-i", "build_audio.wav",
       "-af", "loudnorm=I=-16:TP=-1.5:LRA=11",
       "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
       "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-shortest", OUT]
ff = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.DEVNULL)
nf = int(TOTAL * FPS)
only = edl.get("preview_every")
for fi in range(nf):
    t = fi / FPS
    im = frame_at(t)
    draw_caption(im, t)
    ff.stdin.write(im.convert("RGB").tobytes())
    if fi % 150 == 0:
        print(f"{t:6.1f}s / {TOTAL:.1f}s", flush=True)
ff.stdin.close()
ff.wait()
print("wrote", OUT)
