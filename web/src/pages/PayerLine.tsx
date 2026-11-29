import { AnimatePresence, motion } from "framer-motion";
import { Headphones, Mic, MicOff, Phone, PhoneIncoming, PhoneOff } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Badge, Button, Rich, cn } from "../components/shared/ui";
import { RemiVisualizer } from "../components/voice-visualizer/RemiVisualizer";
import { MicHandle, PcmPlayer, parseFrame, startMic, wsUrl } from "../lib/audio";
import { fmtDur } from "../data/mock";

type State = "offline" | "idle" | "ringing" | "connected" | "ended";

const CHEAT = [
  "Aetna provider services, this is Dana. How can I help you?",
  "Can I get the claim number and date of service?",
  "And the provider NPI and the patient's date of birth?",
  "I see it. It was denied for timely filing — it came in past 90 days.",
  "If you have the clearinghouse acceptance, I can send it for reprocessing. Do you approve reprocessing?",
  "Your reference number is REF 88213. Reprocessing takes about 14 days.",
];

/** The simulated payer line. Open in a second tab, answer, and role-play the insurance rep. */
export default function PayerLine() {
  const [state, setState] = useState<State>("offline");
  const [payer, setPayer] = useState("Aetna");
  const [claimId, setClaimId] = useState("");
  const [talking, setTalking] = useState<"remi" | "specialist">("remi");
  const [muted, setMuted] = useState(false);
  const [since, setSince] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [lines, setLines] = useState<{ uid: number; speaker: string; text: string }[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const ws = useRef<WebSocket | null>(null);
  const player = useRef<PcmPlayer | null>(null);
  const mic = useRef<MicHandle | null>(null);
  const level = useRef(0);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    let raf = 0;
    const tick = () => {
      level.current = Math.max(player.current?.level.current ?? 0, mic.current?.level.current ?? 0);
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => {
      clearInterval(t);
      cancelAnimationFrame(raf);
    };
  }, []);

  const hangupLocal = useCallback(() => {
    mic.current?.stop();
    mic.current = null;
    player.current?.flush();
  }, []);

  useEffect(() => {
    let alive = true;
    let retry = 0;
    player.current = new PcmPlayer();
    const connect = () => {
      const s = new WebSocket(wsUrl("/ws/payer"));
      s.binaryType = "arraybuffer";
      ws.current = s;
      s.onopen = () => setState((st) => (st === "offline" ? "idle" : st));
      s.onclose = () => {
        if (!alive) return;
        setState("offline");
        retry = window.setTimeout(connect, 2000);
      };
      s.onmessage = (ev) => {
        if (typeof ev.data !== "string") {
          const f = parseFrame(ev.data as ArrayBuffer);
          if (f.kind === 1 || f.kind === 3) player.current?.play(f.pcm, f.rate, f.kind);
          return;
        }
        const e = JSON.parse(ev.data);
        if (e.type === "ring") {
          setPayer(e.payer ?? "Payer");
          setClaimId(e.claimId ?? "");
          setLines([]);
          setState("ringing");
        } else if (e.type === "hangup") {
          hangupLocal();
          setState("ended");
        } else if (e.type === "flush") {
          player.current?.flush();
        } else if (e.type === "speaker") {
          setTalking(e.who);
        } else if (e.type === "line") {
          setLines((ls) => {
            const i = ls.findIndex((l) => l.uid === e.line.uid);
            if (i === -1) return [...ls, e.line];
            const c = ls.slice();
            c[i] = e.line;
            return c;
          });
        } else if (e.type === "replaced") {
          setErr("Another payer tab took over this line.");
        }
      };
    };
    connect();
    return () => {
      alive = false;
      clearTimeout(retry);
      ws.current?.close();
      hangupLocal();
      player.current?.close();
    };
  }, [hangupLocal]);

  const answer = async () => {
    player.current?.resume();
    try {
      mic.current = await startMic((pcm) => {
        if (ws.current?.readyState === WebSocket.OPEN) ws.current.send(pcm);
      });
    } catch (e) {
      setErr((e as Error).message);
      return;
    }
    stopTest();
    setErr(null);
    ws.current?.send(JSON.stringify({ type: "answer" }));
    setSince(Date.now());
    setTalking("remi");
    setState("connected");
  };

  // ---- mic self-test (no call needed) ----
  const [test, setTest] = useState<{ label: string } | null>(null);
  const [meter, setMeter] = useState(0);
  const testMic = useRef<MicHandle | null>(null);
  const stopTest = () => {
    testMic.current?.stop();
    testMic.current = null;
    setTest(null);
    setMeter(0);
  };
  const runTest = async () => {
    if (testMic.current) return stopTest();
    setErr(null);
    try {
      testMic.current = await startMic(() => {});
      setTest({ label: testMic.current.label });
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  useEffect(() => {
    if (!test) return;
    const t = setInterval(() => setMeter(testMic.current?.level.current ?? 0), 80);
    return () => clearInterval(t);
  }, [test]);
  useEffect(() => () => testMic.current?.stop(), []);

  const hangup = () => {
    ws.current?.send(JSON.stringify({ type: "hangup" }));
    hangupLocal();
    setState("ended");
  };

  const toggleMute = () => {
    setMuted((m) => {
      mic.current?.setEnabled(m);
      return !m;
    });
  };

  return (
    <div className="atmosphere min-h-full px-4 py-8 md:py-12">
      <div className="mx-auto grid max-w-[1100px] gap-6 lg:grid-cols-[1fr_380px]">
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <div>
              <div className="label">Simulated payer line · demo</div>
              <div className="mt-1 text-[16px] font-semibold">{payer} provider services</div>
            </div>
            <Badge tone={state === "connected" ? "ok" : state === "ringing" ? "warn" : state === "offline" ? "crit" : "neutral"} live={state === "connected" || state === "ringing"}>
              {state === "offline" ? "Relay offline" : state === "idle" ? "Waiting for a call" : state === "ringing" ? "Incoming call" : state === "connected" ? "On call" : "Call ended"}
            </Badge>
          </div>

          <div className="relative h-[260px]">
            <RemiVisualizer state={state === "connected" ? (talking === "specialist" ? "human" : "speaking") : state === "ringing" ? "processing" : "idle"} levelRef={state === "connected" ? level : undefined} />
            <div className="absolute inset-x-0 bottom-4 text-center">
              {state === "connected" && (
                <div className="text-[12px] font-semibold tracking-[0.16em] text-fg">
                  {talking === "remi" ? "TALKING TO REMI (AI)" : "TALKING TO THE SPECIALIST"} · <span className="num">{since ? fmtDur((now - since) / 1000) : "00:00"}</span>
                </div>
              )}
              {state === "idle" && <div className="text-[13px] text-fg-2">Leave this tab open. It rings when Remi dials.</div>}
              {state === "offline" && <div className="text-[13px] text-crit">Can't reach the relay on port 8000. Is the backend running?</div>}
              {state === "ended" && <div className="text-[13px] text-fg-2">Call ended. This line rings again on the next call.</div>}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 border-t border-line p-5">
            <AnimatePresence mode="wait">
              {state === "ringing" ? (
                <motion.div key="ring" initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }}>
                  <motion.div animate={{ scale: [1, 1.04, 1] }} transition={{ duration: 1, repeat: Infinity }}>
                    <Button variant="primary" size="lg" icon={<PhoneIncoming size={16} />} onClick={answer} className="!bg-ok !text-[#06281c] shadow-[0_8px_30px_-8px_#39d6a0]">
                      Answer · {claimId || "incoming"}
                    </Button>
                  </motion.div>
                </motion.div>
              ) : state === "connected" ? (
                <motion.div key="on" className="flex gap-3" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  <Button variant={muted ? "danger" : "secondary"} size="lg" icon={muted ? <MicOff size={16} /> : <Mic size={16} />} onClick={toggleMute}>
                    {muted ? "Unmute" : "Mute"}
                  </Button>
                  <Button variant="danger" size="lg" icon={<PhoneOff size={16} />} onClick={hangup}>
                    Hang up
                  </Button>
                </motion.div>
              ) : (
                <motion.div key="wait" className="flex flex-wrap items-center justify-center gap-3" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  <span className="flex items-center gap-2 text-[12.5px] text-fg-3">
                    <Phone size={14} /> {state === "offline" ? "Reconnecting…" : "No call right now"}
                  </span>
                  <Button size="sm" variant={test ? "secondary" : "ghost"} icon={<Mic size={13} />} onClick={runTest}>
                    {test ? "Stop mic test" : "Test microphone"}
                  </Button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          {test && (
            <div className="border-t border-line px-5 py-3">
              <div className="flex items-center justify-between text-[12px]">
                <span className="text-fg-2">
                  Mic working · <span className="text-fg">{test.label}</span>
                </span>
                <span className={cn("font-medium", meter > 0.02 ? "text-ok" : "text-fg-3")}>{meter > 0.02 ? "Hearing you" : "Say something…"}</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-ink/[0.06]">
                <div className="h-full rounded-full bg-ok transition-[width] duration-75" style={{ width: `${Math.min(100, meter * 400)}%` }} />
              </div>
            </div>
          )}
          {err && <div className="border-t border-crit/20 bg-crit/[0.06] px-5 py-3 text-[12.5px] leading-relaxed text-crit">{err}</div>}
        </div>

        <div className="flex flex-col gap-4">
          <div className="card p-5">
            <div className="flex items-center gap-2 text-[13px] font-medium">
              <Headphones size={14} className="text-accent" /> You are the insurance rep
            </div>
            <ul className="mt-3 space-y-1.5 text-[12.5px] leading-relaxed text-fg-2">
              <li>· Wear headphones if the Remi console is open on the same laptop.</li>
              <li>· Speak naturally. Interrupt Remi mid-sentence to test barge-in.</li>
              <li>· Ask it to approve reprocessing to trigger the human handoff.</li>
              <li>· Everything here is synthetic. Nothing is a real phone call.</li>
            </ul>
          </div>
          <div className="card p-5">
            <div className="label mb-3">Rep lines you can read</div>
            <ol className="space-y-2">
              {CHEAT.map((c, i) => (
                <li key={i} className="flex gap-2.5 text-[13px] leading-relaxed">
                  <span className="num mt-px text-[11px] text-fg-3">{i + 1}</span>
                  <span className={cn(i === 4 ? "text-warn" : "text-fg")}>{c}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="card max-h-[260px] overflow-y-auto p-4 scroll-thin">
            <div className="label mb-2">What Remi heard</div>
            {lines.filter((l) => l.speaker !== "System").length === 0 && <div className="text-[12px] text-fg-3">Transcript appears during the call.</div>}
            {lines
              .filter((l) => l.speaker !== "System")
              .slice(-12)
              .map((l) => (
                <div key={l.uid} className="py-1 text-[12.5px]">
                  <span className={cn("mr-2 font-medium", l.speaker === "Remi" ? "text-accent" : l.speaker === "Payer" ? "text-accent-2" : "text-warn")}>{l.speaker === "Payer" ? "You" : l.speaker}</span>
                  <span className="text-fg-2">
                    <Rich text={l.text} />
                  </span>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}
