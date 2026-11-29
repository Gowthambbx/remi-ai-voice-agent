/* LIVE mode: the same `Sim` contract as the scripted demo, driven by the relay (Gemini Live).
   Specialist socket: /ws/specialist  ·  REST: POST /api/calls */
import { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TOOLS } from "../data/mock";
import { MicHandle, PcmPlayer, parseFrame, startMic, wsUrl } from "./audio";
import { CallNote, Control, Ctx, Lang, Line, LiveExtras, LiveWhisper, Scenario, Sim, StartOpts, ToolState, VoiceState } from "./callSim";

const initialTools = () => Object.fromEntries(TOOLS.map((t) => [t.name, "pending" as ToolState]));

// One id per browser: the call you start is locked to it, so a second evaluator can watch but not take over or replace it.
const CLIENT_ID = (() => {
  let id = localStorage.getItem("remi.client");
  if (!id) {
    id = "web-" + Math.random().toString(36).slice(2, 10);
    localStorage.setItem("remi.client", id);
  }
  return id;
})();

export function LiveCallProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<LiveExtras["status"]>("connecting");
  const [callId, setCallId] = useState<string | null>(null);
  const [claimId, setClaimId] = useState("CLM-4471");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now() / 1000);
  const [lines, setLines] = useState<Line[]>([]);
  const [voice, setVoice] = useState<VoiceState>("idle");
  const [control, setControl] = useState<Control>("ended");
  const [stage, setStage] = useState("Not started");
  const [payerState, setPayerState] = useState<LiveExtras["payerState"]>("idle");
  const [payerConnected, setPayerConnected] = useState(false);
  const [paused, setPaused] = useState(false);
  const [decision, setDecision] = useState<string | null>(null);
  const [tools, setTools] = useState<Record<string, ToolState>>(initialTools);
  const [toolLog, setToolLog] = useState<Sim["toolLog"]>([]);
  const [latencies, setLatencies] = useState<number[]>([]);
  const [source, setSource] = useState<{ label: string; body: string } | null>(null);
  const [whisper, setWhisper] = useState<LiveWhisper | null>(null);
  const [handoffReason, setHandoffReason] = useState<string | null>(null);
  const [claim, setClaim] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [monitor, setMonitorState] = useState(false);
  const [micLive, setMicLive] = useState(false);
  const [lang, setLang] = useState<Lang>("Hinglish");
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [payerMode, setPayerMode] = useState<"ai" | "human">("ai");
  const [notes, setNotes] = useState<CallNote[]>([]);
  useEffect(() => {
    fetch("/api/notes")
      .then((r) => r.json())
      .then((n: CallNote[]) => setNotes(n.sort((a, b) => b.at.localeCompare(a.at))))
      .catch(() => {});
  }, []);
  const lastStart = useRef<StartOpts>({ payer: "ai", scenario: "timely-filing" });

  useEffect(() => {
    const load = () =>
      fetch("/api/scenarios")
        .then((r) => r.json())
        .then(setScenarios)
        .catch(() => setTimeout(load, 3000));
    load();
  }, []);

  const ws = useRef<WebSocket | null>(null);
  const player = useRef<PcmPlayer | null>(null);
  const mic = useRef<MicHandle | null>(null);
  const levelRef = useRef(0);
  const monitorRef = useRef(false);
  const startedRef = useRef<number | null>(null);
  startedRef.current = startedAt;

  // clock
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now() / 1000), 500);
    return () => clearInterval(t);
  }, []);

  // visualizer level = whatever is being heard (Remi or people)
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      levelRef.current = Math.max(player.current?.level.current ?? 0, mic.current?.level.current ?? 0);
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, []);

  const send = useCallback((data: object) => {
    if (ws.current?.readyState === WebSocket.OPEN) ws.current.send(JSON.stringify(data));
  }, []);

  const setMonitor = useCallback((on: boolean) => {
    monitorRef.current = on;
    setMonitorState(on);
    player.current?.resume();
    player.current?.setVolume(on ? 1 : 0);
  }, []);

  const stopMic = useCallback(() => {
    mic.current?.stop();
    mic.current = null;
    setMicLive(false);
  }, []);

  const startSpecialistMic = useCallback(async () => {
    if (mic.current) return;
    try {
      mic.current = await startMic((pcm) => {
        if (ws.current?.readyState === WebSocket.OPEN) ws.current.send(pcm);
      });
      setMicLive(true);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  const resetCall = useCallback(() => {
    setLines([]);
    setTools(initialTools());
    setToolLog([]);
    setLatencies([]);
    setSource(null);
    setWhisper(null);
    setHandoffReason(null);
    setClaim(null);
    setDecision(null);
    setError(null);
    setPaused(false);
  }, []);

  // socket
  useEffect(() => {
    let alive = true;
    let retry = 0;
    player.current = new PcmPlayer();
    player.current.setVolume(0);

    const connect = () => {
      const s = new WebSocket(wsUrl(`/ws/specialist?client=${CLIENT_ID}`));
      s.binaryType = "arraybuffer";
      ws.current = s;
      s.onopen = () => setStatus("ready");
      s.onclose = () => {
        if (!alive) return;
        setStatus("offline");
        retry = window.setTimeout(connect, 2000);
      };
      s.onmessage = (ev) => {
        if (typeof ev.data !== "string") {
          const f = parseFrame(ev.data as ArrayBuffer);
          if (f.kind === 3) return; // our own voice echoed: never
          player.current?.play(f.pcm, f.rate, f.kind);
          return;
        }
        const e = JSON.parse(ev.data);
        switch (e.type) {
          case "hello":
            setPayerConnected(!!e.payerConnected);
            break;
          case "payer":
            setPayerConnected(!!e.connected);
            break;
          case "snapshot": {
            const c = e.call;
            setCallId(c.id);
            setClaimId(c.claimId);
            setStartedAt(c.startedAt);
            setLines(c.lines);
            setVoice(c.voice);
            setControl(c.control);
            setStage(c.stage);
            setPayerState(c.payerState);
            setPaused(c.paused);
            setDecision(c.decision);
            setTools({ ...initialTools(), ...c.tools });
            setLatencies(c.latencies ?? []);
            setSource(c.source);
            setWhisper(c.whisper);
            setClaim(c.claimWritten ? c.claim : null);
            if (c.payerMode) setPayerMode(c.payerMode);
            setHandoffReason(c.handoffReason || null);
            break;
          }
          case "state":
            setVoice(e.voice);
            setControl(e.control);
            setStage(e.stage);
            setPayerState(e.payerState);
            setPaused(e.paused);
            setDecision(e.decision);
            if (e.control === "ended") stopMic();
            break;
          case "line":
            setLines((ls) => {
              const i = ls.findIndex((l) => l.uid === e.line.uid);
              if (i === -1) return [...ls, e.line];
              const copy = ls.slice();
              copy[i] = e.line;
              return copy;
            });
            break;
          case "tool":
            setTools((t) => ({ ...t, [e.name]: e.state }));
            setToolLog((l) => [{ name: e.name, at: Math.round(Date.now() / 1000 - (startedRef.current ?? Date.now() / 1000)), state: e.state }, ...l].slice(0, 40));
            break;
          case "latency":
            setLatencies((l) => [...l.slice(-19), e.ms]);
            break;
          case "source":
            setSource(e.source);
            break;
          case "claim":
            setClaim(e.claim);
            break;
          case "note":
            setNotes((n) => [e.note, ...n.filter((x) => x.callId !== e.note.callId)]);
            break;
          case "whisper":
            setWhisper(e.whisper);
            break;
          case "handoff":
            setHandoffReason(e.reason);
            break;
          case "flush":
            player.current?.flush(1); // barge-in cuts Remi only, never the rep
            break;
          case "error":
            setError(e.message);
            break;
        }
      };
    };
    connect();
    return () => {
      alive = false;
      clearTimeout(retry);
      ws.current?.close();
      player.current?.close();
      stopMic();
    };
  }, [stopMic]);

  const start = useCallback(
    async (opts: StartOpts) => {
      lastStart.current = opts;
      resetCall();
      player.current?.resume();
      setPayerMode(opts.payer);
      setError(null);
      try {
        const r = await fetch("/api/calls", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ payer: opts.payer, scenario: opts.scenario, claim_id: "CLM-4471", lock: CLIENT_ID }) });
        if (!r.ok) {
          const detail = await r.json().then((j) => j.detail).catch(() => null);
          throw new Error(detail || `Error ${r.status}`);
        }
      } catch (err) {
        setError((err as Error).message || String(err));
      }
    },
    [resetCall],
  );

  const control_ = useCallback((action: string) => send({ type: "control", action }), [send]);

  const approval: Sim["approval"] =
    decision === "approved" ? "approved" : decision === "declined" ? "rejected" : control === "handoff" || (control === "human" && handoffReason) ? "pending" : "none";

  const api: Sim = useMemo(
    () => ({
      mode: "live" as const,
      lines,
      voice,
      control,
      stage,
      elapsed: startedAt ? Math.max(0, Math.floor(now - startedAt)) : 0,
      latency: latencies.length ? latencies[latencies.length - 1] : null,
      latencies,
      confidence: Number.NaN, // Gemini Live gives no confidence score; the UI shows "—"
      tools,
      toolLog,
      muted,
      paused,
      approval,
      claimWritten: !!claim,
      lang,
      source: source?.label ?? null,
      setLang,
      toggleMute: () =>
        setMuted((m) => {
          mic.current?.setEnabled(m);
          return !m;
        }),
      togglePause: () => control_("pause"),
      interrupt: () => control_("interrupt"),
      takeOver: () => {
        control_("takeover");
        setMonitor(true);
        startSpecialistMic();
      },
      resume: () => {
        control_("return");
        stopMic();
      },
      approve: () => {
        control_("approve");
        stopMic();
      },
      reject: () => {
        control_("reject");
        stopMic();
      },
      end: () => {
        control_("end");
        stopMic();
      },
      restart: () => start(lastStart.current),
      skipToHandoff: () => {},
      live: {
        status,
        inCall: !!callId && control !== "ended",
        callId,
        claimId,
        payerConnected,
        payerState,
        error,
        whisper,
        handoffReason,
        claim,
        sourceBody: source?.body ?? null,
        monitor,
        setMonitor,
        duck: (on: boolean) => player.current?.setVolume(monitorRef.current ? (on ? 0.25 : 1) : 0),
        start,
        scenarios,
        payerMode,
        notes,
        levelRef,
        micLive,
      },
    }),
    [lines, voice, control, stage, startedAt, now, latencies, tools, toolLog, muted, paused, approval, claim, lang, source, status, callId, claimId, payerConnected, payerState, error, whisper, handoffReason, monitor, micLive, scenarios, payerMode, notes, control_, setMonitor, startSpecialistMic, stopMic, start],
  );

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

// a saved choice wins; otherwise the hosted site opens Live and localhost opens the demo
export const getMode = (): "demo" | "live" => {
  const saved = localStorage.getItem("remi.mode");
  if (saved === "live" || saved === "demo") return saved;
  return /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? "demo" : "live";
};
export const setMode = (m: "demo" | "live") => {
  localStorage.setItem("remi.mode", m);
  window.location.reload();
};
