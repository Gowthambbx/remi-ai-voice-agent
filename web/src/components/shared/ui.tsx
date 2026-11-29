import { clsx } from "clsx";
import { AnimatePresence, motion, animate, useInView } from "framer-motion";
import { X } from "lucide-react";
import {
  ButtonHTMLAttributes,
  ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

export const cn = clsx;

/* ---------- Button ---------- */
type BtnVariant = "primary" | "secondary" | "ghost" | "danger" | "warn";
export function Button({
  variant = "secondary",
  size = "md",
  icon,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: BtnVariant;
  size?: "sm" | "md" | "lg";
  icon?: ReactNode;
}) {
  return (
    <button
      {...rest}
      className={cn(
        "focus-ring inline-flex items-center justify-center gap-2 rounded-md font-medium transition-all duration-150 select-none disabled:opacity-40 disabled:pointer-events-none active:scale-[0.98] whitespace-nowrap",
        size === "sm" && "h-7 px-2.5 text-[12px]",
        size === "md" && "h-8.5 px-3.5 text-[13px]",
        size === "lg" && "h-11 px-5 text-[14px]",
        variant === "primary" &&
          "bg-accent text-white hover:bg-[#9186ff] shadow-[0_0_0_1px_rgb(255_255_255/0.08)_inset,0_8px_24px_-8px_rgb(130_117_255/0.6)]",
        variant === "secondary" && "bg-surface text-fg border border-line hover:border-line-2 hover:bg-surface-2",
        variant === "ghost" && "text-fg-2 hover:text-fg hover:bg-ink/[0.04]",
        variant === "danger" && "bg-crit/10 text-crit border border-crit/25 hover:bg-crit/15",
        variant === "warn" && "bg-warn text-[#1c1405] hover:bg-[#ffc876] shadow-[0_8px_24px_-8px_rgb(245_185_92/0.55)]",
        className,
      )}
    >
      {icon}
      {children}
    </button>
  );
}

/* ---------- Badge ---------- */
export type Tone = "neutral" | "accent" | "blue" | "ok" | "warn" | "crit";
const toneCls: Record<Tone, string> = {
  neutral: "text-fg-2 bg-ink/[0.04] border-ink/[0.07]",
  accent: "text-accent-soft bg-accent/10 border-accent/20",
  blue: "text-blue-soft bg-accent-2/10 border-accent-2/20",
  ok: "text-ok bg-ok/10 border-ok/20",
  warn: "text-warn bg-warn/10 border-warn/20",
  crit: "text-crit bg-crit/10 border-crit/20",
};
export function Badge({
  tone = "neutral",
  dot,
  live,
  children,
  className,
}: {
  tone?: Tone;
  dot?: boolean;
  live?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-[5px] border px-1.5 py-[2px] text-[11px] font-medium leading-4 whitespace-nowrap",
        toneCls[tone],
        className,
      )}
    >
      {(dot || live) && <span className={cn(live ? "live-dot" : "size-1.5 rounded-full bg-current")} />}
      {children}
    </span>
  );
}

export function DemoTag({ children = "Demo data" }: { children?: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-[4px] border border-dashed border-ink/15 px-1.5 py-px text-[10px] font-medium uppercase tracking-[0.08em] text-fg-3">
      {children}
    </span>
  );
}

/* ---------- Section header ---------- */
export function SectionHeader({
  title,
  kicker,
  right,
  className,
}: {
  title: ReactNode;
  kicker?: ReactNode;
  right?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-end justify-between gap-4", className)}>
      <div className="min-w-0">
        {kicker && <div className="label mb-1.5">{kicker}</div>}
        <h3 className="text-[14px] font-medium tracking-[-0.01em] text-fg">{title}</h3>
      </div>
      {right && <div className="flex shrink-0 items-center gap-2">{right}</div>}
    </div>
  );
}

