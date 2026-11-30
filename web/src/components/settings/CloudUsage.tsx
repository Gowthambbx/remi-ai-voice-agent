import { ExternalLink, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AXIS, ChartTooltip, GRID } from "../analytics/charts";
import { Badge, Button, Segmented, cn } from "../shared/ui";

type Period = "today" | "7d" | "month";
interface ModelRow { model: string; family: string; input: number; output: number; usd: number }
interface Usage {
  label: string;
  totalUsd: number;
  totalInr: number;
  geminiUsd: number;
  tokens: { input: number; output: number };
  models: ModelRow[];
  requests: { liveSessions: number; textCalls: number; errors: number };
  run: { requests: number; instanceHours: number; usd: number };
  daily: { date: string; live: number; flash: number; tts: number; other: number }[];
  budget: { inr: number; usd: number; inrPerUsd: number; monthSpendUsd: number | null };
  generatedAt: string;
  project: string;
}

const usd = (v: number) => (v > 0 && v < 0.01 ? "<$0.01" : `$${v.toFixed(2)}`);
const inr = (v: number) => `₹${Math.round(v).toLocaleString("en-IN")}`;
const tok = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}K` : `${n}`);
const FAMILY: Record<string, { label: string; color: string }> = {
  live: { label: "Gemini Live (voice calls)", color: "#8275FF" },
  flash: { label: "Gemini Flash (commands, whispers, notes)", color: "#4DA3FF" },
  tts: { label: "Gemini TTS (whisper voice)", color: "#39D6A0" },
  other: { label: "Other", color: "#626B82" },
};

function Stat({ label, value, sub, tone }: { label: string; value: string; sub: string; tone?: string }) {
  return (
    <div className="rounded-lg border border-line bg-ink/[0.02] p-4">
      <div className="label">{label}</div>
      <div className={cn("num mt-1.5 text-[24px] font-semibold tracking-tight", tone)}>{value}</div>
      <div className="mt-1 text-[12px] text-fg-2">{sub}</div>
    </div>
  );
}

/** Google Cloud usage, read live from Cloud Monitoring by the relay (GET /api/usage). */
export function CloudUsage() {
  const [period, setPeriod] = useState<Period>("month");
  const [data, setData] = useState<Usage | null>(null);
  const [month, setMonth] = useState<Usage | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (p: Period) => {
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch(`/api/usage?period=${p}`);
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).detail ?? `Error ${r.status}`);
      const d: Usage = await r.json();
      setData(d);
      if (p === "month") setMonth(d);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    load(period);
  }, [period, load]);
  useEffect(() => {
    if (!month) fetch("/api/usage?period=month").then((r) => (r.ok ? r.json() : null)).then((d) => d && setMonth(d)).catch(() => {});
  }, [month]);

  const pct = month ? Math.min(100, (month.totalInr / month.budget.inr) * 100) : 0;
  const updated = data ? new Date(data.generatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";

  return (
    <div className="card mb-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="label">Google Cloud usage</div>
          <div className="mt-1 text-[12.5px] text-fg-2">
            Live from Cloud Monitoring for project <span className="font-mono text-fg">{data?.project ?? "…"}</span>
            {updated && <> · updated {updated}</>}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Segmented size="sm" value={period} onChange={setPeriod} options={[{ value: "today", label: "Today" }, { value: "7d", label: "Last 7 days" }, { value: "month", label: "This month" }]} />
          <Button size="sm" variant="ghost" icon={<RefreshCw size={13} className={cn(busy && "animate-spin")} />} onClick={() => load(period)} disabled={busy}>
            Refresh
          </Button>
        </div>
      </div>

      {err && <div className="mt-4 rounded-lg border border-crit/25 bg-crit/[0.06] px-4 py-3 text-[12.5px] text-crit">{err}</div>}

      {data && (
        <>
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label={`Estimated spend · ${data.label.toLowerCase()}`} value={usd(data.totalUsd)} sub={`≈ ${inr(data.totalInr)} at list prices`} tone="text-accent" />
            <Stat label="Gemini tokens" value={tok(data.tokens.input + data.tokens.output)} sub={`${tok(data.tokens.input)} in · ${tok(data.tokens.output)} out`} />
            <Stat label="Gemini calls" value={`${data.requests.liveSessions} live`} sub={`${data.requests.textCalls} text / voice calls${data.requests.errors ? ` · ${data.requests.errors} rejected` : ""}`} />
            <Stat label="Cloud Run (hosting)" value={`${data.run.instanceHours} h`} sub={`${data.run.requests} requests · ${usd(data.run.usd)} before free tier`} />
          </div>

          {month && (
            <div className="mt-4 rounded-lg border border-line p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-[12.5px]">
                <span className="font-medium">Monthly budget</span>
                <span className="text-fg-2">
                  <span className="num font-semibold text-fg">{inr(month.totalInr)}</span> of {inr(month.budget.inr)} cap ({usd(month.totalUsd)} of ≈ {usd(month.budget.usd)}) ·{" "}
                  <span className={cn("font-semibold", pct > 90 ? "text-crit" : pct > 50 ? "text-warn" : "text-ok")}>{pct.toFixed(0)}% used</span>
                </span>
              </div>
              <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-ink/[0.07]">
                <div className={cn("h-full rounded-full", pct > 90 ? "bg-crit" : pct > 50 ? "bg-warn" : "bg-ok")} style={{ width: `${Math.max(1, pct)}%` }} />
              </div>
            </div>
          )}

          <div className="mt-5 grid gap-5 lg:grid-cols-[1.2fr_1fr]">
            <div>
              <div className="mb-2 text-[12.5px] font-medium">Estimated Gemini cost per day · last 14 days</div>
              <div className="h-[190px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.daily.map((d) => ({ ...d, day: d.date.slice(5).replace("-", "/") }))} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
                    <CartesianGrid {...GRID} />
                    <XAxis dataKey="day" {...AXIS} interval={1} />
                    <YAxis {...AXIS} tickFormatter={(v) => `$${v}`} />
                    <Tooltip content={<ChartTooltip fmt={(v) => usd(v)} />} cursor={{ fill: "rgba(255,255,255,0.03)" }} />
                    {(["live", "flash", "tts", "other"] as const).map((f) => (
                      <Bar key={f} dataKey={f} name={FAMILY[f].label} stackId="c" fill={FAMILY[f].color} radius={f === "other" ? [3, 3, 0, 0] : 0} />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div>
              <div className="mb-2 text-[12.5px] font-medium">By model · {data.label.toLowerCase()}</div>
              <div className="overflow-hidden rounded-lg border border-line">
                <table className="w-full text-[12px]">
                  <thead className="bg-ink/[0.03] text-fg-3">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium">Model</th>
                      <th className="px-3 py-2 text-right font-medium">In</th>
                      <th className="px-3 py-2 text-right font-medium">Out</th>
                      <th className="px-3 py-2 text-right font-medium">Est. cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.models.filter((m) => m.input + m.output > 0).map((m) => (
                      <tr key={m.model} className="border-t border-line">
                        <td className="px-3 py-2">
                          <span className="mr-2 inline-block size-2 rounded-full" style={{ background: FAMILY[m.family]?.color }} />
                          <span className="font-mono">{m.model}</span>
                        </td>
                        <td className="num px-3 py-2 text-right text-fg-2">{tok(m.input)}</td>
                        <td className="num px-3 py-2 text-right text-fg-2">{tok(m.output)}</td>
                        <td className="num px-3 py-2 text-right font-medium">{usd(m.usd)}</td>
                      </tr>
                    ))}
                    {data.models.every((m) => m.input + m.output === 0) && (
                      <tr>
                        <td colSpan={4} className="px-3 py-4 text-center text-fg-3">No Gemini usage in this period.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-[11.5px] text-fg-3">
            <span>
              Estimates at list prices from token counts (Monitoring can lag a few minutes). Google does not expose the invoice total or remaining credit by API.
            </span>
            <a className="inline-flex items-center gap-1 text-accent hover:underline" href={`https://console.cloud.google.com/billing?project=${data.project}`} target="_blank" rel="noreferrer">
              Exact billing in Console <ExternalLink size={12} />
            </a>
          </div>
        </>
      )}
      {!data && !err && <div className="mt-6 text-[12.5px] text-fg-3">Loading usage from Google Cloud…</div>}
      {busy && data && <Badge tone="neutral">Refreshing…</Badge>}
    </div>
  );
}
