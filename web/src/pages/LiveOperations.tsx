import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  BookMarked,
  Building2,
  Gauge,
  Hand,
  Headphones,
  Mic,
  MicOff,
  Pause,
  PhoneOff,
  Play,
  RotateCcw,
  Signal,
  Timer,
  Waves,
  ExternalLink,
  PhoneCall,
  Zap,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Spark } from "../components/analytics/charts";
import { ToolGrid } from "../components/live-operations/ToolLog";
import { VoiceCommand } from "../components/live-operations/VoiceCommand";
import { Avatar, Badge, Button, Confidence, Segmented, Select, cn, useToast } from "../components/shared/ui";
import { setMode } from "../lib/liveCall";
import { Transcript } from "../components/transcript/Transcript";
import { RemiVisualizer, useMicLevel } from "../components/voice-visualizer/RemiVisualizer";
import { CLAIMS, LIVE_CALLS, PLAYBOOKS, fmtDur, fmtUSD } from "../data/mock";
import { useSim } from "../lib/callSim";
import { statusTone } from "./Overview";

const STAGES = ["Dialing", "IVR menu", "On hold", "Verification", "Status capture", "Decision", "Wrap-up"];

export function useExtracted() {
  const sim = useSim();
  return useMemo(() => {
    const all = sim.lines.map((l) => l.text).join(" ");
    const low = all.toLowerCase();
    const decision = sim.approval === "approved" ? "Approved by specialist" : sim.approval === "rejected" ? "Declined by specialist" : sim.approval === "pending" ? "Awaiting specialist" : null;
    if (sim.mode === "live") {
      const c = (sim.live?.claim ?? {}) as Record<string, string | undefined>;
      const ref = all.match(/\b(?:REF|APL)[-\s]?\d{4,6}\b/i)?.[0];
      const days = low.match(/\b(\d{1,2}|fourteen|ten|thirty)\s+(?:business\s+)?days\b/)?.[0];
      return {
        denial: low.includes("timely filing") ? "Timely filing" : null,
        proof: low.includes("clearinghouse") || all.includes("55120") ? "Clearinghouse ACK · Sep 2" : null,
        decision,
        reference: c.reference ?? ref ?? null,
        timeline: c.timeline ?? days ?? null,
        status: c.status ?? (low.includes("denied") ? "Denied" : "Unknown"),
      };
    }
    return {
      denial: all.includes("timely filing") ? "Timely filing" : null,
      proof: all.includes("ACK-55120") ? "Clearinghouse ACK · Sep 2" : null,
      decision,
      reference: all.includes("REF-88213") ? "REF-88213" : all.includes("APL-20914") ? "APL-20914" : null,
      timeline: all.includes("14 days") ? "14 days" : null,
      status: sim.claimWritten ? "Reprocessing" : all.includes("denied") ? "Denied" : "Unknown",
    };
  }, [sim.lines, sim.approval, sim.claimWritten, sim.mode, sim.live?.claim]);
}

function intentFor(stage: string) {
  return (
    {
      Dialing: "Place call to payer",
      "IVR menu": "Navigate phone menu",
      "On hold": "Wait for representative",
      Verification: "Authenticate provider & claim",
      "Status capture": "Capture claim status & denial reason",
      Decision: "Payer requests a money decision",
      "Approval required": "Payer requests a money decision",
      "Specialist in control": "Specialist negotiating · Remi assisting",
      "Wrap-up": "Write results & create follow-up",
      "Call complete": "Call complete",
      "Call ended": "Call ended",
    } as Record<string, string>
  )[stage] ?? stage;
}

