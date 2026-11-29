import { useEffect, useRef } from "react";

export type VizState = "listening" | "processing" | "speaking" | "hold" | "idle" | "human";

type RGB = [number, number, number];
const PALETTE: Record<VizState, { a: RGB; b: RGB; amp: number; speed: number; particles: number }> = {
  listening: { a: [77, 163, 255], b: [130, 117, 255], amp: 0.42, speed: 1.0, particles: 0.5 },
  processing: { a: [130, 117, 255], b: [190, 140, 255], amp: 0.22, speed: 2.2, particles: 0.35 },
  speaking: { a: [130, 117, 255], b: [77, 163, 255], amp: 1.0, speed: 1.4, particles: 1 },
  hold: { a: [98, 107, 130], b: [77, 163, 255], amp: 0.14, speed: 0.4, particles: 0.12 },
  idle: { a: [98, 107, 130], b: [130, 117, 255], amp: 0.08, speed: 0.35, particles: 0.08 },
  human: { a: [245, 185, 92], b: [255, 140, 120], amp: 0.5, speed: 0.9, particles: 0.45 },
};

// Light mode: deeper, saturated purples and blues so the orb stays vivid on a white page (idle never turns grey)
const LIGHT_PALETTE: Record<VizState, { a: RGB; b: RGB; amp: number; speed: number; particles: number }> = {
  listening: { a: [40, 120, 245], b: [112, 76, 255], amp: 0.42, speed: 1.0, particles: 0.5 },
  processing: { a: [112, 76, 255], b: [168, 85, 247], amp: 0.22, speed: 2.2, particles: 0.35 },
  speaking: { a: [112, 76, 255], b: [40, 130, 250], amp: 1.0, speed: 1.4, particles: 1 },
  hold: { a: [124, 98, 255], b: [56, 140, 250], amp: 0.14, speed: 0.4, particles: 0.15 },
  idle: { a: [124, 92, 255], b: [150, 105, 255], amp: 0.1, speed: 0.35, particles: 0.12 },
  human: { a: [232, 140, 30], b: [240, 95, 70], amp: 0.5, speed: 0.9, particles: 0.45 },
};
const isLight = () => document.documentElement.classList.contains("light");

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const rgba = (c: RGB, a: number) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

interface Particle {
  ang: number;
  r: number;
  v: number;
  life: number;
  max: number;
  size: number;
}

/**
 * Remi's voice visualizer. Canvas-rendered, DPR-aware, pauses when offscreen.
 * `levelRef` (0..1) optionally feeds a real microphone level (Web Audio) instead of simulation.
 */