/* ---------- CountUp ---------- */
export function CountUp({
  to,
  decimals = 0,
  prefix = "",
  suffix = "",
  duration = 1.1,
  className,
}: {
  to: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  duration?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const prev = useRef(0);
  useEffect(() => {
    if (!inView || !ref.current) return;
    const node = ref.current;
    const controls = animate(prev.current, to, {
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate(v) {
        node.textContent =
          prefix + v.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix;
      },
    });
    prev.current = to;
    return () => controls.stop();
  }, [inView, to, decimals, prefix, suffix, duration]);
  return (
    <span ref={ref} className={cn("num", className)}>
      {prefix}0{suffix}
    </span>
  );
}

/* ---------- Confidence ---------- */
export function Confidence({ value, compact }: { value: number; compact?: boolean }) {
  if (Number.isNaN(value)) return <span className="text-[12px] text-fg-3" title="Gemini Live does not return a confidence score">—</span>;
  const tone = value >= 0.85 ? "bg-ok" : value >= 0.7 ? "bg-warn" : "bg-crit";
  return (
    <div className="flex items-center gap-2">
      <div className={cn("relative h-1 overflow-hidden rounded-full bg-ink/[0.07]", compact ? "w-10" : "w-16")}>
        <motion.div
          className={cn("absolute inset-y-0 left-0 rounded-full", tone)}
          initial={{ width: 0 }}
          animate={{ width: `${value * 100}%` }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        />
      </div>
      <span className="num text-[12px] text-fg-2">{value.toFixed(2)}</span>
    </div>
  );
}

/* ---------- Highlighted text: [[fact]] [[ok:fact]] [[warn:fact]] ---------- */
export function Rich({ text }: { text: string }) {
  const parts = text.split(/(\[\[[^\]]+\]\])/g);
  return (
    <>
      {parts.map((p, i) => {
        const m = p.match(/^\[\[(?:(ok|warn):)?(.+)\]\]$/);
        if (!m) return <span key={i}>{p}</span>;
        return (
          <mark key={i} className={cn("fact", m[1] === "ok" && "fact-ok", m[1] === "warn" && "fact-warn")}>
            {m[2]}
          </mark>
        );
      })}
    </>
  );
}

/* ---------- Avatar ---------- */
export function Avatar({ initials, tone = "accent", size = 24 }: { initials: string; tone?: "accent" | "blue" | "ok" | "warn"; size?: number }) {
  const bg = {
    accent: "from-[#8275ff] to-[#5b4fe0]",
    blue: "from-[#4da3ff] to-[#2a6fd1]",
    ok: "from-[#39d6a0] to-[#1d9a70]",
    warn: "from-[#f5b95c] to-[#c98a2c]",
  }[tone];
  return (
    <span
      style={{ width: size, height: size, fontSize: size * 0.4 }}
      className={cn("inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br font-semibold text-white", bg)}
    >
      {initials}
    </span>
  );
}

/* ---------- Toasts ---------- */
type Toast = { id: number; title: string; body?: string; tone?: Tone };
const ToastCtx = createContext<(t: Omit<Toast, "id">) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((t: Omit<Toast, "id">) => {
    const id = Date.now() + Math.random();
    setToasts((s) => [...s.slice(-3), { ...t, id }]);
    setTimeout(() => setToasts((s) => s.filter((x) => x.id !== id)), 4200);
  }, []);
  const toneDot: Record<Tone, string> = {
    neutral: "bg-fg-2",
    accent: "bg-accent",
    blue: "bg-accent-2",
    ok: "bg-ok",
    warn: "bg-warn",
    crit: "bg-crit",
  };
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-5 right-5 z-[100] flex w-[340px] max-w-[calc(100vw-2.5rem)] flex-col gap-2">
        <AnimatePresence initial={false}>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 24, transition: { duration: 0.18 } }}
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
              className="pointer-events-auto flex items-start gap-3 rounded-lg border border-line-2 bg-pop/95 p-3.5 shadow-[0_16px_40px_-12px_rgb(0_0_0/0.7)] backdrop-blur-md"
            >
              <span className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", toneDot[t.tone ?? "accent"])} />
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-medium text-fg">{t.title}</div>
                {t.body && <div className="mt-0.5 text-[12px] leading-relaxed text-fg-2">{t.body}</div>}
              </div>
              <button
                onClick={() => setToasts((s) => s.filter((x) => x.id !== t.id))}
                className="text-fg-3 transition-colors hover:text-fg"
                aria-label="Dismiss"
              >
                <X size={14} />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  );
}

