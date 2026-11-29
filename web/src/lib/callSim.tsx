/* Demo call simulator. Plays a SCRIPTED call on a SIMULATED payer line — not a real phone call.
   Later this context is where the real relay (Gemini Live WebSocket) will plug in. */
import { ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { DEMO_SCRIPT, DEMO_SCRIPT_AFTER, ScriptLine, TOOLS } from "../data/mock";

export type VoiceState = "listening" | "processing" | "speaking" | "hold" | "idle";
export type Control = "remi" | "handoff" | "human" | "ended";
export type ToolState = "pending" | "executing" | "done";
export type Lang = "Hinglish" | "Tanglish" | "Kanglish";

export interface Line extends ScriptLine {
  uid: number;
  at: number; // elapsed seconds
}

export interface WhisperText {
  key: string;
  next: string;
  missing?: string;
}
export interface LiveWhisper {
  hinglish?: WhisperText;
  tanglish?: WhisperText;
  kanglish?: WhisperText;
  english?: WhisperText;
}

export interface Scenario {
  id: string;
  title: string;
  claimId: string;
  payer: string;
  rep: string;
  expect: string;
  complexity?: "Standard" | "Complex";
  kind?: "autonomous" | "handoff";
}
export interface CallNote {
  callId: string;
  claimId: string;
  at: string;
  author: string;
  text: string;
  decisionBy: string | null;
  tookOver: boolean;
  durationSec: number;
  transcript: string[];
}
export interface StartOpts {
  payer: "ai" | "human";
  scenario: string;
}

/** Extra state that only exists when a real Gemini Live call is connected. */
export interface LiveExtras {
  status: "connecting" | "ready" | "offline";
  inCall: boolean;
  callId: string | null;
  claimId: string;
  payerConnected: boolean;
  payerState: "idle" | "ringing" | "connected" | "ended";
  error: string | null;
  whisper: LiveWhisper | null;
  handoffReason: string | null;
  claim: Record<string, unknown> | null;
  sourceBody: string | null;
  monitor: boolean;
  setMonitor: (on: boolean) => void;
  duck?: (on: boolean) => void;
  start: (opts: StartOpts) => void;
  scenarios: Scenario[];
  payerMode: "ai" | "human";
  notes: CallNote[];
  levelRef: React.MutableRefObject<number>;
  micLive: boolean;
}

export interface Sim {
  mode: "demo" | "live";
  live?: LiveExtras;
  lines: Line[];
  voice: VoiceState;
  control: Control;
  stage: string;
  elapsed: number;
  latency: number | null;
  latencies: number[];
  confidence: number;
  tools: Record<string, ToolState>;
  toolLog: { name: string; at: number; state: ToolState }[];
  muted: boolean;
  paused: boolean;
  approval: "none" | "pending" | "approved" | "rejected";
  claimWritten: boolean;
  lang: Lang;
  source: string | null;
  setLang: (l: Lang) => void;
  toggleMute: () => void;
  togglePause: () => void;
  interrupt: () => void;
  takeOver: () => void;
  resume: () => void;
  approve: () => void;
  reject: () => void;
  end: () => void;
  restart: () => void;
  skipToHandoff: () => void;
}

export const Ctx = createContext<Sim | null>(null);
export const useSim = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("useSim outside provider");
  return c;
};

const START_ELAPSED = 312;
const initialTools = () => Object.fromEntries(TOOLS.map((t) => [t.name, "pending" as ToolState]));

