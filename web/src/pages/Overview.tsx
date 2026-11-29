import { motion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  Clock,
  DollarSign,
  FileCheck2,
  Headphones,
  ListPlus,
  PhoneCall,
  PhoneIncoming,
  Radio,
  ScanSearch,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AXIS, ChartTooltip, GRID, Legend } from "../components/analytics/charts";
import { Badge, Button, CountUp, DemoTag, Page, SectionHeader, Confidence, cn } from "../components/shared/ui";
import { RemiVisualizer } from "../components/voice-visualizer/RemiVisualizer";
import { ACTIVITY, HOURLY, LIVE_CALLS, fmtDur } from "../data/mock";
import { useSim } from "../lib/callSim";

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

const ACT_ICON = {
  call: PhoneCall,
  connect: PhoneIncoming,
  extract: ScanSearch,
  status: FileCheck2,
  task: ListPlus,
  handoff: Headphones,
} as const;

export function statusTone(s: string) {
  if (s === "Handoff") return "warn" as const;
  if (s === "Speaking") return "accent" as const;
  if (s === "On hold") return "neutral" as const;
  if (s === "IVR") return "blue" as const;
  if (s === "Queued") return "neutral" as const;
  return "ok" as const;
}

export default function Overview() {
  const sim = useSim();
  const nav = useNavigate();
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const vizState = sim.control === "handoff" || sim.control === "human" ? "human" : sim.voice;
  const voiceLabel =
    sim.control === "handoff"
      ? "Awaiting specialist decision"
      : sim.control === "human"
        ? "Specialist in control · Remi whispering"
        : sim.control === "ended"
          ? "Call complete"
          : { listening: "Listening to payer", processing: "Thinking", speaking: "Speaking to payer", hold: "Waiting on hold", idle: "Connecting" }[sim.voice];

  const calls = LIVE_CALLS.filter((c) => c.status !== "Queued").map((c, i) =>
    i === 0
      ? {
          ...c,
          startedSecAgo: sim.elapsed,
          operation: sim.stage,
          status: (sim.control === "handoff" ? "Handoff" : sim.control === "human" ? "Handoff" : sim.voice === "hold" ? "On hold" : sim.voice === "speaking" ? "Speaking" : "Calling") as typeof c.status,
          mode: (sim.control === "human" || sim.control === "handoff" ? "Human Assist" : "Autonomous") as typeof c.mode,
        }
      : { ...c, startedSecAgo: c.startedSecAgo + tick },
  );

  return (
    <Page>
      {/* HERO */}
      <section className="card relative overflow-hidden">
        <div className="grid-bg pointer-events-none absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_70%_50%,black,transparent_70%)]" />
        <div className="relative grid items-center gap-2 lg:grid-cols-[1.1fr_1fr]">
          <div className="p-6 md:p-10">
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="mb-6 inline-flex items-center gap-2 rounded-full border border-ok/20 bg-ok/[0.07] py-1 pl-2 pr-3 text-[11px] font-semibold tracking-[0.12em] text-ok">
              <span className="live-dot" /> REMI SYSTEM OPERATIONAL
            </motion.div>
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="text-[14px] text-fg-2">
              {greeting()}, Gowtham.
            </motion.div>
            <motion.h1
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.16, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              className="mt-2 max-w-[560px] text-[34px] font-semibold leading-[1.05] tracking-[-0.035em] text-fg md:text-[48px]"
            >
              Your voice operations,{" "}
              <span className="bg-gradient-to-r from-[#b9b2ff] via-[#8275ff] to-[#4da3ff] bg-clip-text text-transparent">under control.</span>
            </motion.h1>
            <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.24 }} className="mt-4 max-w-[480px] text-[15px] leading-relaxed text-fg-2">
              Remi is handling routine payer conversations while your specialists focus on decisions that matter.
            </motion.p>
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="mt-7 flex flex-wrap gap-2.5">
              <Button variant="primary" size="lg" onClick={() => nav("/live")} icon={<Radio size={16} />}>
                Open live operations
              </Button>
              {sim.approval === "pending" ? (
                <Button variant="warn" size="lg" onClick={() => nav("/assist")} icon={<Headphones size={16} />}>
                  1 approval waiting
                </Button>
              ) : (
                <Button size="lg" onClick={() => nav("/claims")}>
                  Review claims
                </Button>
              )}
            </motion.div>
          </div>

          {/* visualizer */}
          <div className="relative h-[300px] md:h-[380px]">
            <RemiVisualizer state={vizState} />
            <div className="absolute inset-x-0 bottom-5 flex flex-col items-center gap-1.5">
              <div className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.14em] text-fg">
                <span className={cn("live-dot", vizState === "human" ? "text-warn" : "text-accent")} />
                {voiceLabel.toUpperCase()}
              </div>
              <button onClick={() => nav("/live")} className="num text-[11.5px] text-fg-3 transition-colors hover:text-fg-2">
                CALL-90412 · CLM-4471 · Aetna (simulated line) · {fmtDur(sim.elapsed)}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* METRICS */}
      <section className="card mt-4 grid grid-cols-2 divide-line md:grid-cols-3 xl:grid-cols-5 [&>*]:border-line max-xl:[&>*]:border-b xl:divide-x">
        {[
          { label: "Total calls today", value: <CountUp to={212} />, sub: "vs 186 yesterday", delta: { v: "+14%", tone: "ok" as const }, icon: <PhoneCall size={14} /> },
          { label: "Active calls", value: <CountUp to={sim.control === "ended" ? 3 : 4} />, sub: "2 queued", icon: <Radio size={14} /> },
          { label: "Autonomous resolution", value: <CountUp to={78.4} decimals={1} suffix="%" />, sub: "target 80% · not validated", delta: { v: "demo", tone: "neutral" as const }, icon: <Bot size={14} /> },
          { label: "Avg call duration", value: <CountUp to={14.2} decimals={1} suffix=" min" />, sub: "manual avg 24 min", icon: <Clock size={14} /> },
          { label: "Est. cost savings", value: <CountUp to={2423} prefix="$" />, sub: "today · estimate", icon: <DollarSign size={14} /> },
        ].map((m, i) => (
          <motion.div key={m.label} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.05 }} className="max-md:odd:border-r">
            <div className="group relative px-5 py-4">
              <div className="flex items-center justify-between">
                <span className="label">{m.label}</span>
                <span className="text-fg-3">{m.icon}</span>
              </div>
              <div className="mt-3 text-[30px] font-semibold leading-none tracking-[-0.03em]">{m.value}</div>
              <div className="mt-2.5 flex items-center gap-2 text-[12px] text-fg-3">
                {m.delta && <Badge tone={m.delta.tone}>{m.delta.v}</Badge>}
                {m.sub}
              </div>
            </div>
          </motion.div>
        ))}
      </section>
      <div className="mt-2 flex items-center gap-2 text-[11.5px] text-fg-3">
        <DemoTag />
        Metrics are synthetic demo data for the prototype. Nothing on this screen is a validated production outcome.
      </div>

      {/* LIVE OPS + ACTIVITY */}
      <section className="mt-6 grid gap-4 xl:grid-cols-[1.7fr_1fr]">
        <div className="card overflow-hidden">
          <div className="p-5 pb-3">
            <SectionHeader
              kicker="A · Live operations"
              title="Active calls"
              right={
                <Button size="sm" variant="ghost" onClick={() => nav("/live")}>
                  Command center <ArrowRight size={13} />
                </Button>
              }
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-[13px]">
              <thead>
                <tr className="border-y border-line text-left">
                  {["Claim", "Payer", "Duration", "Current operation", "Mode", "Confidence", "Status"].map((h) => (
                    <th key={h} className="label px-5 py-2.5 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {calls.map((c, i) => (
                  <tr
                    key={c.id}
                    onClick={() => nav(i === 0 ? "/live" : c.status === "Handoff" ? "/assist" : "/live")}
                    className="group cursor-pointer border-b border-line transition-colors last:border-0 hover:bg-ink/[0.02]"
                  >
                    <td className="whitespace-nowrap px-5 py-3 font-mono text-[12px] text-fg">{c.claimId}</td>
                    <td className="px-5 py-3 text-fg-2">{c.payer}</td>
                    <td className="num px-5 py-3 text-fg-2">{fmtDur(c.startedSecAgo)}</td>
                    <td className="max-w-[240px] truncate px-5 py-3 text-fg-2">{c.operation}</td>
                    <td className="px-5 py-3">
                      <Badge tone={c.mode === "Autonomous" ? "accent" : "warn"}>{c.mode}</Badge>
                    </td>
                    <td className="px-5 py-3">
                      <Confidence value={i === 0 ? sim.confidence : c.confidence} compact />
                    </td>
                    <td className="px-5 py-3">
                      <Badge tone={statusTone(c.status)} live={c.status !== "On hold"}>
                        {c.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card p-5">
          <SectionHeader kicker="B · Recent activity" title="Event stream" right={<Badge tone="ok" live>Live</Badge>} />
          <ol className="relative mt-5">
            <span className="absolute bottom-2 left-[11px] top-2 w-px bg-line" />
            {ACTIVITY.slice(0, 7).map((a, i) => {
              const Icon = ACT_ICON[a.kind];
              return (
                <motion.li key={i} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 + i * 0.05 }} className="relative flex gap-3 pb-4 last:pb-0">
                  <span
                    className={cn(
                      "relative z-10 grid size-[23px] shrink-0 place-items-center rounded-full border bg-bg-2",
                      a.kind === "handoff" ? "border-warn/30 text-warn" : a.kind === "status" ? "border-ok/30 text-ok" : "border-line-2 text-fg-2",
                    )}
                  >
                    <Icon size={11} />
                  </span>
                  <div className="min-w-0 pt-0.5">
                    <div className="text-[12.5px] leading-snug text-fg">{a.text}</div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-fg-3">
                      <span className="num">{a.t}</span> · {a.who === "Remi" ? <span className="text-accent">Remi</span> : <span className="text-warn">{a.who}</span>}
                    </div>
                  </div>
                </motion.li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* PERFORMANCE + COST */}
      <section className="mt-4 grid gap-4 xl:grid-cols-[1.7fr_1fr]">
        <div className="card p-5">
          <SectionHeader
            kicker="C · Performance"
            title="Calls handled today"
            right={
              <>
                <Legend
                  items={[
                    { label: "Autonomous", color: "#8275FF" },
                    { label: "Human assisted", color: "#F5B95C" },
                  ]}
                />
                <DemoTag />
              </>
            }
          />
          <div className="mt-4 h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={HOURLY} margin={{ left: -18, right: 6, top: 8 }}>
                <defs>
                  <linearGradient id="ga" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0" stopColor="#8275FF" stopOpacity={0.35} />
                    <stop offset="1" stopColor="#8275FF" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gb" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0" stopColor="#F5B95C" stopOpacity={0.3} />
                    <stop offset="1" stopColor="#F5B95C" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid {...GRID} />
                <XAxis dataKey="h" {...AXIS} />
                <YAxis {...AXIS} />
                <Tooltip content={<ChartTooltip />} cursor={{ stroke: "rgba(255,255,255,0.12)" }} />
                <Area type="monotone" dataKey="autonomous" name="Autonomous" stroke="#8275FF" strokeWidth={2} fill="url(#ga)" />
                <Area type="monotone" dataKey="assisted" name="Human assisted" stroke="#F5B95C" strokeWidth={2} fill="url(#gb)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-4 border-t border-line pt-4">
            {[
              { l: "Resolution trend", v: "+3.1 pts", s: "7-day", tone: "text-ok" },
              { l: "Median latency", v: "760 ms", s: "end of speech → first audio", tone: "text-fg" },
              { l: "Handoff rate", v: "21.6%", s: "judgment-required calls", tone: "text-fg" },
            ].map((x) => (
              <div key={x.l}>
                <div className="label">{x.l}</div>
                <div className={cn("num mt-1.5 text-[18px] font-semibold tracking-tight", x.tone)}>{x.v}</div>
                <div className="mt-0.5 text-[11px] text-fg-3">{x.s}</div>
              </div>
            ))}
          </div>
        </div>

        <CostCard />
      </section>
    </Page>
  );
}

export function CostCard() {
  const nav = useNavigate();
  return (
    <div className="card relative overflow-hidden p-5">
      <SectionHeader kicker="D · Cost intelligence" title="Per attempted call" right={<DemoTag>Estimate</DemoTag>} />
      <div className="mt-6 space-y-5">
        <div>
          <div className="mb-2 flex items-baseline justify-between">
            <span className="text-[12.5px] text-fg-2">Manual call · 24 min specialist time</span>
            <span className="num text-[20px] font-semibold tracking-tight text-fg">~$12.00</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-ink/[0.05]">
            <motion.div initial={{ width: 0 }} whileInView={{ width: "100%" }} viewport={{ once: true }} transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }} className="h-full rounded-full bg-gradient-to-r from-[#5a6178] to-[#7c8399]" />
          </div>
        </div>
        <div>
          <div className="mb-2 flex items-baseline justify-between">
            <span className="text-[12.5px] text-fg-2">Remi · model + telephony</span>
            <span className="num text-[20px] font-semibold tracking-tight text-accent">~$0.57</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-ink/[0.05]">
            <motion.div
              initial={{ width: 0 }}
              whileInView={{ width: "4.75%" }}
              viewport={{ once: true }}
              transition={{ duration: 1.2, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="h-full rounded-full bg-gradient-to-r from-[#4da3ff] to-[#8275ff] shadow-[0_0_12px_#8275ff]"
            />
          </div>
        </div>
      </div>
      <div className="mt-7 grid grid-cols-3 gap-3 rounded-lg border border-line bg-bg/50 p-4">
        <div>
          <div className="num text-[22px] font-semibold tracking-tight text-ok">
            <CountUp to={95} suffix="%" />
          </div>
          <div className="mt-0.5 text-[11px] text-fg-3">lower per call</div>
        </div>
        <div>
          <div className="num text-[22px] font-semibold tracking-tight">$0.71</div>
          <div className="mt-0.5 text-[11px] text-fg-3">per finished call at 80%</div>
        </div>
        <div>
          <div className="num text-[22px] font-semibold tracking-tight">76%</div>
          <div className="mt-0.5 text-[11px] text-fg-3">gross margin at $3</div>
        </div>
      </div>
      <p className="mt-4 text-[11px] leading-relaxed text-fg-3">
        Estimates at list prices (telephony, recording, Gemini audio in/out). Excludes hosting, review staff and specialist time on transferred calls. 80% containment is a target, not yet validated.
      </p>
      <button onClick={() => nav("/intelligence")} className="mt-3 inline-flex items-center gap-1 text-[12px] text-fg-2 transition-colors hover:text-fg">
        Cost model breakdown <ArrowUpRight size={12} />
      </button>
    </div>
  );
}