/* ---------- Drawer (side panel) ---------- */
export function Drawer({
  open,
  onClose,
  children,
  width = 560,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  width?: number;
}) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 z-40 bg-black/50 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.aside
            className="scroll-thin fixed inset-y-0 right-0 z-50 overflow-y-auto border-l border-line bg-bg-2 shadow-[-24px_0_60px_-20px_rgb(0_0_0/0.8)]"
            style={{ width: `min(${width}px, 100vw)` }}
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 380, damping: 40 }}
          >
            {children}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

/* ---------- Segmented control ---------- */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  size = "md",
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode }[];
  size?: "sm" | "md";
}) {
  return (
    <div className="inline-flex rounded-md border border-line bg-bg p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "focus-ring relative rounded-[5px] font-medium transition-colors",
            size === "sm" ? "h-6 px-2 text-[11.5px]" : "h-7 px-2.5 text-[12.5px]",
            value === o.value ? "text-fg" : "text-fg-3 hover:text-fg-2",
          )}
        >
          {value === o.value && (
            <motion.span
              layoutId={`seg-${options.map((x) => x.value).join("")}`}
              className="absolute inset-0 rounded-[5px] bg-surface-2 shadow-[0_0_0_1px_rgb(255_255_255/0.06)_inset]"
              transition={{ type: "spring", stiffness: 500, damping: 38 }}
            />
          )}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

/* ---------- Search input ---------- */
export function Input({
  icon,
  className,
  ...rest
}: React.InputHTMLAttributes<HTMLInputElement> & { icon?: ReactNode }) {
  return (
    <div className={cn("relative flex items-center", className)}>
      {icon && <span className="pointer-events-none absolute left-2.5 text-fg-3">{icon}</span>}
      <input
        {...rest}
        className={cn(
          "h-8.5 w-full rounded-md border border-line bg-bg pr-3 text-[13px] text-fg placeholder:text-fg-3 outline-none transition-colors focus:border-accent/50 focus:bg-bg-2",
          icon ? "pl-8" : "pl-3",
        )}
      />
    </div>
  );
}

export function Select<T extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  className?: string;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as T)}
      className={cn(
        "focus-ring h-8.5 rounded-md border border-line bg-bg px-2.5 pr-7 text-[13px] text-fg-2 outline-none transition-colors hover:border-line-2",
        className,
      )}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value} className="bg-bg-2">
          {o.label}
        </option>
      ))}
    </select>
  );
}

/* ---------- Page wrapper ---------- */
export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
      className={cn("mx-auto w-full max-w-[1600px] px-4 py-6 md:px-8 md:py-8", className)}
    >
      {children}
    </motion.div>
  );
}

export function PageTitle({
  kicker,
  title,
  sub,
  right,
}: {
  kicker?: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div>
        {kicker && <div className="label mb-2">{kicker}</div>}
        <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-fg md:text-[28px]">{title}</h1>
        {sub && <p className="mt-1.5 max-w-2xl text-[14px] text-fg-2">{sub}</p>}
      </div>
      {right && <div className="flex flex-wrap items-center gap-2">{right}</div>}
    </div>
  );
}

/* ---------- Stat ---------- */
export function Stat({
  label,
  value,
  sub,
  delta,
  icon,
}: {
  label: ReactNode;
  value: ReactNode;
  sub?: ReactNode;
  delta?: { v: string; tone: Tone };
  icon?: ReactNode;
}) {
  return (
    <div className="group relative px-5 py-4">
      <div className="flex items-center justify-between">
        <span className="label">{label}</span>
        {icon && <span className="text-fg-3 transition-colors group-hover:text-fg-2">{icon}</span>}
      </div>
      <div className="mt-3 text-[30px] font-semibold leading-none tracking-[-0.03em] text-fg">{value}</div>
      <div className="mt-2.5 flex items-center gap-2 text-[12px] text-fg-3">
        {delta && <Badge tone={delta.tone}>{delta.v}</Badge>}
        {sub}
      </div>
    </div>
  );
}

/* ---------- Empty ---------- */
export function Empty({ title, body }: { title: string; body?: string }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <div className="mb-3 grid size-10 place-items-center rounded-lg border border-line bg-surface text-fg-3">∅</div>
      <div className="text-[14px] font-medium text-fg">{title}</div>
      {body && <div className="mt-1 text-[13px] text-fg-2">{body}</div>}
    </div>
  );
}
