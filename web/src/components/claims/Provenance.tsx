import { Bot, Database, UserCheck } from "lucide-react";
import { cn } from "../shared/ui";

export type Origin = "remi" | "human" | "system";

export function Provenance({ origin, compact }: { origin: Origin; compact?: boolean }) {
  const m = {
    remi: { icon: Bot, label: "Written by Remi", cls: "text-accent border-accent/25 bg-accent/[0.08]" },
    human: { icon: UserCheck, label: "Approved by specialist", cls: "text-warn border-warn/25 bg-warn/[0.08]" },
    system: { icon: Database, label: "Billing system", cls: "text-fg-3 border-line bg-ink/[0.02]" },
  }[origin];
  return (
    <span title={m.label} className={cn("inline-flex items-center gap-1 rounded-[4px] border text-[10.5px] font-medium", compact ? "p-[3px]" : "px-1.5 py-px", m.cls)}>
      <m.icon size={10} />
      {!compact && m.label}
    </span>
  );
}

export function ProvenanceLegend() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Provenance origin="remi" />
      <Provenance origin="human" />
      <Provenance origin="system" />
    </div>
  );
}
