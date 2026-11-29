"""Narration with Google Cloud Text-to-Speech (Chirp 3 HD): crisp 48 kHz, trimmed, clean fade-out (no tail buzz)."""
import base64, json, sys, wave

import google.auth
import google.auth.transport.requests as tr
import numpy as np
import urllib.request

import os
VOICE = os.environ.get("VOICE", "en-US-Chirp3-HD-Puck")
SR = 48000


def synth(text: str, out: str, rate: float = float(os.environ.get("RATE", "1.06"))) -> float:
    c, _ = google.auth.default(scopes=["https://www.googleapis.com/auth/cloud-platform"])
    c.refresh(tr.Request())
    body = {
        "input": {"text": text},
        "voice": {"languageCode": "en-US", "name": VOICE},
        "audioConfig": {"audioEncoding": "LINEAR16", "sampleRateHertz": SR, "speakingRate": rate},
    }
    req = urllib.request.Request(
        "https://texttospeech.googleapis.com/v1/text:synthesize",
        data=json.dumps(body).encode(),
        headers={"Authorization": f"Bearer {c.token}", "x-goog-user-project": "supernova-516007", "Content-Type": "application/json"},
    )
    audio = base64.b64decode(json.load(urllib.request.urlopen(req, timeout=120))["audioContent"])
    pcm = np.frombuffer(audio[44:], "<i2").astype(np.float32) / 32768  # strip WAV header
    # trim: keep from 30 ms before first speech to 60 ms after last speech
    env = np.sqrt(np.convolve(pcm**2, np.ones(480) / 480, "same"))
    on = np.where(env > 0.006)[0]
    a = max(0, on[0] - int(0.03 * SR))
    b = min(len(pcm), on[-1] + int(0.06 * SR))
    x = pcm[a:b].copy()
    f = int(0.05 * SR)
    x[:int(0.005 * SR)] *= np.linspace(0, 1, int(0.005 * SR))
    x[-f:] *= np.linspace(1, 0, f) ** 2  # smooth tail, nothing left ringing
    x = x / (np.max(np.abs(x)) or 1) * 0.89
    with wave.open(out, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).astype("<i2").tobytes())
    return len(x) / SR


if __name__ == "__main__":
    lines = json.load(open(sys.argv[1]))["lines"]
    outdir = sys.argv[2]
    for k, t in lines.items():
        print(f"{k}: {synth(t, f'{outdir}/{k}.wav'):.2f}s")