export function CallSimProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<Line[]>([]);
  const [idx, setIdx] = useState(0);
  const [after, setAfter] = useState<ScriptLine[] | null>(null);
  const [afterIdx, setAfterIdx] = useState(0);
  const [voice, setVoice] = useState<VoiceState>("idle");
  const [control, setControl] = useState<Control>("remi");
  const [stage, setStage] = useState("Dialing");
  const [elapsed, setElapsed] = useState(START_ELAPSED);
  const [latency, setLatency] = useState<number | null>(null);
  const [latencies, setLatencies] = useState<number[]>([]);
  const [confidence, setConfidence] = useState(0.9);
  const [tools, setTools] = useState<Record<string, ToolState>>(initialTools);
  const [toolLog, setToolLog] = useState<Sim["toolLog"]>([]);
  const [muted, setMuted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [approval, setApproval] = useState<Sim["approval"]>("none");
  const [claimWritten, setClaimWritten] = useState(false);
  const [lang, setLang] = useState<Lang>("Hinglish");
  const [source, setSource] = useState<string | null>(null);
  const uid = useRef(0);
  const timers = useRef<number[]>([]);
  const pausedRef = useRef(false);
  pausedRef.current = paused;
  const pending = useRef<null | (() => void)>(null);
  // gate continuations while paused, so pausing never replays or duplicates a line
  const gate = (fn: () => void) => () => {
    if (pausedRef.current) pending.current = fn;
    else fn();
  };
  const elapsedRef = useRef(elapsed);
  elapsedRef.current = elapsed;

  const clearTimers = () => {
    timers.current.forEach((t) => clearTimeout(t));
    timers.current = [];
  };
  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  // call clock
  useEffect(() => {
    if (paused || control === "ended") return;
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [paused, control]);

  const runTool = useCallback((name: string) => {
    setTools((t) => ({ ...t, [name]: "executing" }));
    setToolLog((l) => [{ name, at: elapsedRef.current, state: "executing" as ToolState }, ...l]);
    // tool completion uses its own timer so script cleanups never leave a tool stuck "executing"
    window.setTimeout(() => {
      setTools((t) => ({ ...t, [name]: "done" }));
      setToolLog((l) => {
        const at = l.findIndex((y) => y.name === name && y.state === "executing");
        return l.map((x, i) => (i === at ? { ...x, state: "done" as ToolState } : x));
      });
      if (name === "write_claim_status") setClaimWritten(true);
    }, 1100);
  }, []);

  const pushLine = useCallback(
    (l: ScriptLine) => {
      const u = ++uid.current, at = elapsedRef.current;
      setLines((s) => [...s, { ...l, uid: u, at }]);
      setStage(l.stage);
      if (l.tool) runTool(l.tool);
      if (l.source) setSource(l.source);
      if (l.latencyMs) {
        setLatency(l.latencyMs);
        setLatencies((s) => [...s.slice(-11), l.latencyMs!]);
      }
    },
    [runTool],
  );

  // play one line with appropriate voice states
  const play = useCallback(
    (l: ScriptLine, onDone: () => void) => {
      const readMs = Math.min(5200, 1300 + l.text.length * 38);
      if (l.speaker === "Remi") {
        setVoice("processing");
        later(() => {
          pushLine(l);
          setVoice("speaking");
          setConfidence(0.86 + Math.random() * 0.08);
          later(() => {
            setVoice("listening");
            onDone();
          }, l.interrupted ? 1400 : readMs);
        }, l.latencyMs ?? 600);
      } else if (l.stage === "On hold") {
        pushLine(l);
        setVoice("hold");
        later(onDone, 4200);
      } else {
        pushLine(l);
        setVoice("listening");
        later(onDone, readMs);
      }
    },
    [pushLine],
  );

  // main script driver
  useEffect(() => {
    if (control !== "remi" || after) return;
    if (idx >= DEMO_SCRIPT.length) return;
    const l = DEMO_SCRIPT[idx];
    const startDelay = idx === 0 ? 900 : 350;
    later(() => {
      play(l, gate(() => {
        if (l.interrupted) {
          const u = ++uid.current, at = elapsedRef.current;
          setLines((s) => [...s, { speaker: "System", text: "Barge-in detected · Remi stopped speaking in 180 ms", stage: l.stage, uid: u, at }]);
        }
        if (l.handoff) {
          setControl("handoff");
          setApproval("pending");
          setConfidence(0.72);
          setVoice("idle");
          runTool("request_transfer");
          setStage("Approval required");
          return;
        }
        setIdx((i) => i + 1);
      }));
    }, startDelay);
    return clearTimers;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, control, after]);

  // after-handoff driver
  useEffect(() => {
    if (!after || control === "ended") return;
    if (afterIdx >= after.length) {
      later(() => {
        setControl("ended");
        setVoice("idle");
        setStage("Call complete");
      }, 1600);
      return clearTimers;
    }
    const l = after[afterIdx];
    later(() => {
      play(l, gate(() => setAfterIdx((i) => i + 1)));
    }, 500);
    return clearTimers;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [after, afterIdx, control]);

  const sysLine = (text: string, stg?: string) => {
    const u = ++uid.current, at = elapsedRef.current;
    setLines((s) => [...s, { speaker: "System", text, stage: stg ?? "", uid: u, at }]);
  };

  const api: Sim = useMemo(
    () => ({
      mode: "demo" as const,
      lines,
      voice,
      control,
      stage,
      elapsed,
      latency,
      latencies,
      confidence,
      tools,
      toolLog,
      muted,
      paused,
      approval,
      claimWritten,
      lang,
      source,
      setLang,
      toggleMute: () => setMuted((m) => !m),
      togglePause: () => {
        const next = !pausedRef.current;
        pausedRef.current = next;
        setPaused(next);
        if (!next && pending.current) {
          const fn = pending.current;
          pending.current = null;
          fn();
        }
      },
      interrupt: () => {
        if (voice !== "speaking") {
          sysLine("Nothing to interrupt · Remi is not speaking");
          return;
        }
        clearTimers();
        setVoice("listening");
        sysLine("Specialist interrupted Remi · Remi yielded the turn");
        later(() => setIdx((i) => i + 1), 600);
      },
      takeOver: () => {
        clearTimers();
        setControl("human");
        setVoice("listening");
        setStage("Specialist in control");
        sysLine("Warm transfer complete · specialist has control · Remi whispering", "Specialist in control");
        if (tools.request_transfer === "pending") runTool("request_transfer");
      },
      resume: () => {
        sysLine("Remi resumed the call", stage);
        setControl("remi");
        setApproval((a) => (a === "pending" ? "none" : a));
      },
      approve: () => {
        setApproval("approved");
        setControl("human");
        setStage("Specialist in control");
        sysLine("Decision recorded · Reprocessing APPROVED by specialist (Gowtham R)", "Specialist in control");
        setAfter(DEMO_SCRIPT_AFTER);
        setAfterIdx(0);
      },
      reject: () => {
        setApproval("rejected");
        setControl("human");
        sysLine("Decision recorded · Reprocessing DECLINED by specialist · appeal path selected", "Specialist in control");
        setAfter([
          { speaker: "Payer", text: "Understood. Claim stays [[warn:denied]]. Appeal reference [[ok:APL-20914]].", stage: "Specialist in control" },
          { speaker: "System", text: "Appeal follow-up task created", stage: "Wrap-up", tool: "create_task" },
        ]);
        setAfterIdx(0);
      },
      end: () => {
        clearTimers();
        setControl("ended");
        setVoice("idle");
        setStage("Call ended");
        sysLine("Call ended by specialist");
      },
      skipToHandoff: () => {
        if (control !== "remi" || after) return;
        clearTimers();
        pending.current = null;
        pausedRef.current = false;
        setPaused(false);
        const seen = new Set(lines.map((x) => x.text));
        DEMO_SCRIPT.slice(idx).forEach((l) => {
          if (seen.has(l.text)) return;
          pushLine(l);
          if (l.interrupted) {
            uid.current += 1;
            const u = uid.current;
            setLines((s) => [...s, { speaker: "System", text: "Barge-in detected · Remi stopped speaking in 180 ms", stage: l.stage, uid: u, at: elapsedRef.current }]);
          }
        });
        setIdx(DEMO_SCRIPT.length);
        setControl("handoff");
        setApproval("pending");
        setConfidence(0.72);
        setVoice("idle");
        runTool("request_transfer");
        setStage("Approval required");
      },
      restart: () => {
        clearTimers();
        setLines([]);
        setIdx(0);
        setAfter(null);
        setAfterIdx(0);
        setVoice("idle");
        setControl("remi");
        setStage("Dialing");
        setElapsed(START_ELAPSED);
        setLatency(null);
        setLatencies([]);
        setTools(initialTools());
        setToolLog([]);
        setPaused(false);
        pausedRef.current = false;
        pending.current = null;
        setApproval("none");
        setClaimWritten(false);
        setSource(null);
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lines, voice, control, stage, elapsed, latency, latencies, confidence, tools, toolLog, muted, paused, approval, claimWritten, lang, source, idx, after],
  );

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}
