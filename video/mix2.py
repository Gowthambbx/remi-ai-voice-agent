"""Audio for v3: narration (Chirp HD) + real call audio + command/whisper voices + clicks/whooshes/impacts + Lyria music bed.
usage: python mix2.py video_silent.mp4 final.mp4"""
import json, math, subprocess, sys, wave

import imageio_ffmpeg
import numpy as np

import callaudio

SR = 48000
FF = imageio_ffmpeg.get_ffmpeg_exe()
TL = json.load(open("timeline.json"))
TOTAL = TL["total"]
N = int(TOTAL * SR) + SR
rng = np.random.default_rng(11)


def load(p):
    w = wave.open(p)
    x = np.frombuffer(w.readframes(w.getnframes()), "<i2").astype(np.float32).reshape(-1, w.getnchannels()) / 32768
    x = x.mean(1)
    return callaudio._to48((x * 32767).astype("<i2").tobytes(), w.getframerate())


def put(buf, x, at, g=1.0):
    i = int(at * SR)
    if i >= len(buf):
        return
    j = min(len(buf), i + len(x))
    buf[i:j] += x[: j - i] * g


def smooth(x, k):
    c = np.cumsum(np.concatenate([[0.0], np.pad(x.astype(np.float64), (k // 2, k - k // 2 - 1), mode="edge")]))
    return ((c[k:] - c[:-k]) / k).astype(np.float32)


# --- voices
narr = np.zeros(N, np.float32)
for n in TL["narr"]:
    put(narr, load(n["wav"]), n["at"], 1.0)
real = np.zeros(N, np.float32)
track = callaudio.build(TL["run"], TL["T0"], TL["T0"] + 200, speak=False)
for s in TL["scenes"]:
    if s["kind"] != "rec" or abs(s["speed"] - 1) > 0.01:
        continue
    a, b = int(s["src"][0] * SR), int(s["src"][1] * SR)
    seg = track[a:b].copy()
    f = int(0.08 * SR)
    seg[:f] *= np.linspace(0, 1, f)
    seg[-f:] *= np.linspace(1, 0, f)
    put(real, seg, s["start"], 1.0 if s.get("live") else 0.6)
for fx in TL["sfx"]:
    put(real, load(fx["wav"]), fx["at"], fx.get("gain", 1.0))

# real voices step back while the narrator talks
nmask = np.zeros(N, np.float32)
for n in TL["narr"]:
    nmask[int(max(0, n["at"] - 0.2) * SR): int((n["at"] + n["dur"] + 0.2) * SR)] = 1
real *= 1 - 0.82 * smooth(nmask, int(0.15 * SR))

# --- effects
fx = np.zeros(N, np.float32)


def click():
    n = int(0.045 * SR); t = np.arange(n) / SR
    return ((np.sin(2 * np.pi * 2600 * t) * 0.5 + rng.normal(0, 0.35, n)) * np.exp(-t * 160) + np.sin(2 * np.pi * 1100 * t) * np.exp(-t * 70) * 0.4) * 0.3


def whoosh(d=0.7):
    n = int(d * SR); noise = rng.normal(0, 1, n + 2048).astype(np.float32); out = np.zeros(n + 2048, np.float32); hop = 512
    for j in range(0, n, hop):
        fc = 300 + 2600 * math.sin(math.pi * j / n)
        seg = noise[j:j + 2 * hop] * np.hanning(2 * hop)
        sp = np.fft.rfft(seg); fq = np.fft.rfftfreq(len(seg), 1 / SR)
        sp *= np.exp(-(((fq - fc) / (fc * 0.7)) ** 2))
        out[j:j + 2 * hop] += np.fft.irfft(sp, len(seg)).astype(np.float32)
    out = out[:n] * np.sin(np.pi * np.arange(n) / n) ** 1.6
    return out / (np.max(np.abs(out)) or 1) * 0.16


def impact():
    n = int(1.2 * SR); t = np.arange(n) / SR
    boom = np.sin(2 * np.pi * (48 + 30 * np.exp(-t * 9)) * t) * np.exp(-t * 3.2)
    hit = rng.normal(0, 1, n) * np.exp(-t * 28) * 0.25
    x = boom + hit
    return (x / np.max(np.abs(x)) * 0.42).astype(np.float32)


for c in TL["clicks"]:
    put(fx, click().astype(np.float32), c)
for w in TL["whoosh"]:
    put(fx, whoosh(), w)
for i in TL["impact"]:
    put(fx, impact(), i)

# --- music
w = wave.open(TL["music"])
mus = np.frombuffer(w.readframes(w.getnframes()), "<i2").astype(np.float32).reshape(-1, w.getnchannels()) / 32768
if mus.shape[1] == 1:
    mus = np.repeat(mus, 2, 1)
mus = mus / ((np.sqrt(np.mean(mus**2)) or 1) * 10)  # ≈ -20 dBFS RMS
xf = int(3 * SR); bed = mus.copy()
while len(bed) < N:
    fade = np.linspace(0, 1, xf)[:, None]
    bed = np.concatenate([bed[:-xf], bed[-xf:] * (1 - fade) + mus[:xf] * fade, mus[xf:]])
bed = bed[:N]
speech = nmask.copy()
for d in TL["dialog"]:
    speech[int(max(0, d["at"] - 0.2) * SR): int((d["at"] + d["dur"] + 0.25) * SR)] = 1
g = np.where(speech > 0, 0.17, 0.6).astype(np.float32)
for s in TL["scenes"]:  # stingers and the outro punch up the music
    if s["kind"] == "kinetic" and s["id"] != "intro":
        a = int(s["start"] * SR); b = int((s["start"] + s["dur"]) * SR)
        g[a:b] = np.where(speech[a:b] > 0, 0.25, 0.95)
g = smooth(g, int(0.3 * SR))
e = int(TOTAL * SR)
g[: int(0.6 * SR)] *= np.linspace(0.3, 1, int(0.6 * SR))
g[e - int(2.5 * SR): e] *= np.linspace(1, 0, int(2.5 * SR))
g[e:] = 0

mix = bed * g[:, None] + (narr * 1.05 + real * 0.95 + fx)[:, None]
mix /= max(1.0, np.max(np.abs(mix)) / 0.97)
with wave.open("raw/v3_audio.wav", "wb") as o:
    o.setnchannels(2); o.setsampwidth(2); o.setframerate(SR)
    o.writeframes((mix * 32767).astype("<i2").tobytes())
subprocess.run([FF, "-y", "-v", "error", "-i", sys.argv[1], "-i", "raw/v3_audio.wav", "-map", "0:v", "-map", "1:a", "-c:v", "copy",
                "-af", "loudnorm=I=-14:TP=-1.2:LRA=11", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-shortest", "-movflags", "+faststart", sys.argv[2]], check=True)
print("wrote", sys.argv[2])