export function RemiVisualizer({
  state,
  variant = "orb",
  levelRef,
  paused,
  className,
}: {
  state: VizState;
  variant?: "orb" | "wave";
  levelRef?: React.MutableRefObject<number>;
  paused?: boolean;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef(state);
  stateRef.current = paused ? "idle" : state;

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    let w = 0,
      h = 0,
      dpr = 1,
      raf = 0,
      visible = true,
      t = 0,
      last = performance.now();
    const cur = { a: [...PALETTE.idle.a] as RGB, b: [...PALETTE.idle.b] as RGB, amp: 0.1, speed: 0.4, particles: 0.1 };
    const BARS = variant === "orb" ? 120 : 72;
    const bars = new Float32Array(BARS);
    const particles: Particle[] = [];

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = r.width;
      h = r.height;
      canvas.width = Math.max(1, w * dpr);
      canvas.height = Math.max(1, h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(canvas);

    // pseudo-spectrum: layered sines → speech-like formants
    const spectrum = (i: number, n: number, time: number, energy: number) => {
      const x = i / n;
      const f1 = Math.sin(x * 9.0 + time * 2.1) * 0.5 + 0.5;
      const f2 = Math.sin(x * 23.0 - time * 3.3 + Math.sin(time * 0.7) * 2) * 0.5 + 0.5;
      const f3 = Math.sin(x * 51.0 + time * 5.2) * 0.5 + 0.5;
      const env = 0.55 + 0.45 * Math.sin(time * 1.7 + Math.sin(time * 0.53) * 3); // syllable envelope
      return (f1 * 0.5 + f2 * 0.32 + f3 * 0.18) * energy * (0.35 + env * 0.65);
    };

    const drawOrb = (dt: number) => {
      const cx = w / 2,
        cy = h / 2;
      const base = Math.min(w, h) * 0.2;
      const amp = cur.amp;
      const light = isLight();

      // ambient glow
      const g = ctx.createRadialGradient(cx, cy, base * 0.2, cx, cy, base * 3.2);
      g.addColorStop(0, rgba(cur.a, (light ? 0.32 : 0.22) * (0.5 + amp * 0.5)));
      g.addColorStop(0.45, rgba(cur.b, light ? 0.1 : 0.06));
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      // guide rings
      ctx.lineWidth = 1;
      for (let k = 1; k <= 3; k++) {
        ctx.beginPath();
        ctx.arc(cx, cy, base * (1.45 + k * 0.42), 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255,255,255,${0.035 - k * 0.007})`;
        ctx.stroke();
      }

      // radial frequency bars
      for (let i = 0; i < BARS; i++) {
        const target = spectrum(i, BARS, t * cur.speed, amp);
        bars[i] = lerp(bars[i], target, Math.min(1, dt * 14));
        const ang = (i / BARS) * Math.PI * 2 - Math.PI / 2;
        const r0 = base * 1.22;
        const len = 3 + bars[i] * base * 0.9;
        const x0 = cx + Math.cos(ang) * r0,
          y0 = cy + Math.sin(ang) * r0;
        const x1 = cx + Math.cos(ang) * (r0 + len),
          y1 = cy + Math.sin(ang) * (r0 + len);
        const mix = (Math.sin(ang * 2 + t * 0.6) + 1) / 2;
        const col: RGB = [lerp(cur.a[0], cur.b[0], mix), lerp(cur.a[1], cur.b[1], mix), lerp(cur.a[2], cur.b[2], mix)];
        ctx.strokeStyle = rgba(col, light ? 0.62 + bars[i] * 0.38 : 0.35 + bars[i] * 0.6);
        ctx.lineWidth = light ? 2.4 : 2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }

      // flowing wave loops
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        const rr = base * (1.02 + k * 0.05);
        for (let s = 0; s <= 160; s++) {
          const ang = (s / 160) * Math.PI * 2;
          const n =
            Math.sin(ang * (3 + k) + t * cur.speed * (1.2 + k * 0.4)) * 0.5 +
            Math.sin(ang * (7 - k) - t * cur.speed * 1.7) * 0.3 +
            Math.sin(ang * 13 + t * 2.3) * 0.2;
          const r = rr + n * base * 0.11 * (0.25 + amp);
          const x = cx + Math.cos(ang) * r,
            y = cy + Math.sin(ang) * r;
          s === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.strokeStyle = rgba(k === 1 ? cur.b : cur.a, light ? 0.9 - k * 0.2 : 0.5 - k * 0.13);
        ctx.lineWidth = light ? 1.8 : 1.4;
        ctx.stroke();
      }

      // core
      const pulse = 1 + Math.sin(t * cur.speed * 2.4) * 0.025 * (0.4 + amp);
      const core = ctx.createRadialGradient(cx - base * 0.25, cy - base * 0.3, base * 0.05, cx, cy, base * 0.95 * pulse);
      core.addColorStop(0, rgba([255, 255, 255], 0.95));
      core.addColorStop(0.18, rgba(cur.b, light ? 1 : 0.85));
      core.addColorStop(0.65, rgba(cur.a, light ? 0.92 : 0.55));
      core.addColorStop(1, rgba(cur.a, light ? 0.15 : 0.0));
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(cx, cy, base * 0.95 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // inner dark lens for depth
      const lens = ctx.createRadialGradient(cx, cy, 0, cx, cy, base * 0.62);
      lens.addColorStop(0, "rgba(8,11,20,0.0)");
      lens.addColorStop(1, light ? "rgba(40,20,120,0.16)" : "rgba(8,11,20,0.18)");
      ctx.fillStyle = lens;
      ctx.beginPath();
      ctx.arc(cx, cy, base * 0.62, 0, Math.PI * 2);
      ctx.fill();

      // processing arc
      if (stateRef.current === "processing") {
        ctx.beginPath();
        ctx.arc(cx, cy, base * 1.32, t * 3.2, t * 3.2 + Math.PI * 0.6);
        ctx.strokeStyle = rgba(cur.b, 0.85);
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // particles
      if (Math.random() < cur.particles * 0.9) {
        particles.push({
          ang: Math.random() * Math.PI * 2,
          r: base * 1.25,
          v: 12 + Math.random() * 30 * (0.4 + amp),
          life: 0,
          max: 1.6 + Math.random() * 1.8,
          size: 0.6 + Math.random() * 1.3,
        });
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        p.r += p.v * dt;
        p.ang += dt * 0.08;
        const a = Math.max(0, 1 - p.life / p.max);
        if (a <= 0) {
          particles.splice(i, 1);
          continue;
        }
        ctx.fillStyle = rgba(cur.b, a * (light ? 0.95 : 0.7));
        ctx.beginPath();
        ctx.arc(cx + Math.cos(p.ang) * p.r, cy + Math.sin(p.ang) * p.r, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const drawWave = (dt: number) => {
      const mid = h / 2;
      const amp = cur.amp;
      const g = ctx.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, rgba(cur.a, 0));
      g.addColorStop(0.2, rgba(cur.a, 0.9));
      g.addColorStop(0.8, rgba(cur.b, 0.9));
      g.addColorStop(1, rgba(cur.b, 0));
      // bars
      const bw = w / BARS;
      for (let i = 0; i < BARS; i++) {
        const target = spectrum(i, BARS, t * cur.speed, amp);
        bars[i] = lerp(bars[i], target, Math.min(1, dt * 12));
        const edge = Math.sin((i / (BARS - 1)) * Math.PI);
        const bh = 2 + bars[i] * h * 0.62 * edge;
        ctx.fillStyle = rgba(i / BARS < 0.5 ? cur.a : cur.b, 0.12 + bars[i] * 0.35 * edge);
        ctx.fillRect(i * bw + bw * 0.3, mid - bh / 2, bw * 0.4, bh);
      }
      // flowing lines
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        for (let x = 0; x <= w; x += 3) {
          const nx = x / w;
          const env = Math.sin(nx * Math.PI);
          const y =
            mid +
            env *
              h *
              0.3 *
              (0.15 + amp) *
              (Math.sin(nx * (6 + k * 2) * Math.PI + t * cur.speed * (2 + k)) * 0.6 +
                Math.sin(nx * 17 * Math.PI - t * 3.1) * 0.25);
          x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.strokeStyle = g;
        ctx.globalAlpha = 0.85 - k * 0.25;
        ctx.lineWidth = k === 0 ? 1.8 : 1;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!visible || w === 0) return;
      const target = (isLight() ? LIGHT_PALETTE : PALETTE)[stateRef.current];
      const k = Math.min(1, dt * 3.5);
      for (let i = 0; i < 3; i++) {
        cur.a[i] = lerp(cur.a[i], target.a[i], k);
        cur.b[i] = lerp(cur.b[i], target.b[i], k);
      }
      let ampTarget = target.amp;
      if (levelRef && levelRef.current > 0.01 && stateRef.current !== "idle") ampTarget = Math.max(0.12, Math.min(1.1, levelRef.current * 2.4));
      cur.amp = lerp(cur.amp, ampTarget, Math.min(1, dt * 6));
      cur.speed = lerp(cur.speed, target.speed, k);
      cur.particles = lerp(cur.particles, target.particles, k);
      t += dt;
      ctx.clearRect(0, 0, w, h);
      variant === "orb" ? drawOrb(dt) : drawWave(dt);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, [variant, levelRef]);

  return <canvas ref={canvasRef} className={className} style={{ width: "100%", height: "100%", display: "block" }} aria-hidden />;
}

/** Real microphone level via Web Audio API. Returns a ref (0..1) updated every frame while enabled. */
export function useMicLevel(enabled: boolean) {
  const level = useRef(0);
  useEffect(() => {
    if (!enabled) {
      level.current = 0;
      return;
    }
    let raf = 0;
    let stream: MediaStream | null = null;
    let ac: AudioContext | null = null;
    let cancelled = false;
    navigator.mediaDevices
      ?.getUserMedia({ audio: { noiseSuppression: true, echoCancellation: true } })
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        ac = new AudioContext();
        const src = ac.createMediaStreamSource(s);
        const an = ac.createAnalyser();
        an.fftSize = 512;
        src.connect(an);
        const buf = new Uint8Array(an.fftSize);
        const tick = () => {
          an.getByteTimeDomainData(buf);
          let sum = 0;
          for (let i = 0; i < buf.length; i++) {
            const v = (buf[i] - 128) / 128;
            sum += v * v;
          }
          level.current = Math.sqrt(sum / buf.length);
          raf = requestAnimationFrame(tick);
        };
        tick();
      })
      .catch(() => (level.current = 0));
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
      ac?.close();
      level.current = 0;
    };
  }, [enabled]);
  return level;
}
