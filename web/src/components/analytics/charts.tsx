import { ReactNode } from "react";

export const AXIS = {
  stroke: "transparent",
  tick: { fill: "#626B82", fontSize: 11, fontFamily: "Geist Variable" },
  tickLine: false,
  axisLine: false,
} as const;

export const GRID = { stroke: "var(--color-line)", vertical: false } as const;

export function ChartTooltip({
  active,
  payload,
  label,
  fmt,
}: {
  active?: boolean;
  payload?: { name: string; value: number; color: string; dataKey: string }[];
  label?: ReactNode;
  fmt?: (v: number, key: string) => string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="min-w-[150px] rounded-md border border-line-2 bg-pop/95 px-3 py-2.5 text-[12px] shadow-[0_12px_30px_-10px_rgb(0_0_0/0.8)] backdrop-blur">
      {label !== undefined && <div className="mb-1.5 text-fg-3">{label}</div>}
      {payload.map((p) => (
        <div key={p.dataKey} className="flex items-center justify-between gap-4 py-0.5">
          <span className="flex items-center gap-2 text-fg-2">
            <span className="size-2 rounded-[2px]" style={{ background: p.color }} />
            {p.name}
          </span>
          <span className="num font-medium text-fg">{fmt ? fmt(p.value, p.dataKey) : p.value}</span>
        </div>
      ))}
    </div>
  );
}

export function Legend({ items }: { items: { label: string; color: string; dashed?: boolean }[] }) {
  return (
    <div className="flex flex-wrap items-center gap-4">
      {items.map((i) => (
        <span key={i.label} className="flex items-center gap-1.5 text-[11.5px] text-fg-2">
          <span
            className="h-[3px] w-3 rounded-full"
            style={{ background: i.dashed ? `repeating-linear-gradient(90deg, ${i.color} 0 3px, transparent 3px 5px)` : i.color }}
          />
          {i.label}
        </span>
      ))}
    </div>
  );
}

/** Tiny inline sparkline (SVG). */
export function Spark({ data, color = "#8275FF", height = 28, width = 96 }: { data: number[]; color?: string; height?: number; width?: number }) {
  if (data.length < 2) return <svg width={width} height={height} />;
  const min = Math.min(...data),
    max = Math.max(...data);
  const pts = data.map((v, i) => [(i / (data.length - 1)) * width, height - 3 - ((v - min) / (max - min || 1)) * (height - 6)]);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  const id = `sg${color.replace("#", "")}`;
  return (
    <svg width={width} height={height} className="overflow-visible">
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.25" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${d} L${width},${height} L0,${height} Z`} fill={`url(#${id})`} />
      <path d={d} fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="2.5" fill={color} />
    </svg>
  );
}
