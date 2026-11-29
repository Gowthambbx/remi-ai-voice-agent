import { motion } from "framer-motion";
import { Bot, Headphones, Pause, Play, Search, UserCheck, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AXIS, ChartTooltip } from "../components/analytics/charts";
import { Provenance, ProvenanceLegend } from "../components/claims/Provenance";
import { ToolStatus } from "../components/live-operations/ToolLog";
import { Badge, Button, DemoTag, Drawer, Empty, Input, Page, PageTitle, Select, Tone, cn, Rich } from "../components/shared/ui";
import { CALLS, CallRecord, DEMO_SCRIPT, DEMO_SCRIPT_AFTER, PAYERS, ScriptLine, fmtDateTime, fmtDur, fmtUSD } from "../data/mock";

const OUT_TONE: Record<CallRecord["outcome"], Tone> = { Resolved: "ok", "Handed off": "warn", Failed: "crit", "Callback needed": "blue" };

export default function CallHistory() {
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState("");
  const [outcome, setOutcome] = useState("All");
  const [payer, setPayer] = useState("All");
  const [human, setHuman] = useState("All");
  const open = CALLS.find((c) => c.id === params.get("id")) ?? null;

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return CALLS.filter(
      (c) =>
        (outcome === "All" || c.outcome === outcome) &&
        (payer === "All" || c.payer === payer) &&
        (human === "All" || (human === "Yes") === c.human) &&
        (!s || [c.id, c.claimId, c.payer, c.type].some((x) => x.toLowerCase().includes(s))),
    );
  }, [q, outcome, payer, human]);

  const totals = useMemo(
    () => ({
      n: rows.length,
      mins: rows.reduce((a, c) => a + c.durationSec, 0) / 60,
      cost: rows.reduce((a, c) => a + c.cost, 0),
      resolved: rows.filter((c) => c.outcome === "Resolved").length / Math.max(1, rows.length),
    }),
    [rows],
  );

  return (
    <Page>
      <PageTitle kicker="Every call, fully auditable" title="Call history" sub="Transcripts, extracted fields, tool calls and every handoff, with AI actions clearly separated from human decisions." right={<DemoTag>Simulated calls</DemoTag>} />

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { l: "Calls", v: totals.n.toString() },
          { l: "Talk + hold time", v: `${Math.round(totals.mins)} min` },
          { l: "Resolved without person", v: `${Math.round(totals.resolved * 100)}%` },
          { l: "Est. model + telephony", v: fmtUSD(totals.cost, 2) },
        ].map((k) => (
          <div key={k.l} className="card px-4 py-3.5">
            <div className="label">{k.l}</div>
            <div className="num mt-2 text-[22px] font-semibold tracking-tight">{k.v}</div>
          </div>
        ))}
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-col gap-2 border-b border-line p-3 md:flex-row md:items-center">
          <Input icon={<Search size={14} />} placeholder="Search call, claim, payer…" value={q} onChange={(e) => setQ(e.target.value)} className="md:w-[300px]" />
          <div className="flex flex-wrap gap-2 md:ml-auto">
            <Select value={outcome} onChange={setOutcome} options={["All", "Resolved", "Handed off", "Callback needed", "Failed"].map((v) => ({ value: v, label: v === "All" ? "All outcomes" : v }))} />
            <Select value={payer} onChange={setPayer} options={[{ value: "All", label: "All payers" }, ...PAYERS.map((p) => ({ value: p, label: p }))]} />
            <Select value={human} onChange={setHuman} options={[{ value: "All", label: "Any intervention" }, { value: "Yes", label: "Human joined" }, { value: "No", label: "Fully autonomous" }]} />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-[13px]">
            <thead>
              <tr className="border-b border-line text-left">
                {["Call ID", "Claim", "Payer", "Type", "Duration", "Outcome", "Human", "Est. cost", "Date"].map((h) => (
                  <th key={h} className={cn("label px-4 py-2.5 font-medium", (h === "Est. cost" || h === "Duration") && "text-right")}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id} onClick={() => setParams({ id: c.id })} className="cursor-pointer border-b border-line transition-colors last:border-0 hover:bg-ink/[0.025]">
                  <td className="px-4 py-3 font-mono text-[12px] text-fg">{c.id}</td>
                  <td className="px-4 py-3 font-mono text-[12px] text-fg-2">{c.claimId}</td>
                  <td className="px-4 py-3 text-fg-2">{c.payer}</td>
                  <td className="px-4 py-3 text-fg-2">{c.type}</td>
                  <td className="num px-4 py-3 text-right text-fg-2">{fmtDur(c.durationSec)}</td>
                  <td className="px-4 py-3">
                    <Badge tone={OUT_TONE[c.outcome]} dot>
                      {c.outcome}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">{c.human ? <span className="flex items-center gap-1.5 text-[12px] text-warn"><UserCheck size={13} /> Yes</span> : <span className="flex items-center gap-1.5 text-[12px] text-fg-3"><Bot size={13} /> No</span>}</td>
                  <td className="num px-4 py-3 text-right text-fg-2">{fmtUSD(c.cost, 2)}</td>
                  <td className="num px-4 py-3 text-fg-2">{fmtDateTime(c.date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <Empty title="No calls match" body="Adjust the filters to see more calls." />}
        </div>
      </div>

      <Drawer open={!!open} onClose={() => setParams({})} width={720}>
        {open && <CallReport call={open} onClose={() => setParams({})} />}
      </Drawer>
    </Page>
  );
}

function genericScript(c: CallRecord): ScriptLine[] {
  const ref = `REF-${(parseInt(c.id.slice(-5)) * 7) % 90000 + 10000}`;
  return [
    { speaker: "System", text: `Simulated ${c.payer} line connected`, stage: "Dialing" },
    { speaker: "IVR", text: "For claims, press 2.", stage: "IVR menu" },
    { speaker: "Remi", text: "[DTMF 2] · Claims", stage: "IVR menu", latencyMs: 420 },
    { speaker: "Payer", text: "Provider services, how can I help?", stage: "Verification" },
    { speaker: "Remi", text: `Calling about claim [[${c.claimId}]] — checking ${c.type.toLowerCase()}.`, stage: "Verification", latencyMs: 790 },
    c.outcome === "Resolved"
      ? { speaker: "Payer", text: `It's processed. Reference [[ok:${ref}]].`, stage: "Status capture" }
      : c.outcome === "Handed off"
        ? { speaker: "Payer", text: "I'd need someone to [[warn:authorize]] that adjustment.", stage: "Decision" }
        : c.outcome === "Failed"
          ? { speaker: "System", text: "IVR dead end after authentication failure", stage: "IVR menu" }
          : { speaker: "Payer", text: "System is down — please [[warn:call back]] after 2 PM ET.", stage: "Status capture" },
    { speaker: "Remi", text: c.outcome === "Handed off" ? "Transferring you to my specialist now." : "Thank you, that's everything I need.", stage: "Wrap-up", latencyMs: 680 },
  ];
}

function CallReport({ call, onClose }: { call: CallRecord; onClose: () => void }) {
  const demo = call.id === "CALL-90412";
  const script = demo ? [...DEMO_SCRIPT, { speaker: "System", text: "Warm transfer · specialist Gowtham R took control", stage: "Decision" } as ScriptLine, ...DEMO_SCRIPT_AFTER] : genericScript(call);
  const latencies = script.filter((l) => l.latencyMs).map((l, i) => ({ turn: `T${i + 1}`, ms: l.latencyMs! }));
  const avg = Math.round(latencies.reduce((a, b) => a + b.ms, 0) / Math.max(1, latencies.length));
  const tools = demo
    ? ["dial_payer", "get_claim", "lookup_playbook", "request_transfer", "write_claim_status", "create_task"]
    : ["dial_payer", "get_claim", "lookup_playbook", ...(call.outcome === "Handed off" ? ["request_transfer"] : []), ...(call.outcome === "Resolved" ? ["write_claim_status", "create_task"] : [])];

  return (
    <div className="flex min-h-full flex-col">
      <div className="sticky top-0 z-10 flex items-start justify-between border-b border-line bg-bg-2/95 px-6 py-5 backdrop-blur">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[18px] font-semibold">{call.id}</span>
            <Badge tone={OUT_TONE[call.outcome]} dot>
              {call.outcome}
            </Badge>
            {call.human && (
              <Badge tone="warn">
                <Headphones size={10} /> Human joined
              </Badge>
            )}
          </div>
          <div className="mt-1.5 text-[12.5px] text-fg-2">
            {call.claimId} · {call.payer} · {call.type} · {fmtDateTime(call.date)} · simulated line
          </div>
        </div>
        <button onClick={onClose} className="focus-ring rounded p-1 text-fg-3 hover:text-fg" aria-label="Close">
          <X size={18} />
        </button>
      </div>

      <div className="flex flex-col gap-6 p-6">
        <Recording seconds={call.durationSec} />

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["Duration", fmtDur(call.durationSec)],
            ["Avg latency", `${avg} ms`],
            ["Turns", script.filter((s) => s.speaker !== "System").length.toString()],
            ["Est. cost", fmtUSD(call.cost, 2)],
          ].map(([k, v]) => (
            <div key={k} className="rounded-lg border border-line bg-bg/50 px-3 py-2.5">
              <div className="text-[11px] text-fg-3">{k}</div>
              <div className="num mt-1 text-[16px] font-semibold">{v}</div>
            </div>
          ))}
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="label">AI summary</span>
            <Provenance origin="remi" />
          </div>
          <div className="rounded-lg border border-accent/15 bg-accent/[0.04] p-4 text-[13.5px] leading-relaxed">
            {demo
              ? "Claim CLM-4471 was denied for timely filing. Remi cited the clearinghouse acceptance (Sep 2) from the claim record and Aetna playbook §4. The rep offered reprocessing — a money decision — so Remi transferred to Gowtham R, who approved. Reference REF-88213; reprocessing within 14 days."
              : call.outcome === "Resolved"
                ? `Remi confirmed ${call.type.toLowerCase()} for ${call.claimId} with ${call.payer} and wrote the result to the claim.`
                : call.outcome === "Handed off"
                  ? `The ${call.payer} rep asked for an authorization, so Remi transferred to a specialist with full context.`
                  : call.outcome === "Failed"
                    ? "Authentication failed in the phone menu. Remi flagged the IVR path for a playbook update."
                    : `${call.payer} systems were unavailable. Remi scheduled a callback.`}
          </div>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="label">Decisions & handoffs</span>
            <ProvenanceLegend />
          </div>
          <div className="flex flex-col gap-2">
            {demo ? (
              <>
                <Event o="remi" t="06:58" text="Barge-in handled · rep interrupted Remi, Remi yielded in 180 ms" />
                <Event o="remi" t="09:12" text="Handoff trigger · rep requested approval (money decision)" />
                <Event o="human" t="09:40" text="Reprocessing approved by Gowtham R" />
                <Event o="remi" t="10:21" text="Status written · Reprocessing · REF-88213" />
              </>
            ) : call.human ? (
              <>
                <Event o="remi" t="—" text="Handoff trigger · rep requested authorization" />
                <Event o="human" t="—" text="Specialist completed the call" />
              </>
            ) : (
              <Event o="remi" t="—" text="No handoff · fully autonomous" />
            )}
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <div>
            <div className="label mb-2">Tool execution</div>
            <div className="rounded-lg border border-line">
              {tools.map((t, i) => (
                <div key={t} className="flex items-center gap-2.5 border-b border-line px-3 py-2 last:border-0">
                  <ToolStatus state="done" />
                  <span className="font-mono text-[12px]">{t}</span>
                  <span className="num ml-auto text-[11px] text-fg-3">{120 + i * 37} ms</span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <div className="label mb-2">Latency per turn · end of speech → first audio</div>
            <div className="h-[170px] rounded-lg border border-line p-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={latencies} margin={{ left: -22, right: 4, top: 8 }}>
                  <XAxis dataKey="turn" {...AXIS} />
                  <YAxis {...AXIS} />
                  <Tooltip content={<ChartTooltip fmt={(v) => `${v} ms`} />} cursor={{ fill: "rgba(255,255,255,0.03)" }} />
                  <Bar dataKey="ms" name="Latency" radius={[3, 3, 0, 0]}>
                    {latencies.map((l, i) => (
                      <Cell key={i} fill={l.ms > 800 ? "#F5B95C" : "#39D6A0"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div>
          <div className="label mb-2">Extracted fields</div>
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-3">
            {(demo
              ? [
                  ["Status", "Reprocessing"],
                  ["Denial", "Timely filing"],
                  ["Reference", "REF-88213"],
                  ["Timeline", "14 days"],
                  ["Rep", "Dana"],
                  ["Hold time", "04:40"],
                ]
              : [
                  ["Status", call.outcome === "Resolved" ? "Processed" : "Unresolved"],
                  ["Call type", call.type],
                  ["Hold time", fmtDur(call.durationSec * 0.35)],
                ]
            ).map(([k, v]) => (
              <div key={k} className="bg-bg-2 px-3 py-2.5">
                <div className="text-[11px] text-fg-3">{k}</div>
                <div className="mt-0.5 text-[13px]">{v}</div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="label mb-2">Full transcript</div>
          <div className="flex flex-col gap-2.5 rounded-lg border border-line bg-bg/40 p-4">
            {script.map((l, i) =>
              l.speaker === "System" ? (
                <div key={i} className="text-center text-[11.5px] text-fg-3">
                  — {l.text} —
                </div>
              ) : (
                <div key={i} className="flex gap-3 text-[13px]">
                  <span className={cn("w-20 shrink-0 text-[11.5px] font-medium", l.speaker === "Remi" ? "text-accent" : l.speaker === "Specialist" ? "text-warn" : l.speaker === "IVR" ? "text-fg-3" : "text-accent-2")}>{l.speaker === "Payer" ? "Payer rep" : l.speaker}</span>
                  <span className="leading-relaxed text-fg">
                    <Rich text={l.text} />
                    {l.interrupted && <span className="ml-2 text-[10.5px] text-warn">[interrupted]</span>}
                  </span>
                </div>
              ),
            )}
          </div>
        </div>

        <div>
          <div className="label mb-2">Audit trail</div>
          <div className="overflow-hidden rounded-lg border border-line font-mono text-[11.5px]">
            {[
              ["call.start", "remi", call.id],
              ["tool.get_claim", "remi", call.claimId],
              ...(call.human ? [["handoff.request", "remi", "approval"], ["decision", "specialist", "approved"]] : []),
              ["call.end", "remi", call.outcome.toLowerCase()],
            ].map((r, i) => (
              <div key={i} className="grid grid-cols-[150px_90px_1fr] gap-2 border-b border-line px-3 py-2 last:border-0">
                <span className="text-fg-2">{r[0]}</span>
                <span className={r[1] === "remi" ? "text-accent" : "text-warn"}>{r[1]}</span>
                <span className="truncate text-fg-3">{r[2]}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Event({ o, t, text }: { o: "remi" | "human"; t: string; text: string }) {
  return (
    <div className={cn("flex items-center gap-3 rounded-md border px-3 py-2", o === "remi" ? "border-accent/15 bg-accent/[0.03]" : "border-warn/20 bg-warn/[0.05]")}>
      <Provenance origin={o} compact />
      <span className="flex-1 text-[12.5px]">{text}</span>
      <span className="num text-[11px] text-fg-3">{t}</span>
    </div>
  );
}

function Recording({ seconds }: { seconds: number }) {
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  const bars = useRef(Array.from({ length: 96 }, (_, i) => 0.25 + Math.abs(Math.sin(i * 0.7) * Math.cos(i * 0.23)) * 0.75));
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setPos((p) => (p >= 1 ? (setPlaying(false), 1) : p + 0.004)), 50);
    return () => clearInterval(t);
  }, [playing]);
  return (
    <div className="rounded-lg border border-line bg-bg/50 p-4">
      <div className="mb-3 flex items-center justify-between">
        <span className="label">Call recording</span>
        <DemoTag>Placeholder · simulated audio</DemoTag>
      </div>
      <div className="flex items-center gap-4">
        <button
          onClick={() => {
            if (pos >= 1) setPos(0);
            setPlaying((p) => !p);
          }}
          className="focus-ring grid size-10 shrink-0 place-items-center rounded-full bg-accent text-white shadow-[0_8px_24px_-8px_#8275ff] transition-transform active:scale-95"
          aria-label={playing ? "Pause" : "Play"}
        >
          {playing ? <Pause size={16} /> : <Play size={16} className="ml-0.5" />}
        </button>
        <div
          className="flex h-10 flex-1 cursor-pointer items-center gap-[2px]"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setPos((e.clientX - r.left) / r.width);
          }}
        >
          {bars.current.map((b, i) => (
            <motion.span key={i} className={cn("flex-1 rounded-full", i / bars.current.length <= pos ? "bg-accent" : "bg-ink/15")} style={{ height: `${b * 100}%` }} />
          ))}
        </div>
        <span className="num w-24 text-right text-[12px] text-fg-2">
          {fmtDur(pos * seconds)} / {fmtDur(seconds)}
        </span>
      </div>
    </div>
  );
}
