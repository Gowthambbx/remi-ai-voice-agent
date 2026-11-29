"""Rebuild what the console played during the recorded call, as one 48 kHz mono float track.
Same scheduling as the browser PcmPlayer: one timeline per voice, Remi with a 0.15 s jitter buffer,
barge-in "flush" events cut Remi's queued audio. The whisper voice is added where it was fetched."""
import glob, json, os, wave

import numpy as np

SR = 48000


def _to48(pcm: bytes, rate: int) -> np.ndarray:
    x = np.frombuffer(pcm, dtype="<i2").astype(np.float32) / 32768
    if rate == SR or not len(x):
        return x
    n = int(len(x) * SR / rate)
    return np.interp(np.arange(n) * rate / SR, np.arange(len(x)), x).astype(np.float32)


def build(run: str, t0: float, t1: float, speak: bool = True) -> np.ndarray:
    log = json.load(open(f"{run}/log.json"))
    flushes = [ts for ts, e in log["events"] if e.get("type") == "flush"]
    out = np.zeros(int((t1 - t0) * SR) + SR, dtype=np.float32)

    frames = []
    with open(f"{run}/audio.bin", "rb") as f:
        while True:
            head = f.readline()
            if not head:
                break
            h = json.loads(head)
            frames.append((h["ts"], h["kind"], f.read(h["n"])))

    nxt: dict[int, float] = {}
    placed: list[tuple[float, float, int, np.ndarray]] = []  # (start, arrival, kind, samples)
    fi = 0
    for ts, kind, pcm in frames:
        if kind == 3:  # specialist's own voice is never played back to them
            continue
        while fi < len(flushes) and flushes[fi] <= ts:
            ft = flushes[fi]
            # drop Remi audio still queued at flush time
            placed = [p if not (p[2] == 1 and p[0] + len(p[3]) / SR > ft) else (p[0], p[1], p[2], p[3][: max(0, int((ft - p[0]) * SR))]) for p in placed]
            nxt.pop(1, None)
            fi += 1
        rate = 24000 if kind == 1 else 16000
        x = _to48(pcm, rate)
        at = nxt.get(kind, 0.0)
        if at < ts + 0.02:
            at = ts + (0.15 if kind == 1 else 0.06)
        placed.append((at, ts, kind, x))
        nxt[kind] = at + len(x) / SR

    for at, _, kind, x in placed:
        i = int((at - t0) * SR)
        if i < 0 or i >= len(out):
            continue
        j = min(len(out), i + len(x))
        out[i:j] += x[: j - i] * (1.0 if kind == 1 else 0.95)

    # whisper voice (the browser plays it right after the fetch)
    for p in sorted(glob.glob(f"{run}/speak/*.wav")) if speak else []:
        ts = float(os.path.basename(p)[:-4]) + 0.25
        w = wave.open(p)
        x = _to48(w.readframes(w.getnframes()), w.getframerate())
        i = int((ts - t0) * SR)
        if 0 <= i < len(out):
            j = min(len(out), i + len(x))
            out[i:j] += x[: j - i] * 0.9
    return out
