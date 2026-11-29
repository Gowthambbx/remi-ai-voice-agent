import { motion } from "framer-motion";
import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AXIS, ChartTooltip, GRID, Legend } from "../components/analytics/charts";
import { Badge, CountUp, DemoTag, Page, PageTitle, SectionHeader, Segmented, cn } from "../components/shared/ui";
import { DENIALS, PAYER_STATS, WEEKLY } from "../data/mock";

export default function Intelligence() {
  const [range, setRange] = useState<"7d" | "30d" | "90d">("7d");
  const mult = range === "7d" ? 1 : range === "30d" ? 4.3 : 12.9;
  const total = Math.round(1284 * mult);
  const denialTotal = DENIALS.reduce((a, d) => a + d.value, 0);
  const [hoverDenial, setHoverDenial] = useState<number | null>(null);

  return (
    <Page>
      <PageTitle
        kicker="Intelligence"
        title="What Remi learns from every call"
        sub="Call outcomes, payer behaviour, denial patterns and AI quality in one place."
        right={
          <>
            <DemoTag>Demo analytics · synthetic</DemoTag>
            <Segmented
              value={range}
              onChange={setRange}
              options={[
                { value: "7d", label: "7 days" },
                { value: "30d", label: "30 days" },
                { value: "90d", label: "90 days" },
              ]}
            />
          </>
        }
      />

      {/* A · Call performance */}
      <section className="card grid grid-cols-2 md:grid-cols-5 [&>*]:border-line max-md:[&>*]:border-b md:divide-x md:divide-line">
        {[
          { l: "Total calls", v: total, tone: "" },
          { l: "Successful", v: Math.round(total * 0.83), tone: "text-ok", pct: 83 },
          { l: "Failed", v: Math.round(total * 0.045), tone: "text-crit", pct: 4.5 },
          { l: "Human-assisted", v: Math.round(total * 0.216), tone: "text-warn", pct: 21.6 },
          { l: "Autonomous", v: Math.round(total * 0.784), tone: "text-accent", pct: 78.4 },
        ].map((m) => (
          <div key={m.l + range} className="px-5 py-4 max-md:odd:border-r">
            <div className="label">{m.l}</div>
            <div className={cn("mt-3 text-[28px] font-semibold leading-none tracking-[-0.03em]", m.tone)}>
              <CountUp to={m.v} />
            </div>
            {m.pct !== undefined && (
              <div className="mt-3 h-1 overflow-hidden rounded-full bg-ink/[0.06]">
                <motion.div initial={{ width: 0 }} animate={{ width: `${m.pct}%` }} transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }} className={cn("h-full rounded-full", m.tone.replace("text-", "bg-"))} />
              </div>
            )}
          </div>
        ))}
      </section>

      <section className="mt-4 grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        {/* volume + resolution */}
        <div className="card p-5">
          <SectionHeader
            kicker="A · Call performance"
            title="Volume and autonomous resolution"
            right={
              <Legend
                items={[
                  { label: "Calls", color: "#4DA3FF" },
                  { label: "Resolved without person", color: "#39D6A0" },
                  { label: "80% target", color: "#626B82", dashed: true },
                ]}
              />
            }
          />
          <div className="mt-4 h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={WEEKLY} margin={{ left: -14, right: -4, top: 8 }}>
                <CartesianGrid {...GRID} />
                <XAxis dataKey="d" {...AXIS} />
                <YAxis yAxisId="l" {...AXIS} />
                <YAxis yAxisId="r" orientation="right" domain={[0.6, 0.9]} tickFormatter={(v) => `${Math.round(v * 100)}%`} {...AXIS} />
                <Tooltip content={<ChartTooltip fmt={(v, k) => (k === "resolved" ? `${Math.round(v * 100)}%` : String(v))} />} cursor={{ fill: "rgba(255,255,255,0.025)" }} />
                <Bar yAxisId="l" dataKey="calls" name="Calls" fill="#4DA3FF" fillOpacity={0.55} radius={[3, 3, 0, 0]} barSize={22} />
                <Line yAxisId="r" type="monotone" dataKey="resolved" name="Resolved" stroke="#39D6A0" strokeWidth={2.2} dot={{ r: 3, fill: "#39D6A0", strokeWidth: 0 }} />
                <Line yAxisId="r" type="monotone" dataKey={() => 0.8} name="Target" stroke="#626B82" strokeDasharray="4 4" dot={false} strokeWidth={1.2} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 text-[11.5px] text-fg-3">The 80% containment target is not yet validated. These figures come from the scripted test harness, not production calls.</p>
        </div>

        {/* C · Denials donut */}
        <div className="card p-5">
          <SectionHeader kicker="C · Denial analytics" title="Top denial reasons" />
          <div className="relative mx-auto mt-2 h-[210px] max-w-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={DENIALS}
                  dataKey="value"
                  innerRadius="68%"
                  outerRadius="92%"
                  paddingAngle={2.5}
                  stroke="none"
                  onMouseEnter={(_, i) => setHoverDenial(i)}
                  onMouseLeave={() => setHoverDenial(null)}
                  startAngle={90}
                  endAngle={-270}
                >
                  {DENIALS.map((d, i) => (
                    <Cell key={d.name} fill={d.color} opacity={hoverDenial === null || hoverDenial === i ? 1 : 0.3} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
              <div>
                <div className="num text-[26px] font-semibold tracking-tight">{hoverDenial === null ? denialTotal : `${DENIALS[hoverDenial].value}%`}</div>
                <div className="text-[11px] text-fg-3">{hoverDenial === null ? "denials analysed" : DENIALS[hoverDenial].name}</div>
              </div>
            </div>
          </div>
          <div className="mt-3 flex flex-col">
            {DENIALS.map((d, i) => (
              <div
                key={d.name}
                onMouseEnter={() => setHoverDenial(i)}
                onMouseLeave={() => setHoverDenial(null)}
                className={cn("flex cursor-default items-center gap-3 rounded-md px-2 py-1.5 text-[12.5px] transition-colors", hoverDenial === i && "bg-ink/[0.04]")}
              >
                <span className="size-2 rounded-[2px]" style={{ background: d.color }} />
                <span className="flex-1 text-fg-2">{d.name}</span>
                <span className="num text-fg">{d.value}%</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* B · Payer intelligence */}
      <section className="card mt-4 overflow-hidden">
        <div className="p-5 pb-3">
          <SectionHeader kicker="B · Payer intelligence" title="Payer scorecard" right={<Badge tone="neutral">Sorted by volume</Badge>} />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-[13px]">
            <thead>
              <tr className="border-y border-line text-left">
                {["Payer", "Calls", "Avg hold", "Rep response", "Resolution rate", ""].map((h) => (
                  <th key={h} className="label px-5 py-2.5 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PAYER_STATS.map((p) => (
                <tr key={p.payer} className="border-b border-line transition-colors last:border-0 hover:bg-ink/[0.02]">
                  <td className="px-5 py-3 font-medium">{p.payer}</td>
                  <td className="num px-5 py-3 text-fg-2">{Math.round(p.calls * mult)}</td>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <div className="h-1.5 w-28 overflow-hidden rounded-full bg-ink/[0.06]">
                        <motion.div initial={{ width: 0 }} whileInView={{ width: `${(p.hold / 12) * 100}%` }} viewport={{ once: true }} transition={{ duration: 0.9 }} className={cn("h-full rounded-full", p.hold > 9 ? "bg-crit" : p.hold > 6.5 ? "bg-warn" : "bg-ok")} />
                      </div>
                      <span className="num text-fg-2">{p.hold} min</span>
                    </div>
                  </td>
                  <td className="num px-5 py-3 text-fg-2">{p.response}s</td>
                  <td className="px-5 py-3">
                    <span className={cn("num font-medium", p.resolution >= 0.78 ? "text-ok" : p.resolution >= 0.7 ? "text-warn" : "text-crit")}>{Math.round(p.resolution * 100)}%</span>
                  </td>
                  <td className="px-5 py-3 text-right text-[12px] text-fg-3">{p.resolution < 0.7 ? "Playbook needs review" : p.hold > 9 ? "Call before 11:00 ET" : "Healthy"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-4 grid gap-4 xl:grid-cols-2">
        {/* D · Cost */}
        <div className="card p-5">
          <SectionHeader kicker="D · Cost intelligence" title="Manual vs Remi, per attempted call" right={<DemoTag>Estimate · list prices</DemoTag>} />
          <div className="mt-6 grid grid-cols-[1fr_auto] items-end gap-6">
            <div className="flex h-[200px] items-end gap-8 px-4">
              {[
                { l: "Manual", v: 12, c: "from-[#4a5068] to-[#7c8399]" },
                { l: "Remi", v: 0.57, c: "from-[#4da3ff] to-[#8275ff]" },
              ].map((b, i) => (
                <div key={b.l} className="flex flex-1 flex-col items-center gap-2">
                  <span className="num text-[18px] font-semibold">${b.v.toFixed(2)}</span>
                  <motion.div
                    initial={{ height: 0 }}
                    whileInView={{ height: `${Math.max(3, (b.v / 12) * 150)}px` }}
                    viewport={{ once: true }}
                    transition={{ duration: 1.1, delay: i * 0.2, ease: [0.16, 1, 0.3, 1] }}
                    className={cn("w-full max-w-[90px] rounded-t-md bg-gradient-to-t", b.c, i === 1 && "shadow-[0_0_20px_#8275ff]")}
                  />
                  <span className="text-[12px] text-fg-2">{b.l}</span>
                </div>
              ))}
            </div>
            <div className="w-[230px] overflow-hidden rounded-lg border border-line text-[12px]">
              {[
                ["Outbound telephony", "24 min × $0.014", "$0.34"],
                ["Call recording", "24 min × $0.0025", "$0.06"],
                ["Gemini audio in", "24 min × $0.005", "$0.12"],
                ["Gemini audio out", "3 min × $0.018", "$0.05"],
              ].map((r) => (
                <div key={r[0]} className="flex items-center justify-between border-b border-line px-3 py-2">
                  <span>
                    <span className="block text-fg-2">{r[0]}</span>
                    <span className="text-[10.5px] text-fg-3">{r[1]}</span>
                  </span>
                  <span className="num text-fg">{r[2]}</span>
                </div>
              ))}
              <div className="flex items-center justify-between bg-accent/[0.06] px-3 py-2 font-medium">
                <span>Total</span>
                <span className="num text-accent">$0.57</span>
              </div>
            </div>
          </div>
          <p className="mt-4 text-[11.5px] leading-relaxed text-fg-3">Run cost, not build cost. Excludes hosting, monitoring, review staff and specialist time on transferred calls. Vertex AI rates may differ slightly from list prices.</p>
        </div>

        {/* E · AI performance */}
        <div className="card p-5">
          <SectionHeader
            kicker="E · AI performance"
            title="Latency and confidence"
            right={
              <Legend
                items={[
                  { label: "Latency (ms)", color: "#8275FF" },
                  { label: "Confidence", color: "#39D6A0" },
                ]}
              />
            }
          />
          <div className="mt-4 h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={WEEKLY} margin={{ left: -14, right: -4, top: 8 }}>
                <CartesianGrid {...GRID} />
                <XAxis dataKey="d" {...AXIS} />
                <YAxis yAxisId="l" domain={[600, 900]} {...AXIS} />
                <YAxis yAxisId="r" orientation="right" domain={[0.8, 0.95]} {...AXIS} />
                <Tooltip content={<ChartTooltip fmt={(v, k) => (k === "latency" ? `${v} ms` : v.toFixed(2))} />} cursor={{ stroke: "rgba(255,255,255,0.12)" }} />
                <Line yAxisId="l" type="monotone" dataKey="latency" name="Latency" stroke="#8275FF" strokeWidth={2.2} dot={false} />
                <Line yAxisId="r" type="monotone" dataKey="confidence" name="Confidence" stroke="#39D6A0" strokeWidth={2.2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4 sm:grid-cols-4">
            {[
              ["Avg latency", "760 ms", "text-fg"],
              ["Tool success", "98.7%", "text-ok"],
              ["Handoff rate", "21.6%", "text-warn"],
              ["Barge-ins handled", "312", "text-fg"],
            ].map(([k, v, t]) => (
              <div key={k}>
                <div className="text-[11px] text-fg-3">{k}</div>
                <div className={cn("num mt-1 text-[17px] font-semibold", t)}>{v}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* rep questions */}
      <section className="card mt-4 p-5">
        <SectionHeader kicker="Insight" title="Most common questions from payer reps" />
        <div className="mt-4 h-[180px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              layout="vertical"
              data={[
                { q: "Claim number & DOS", n: 96 },
                { q: "Provider NPI / Tax ID", n: 88 },
                { q: "Proof of timely filing", n: 41 },
                { q: "Approve reprocessing?", n: 27 },
                { q: "Corrected claim sent?", n: 19 },
              ]}
              margin={{ left: 40, right: 16 }}
            >
              <XAxis type="number" hide />
              <YAxis type="category" dataKey="q" {...AXIS} width={150} />
              <Tooltip content={<ChartTooltip fmt={(v) => `${v}%`} />} cursor={{ fill: "rgba(255,255,255,0.025)" }} />
              <Bar dataKey="n" name="Share of calls" radius={[0, 3, 3, 0]} barSize={12}>
                {[0, 1, 2, 3, 4].map((i) => (
                  <Cell key={i} fill={i === 3 ? "#F5B95C" : "#8275FF"} fillOpacity={i === 3 ? 0.9 : 0.75 - i * 0.08} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-2 text-[11.5px] text-fg-3">Highlighted: questions that require a money decision always route to a specialist.</p>
      </section>
    </Page>
  );
}
