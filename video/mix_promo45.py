"""Promo audio: beat-aligned Lyria track with a filtered build into the drop, voiceover with ducking, hits, riser, whooshes, click, stamp.
usage: python mix_promo.py silent.mp4 out.mp4"""
import json, math, subprocess, sys, wave

import imageio_ffmpeg
import numpy as np

SR = 48000
FF = imageio_ffmpeg.get_ffmpeg_exe()
TL = json.load(open("promo/timeline45.json"))
import callaudio
TOTAL, P, PHASE = TL["total"], TL["P"], TL["phase"]
SC = {s["id"]: s for s in TL["scenes"]}
N = int((TOTAL + 0.6) * SR)
rng = np.random.default_rng(5)
DROP = SC["meet"]["start"]


def mono(p):
    w = wave.open(p)
    x = np.frombuffer(w.readframes(w.getnframes()), "<i2").astype(np.float32).reshape(-1, w.getnchannels()) / 32768
    return x, w.getframerate()


def put(buf, x, at, g=1.0):
    i = int(at * SR)
    if i >= len(buf) or i < 0:
        return
    j = min(len(buf), i + len(x))
    buf[i:j] += x[: j - i] * g


def smooth(x, k):
    c = np.cumsum(np.concatenate([[0.0], np.pad(x.astype(np.float64), (k // 2, k - k // 2 - 1), mode="edge")]))
    return ((c[k:] - c[:-k]) / k).astype(np.float32)


# ---- music, offset so its beats land on the promo's beat grid
m, r = mono(TL["music"])
assert r == SR
m = m[int(PHASE * SR):]
# loop on a whole number of beats (stays on the grid), 1-beat crossfade
if len(m) < N:
    L = int(int((len(m) / SR - 1.0) / P) * P * SR)
    xf = int(P * SR)
    out = m[:L].copy()
    while len(out) < N:
        nxt = m[:L].copy()
        f = np.linspace(0, 1, xf)[:, None]
        out[-xf:] = out[-xf:] * (1 - f) + nxt[:xf] * f
        out = np.concatenate([out, nxt[xf:]])
    m = out
m = m[:N]
m = m / ((np.sqrt(np.mean(m**2)) or 1) * 8)  # ≈ -18 dBFS
# build: time-varying low-pass before the drop (block FFT with overlap-add)
blk, hop = 4096, 1024
win = np.hanning(blk).astype(np.float32)
d_end = int(DROP * SR)
pre = np.zeros((d_end + blk, 2), np.float32)
norm = np.zeros(d_end + blk, np.float32)
fq = np.fft.rfftfreq(blk, 1 / SR)
for s in range(0, d_end, hop):
    e = s / d_end
    fc = 220 * (6000 / 220) ** (e**1.6)
    resp = 1 / np.sqrt(1 + (fq / fc) ** 8)
    for ch in range(2):
        seg = m[s:s + blk, ch]
        if len(seg) < blk:
            seg = np.pad(seg, (0, blk - len(seg)))
        pre[s:s + blk, ch] += np.fft.irfft(np.fft.rfft(seg * win) * resp, blk).astype(np.float32) * win
    norm[s:s + blk] += win**2
pre = pre[:d_end] / np.maximum(norm[:d_end, None], 1e-3)
gain_pre = np.linspace(0.55, 0.95, d_end)[:, None]
m[:d_end] = pre * gain_pre

# ---- voiceover + ducking
vo = np.zeros(N, np.float32)
mask = np.zeros(N, np.float32)
for n in TL["narr"]:
    x, rr = mono(n["wav"])
    put(vo, x[:, 0], n["at"], 1.0)
    mask[int((n["at"] - 0.08) * SR): int((n["at"] + n["dur"] + 0.12) * SR)] = 1
duck = 1 - 0.55 * smooth(mask, int(0.12 * SR))
mg = duck.copy()
mg[: int(0.25 * SR)] *= np.linspace(0, 1, int(0.25 * SR))
end = int(TOTAL * SR)
mg[end - int(1.4 * SR): end] *= np.linspace(1, 0, int(1.4 * SR)) ** 1.5
mg[end:] = 0

# ---- real call audio (rep + Remi) and the whisper voice, at full level, music ducked under them
real = np.zeros(N, np.float32)
track = callaudio.build("raw/run1", TL["T0"], TL["T0"] + 200, speak=False)
for r_ in TL["real"]:
    a_, b_ = int(r_["src"][0] * SR), int(r_["src"][1] * SR)
    seg = track[a_:b_].copy(); f_ = int(0.06 * SR); seg[:f_] *= np.linspace(0, 1, f_); seg[-f_:] *= np.linspace(1, 0, f_)
    put(real, seg * 1.1, r_["at"])
    mask[int(r_["at"] * SR): int((r_["at"] + r_["src"][1] - r_["src"][0]) * SR)] = 1
for w_ in TL["wavs"]:
    x_, rr_ = mono(w_["wav"]); x_ = callaudio._to48((x_[:, 0] * 32767).astype("<i2").tobytes(), rr_)
    put(real, x_ * 1.05, w_["at"])
    mask[int(w_["at"] * SR): int((w_["at"] + len(x_) / SR) * SR)] = 1
duck = 1 - 0.6 * smooth(mask, int(0.12 * SR))
mg = duck.copy()
mg[: int(0.25 * SR)] *= np.linspace(0, 1, int(0.25 * SR))
mg[end - int(1.4 * SR): end] *= np.linspace(1, 0, int(1.4 * SR)) ** 1.5
mg[end:] = 0

# ---- effects
fx = np.zeros(N, np.float32)


def boom(dur=1.4, f0=46, g=0.55):
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * (f0 + 40 * np.exp(-t * 10)) * t) * np.exp(-t * 2.6) + rng.normal(0, 1, n) * np.exp(-t * 30) * 0.3
    return (x / np.max(np.abs(x)) * g).astype(np.float32)


def hit(g=0.32):
    n = int(0.5 * SR); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * (70 + 60 * np.exp(-t * 25)) * t) * np.exp(-t * 9) + rng.normal(0, 1, n) * np.exp(-t * 45) * 0.5
    return (x / np.max(np.abs(x)) * g).astype(np.float32)


def sweep(dur, f_from, f_to, g, shape=1.6):
    n = int(dur * SR); noise = rng.normal(0, 1, n + 2048).astype(np.float32); out = np.zeros(n + 2048, np.float32); h = 512
    for j in range(0, n, h):
        e = j / n
        fc = f_from * (f_to / f_from) ** e
        seg = noise[j:j + 2 * h] * np.hanning(2 * h)
        sp = np.fft.rfft(seg); f = np.fft.rfftfreq(len(seg), 1 / SR)
        sp *= np.exp(-(((f - fc) / (fc * 0.5)) ** 2))
        out[j:j + 2 * h] += np.fft.irfft(sp, len(seg)).astype(np.float32)
    out = out[:n]
    env = np.linspace(0, 1, n) ** shape
    out = out * env / (np.max(np.abs(out * env)) or 1)
    return (out * g).astype(np.float32)


def whoosh(d=0.45, g=0.2):
    n = int(d * SR); x = sweep(d, 500, 3500, 1.0, 1.0)
    x *= np.sin(np.pi * np.arange(n) / n)
    return (x / (np.max(np.abs(x)) or 1) * g).astype(np.float32)


def click():
    n = int(0.045 * SR); t = np.arange(n) / SR
    return (((np.sin(2 * np.pi * 2600 * t) * 0.5 + rng.normal(0, 0.35, n)) * np.exp(-t * 160)) * 0.4).astype(np.float32)


put(fx, sweep(2.3, 300, 7000, 0.3, 2.2), DROP - 2.3)  # riser into the drop
put(fx, boom(1.8, 42, 0.7), DROP)                          # the drop
put(fx, hit(0.38), 2 * P)                                   # HOURS slam
put(fx, hit(0.3), SC["stats"]["start"] + 0.05)             # 24
put(fx, hit(0.3), SC["stats"]["start"] + 1.28)             # $12
put(fx, hit(0.36), SC["stats"]["start"] + 2.4)             # EVERY SINGLE CALL
for k in ("speak", "call", "prove", "money", "whisper", "decide", "result", "tech"):
    put(fx, whoosh(), SC[k]["start"] - 0.2)
dec = SC["decide"]
put(fx, click(), dec["start"] + (135.0 - dec["clips"][0]["src"]))
put(fx, hit(0.42), dec["start"] + dec["clips"][0]["stamp"]["at"])  # stamp thud
put(fx, sweep(0.9, 2000, 400, 0.12, 0.6), SC["whisper"]["start"] - 0.1)  # soft swish into the whisper
put(fx, boom(2.6, 40, 0.5), SC["outro"]["start"])           # final hit

mix = m * mg[:, None] * 0.95 + (vo * 1.15 + real + fx)[:, None]
mix /= max(1.0, np.max(np.abs(mix)) / 0.97)
with wave.open("raw/promo45_audio.wav", "wb") as o:
    o.setnchannels(2); o.setsampwidth(2); o.setframerate(SR)
    o.writeframes((mix * 32767).astype("<i2").tobytes())
subprocess.run([FF, "-y", "-v", "error", "-i", sys.argv[1], "-i", "raw/promo45_audio.wav", "-map", "0:v", "-map", "1:a",
                "-vf", "scale=in_range=full:out_range=tv,format=yuv420p", "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
                "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-af", "loudnorm=I=-14:TP=-1.0:LRA=9", "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
                "-shortest", "-movflags", "+faststart", sys.argv[2]], check=True)
print("wrote", sys.argv[2])
