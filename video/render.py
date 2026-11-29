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
F_CH = ImageFont.truetype(r"C:\Windows\Fonts\segoeuib.ttf", 26)


def _cursor_sprite(scale):
    k = 4
    pad = 8
    pts = [(0, 0), (0, 24), (6, 18.5), (10.5, 28), (14.5, 26.2), (10.2, 17), (18, 17)]
    inner = [(1.8, 4.2), (1.8, 19.8), (6.6, 15.4), (11.2, 24.9), (13, 24.1), (8.4, 15.1), (14.6, 15.1)]
    sz = (int((22 + pad * 2) * scale * k), int((32 + pad * 2) * scale * k))
    im = Image.new("RGBA", sz, (0, 0, 0, 0))
    tf = lambda L, dx=0, dy=0: [((x + pad + dx) * scale * k, (y + pad + dy) * scale * k) for x, y in L]
    shadow = Image.new("RGBA", sz, (0, 0, 0, 0))
    ImageDraw.Draw(shadow).polygon(tf(pts, 1.4, 2.0), fill=(0, 0, 0, 130))
    im.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(2.5 * k * scale)))
    d = ImageDraw.Draw(im)
    d.polygon(tf(pts), fill=(18, 20, 28, 255))
    d.polygon(tf(inner), fill=(255, 255, 255, 255))
    return im.resize((sz[0] // k, sz[1] // k), Image.LANCZOS), pad * scale


CUR, CUR_PAD = _cursor_sprite(1.6)
CUR_PRESS, CUR_PAD_P = _cursor_sprite(1.6 * 0.84)
CUR_CFG = edl.get("cursor", {})
WAY = sorted(CUR_CFG.get("path", []))
CLICKS = CUR_CFG.get("clicks", [])


def cursor_pos(sec):
    """Rest at each waypoint; glide to the next one during its last `mv` seconds, on a slight arc."""
    if not WAY:
        return None
    if sec <= WAY[0][0]:
        return WAY[0][1], WAY[0][2]
    for a, b in zip(WAY, WAY[1:]):
        if a[0] <= sec <= b[0]:
            mv = min(b[3] if len(b) > 3 else 0.85, b[0] - a[0])
            st = b[0] - mv
            if sec <= st:
                return a[1], a[2]
            e = (sec - st) / mv
            e = e * e * (3 - 2 * e)
            dx, dy = b[1] - a[1], b[2] - a[2]
            arc = math.sin(math.pi * e) * 0.07
            return a[1] + dx * e - dy * arc, a[2] + dy * e + dx * arc
    return WAY[-1][1], WAY[-1][2]


def draw_cursor(im, sec):
    pos = cursor_pos(sec)
    if not pos:
        return im
    im = im.convert("RGBA")  # a copy: cached source frames stay clean
    x, y = pos
    pressed = False
    for c in CLICKS:
        dt = sec - c
        if 0 <= dt < 0.55:
            r = 8 + 40 * (1 - (1 - dt / 0.55) ** 2)
            al = int(220 * (1 - dt / 0.55))
            ring = Image.new("RGBA", (120, 120), (0, 0, 0, 0))
            rd = ImageDraw.Draw(ring)
            rd.ellipse((60 - r, 60 - r, 60 + r, 60 + r), outline=(160, 150, 255, al), width=4)
            rd.ellipse((60 - r * 0.45, 60 - r * 0.45, 60 + r * 0.45, 60 + r * 0.45), fill=(160, 150, 255, al // 3))
            im.alpha_composite(ring, (int(x - 60), int(y - 60)))
        if 0 <= dt < 0.16:
            pressed = True
    spr, pad = (CUR_PRESS, CUR_PAD_P) if pressed else (CUR, CUR_PAD)
    im.alpha_composite(spr, (int(x - pad), int(y - pad)))
    return im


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
    f = draw_cursor(src_frame(sec), sec).convert("RGB").crop(tuple(int(v) for v in zoom_rect(seg, lt))).resize((FW, FH), Image.LANCZOS)
    out = STAGE.copy()
    out.paste(f, (FX, FY), mask)
    out = out.convert("RGBA")
    out.alpha_composite(glow)
    if seg.get("chip"):
        chip(out, seg["chip"])
    if seg.get("speed", 1.0) > 1.05:
        chip(out, f"{seg['speed']:.0f}× speed")
    return out


def _scaled(im, sc, alpha):
    w_, h_ = int(W * sc), int(H * sc)
    z = im.resize((w_, h_), Image.BILINEAR)
    if sc >= 1:
        z = z.crop(((w_ - W) // 2, (h_ - H) // 2, (w_ - W) // 2 + W, (h_ - H) // 2 + H))
    else:
        base = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        base.paste(z, ((W - w_) // 2, (H - h_) // 2))
        z = base
    if alpha < 1:
        z.putalpha(z.getchannel("A").point(lambda v: int(v * alpha)))
    return z


CHAPTERS = edl.get("chapters", [])


def draw_chapter(im, t):
    for c in CHAPTERS:
        lt = t - c["at"]
        if 0 <= lt < 3.4:
            a = max(0.0, min(1.0, lt / 0.4, (3.4 - lt) / 0.45))
            slide = (1 - ease(min(1, lt / 0.5))) * -70
            layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
            d = ImageDraw.Draw(layer)
            num, txt = c["num"], c["title"]
            nw, tw = F_CH.getlength(num), F_CH.getlength(txt)
            x0, y0 = FX + 26 + slide, FY + 22
            d.rounded_rectangle((x0, y0, x0 + nw + tw + 74, y0 + 58), 29, fill=(12, 15, 28, int(240 * a)), outline=(139, 128, 255, int(170 * a)), width=2)
            d.rounded_rectangle((x0 + 8, y0 + 8, x0 + 32 + nw, y0 + 50), 21, fill=(130, 117, 255, int(255 * a)))
            d.text((x0 + 20, y0 + 11), num, font=F_CH, fill=(255, 255, 255, int(255 * a)))
            d.text((x0 + nw + 50, y0 + 11), txt, font=F_CH, fill=(238, 241, 250, int(255 * a)))
            im.alpha_composite(layer)
    return im


def frame_at(t):
    for i, s in enumerate(segs):
        if s["start"] <= t < s["start"] + s["dur"] or i == len(segs) - 1:
            lt = t - s["start"]
            im = render_seg(s, lt)
            if s.get("trans") == "zoom" and i > 0 and lt < 0.7:
                p = segs[i - 1]
                prev = render_seg(p, p["dur"] - 1e-3)
                e = ease(lt / 0.7)
                out = Image.new("RGBA", (W, H), (7, 10, 18, 255))
                out.alpha_composite(_scaled(prev, 1 + 0.18 * e, 1 - e))
                out.alpha_composite(_scaled(im, 0.86 + 0.14 * e, e))
                return draw_chapter(out, t)
            xf = s.get("xfade", 0.45)

            if i > 0 and lt < xf:
                p = segs[i - 1]
                prev = render_seg(p, p["dur"] - 1e-3)
                im = Image.blend(prev, im, ease(lt / xf))
            if i == 0 and lt < 0.6:
                im = Image.blend(Image.new("RGBA", (W, H), (0, 0, 0, 255)), im, ease(lt / 0.6))
            if i == len(segs) - 1 and s["dur"] - lt < 0.8:
                im = Image.blend(Image.new("RGBA", (W, H), (0, 0, 0, 255)), im, ease((s["dur"] - lt) / 0.8))
            return draw_chapter(im, t)


import os
if os.environ.get("STILLS"):
    for tt in [float(x) for x in os.environ["STILLS"].split(",")]:
        im = frame_at(tt); draw_caption(im, tt); im.convert("RGB").save(f"raw/still_{tt:05.1f}.jpg", quality=90)
    raise SystemExit("stills done")

# ---------- audio ----------
def smooth(x, k):
    """Fast moving average (same length), instead of np.convolve which is O(n*k)."""
    c = np.cumsum(np.concatenate([np.zeros(1, np.float64), np.pad(x.astype(np.float64), (k // 2, k - k // 2 - 1), mode="edge")]))
    return ((c[k:] - c[:-k]) / k).astype(np.float32)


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
duck = smooth(duck, k)
sfx = np.zeros(n_out, np.float32)
for fx in edl.get("sfx", []):
    w = wave.open(fx["wav"])
    x = callaudio._to48(w.readframes(w.getnframes()), w.getframerate()) * fx.get("gain", 1.0)
    i = int(fx["at"] * SR)
    sfx[i : i + len(x)] += x[: max(0, n_out - i)]
mono = voice * 1.0 + call * duck * 0.9 + sfx
rng = np.random.default_rng(3)


def out_time(src_t):
    for s in segs:
        if s["kind"] == "rec" and s["src"][0] <= src_t < s["src"][1]:
            return s["start"] + (src_t - s["src"][0]) / s.get("speed", 1.0)
    return None


def click_snd():
    n = int(0.05 * SR)
    t_ = np.arange(n) / SR
    x = (np.sin(2 * np.pi * 2300 * t_) * 0.6 + rng.normal(0, 0.5, n)) * np.exp(-t_ * 140)
    x2 = np.sin(2 * np.pi * 900 * t_) * np.exp(-t_ * 60) * 0.5
    return ((x + x2) * 0.3).astype(np.float32)


def whoosh(d=0.75):
    n = int(d * SR)
    noise = rng.normal(0, 1, n + 4096).astype(np.float32)
    out = np.zeros(n + 4096, np.float32)
    hop = 512
    for j in range(0, n, hop):
        e = j / n
        fc = 350 + 3000 * math.sin(math.pi * e)
        seg_ = noise[j : j + hop * 2] * np.hanning(hop * 2)
        sp = np.fft.rfft(seg_)
        fq = np.fft.rfftfreq(len(seg_), 1 / SR)
        sp *= np.exp(-(((fq - fc) / (fc * 0.7)) ** 2))
        out[j : j + hop * 2] += np.fft.irfft(sp, len(seg_)).astype(np.float32)
    out = out[:n] * np.sin(np.pi * np.arange(n) / n) ** 1.5
    out /= np.max(np.abs(out)) or 1
    return (out * 0.24).astype(np.float32)


fxl = np.zeros(n_out, np.float32)
for c in CLICKS:
    ot = out_time(c)
    if ot is not None:
        x = click_snd()
        i = int(ot * SR)
        fxl[i : i + len(x)] += x[: max(0, n_out - i)]
for s in segs:
    if s.get("trans") == "zoom" or s.get("whoosh"):
        x = whoosh()
        i = max(0, int((s["start"] - 0.38) * SR))
        fxl[i : i + len(x)] += x[: max(0, n_out - i)]

# music: Lyria bed, looped with a crossfade, ducked under every voice
mw = wave.open(edl["music"])
mus = np.frombuffer(mw.readframes(mw.getnframes()), "<i2").astype(np.float32).reshape(-1, mw.getnchannels()) / 32768
if mw.getframerate() != SR:
    idx = np.arange(int(len(mus) * SR / mw.getframerate())) * mw.getframerate() / SR
    mus = np.stack([np.interp(idx, np.arange(len(mus)), mus[:, ch]) for ch in range(mus.shape[1])], 1).astype(np.float32)
if mus.shape[1] == 1:
    mus = np.repeat(mus, 2, 1)
mus = mus / ((np.sqrt(np.mean(mus**2)) or 1) * 10)  # about -20 dBFS RMS
xf_ = int(3.0 * SR)
bed = mus.copy()
while len(bed) < n_out:
    fade = np.linspace(0, 1, xf_)[:, None]
    bed = np.concatenate([bed[:-xf_], bed[-xf_:] * (1 - fade) + mus[:xf_] * fade, mus[xf_:]])
bed = bed[:n_out]
speech = np.zeros(n_out, np.float32)
for at, d, p in narr:
    speech[int(max(0, at - 0.2) * SR) : int((at + d + 0.25) * SR)] = 1
for dl in edl.get("dialog", []):
    if dl["who"]:
        speech[int(max(0, dl["at"] - 0.2) * SR) : int((dl["at"] + dl["dur"] + 0.25) * SR)] = 1
mg = np.where(speech > 0, edl.get("music_under", 0.2), edl.get("music_free", 0.6)).astype(np.float32)
k2 = int(0.35 * SR)
mg = smooth(mg, k2)
fi_, fo_ = int(1.2 * SR), int(2.8 * SR)
end_ = int(TOTAL * SR)
mg[:fi_] *= np.linspace(0, 1, fi_)
mg[end_ - fo_ : end_] *= np.linspace(1, 0, fo_)
mg[end_:] = 0
st = bed * mg[:, None] + (mono + fxl)[:, None]
peak = np.max(np.abs(st)) or 1
st = st / max(1.0, peak / 0.97)
with wave.open("build_audio.wav", "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((st * 32767).astype("<i2").tobytes())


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
