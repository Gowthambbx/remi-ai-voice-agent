/* Browser audio for the live call.
   Mic  → 16 kHz PCM16 frames (AudioWorklet) → relay.
   Relay → PCM16 frames (24 kHz Remi, 16 kHz people) → scheduled playback. */

// Runs at the device's native rate (44.1/48 kHz) and downsamples to 16 kHz itself:
// asking the browser for a 16 kHz AudioContext fails on Firefox/Safari and some Windows drivers.
const WORKLET = `
class Pcm16Capture extends AudioWorkletProcessor {
  constructor() { super(); this.ratio = sampleRate / 16000; this.pos = 0; this.buf = new Int16Array(1600); this.n = 0; }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (!ch) return true;
    while (this.pos < ch.length) {
      const i = Math.floor(this.pos), f = this.pos - i;
      const a = ch[i], b = i + 1 < ch.length ? ch[i + 1] : a;
      const s = Math.max(-1, Math.min(1, a + (b - a) * f));
      this.buf[this.n++] = s < 0 ? s * 0x8000 : s * 0x7fff;
      if (this.n === this.buf.length) { this.port.postMessage(this.buf.slice(0).buffer); this.n = 0; }
      this.pos += this.ratio;
    }
    this.pos -= ch.length;
    return true;
  }
}
registerProcessor('pcm16-capture', Pcm16Capture);
`;

export interface MicHandle {
  stop: () => void;
  level: { current: number };
  setEnabled: (on: boolean) => void;
  label: string;
}

/** Turn a getUserMedia failure into something a person can act on. */
export function micErrorText(err: unknown): string {
  const name = (err as { name?: string })?.name ?? "";
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia)
    return "This page can't use the mic because it isn't on localhost or https. Open it as http://localhost:5173, not an IP address.";
  if (name === "NotAllowedError" || name === "SecurityError")
    return "Mic permission is blocked. Click the icon at the left of the address bar → Microphone → Allow, then reload. If it's already Allow, check Windows Settings → Privacy & security → Microphone → let desktop apps (and Chrome) use the mic.";
  if (name === "NotFoundError" || name === "OverconstrainedError")
    return "No microphone found. Plug in a headset or mic and check Windows Settings → System → Sound → Input.";
  if (name === "NotReadableError" || name === "AbortError")
    return "The mic is busy or Windows blocked it. Close Teams, Zoom, Meet or any app using the mic, then try again.";
  return `Mic error: ${name || String(err)}`;
}

/** Capture the microphone as 16 kHz PCM16 in 100 ms frames. Throws an Error with a readable message. */
export async function startMic(onFrame: (pcm: ArrayBuffer) => void): Promise<MicHandle> {
  let stream: MediaStream;
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error("insecure"), { name: "Insecure" });
    stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  } catch (err) {
    throw new Error(micErrorText(err));
  }
  const ctx = new AudioContext();
  if (ctx.state === "suspended") await ctx.resume();
  const url = URL.createObjectURL(new Blob([WORKLET], { type: "application/javascript" }));
  await ctx.audioWorklet.addModule(url);
  URL.revokeObjectURL(url);
  const src = ctx.createMediaStreamSource(stream);
  const node = new AudioWorkletNode(ctx, "pcm16-capture");
  const level = { current: 0 };
  let enabled = true;
  node.port.onmessage = (e: MessageEvent<ArrayBuffer>) => {
    const pcm = new Int16Array(e.data);
    let sum = 0;
    for (let i = 0; i < pcm.length; i += 4) sum += (pcm[i] / 32768) ** 2;
    level.current = Math.sqrt(sum / (pcm.length / 4));
    if (enabled) onFrame(e.data);
  };
  src.connect(node);
  // keep the graph pulled on every browser without making sound
  const mute = ctx.createGain();
  mute.gain.value = 0;
  node.connect(mute).connect(ctx.destination);
  return {
    level,
    label: stream.getAudioTracks()[0]?.label || "Microphone",
    setEnabled: (on) => (enabled = on),
    stop: () => {
      node.port.onmessage = null;
      stream.getTracks().forEach((t) => t.stop());
      ctx.close();
      level.current = 0;
    },
  };
}

/** Gapless player for PCM16 chunks at mixed sample rates. */
export class PcmPlayer {
  private ctx = new AudioContext();
  private gain = this.ctx.createGain();
  private next = new Map<number, number>(); // stream id → time its queued audio ends
  private sources = new Map<number, Set<AudioBufferSourceNode>>();
  level = { current: 0 };
  private decay = 0;

  constructor() {
    this.gain.connect(this.ctx.destination);
    const tick = () => {
      this.level.current *= 0.9;
      this.decay = requestAnimationFrame(tick);
    };
    tick();
  }

  resume() {
    if (this.ctx.state === "suspended") this.ctx.resume();
  }

  setVolume(v: number) {
    this.gain.gain.value = v;
  }

  /** Queue PCM16 for one stream (1 = Remi, 2 = payer, 3 = specialist). Streams play in parallel. */
  play(pcm: ArrayBuffer, rate: number, stream = 0) {
    const i16 = new Int16Array(pcm);
    if (!i16.length) return;
    const buf = this.ctx.createBuffer(1, i16.length, rate);
    const ch = buf.getChannelData(0);
    let sum = 0;
    for (let i = 0; i < i16.length; i++) {
      ch[i] = i16[i] / 32768;
      if (i % 4 === 0) sum += ch[i] * ch[i];
    }
    this.level.current = Math.max(this.level.current, Math.sqrt(sum / (i16.length / 4)) * 1.6);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.gain);
    const now = this.ctx.currentTime;
    let at = this.next.get(stream) ?? 0;
    // jitter buffer: Remi arrives in network bursts, so start it a little later to keep it continuous
    if (at < now + 0.02) at = now + (stream === 1 ? 0.15 : 0.06);
    src.start(at);
    this.next.set(stream, at + buf.duration);
    const set = this.sources.get(stream) ?? new Set<AudioBufferSourceNode>();
    this.sources.set(stream, set);
    set.add(src);
    src.onended = () => set.delete(src);
  }

  /** Barge-in: drop what is already scheduled, for one stream or (no argument) all of them. */
  flush(stream?: number) {
    for (const [id, set] of this.sources) {
      if (stream !== undefined && id !== stream) continue;
      set.forEach((s) => {
        try {
          s.stop();
        } catch {
          /* already stopped */
        }
      });
      set.clear();
      this.next.delete(id);
    }
    this.level.current = 0;
  }

  close() {
    cancelAnimationFrame(this.decay);
    this.flush();
    this.ctx.close();
  }
}

/** Split a relay frame: first byte = source (1 Remi 24 kHz, 2 payer 16 kHz, 3 specialist 16 kHz). */
export function parseFrame(data: ArrayBuffer): { kind: number; pcm: ArrayBuffer; rate: number } {
  const kind = new Uint8Array(data, 0, 1)[0];
  return { kind, pcm: data.slice(1), rate: kind === 1 ? 24000 : 16000 };
}

export const wsUrl = (path: string) => `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}${path}`;
