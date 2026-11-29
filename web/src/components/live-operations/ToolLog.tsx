import { AnimatePresence, motion } from "framer-motion";
import { Check, Circle, Loader2 } from "lucide-react";
import { TOOLS } from "../../data/mock";
import type { ToolState } from "../../lib/callSim";
import { cn } from "../shared/ui";

export function ToolStatus({ state }: { state: ToolState }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      {state === "pending" && (
        <motion.span key="p" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0 }} className="text-fg-3">
          <Circle size={13} strokeDasharray="2 2.5" />
        </motion.span>
      )}
      {state === "executing" && (
        <motion.span key="e" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0 }} className="text-accent-2">
          <Loader2 size={13} className="animate-spin" />
        </motion.span>
      )}
      {state === "done" && (
        <motion.span
          key="d"
          initial={{ scale: 0.3, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 600, damping: 20 }}
          className="grid size-[15px] place-items-center rounded-full bg-ok/15 text-ok"
        >
          <Check size={10} strokeWidth={3} />
        </motion.span>
      )}
    </AnimatePresence>
  );
}

export function ToolGrid({ tools }: { tools: Record<string, ToolState> }) {
  return (
    <div className="flex flex-col">
      {TOOLS.map((t) => {
        const s = tools[t.name] ?? "pending";
        return (
          <div key={t.name} className="relative flex items-center gap-3 overflow-hidden border-b border-line py-2.5 last:border-0">
            {s === "executing" && <span className="shimmer absolute inset-0" />}
            <ToolStatus state={s} />
            <div className="min-w-0 flex-1">
              <div className={cn("font-mono text-[12px]", s === "pending" ? "text-fg-3" : "text-fg")}>{t.name}</div>
              <div className="truncate text-[11px] text-fg-3">{t.desc}</div>
            </div>
            <span
              className={cn(
                "text-[10.5px] font-medium uppercase tracking-wider",
                s === "done" ? "text-ok" : s === "executing" ? "text-accent-2" : "text-fg-3",
              )}
            >
              {s === "done" ? "Completed" : s === "executing" ? "Executing" : "Pending"}
            </span>
          </div>
        );
      })}
    </div>
  );
}
