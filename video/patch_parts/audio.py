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
mg = np.convolve(mg, np.ones(k2) / k2, mode="same").astype(np.float32)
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
