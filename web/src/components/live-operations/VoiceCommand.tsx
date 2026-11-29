import { AnimatePresence, motion } from "framer-motion";
import { Loader2, Mic, PhoneCall, Square, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { MicHandle, startMic } from "../../lib/audio";
import { Badge, Button, cn } from "../shared/ui";

interface Result {
  transcript: string;
  language: string;
  intent: string;
  payer: string | null;
  status: string | null;
  reply: string;
  english: string;
  scenario: string | null;
  matched: { id: string; payer: string; status: string; billed: number }[];
}

/** Specialist speaks a command (Hinglish / Tanglish / English) → Gemini understands it → Remi starts the matching call. */
export function VoiceCommand({ onCall, disabled }: { onCall: (scenario: string) => void; disabled?: boolean }) {
  const [phase, setPhase] = useState<"idle" | "recording" | "thinking" | "done">("idle");
  const [result, setResult] = useState<Result | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [level, setLevel] = useState(0);
  const [secs, setSecs] = useState(0);
  const mic = useRef<MicHandle | null>(null);
  const chunks = useRef<ArrayBuffer[]>([]);
  const timer = useRef<number | null>(null);

  useEffect(() => () => mic.current?.stop(), []);

  const start = async () => {
    setErr(null);
    setResult(null);
    chunks.current = [];
    try {
      mic.current = await startMic((pcm) => chunks.current.push(pcm));
    } catch (e) {
      setErr((e as Error).message);
      return;
    }
    setPhase("recording");
    setSecs(0);
    const t0 = Date.now();
    timer.current = window.setInterval(() => {
      setLevel(mic.current?.level.current ?? 0);
      const s = (Date.now() - t0) / 1000;
      setSecs(s);
      if (s > 12) stop(); // commands are short
    }, 80);
  };

  const stop = async () => {
    if (timer.current) clearInterval(timer.current);
    mic.current?.stop();
    mic.current = null;
    setPhase("thinking");
    const total = chunks.current.reduce((n, c) => n + c.byteLength, 0);
    const body = new Uint8Array(total);
    let o = 0;
    for (const c of chunks.current) {
      body.set(new Uint8Array(c), o);
      o += c.byteLength;
    }
    try {
      const r = await fetch("/api/command", { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).detail ?? `Error ${r.status}`);
      const data: Result = await r.json();
      setResult(data);
      setPhase("done");
    } catch (e) {
      setErr((e as Error).message);
      setPhase("idle");
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        {phase === "recording" ? (
          <Button variant="danger" size="sm" icon={<Square size={12} />} onClick={stop}>
            Stop · {secs.toFixed(0)}s
          </Button>
        ) : (
          <Button variant="primary" size="sm" icon={phase === "thinking" ? <Loader2 size={13} className="animate-spin" /> : <Mic size={13} />} disabled={disabled || phase === "thinking"} onClick={start}>
            {phase === "thinking" ? "Understanding…" : "Speak a command"}
          </Button>
        )}
        {phase === "recording" && (
          <span className="flex h-4 items-end gap-[2px]">
            {Array.from({ length: 12 }, (_, i) => (
              <span key={i} className="w-[3px] rounded-full bg-ok transition-[height] duration-75" style={{ height: `${Math.max(12, Math.min(100, level * 500 * (0.6 + ((i * 37) % 10) / 12)))}%` }} />
            ))}
          </span>
        )}
        {phase === "idle" && !err && <span className="text-[11.5px] text-fg-3">e.g. “Aetna ke denied claims ka status nikalo” · “Cigna underpaid claim check pannunga” · “Humana claim status nodi heli”</span>}
      </div>
      {err && <div className="text-[12px] leading-relaxed text-crit">{err}</div>}
      <AnimatePresence>
        {result && (
          <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-lg border border-accent/25 bg-accent/[0.05] p-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[14px] italic text-fg">“{result.transcript || "(no speech heard)"}”</span>
                  <Badge tone="accent">{result.language}</Badge>
                </div>
                {result.english && <div className="mt-0.5 text-[11.5px] text-fg-3">{result.english}</div>}
              </div>
              <button onClick={() => setResult(null)} className="text-fg-3 hover:text-fg" aria-label="Dismiss">
                <X size={14} />
              </button>
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[12px]">
              <span className="label">Understood</span>
              <Badge tone="blue">{result.intent.replace("_", " ")}</Badge>
              {result.payer && <Badge tone="neutral">Payer · {result.payer}</Badge>}
              {result.status && <Badge tone="neutral">Status · {result.status}</Badge>}
              <span className={cn("text-fg-2", !result.matched.length && "text-warn")}>
                {result.matched.length ? `${result.matched.length} matching claim${result.matched.length > 1 ? "s" : ""}: ${result.matched.map((m) => m.id).join(", ")}` : "No matching claim found"}
              </span>
            </div>
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[13px] text-accent">Remi: “{result.reply}”</span>
              {result.scenario ? (
                <Button size="sm" variant="primary" icon={<PhoneCall size={13} />} onClick={() => onCall(result.scenario!)}>
                  Call {result.matched.find((m) => m.payer)?.payer ?? "payer"} now
                </Button>
              ) : (
                <span className="text-[11.5px] text-fg-3">Try naming a payer: Aetna, Cigna, UnitedHealthcare, Humana, BCBS, Anthem</span>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