export default function LiveOperations() {
  const sim = useSim();
  const nav = useNavigate();
  const toast = useToast();
  const [micOn, setMicOn] = useState(false);
  const level = useMicLevel(micOn && !sim.muted && sim.mode === "demo");
  const live = sim.live;
  const isLive = sim.mode === "live";
  const [payerSrc, setPayerSrc] = useState<"ai" | "human">(() => (localStorage.getItem("remi.payer") === "human" ? "human" : "ai"));
  const [scenario, setScenario] = useState("timely-filing");
  const claim = CLAIMS[0];
  const playbook = PLAYBOOKS[0];
  const ex = useExtracted();

  const humanish = sim.control === "handoff" || sim.control === "human";
  const vizState = humanish ? "human" : sim.voice;
  const stageIdx = Math.max(
    0,
    STAGES.indexOf(sim.stage === "Approval required" ? "Decision" : sim.stage === "Specialist in control" ? "Decision" : sim.stage === "Call complete" || sim.stage === "Call ended" ? "Wrap-up" : sim.stage),
  );
  const big =
    sim.control === "handoff"
      ? "APPROVAL REQUIRED"
      : sim.control === "human"
        ? "SPECIALIST IN CONTROL"
        : sim.control === "ended"
          ? isLive && sim.lines.length === 0
            ? "READY FOR A LIVE CALL"
            : "CALL COMPLETE"
          : sim.paused
            ? "PAUSED"
            : { listening: "REMI IS LISTENING", processing: "REMI IS THINKING", speaking: "REMI IS SPEAKING", hold: "ON HOLD · WAITING", idle: "CONNECTING" }[sim.voice];

  const queue = LIVE_CALLS.map((c, i) =>
    i === 0 ? { ...c, startedSecAgo: sim.elapsed, status: (humanish ? "Handoff" : sim.voice === "hold" ? "On hold" : sim.control === "ended" ? "Wrapping up" : sim.voice === "speaking" ? "Speaking" : "Calling") as typeof c.status } : c,
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* call header */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-line bg-bg-2/40 px-4 py-3 md:px-6">
        <div className="flex items-center gap-3">
          <span className={cn("grid size-8 place-items-center rounded-md border", humanish ? "border-warn/30 bg-warn/10 text-warn" : "border-accent/30 bg-accent/10 text-accent")}>
            <Waves size={15} />
          </span>
          <div className="leading-tight">
            <div className="flex items-center gap-2 text-[14px] font-medium">
              {isLive ? live?.callId ?? "No live call" : "CALL-90412"} <span className="text-fg-3">·</span> <span className="font-mono text-[13px]">{isLive ? live?.claimId : "CLM-4471"}</span> <span className="text-fg-3">·</span> Aetna
            </div>
            <div className="text-[11.5px] text-fg-3">
              {isLive ? "Live Gemini call · payer played in the browser payer line, not a real phone call" : "Simulated payer line · scripted demo, not a real phone call"}
            </div>
          </div>
        </div>
        <Badge tone={humanish ? "warn" : "accent"} live={sim.control !== "ended"}>
          {humanish ? "Mode B · Human assist" : "Mode A · Autonomous"}
        </Badge>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Segmented
            size="sm"
            value={sim.mode}
            onChange={(m) => setMode(m)}
            options={[
              { value: "demo", label: "Demo script" },
              { value: "live", label: "Live Gemini" },
            ]}
          />
          {isLive ? (
            <>
              <Badge tone={live?.status === "ready" ? "ok" : "crit"} dot>
                Relay {live?.status === "ready" ? "online" : "offline"}
              </Badge>
              <Badge tone={payerSrc === "ai" || live?.payerConnected ? "ok" : "warn"} dot>
                {payerSrc === "ai" ? "Payer · AI simulator" : `Payer tab ${live?.payerConnected ? "open" : "not open"}`}
              </Badge>
              <Button size="sm" variant={live?.monitor ? "secondary" : "ghost"} icon={<Headphones size={13} />} onClick={() => live?.setMonitor(!live.monitor)}>
                {live?.monitor ? "Sound on" : "Sound off"}
              </Button>
              <Button
                size="sm"
                variant="primary"
                icon={<PhoneCall size={13} />}
                disabled={live?.status !== "ready" || (payerSrc === "human" && !live?.payerConnected)}
                onClick={() => {
                  live?.setMonitor(true);
                  live?.start({ payer: payerSrc, scenario });
                  toast({
                    title: "Starting live call",
                    body: payerSrc === "ai" ? "Remi checks the claim and playbook, then dials. The AI payer answers by itself." : "Remi dials the payer tab. Answer it there.",
                    tone: "accent",
                  });
                }}
              >
                {live?.inCall ? "Restart call" : "Start live call"}
              </Button>
            </>
          ) : (
            <Button
              size="sm"
              variant="ghost"
              icon={<RotateCcw size={13} />}
              onClick={() => {
                sim.restart();
                toast({ title: "Demo call restarted", body: "CLM-4471 · Aetna simulated line", tone: "accent" });
              }}
            >
              Restart demo
            </Button>
          )}
        </div>
      </div>
      {!isLive && (
        <div className="flex flex-wrap items-center gap-3 border-b border-warn/20 bg-warn/[0.07] px-6 py-3 text-[13px]">
          <span className="font-semibold text-warn">You're watching the scripted demo.</span>
          <span className="text-fg-2">Nothing here uses a mic: it's a pre-written call with fake lines. To talk to the real Remi (Gemini voice), switch to Live.</span>
          <Button size="sm" variant="warn" className="ml-auto" icon={<Mic size={13} />} onClick={() => setMode("live")}>
            Switch to Live Gemini
          </Button>
        </div>
      )}
      {isLive && (
        <div className="border-b border-line bg-accent/[0.03] px-4 py-3 md:px-6">
          <VoiceCommand
            disabled={live?.status !== "ready"}
            onCall={(sc) => {
              setScenario(sc);
              setPayerSrc("ai");
              live?.setMonitor(true);
              live?.start({ payer: "ai", scenario: sc });
              toast({ title: "Remi is starting the call", body: "Checking the claim and playbook, then dialing.", tone: "accent" });
            }}
          />
        </div>
      )}
      {isLive && (
        <div className="flex flex-wrap items-center gap-3 border-b border-line bg-bg/40 px-4 py-2.5 md:px-6">
          <span className="label">Payer</span>
          <Segmented
            size="sm"
            value={payerSrc}
            onChange={(v) => {
              setPayerSrc(v);
              localStorage.setItem("remi.payer", v);
            }}
            options={[
              { value: "ai", label: "AI payer (Gemini rep)" },
              { value: "human", label: "Person in payer tab" },
            ]}
          />
          {payerSrc === "ai" ? (
            <>
              <span className="label ml-2">Scenario</span>
              <Select
                value={scenario}
                onChange={setScenario}
                className="max-w-[420px]"
                options={(live?.scenarios.length ? live.scenarios : [{ id: "timely-filing", title: "Timely-filing denial → reprocessing needs approval" } as const]).map((x) => ({
                  value: x.id,
                  label: `${"complexity" in x && x.complexity === "Complex" ? "◆ " : ""}${x.title}`,
                }))}
              />
              {(() => {
                const cur = live?.scenarios.find((x) => x.id === scenario);
                return cur ? (
                  <span className="flex flex-wrap items-center gap-2 text-[12px] text-fg-3">
                    <Badge tone={cur.complexity === "Complex" ? "warn" : "neutral"}>{cur.complexity ?? "Standard"}</Badge>
                    <Badge tone={cur.kind === "handoff" ? "accent" : "ok"}>{cur.kind === "handoff" ? "Needs you" : "Remi alone"}</Badge>
                    {cur.claimId} · {cur.payer} · {cur.expect}
                  </span>
                ) : null;
              })()}
            </>
          ) : (
            <Button size="sm" variant="ghost" icon={<ExternalLink size={13} />} onClick={() => window.open("/payer", "remi-payer")}>
              Open payer line
            </Button>
          )}
        </div>
      )}
      {isLive && live?.error && (
        <div className="flex items-center gap-3 border-b border-crit/20 bg-crit/[0.06] px-6 py-2.5 text-[12.5px] text-crit">
          <AlertTriangle size={14} /> {live.error}
        </div>
      )}

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[248px_1fr] xl:grid-cols-[248px_1fr_330px] 2xl:grid-cols-[280px_1fr_360px]">
        {/* LEFT · queue */}
        <aside className="scroll-thin hidden min-h-0 overflow-y-auto border-r border-line lg:block">
          <div className="flex items-center justify-between px-4 pb-2 pt-4">
            <span className="label">Call queue</span>
            <span className="num text-[11px] text-fg-3">
              {queue.filter((q) => q.status !== "Queued").length} live · {queue.filter((q) => q.status === "Queued").length} queued
            </span>
          </div>
          <div className="flex flex-col gap-1 px-2 pb-4">
            {queue.map((c, i) => {
              const spec = c.specialist.split(" ").map((p) => p[0]).join("");
              return (
                <button
                  key={c.id}
                  onClick={() => {
                    if (i === 0) return;
                    if (c.status === "Handoff") nav("/assist");
                    else if (c.status === "Queued") toast({ title: `${c.claimId} is queued`, body: "Remi dials it after the current call. Reorder is coming with the backend.", tone: "neutral" });
                    else toast({ title: `Observing ${c.claimId}`, body: "Only CALL-90412 streams in this demo.", tone: "neutral" });
                  }}
                  className={cn(
                    "group relative rounded-lg border p-3 text-left transition-all",
                    i === 0 ? "border-accent/30 bg-accent/[0.06] shadow-[0_0_0_1px_rgb(130_117_255/0.08)_inset]" : "border-transparent hover:border-line hover:bg-ink/[0.02]",
                  )}
                >
                  {i === 0 && <span className="absolute bottom-3 left-0 top-3 w-[2px] rounded-full bg-accent" />}
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[12px] text-fg">{c.claimId}</span>
                    <Badge tone={statusTone(c.status)} live={c.status !== "Queued" && c.status !== "On hold"}>
                      {c.status}
                    </Badge>
                  </div>
                  <div className="mt-1.5 text-[12.5px] text-fg-2">{c.payer}</div>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-fg-3">
                    <span className="flex items-center gap-1.5">
                      <Avatar initials={spec} size={16} tone={c.mode === "Human Assist" ? "warn" : "accent"} />
                      {c.specialist}
                    </span>
                    <span className="num">{c.status === "Queued" ? "—" : fmtDur(c.startedSecAgo)}</span>
                  </div>
                  <div className="mt-1.5 text-[11px] text-fg-3">{c.mode}</div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* CENTER */}
        <section className="flex min-h-0 min-w-0 flex-col">
          <div className="scroll-thin min-h-0 flex-1 overflow-y-auto p-4 md:p-5">
            {/* visualizer stage */}
            <div className={cn("card relative overflow-hidden transition-colors duration-700", humanish && "border-warn/20")}>
              <div className="grid-bg pointer-events-none absolute inset-0 opacity-50 [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" />
              <div className="relative h-[300px] md:h-[360px]">
                <RemiVisualizer state={vizState} levelRef={isLive ? live?.levelRef : micOn ? level : undefined} paused={sim.paused} />
                {/* top-left stats */}
                <div className="absolute left-4 top-4 flex flex-col gap-2">
                  <Chip icon={<Timer size={12} />} label="Duration" value={fmtDur(sim.elapsed)} />
                  <Chip icon={<Signal size={12} />} label="Connection" value={sim.control === "ended" ? "Closed" : "Stable · 24 kHz"} tone={sim.control === "ended" ? "neutral" : "ok"} />
                </div>
                <div className="absolute right-4 top-4 flex flex-col items-end gap-2">
                  <Chip icon={<Zap size={12} />} label="Latency" value={sim.latency ? `${sim.latency} ms` : "—"} tone={sim.latency && sim.latency < 900 ? "ok" : "neutral"} />
                  <Chip icon={<Gauge size={12} />} label="Confidence" value={isLive ? "—" : sim.confidence.toFixed(2)} tone={isLive ? "neutral" : sim.confidence > 0.84 ? "ok" : "warn"} />
                </div>
                {/* state label */}
                <div className="absolute inset-x-0 bottom-4 flex flex-col items-center">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={big}
                      initial={{ opacity: 0, y: 6, letterSpacing: "0.3em" }}
                      animate={{ opacity: 1, y: 0, letterSpacing: "0.18em" }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.35 }}
                      className={cn("text-[12px] font-semibold", humanish ? "text-warn" : "text-fg")}
                    >
                      {big}
                    </motion.div>
                  </AnimatePresence>
                  <div className="mt-1 text-[11.5px] text-fg-3">{intentFor(sim.stage)}</div>
                </div>
              </div>
              {/* stage stepper */}
              <div className="relative flex items-center gap-1 overflow-x-auto border-t border-line px-4 py-3">
                {STAGES.map((s, i) => (
                  <div key={s} className="flex shrink-0 items-center gap-1">
                    <div
                      className={cn(
                        "flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] transition-colors",
                        i < stageIdx && "text-fg-2",
                        i === stageIdx && (humanish ? "bg-warn/10 text-warn" : "bg-accent/10 text-accent-soft"),
                        i > stageIdx && "text-fg-3",
                      )}
                    >
                      <span className={cn("size-1.5 rounded-full", i < stageIdx ? "bg-ok" : i === stageIdx ? "bg-current" : "bg-ink/15")} />
                      {s}
                    </div>
                    {i < STAGES.length - 1 && <span className={cn("h-px w-4", i < stageIdx ? "bg-ok/40" : "bg-line")} />}
                  </div>
                ))}
              </div>
            </div>

            {/* handoff alert */}
            <AnimatePresence>
              {sim.control === "handoff" && (
                <motion.div
                  initial={{ opacity: 0, y: 10, height: 0 }}
                  animate={{ opacity: 1, y: 0, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="mt-4 flex flex-col gap-4 rounded-[10px] border border-warn/30 bg-[linear-gradient(90deg,rgb(245_185_92/0.1),rgb(245_185_92/0.03))] p-4 sm:flex-row sm:items-center">
                    <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-warn/15 text-warn">
                      <AlertTriangle size={18} />
                    </span>
                    <div className="flex-1">
                      <div className="text-[11px] font-semibold tracking-[0.14em] text-warn">APPROVAL REQUIRED · MONEY DECISION</div>
                      <div className="mt-1 text-[13.5px] text-fg">
                        {isLive && live?.handoffReason ? `${live.handoffReason} ` : "The payer asks whether you approve reprocessing CLM-4471. "}Remi never makes money decisions.
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button onClick={() => nav("/assist")}>Open whisper view</Button>
                      <Button variant="warn" icon={<Headphones size={14} />} onClick={() => { sim.takeOver(); toast({ title: "You have the call", body: "Remi transferred with full context and is whispering.", tone: "warn" }); }}>
                        Take over call
                      </Button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {isLive && !live?.inCall && sim.lines.length === 0 && (
              <div className="card mt-4 p-5">
                <div className="label mb-2">Start a live Gemini call</div>
                <ol className="space-y-1.5 text-[13px] leading-relaxed text-fg-2">
                  <li><span className="num mr-2 text-fg-3">1</span>Pick a <b className="text-fg">scenario</b> above. The AI payer (a simulated insurance rep with a synthetic voice) answers by itself; no second tab needed.</li>
                  <li><span className="num mr-2 text-fg-3">2</span>Click <b className="text-fg">Start live call</b>. Remi checks the claim and playbook, dials, and talks to the rep with real Gemini voice. Turn <b className="text-fg">Sound on</b> to hear both.</li>
                  <li><span className="num mr-2 text-fg-3">3</span>When Remi asks for a money decision, the screen turns amber: approve or reject on <b className="text-fg">Human Assist</b>. That's you, the specialist.</li>
                </ol>
                <div className="mt-3 text-[12px] text-fg-3">Live calls use Gemini Live on Vertex AI (us-central1) and are billed to your Google Cloud credit.</div>
              </div>
            )}
            {/* transcript */}
            <div className="card mt-4 flex min-h-[320px] flex-col">
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="label">Live transcript</span>
                  <Badge tone="ok" live>
                    Streaming
                  </Badge>
                </div>
                <div className="flex items-center gap-3 text-[11px] text-fg-3">
                  <span className="flex items-center gap-1.5">
                    <mark className="fact">fact</mark> extracted
                  </span>
                  <span>EN · payer line</span>
                </div>
              </div>
              <Transcript lines={sim.lines} typing={sim.voice === "processing" ? "Remi" : null} className="max-h-[440px] flex-1" />
            </div>

            {/* mobile/laptop intelligence (when right column hidden) */}
            <div className="mt-4 xl:hidden">
              <Intelligence ex={ex} claim={claim} playbook={playbook} />
            </div>
          </div>

          {/* CONTROL BAR */}
          <div className="border-t border-line bg-bg/85 px-4 py-3 backdrop-blur-xl md:px-5">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant={sim.muted ? "danger" : "secondary"}
                icon={sim.muted ? <MicOff size={14} /> : <Mic size={14} />}
                onClick={() => {
                  sim.toggleMute();
                  toast({ title: sim.muted ? "Specialist mic unmuted" : "Specialist mic muted", tone: "neutral" });
                }}
              >
                {sim.muted ? "Unmute" : "Mute"}
              </Button>
              <Button icon={<Hand size={14} />} disabled={sim.control !== "remi"} onClick={sim.interrupt}>
                Interrupt Remi
              </Button>
              <Button icon={sim.paused ? <Play size={14} /> : <Pause size={14} />} disabled={sim.control === "ended"} onClick={sim.togglePause}>
                {sim.paused ? "Resume" : "Pause"}
              </Button>
              <div className="hidden items-center gap-2 pl-2 text-[11.5px] text-fg-3 md:flex">
                <span>Latency</span>
                <Spark data={sim.latencies.length ? sim.latencies : [800, 780, 790]} color="#39D6A0" width={70} height={20} />
              </div>
              <div className="ml-auto flex gap-2">
                <Button
                  variant={sim.control === "handoff" ? "warn" : sim.control === "human" ? "secondary" : "primary"}
                  size="md"
                  className={cn(sim.control === "handoff" && "animate-pulse")}
                  icon={<Headphones size={14} />}
                  disabled={sim.control === "ended"}
                  onClick={() => {
                    if (sim.control === "human") {
                      sim.resume();
                      toast({ title: "Remi resumed the call", tone: "accent" });
                    } else {
                      sim.takeOver();
                      toast({ title: "You have the call", body: "Warm transfer with context · Remi now whispers.", tone: "warn" });
                    }
                  }}
                >
                  {sim.control === "human" ? "Return to Remi" : "Take over call"}
                </Button>
                <Button
                  variant="danger"
                  icon={<PhoneOff size={14} />}
                  disabled={sim.control === "ended"}
                  onClick={() => {
                    sim.end();
                    toast({ title: "Call ended", body: "Transcript and audit log saved (demo).", tone: "crit" });
                  }}
                >
                  End call
                </Button>
              </div>
            </div>
          </div>
        </section>

        {/* RIGHT · intelligence */}
        <aside className="scroll-thin hidden min-h-0 overflow-y-auto border-l border-line p-4 xl:block">
          <Intelligence ex={ex} claim={claim} playbook={playbook} />
        </aside>
      </div>
    </div>
  );
}

function Chip({ icon, label, value, tone = "neutral" }: { icon: React.ReactNode; label: string; value: string; tone?: "ok" | "warn" | "neutral" }) {
  return (
    <div className="flex items-center gap-2 rounded-md border border-line bg-bg/70 px-2.5 py-1.5 backdrop-blur-sm">
      <span className="text-fg-3">{icon}</span>
      <span className="text-[10.5px] uppercase tracking-wider text-fg-3">{label}</span>
      <span className={cn("num text-[12px] font-medium", tone === "ok" ? "text-ok" : tone === "warn" ? "text-warn" : "text-fg")}>{value}</span>
    </div>
  );
}

function Panel({ title, right, children }: { title: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="card mb-3 p-4">
      <div className="mb-3 flex items-center justify-between">
        <span className="label">{title}</span>
        {right}
      </div>
      {children}
    </div>
  );
}

function Row({ k, v, highlight }: { k: string; v: React.ReactNode; highlight?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5 text-[12.5px]">
      <span className="text-fg-3">{k}</span>
      <motion.span key={String(v)} initial={highlight ? { backgroundColor: "rgba(130,117,255,0.25)" } : false} animate={{ backgroundColor: "rgba(130,117,255,0)" }} transition={{ duration: 1.4 }} className="rounded px-1 text-right text-fg">
        {v}
      </motion.span>
    </div>
  );
}

function Intelligence({ ex, claim, playbook }: { ex: ReturnType<typeof useExtracted>; claim: (typeof CLAIMS)[number]; playbook: (typeof PLAYBOOKS)[number] }) {
  const sim = useSim();
  const nav = useNavigate();
  return (
    <div className="grid gap-0 md:grid-cols-2 md:gap-3 xl:block">
      <Panel title="Current claim" right={<span className="font-mono text-[11.5px] text-fg-2">{claim.id}</span>}>
        <Row k="Patient" v={<span>{claim.patient} <span className="text-fg-3">(synthetic)</span></span>} />
        <Row k="Billed" v={fmtUSD(claim.billed)} />
        <Row k="Date of service" v="Aug 21, 2026" />
        <Row k="CPT" v={<span className="font-mono">{claim.cpt}</span>} />
      </Panel>

      <Panel title="Payer" right={<Building2 size={13} className="text-fg-3" />}>
        <Row k="Payer" v="Aetna" />
        <Row k="Line" v="Simulated · demo" />
        <Row k="Rep" v={sim.lines.some((l) => l.text.includes("Dana")) ? "Dana" : "—"} />
        <Row k="Avg hold" v="4.7 min" />
      </Panel>

      <Panel title="Understanding" right={<Confidence value={sim.confidence} compact />}>
        <div className="rounded-md border border-line bg-bg/60 p-2.5">
          <div className="text-[10.5px] uppercase tracking-wider text-fg-3">Current intent</div>
          <AnimatePresence mode="wait">
            <motion.div key={sim.stage} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-1 text-[13px] text-fg">
              {intentFor(sim.stage)}
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          <Badge tone="blue">Lang · EN</Badge>
          {sim.mode === "demo" ? <Badge tone={sim.confidence > 0.84 ? "ok" : "warn"}>Rep sentiment · {sim.confidence > 0.84 ? "cooperative" : "needs decision"}</Badge> : sim.live?.handoffReason ? <Badge tone="warn">Handoff · {sim.live.handoffReason}</Badge> : null}
        </div>
      </Panel>

      <Panel title="Extracted" right={<Badge tone="accent">Auto</Badge>}>
        <Row k="Claim status" v={ex.status} highlight />
        <Row k="Denial reason" v={ex.denial ?? "—"} highlight />
        <Row k="Filing proof" v={ex.proof ?? "—"} highlight />
        <Row k="Decision" v={ex.decision ?? "—"} highlight />
        <Row k="Reference no." v={ex.reference ? <span className="font-mono">{ex.reference}</span> : "—"} highlight />
        <Row k="Timeline" v={ex.timeline ?? "—"} highlight />
        {sim.claimWritten && (
          <button onClick={() => nav("/claims?id=CLM-4471")} className="mt-2 w-full rounded-md border border-ok/25 bg-ok/[0.07] py-1.5 text-[12px] text-ok transition-colors hover:bg-ok/10">
            ✓ Written to claim · view CLM-4471
          </button>
        )}
      </Panel>

      <Panel title="Grounding source" right={<BookMarked size={13} className="text-accent" />}>
        <div className="text-[12.5px] text-fg">
          {playbook.payer} playbook {playbook.version}
        </div>
        <div className="mt-1.5 rounded-md border-l-2 border-accent/60 bg-accent/[0.05] px-2.5 py-2 text-[12px] leading-relaxed text-fg-2">
          {sim.mode === "live" ? sim.live?.sourceBody ?? "Remi looks up the payer playbook before answering. The source appears here." : sim.source ? `${playbook.rules[0].body}` : "Remi looks up the payer playbook before answering. The source appears here."}
        </div>
        {sim.source && <div className="mt-1.5 text-[11px] text-fg-3">{sim.source}</div>}
      </Panel>

      <Panel title="Tool execution" right={<span className="num text-[11px] text-fg-3">{Object.values(sim.tools).filter((t) => t === "done").length}/6</span>}>
        <ToolGrid tools={sim.tools} />
      </Panel>
    </div>
  );
}
