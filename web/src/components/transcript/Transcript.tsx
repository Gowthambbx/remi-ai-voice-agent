import { AnimatePresence, motion } from "framer-motion";
import { BookMarked, Bot, Hash, Headphones, Phone, Scissors, User } from "lucide-react";
import { useEffect, useRef } from "react";
import { fmtDur } from "../../data/mock";
import type { Line } from "../../lib/callSim";
import { cn, Rich } from "../shared/ui";

const SPEAKER: Record<string, { label: string; icon: typeof Bot; cls: string; bubble: string }> = {
  Remi: { label: "Remi", icon: Bot, cls: "text-accent", bubble: "bg-accent/[0.07] border-accent/15" },
  Payer: { label: "Payer rep", icon: User, cls: "text-accent-2", bubble: "bg-ink/[0.025] border-line" },
  IVR: { label: "Phone menu", icon: Hash, cls: "text-fg-2", bubble: "bg-ink/[0.02] border-line border-dashed" },
  Specialist: { label: "Specialist", icon: Headphones, cls: "text-warn", bubble: "bg-warn/[0.06] border-warn/15" },
  System: { label: "System", icon: Phone, cls: "text-fg-3", bubble: "" },
};

export function Transcript({ lines, typing, className, compact }: { lines: Line[]; typing?: "Remi" | "Payer" | null; className?: string; compact?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [lines.length, typing]);

  return (
    <div ref={ref} className={cn("scroll-thin overflow-y-auto", className)}>
      <div className={cn("flex flex-col", compact ? "gap-2.5 p-3" : "gap-3 p-4")}>
        {lines.length === 0 && <div className="py-10 text-center text-[12.5px] text-fg-3">Waiting for the call to connect…</div>}
        <AnimatePresence initial={false}>
          {lines.map((l) => {
            const s = SPEAKER[l.speaker];
            if (l.speaker === "System") {
              return (
                <motion.div
                  key={l.uid}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-center gap-3 py-0.5 text-[11.5px] text-fg-3"
                >
                  <span className="h-px flex-1 bg-line" />
                  <span className="flex items-center gap-1.5 text-center">
                    {l.text.startsWith("Barge-in") || l.text.includes("interrupted") ? <Scissors size={11} className="text-warn" /> : <Phone size={11} />}
                    <Rich text={l.text} />
                  </span>
                  <span className="h-px flex-1 bg-line" />
                </motion.div>
              );
            }
            return (
              <motion.div
                key={l.uid}
                initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                className={cn("flex gap-3", l.speaker === "Remi" && "flex-row-reverse")}
              >
                <div className={cn("mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border border-line bg-surface", s.cls)}>
                  <s.icon size={12} />
                </div>
                <div className={cn("max-w-[86%] min-w-0", l.speaker === "Remi" && "items-end text-right")}>
                  <div className={cn("mb-1 flex items-center gap-2 text-[11px]", l.speaker === "Remi" && "justify-end")}>
                    <span className={cn("font-medium", s.cls)}>{s.label}</span>
                    <span className="num text-fg-3">{fmtDur(l.at)}</span>
                    {l.latencyMs && <span className="num text-fg-3">· {l.latencyMs} ms</span>}
                  </div>
                  <div className={cn("inline-block rounded-lg border px-3 py-2 text-left text-[13px] leading-relaxed text-fg", s.bubble)}>
                    <Rich text={l.text} />
                    {l.interrupted && (
                      <span className="ml-2 inline-flex items-center gap-1 rounded border border-warn/30 bg-warn/10 px-1.5 text-[10.5px] font-medium text-warn">
                        <Scissors size={10} /> interrupted
                      </span>
                    )}
                  </div>
                  {l.source && (
                    <div className={cn("mt-1.5 flex items-center gap-1.5 text-[11px] text-fg-3", l.speaker === "Remi" && "justify-end")}>
                      <BookMarked size={11} className="text-accent" />
                      Source · <span className="text-fg-2">{l.source}</span>
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
        {typing && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className={cn("flex items-center gap-2 text-[11.5px] text-fg-3", typing === "Remi" && "justify-end")}>
            <span className="flex gap-1">
              {[0, 1, 2].map((i) => (
                <motion.span
                  key={i}
                  className={cn("size-1 rounded-full", typing === "Remi" ? "bg-accent" : "bg-accent-2")}
                  animate={{ opacity: [0.2, 1, 0.2] }}
                  transition={{ duration: 1, repeat: Infinity, delay: i * 0.15 }}
                />
              ))}
            </span>
            {typing === "Remi" ? "Remi is thinking" : "Payer is speaking"}
          </motion.div>
        )}
      </div>
    </div>
  );
}
