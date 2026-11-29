import { AnimatePresence, motion } from "framer-motion";
import { setMode } from "../../lib/liveCall";
import {
  Activity,
  BookOpen,
  Bell,
  ChevronsLeft,
  ChevronsRight,
  FileText,
  Headphones,
  LayoutGrid,
  LineChart,
  Menu,
  PhoneCall,
  Search,
  Settings,
  Users,
  X,
  ArrowRight,
  LogOut,
  User,
  Sun,
  Moon,
} from "lucide-react";
import { ReactNode, useEffect, useMemo, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { CLAIMS, CALLS } from "../../data/mock";
import { useSim } from "../../lib/callSim";
import { Avatar, Badge, cn, useToast } from "../shared/ui";
import { RemiMark } from "../shared/RemiMark";
import { Theme, getTheme, setTheme } from "../../lib/theme";

export const NAV = [
  { to: "/", label: "Overview", icon: LayoutGrid },
  { to: "/live", label: "Live Operations", icon: Activity, live: true },
  { to: "/assist", label: "Human Assist", icon: Headphones, sub: true },
  { to: "/claims", label: "Claims", icon: FileText },
  { to: "/calls", label: "Call History", icon: PhoneCall },
  { to: "/intelligence", label: "Intelligence", icon: LineChart },
  { to: "/knowledge", label: "Knowledge Base", icon: BookOpen },
] as const;

const TITLES: Record<string, string> = {
  "/": "Overview",
  "/live": "Live Operations",
  "/assist": "Human Assist",
  "/claims": "Claims",
  "/calls": "Call History",
  "/intelligence": "Intelligence",
  "/knowledge": "Knowledge Base",
  "/settings": "Settings",
};

function Logo({ collapsed }: { collapsed: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="relative grid size-8 shrink-0 place-items-center rounded-lg bg-pop shadow-[0_0_0_1px_rgb(130_117_255/0.35)_inset,0_0_24px_-6px_rgb(130_117_255/0.6)]">
        <RemiMark size={17} />
      </div>
      {!collapsed && (
        <div className="leading-none">
          <div className="text-[15px] font-semibold tracking-[0.14em] text-fg">REMI</div>
          <div className="mt-1 text-[9.5px] font-medium tracking-[0.16em] text-fg-3">AI VOICE OPERATIONS</div>
        </div>
      )}
    </div>
  );
}

function Sidebar({ collapsed, setCollapsed, onNavigate }: { collapsed: boolean; setCollapsed?: (v: boolean) => void; onNavigate?: () => void }) {
  const sim = useSim();
  const activeCalls = sim.control === "ended" ? 3 : 4;
  return (
    <div className="flex h-full flex-col">
      <div className={cn("flex h-14 items-center", collapsed ? "justify-center px-0" : "justify-between px-4")}>
        <Logo collapsed={collapsed} />
        {setCollapsed && !collapsed && (
          <button onClick={() => setCollapsed(true)} className="focus-ring rounded p-1 text-fg-3 transition-colors hover:text-fg" aria-label="Collapse sidebar">
            <ChevronsLeft size={16} />
          </button>
        )}
      </div>

      {/* system status */}
      <div className={cn("mx-3 mb-4 mt-1 rounded-lg border border-line bg-bg/60", collapsed ? "grid place-items-center py-2.5" : "px-3 py-2.5")}>
        {collapsed ? (
          <span className="text-ok">
            <span className="live-dot block" />
          </span>
        ) : (
          <>
            <div className="flex items-center gap-2 text-[11.5px] font-medium text-ok">
              <span className="live-dot" />
              All systems operational
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-fg-3">
              <span>Gemini Live · us-central1</span>
              <span className="num">{activeCalls} live</span>
            </div>
          </>
        )}
      </div>

      {!collapsed && <div className="label mb-2 px-5">Workspace</div>}
      <nav className="flex flex-col gap-0.5 px-2.5">
        {NAV.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.to === "/"}
            onClick={onNavigate}
            title={collapsed ? n.label : undefined}
            className={({ isActive }) =>
              cn(
                "focus-ring group relative flex h-8.5 items-center gap-2.5 rounded-md text-[13px] transition-colors",
                collapsed ? "justify-center" : "px-2.5",
                "sub" in n && n.sub && !collapsed && "ml-4 h-8 text-[12.5px]",
                isActive ? "text-fg" : "text-fg-2 hover:bg-ink/[0.03] hover:text-fg",
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="nav-active"
                    className="absolute inset-0 rounded-md bg-ink/[0.055] shadow-[0_0_0_1px_rgb(255_255_255/0.05)_inset]"
                    transition={{ type: "spring", stiffness: 500, damping: 40 }}
                  />
                )}
                {isActive && !collapsed && <span className="absolute -left-2.5 top-2 bottom-2 w-[2px] rounded-full bg-accent" />}
                <n.icon size={15} className={cn("relative shrink-0", isActive ? "text-accent" : "")} strokeWidth={1.8} />
                {!collapsed && <span className="relative flex-1 truncate">{n.label}</span>}
                {!collapsed && "live" in n && n.live && (
                  <span className="relative flex items-center gap-1 text-[10.5px] font-medium text-ok">
                    <span className="live-dot" /> {activeCalls}
                  </span>
                )}
                {!collapsed && "sub" in n && n.sub && sim.approval === "pending" && (
                  <span className="relative size-1.5 rounded-full bg-warn shadow-[0_0_8px_#f5b95c]" />
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto flex flex-col gap-0.5 border-t border-line px-2.5 pb-3 pt-3">
        <NavLink
          to="/settings"
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              "focus-ring flex h-8.5 items-center gap-2.5 rounded-md text-[13px] transition-colors",
              collapsed ? "justify-center" : "px-2.5",
              isActive ? "bg-ink/[0.055] text-fg" : "text-fg-2 hover:bg-ink/[0.03] hover:text-fg",
            )
          }
        >
          <Settings size={15} strokeWidth={1.8} />
          {!collapsed && "Settings"}
        </NavLink>
        <div className={cn("flex h-8.5 items-center gap-2.5 rounded-md text-[13px] text-fg-2", collapsed ? "justify-center" : "px-2.5")}>
          <Users size={15} strokeWidth={1.8} />
          {!collapsed && (
            <span className="flex flex-1 items-center justify-between">
              Team SUPERNOVA <span className="text-[11px] text-fg-3">4</span>
            </span>
          )}
        </div>
        <div className={cn("mt-2 flex items-center gap-2.5 rounded-lg border border-line bg-bg/50 p-2", collapsed && "justify-center border-0 bg-transparent p-0")}>
          <Avatar initials="GR" size={28} />
          {!collapsed && (
            <div className="min-w-0 leading-tight">
              <div className="truncate text-[12.5px] font-medium text-fg">Gowtham R</div>
              <div className="truncate text-[11px] text-fg-3">AR Lead · Admin</div>
            </div>
          )}
        </div>
        {setCollapsed && collapsed && (
          <button onClick={() => setCollapsed(false)} className="focus-ring mx-auto mt-2 rounded p-1 text-fg-3 hover:text-fg" aria-label="Expand sidebar">
            <ChevronsRight size={16} />
          </button>
        )}
      </div>
    </div>
  );
}

/* ---------- Command palette ---------- */
function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState("");
  const nav = useNavigate();
  useEffect(() => {
    if (open) setQ("");
  }, [open]);
  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    const pages = NAV.map((n) => ({ kind: "Page", label: n.label, to: n.to }));
    const claims = CLAIMS.map((c) => ({ kind: "Claim", label: `${c.id} · ${c.payer} · ${c.patient}`, to: `/claims?id=${c.id}` }));
    const calls = CALLS.slice(0, 20).map((c) => ({ kind: "Call", label: `${c.id} · ${c.claimId} · ${c.payer}`, to: `/calls?id=${c.id}` }));
    const all = [...pages, ...claims, ...calls];
    return (s ? all.filter((r) => r.label.toLowerCase().includes(s)) : [...pages, ...claims.slice(0, 4)]).slice(0, 9);
  }, [q]);
  const [sel, setSel] = useState(0);
  useEffect(() => setSel(0), [q]);
  const go = (to: string) => {
    nav(to);
    onClose();
  };
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[90] flex items-start justify-center bg-black/55 px-4 pt-[14vh] backdrop-blur-[3px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 500, damping: 36 }}
            className="w-full max-w-[580px] overflow-hidden rounded-xl border border-line-2 bg-pop shadow-[0_30px_80px_-20px_rgb(0_0_0/0.9)]"
          >
            <div className="flex items-center gap-3 border-b border-line px-4">
              <Search size={16} className="text-fg-3" />
              <input
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") setSel((s) => Math.min(results.length - 1, s + 1));
                  if (e.key === "ArrowUp") setSel((s) => Math.max(0, s - 1));
                  if (e.key === "Enter" && results[sel]) go(results[sel].to);
                  if (e.key === "Escape") onClose();
                }}
                placeholder="Search claims, calls, pages…"
                className="h-13 flex-1 bg-transparent text-[14px] text-fg outline-none placeholder:text-fg-3"
              />
              <kbd className="rounded border border-line px-1.5 py-0.5 text-[10px] text-fg-3">ESC</kbd>
            </div>
            <div className="max-h-[360px] overflow-y-auto p-1.5">
              {results.length === 0 && <div className="px-3 py-8 text-center text-[13px] text-fg-3">No results for “{q}”</div>}
              {results.map((r, i) => (
                <button
                  key={r.kind + r.label}
                  onMouseEnter={() => setSel(i)}
                  onClick={() => go(r.to)}
                  className={cn("flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-[13px]", i === sel ? "bg-ink/[0.06] text-fg" : "text-fg-2")}
                >
                  <span className="w-11 shrink-0 text-[10.5px] uppercase tracking-wider text-fg-3">{r.kind}</span>
                  <span className="flex-1 truncate">{r.label}</span>
                  {i === sel && <ArrowRight size={14} className="text-fg-3" />}
                </button>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------- Theme toggle ---------- */
export function useTheme(): [Theme, (t: Theme) => void] {
  const [t, setT] = useState<Theme>(getTheme);
  useEffect(() => {
    const on = (e: Event) => setT((e as CustomEvent<Theme>).detail);
    window.addEventListener("remi-theme", on);
    return () => window.removeEventListener("remi-theme", on);
  }, []);
  return [t, setTheme];
}

function ThemeToggle() {
  const [t, set] = useTheme();
  const light = t === "light";
  return (
    <button
      onClick={() => set(light ? "dark" : "light")}
      className="focus-ring grid size-8 place-items-center rounded-md text-fg-2 transition-colors hover:bg-ink/[0.04] hover:text-fg"
      aria-label={light ? "Switch to dark mode" : "Switch to light mode"}
      title={light ? "Dark mode" : "Light mode"}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={t} initial={{ rotate: -90, opacity: 0, scale: 0.6 }} animate={{ rotate: 0, opacity: 1, scale: 1 }} exit={{ rotate: 90, opacity: 0, scale: 0.6 }} transition={{ duration: 0.2 }}>
          {light ? <Moon size={16} /> : <Sun size={16} />}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}

function ModeSwitch() {
  const sim = useSim();
  const opts = [
    { v: "demo" as const, label: "Demo", tip: "Scripted demo call: no mic, no Gemini" },
    { v: "live" as const, label: "Live", tip: "Real Remi on Gemini Live with an AI payer" },
  ];
  return (
    <div className="flex items-center rounded-md border border-line bg-bg-2/80 p-0.5 text-[11.5px] font-medium" role="radiogroup" aria-label="Call engine">
      {opts.map((o) => (
        <button
          key={o.v}
          role="radio"
          aria-checked={sim.mode === o.v}
          title={o.tip}
          onClick={() => sim.mode !== o.v && setMode(o.v)}
          className={cn(
            "focus-ring flex items-center gap-1.5 rounded px-2.5 py-1 transition-colors",
            sim.mode === o.v ? (o.v === "live" ? "bg-accent text-white" : "bg-ink/[0.08] text-fg") : "text-fg-3 hover:text-fg",
          )}
        >
          {o.v === "live" && sim.mode === "live" && <span className="size-1.5 rounded-full bg-white" />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ---------- Topbar ---------- */
function Topbar({ onMenu, onSearch }: { onMenu: () => void; onSearch: () => void }) {
  const loc = useLocation();
  const sim = useSim();
  const toast = useToast();
  const [menu, setMenu] = useState<null | "notif" | "profile">(null);
  const notifs = [
    sim.approval === "pending" && { tone: "warn", title: "Approval required · CLM-4471", body: "Aetna rep is asking to approve reprocessing.", to: "/assist" },
    { tone: "warn", title: "Approval required · CLM-4548", body: "BCBS Texas · retro-authorization decision", to: "/assist" },
    sim.claimWritten && { tone: "ok", title: "Claim updated · CLM-4471", body: "Status → Reprocessing · REF-88213", to: "/claims?id=CLM-4471" },
    { tone: "ok", title: "Follow-up created · CLM-4392", body: "Re-check status in 7 days", to: "/claims?id=CLM-4392" },
    { tone: "accent", title: "Playbook updated · Aetna v3.2", body: "Timely-filing appeal steps revised", to: "/knowledge" },
  ].filter(Boolean) as { tone: string; title: string; body: string; to: string }[];
  const nav = useNavigate();
  const title = TITLES[loc.pathname] ?? "Remi";

  useEffect(() => {
    const close = () => setMenu(null);
    if (menu) window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, [menu]);

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-bg/75 px-4 backdrop-blur-xl md:px-6">
      <button onClick={onMenu} className="focus-ring -ml-1 rounded p-1.5 text-fg-2 hover:text-fg lg:hidden" aria-label="Open menu">
        <Menu size={18} />
      </button>
      <div className="flex min-w-0 items-center gap-2 text-[13px]">
        <span className="hidden text-fg-3 sm:inline">SUPERNOVA</span>
        <span className="hidden text-fg-3 sm:inline">/</span>
        <AnimatePresence mode="wait">
          <motion.span key={title} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.15 }} className="truncate font-medium text-fg">
            {title}
          </motion.span>
        </AnimatePresence>
      </div>

      <button
        onClick={onSearch}
        className="focus-ring ml-auto hidden h-8 w-[300px] items-center gap-2 rounded-md border border-line bg-bg-2/80 px-2.5 text-[12.5px] text-fg-3 transition-colors hover:border-line-2 hover:text-fg-2 md:flex"
      >
        <Search size={14} />
        Search claims, calls, payers…
        <kbd className="ml-auto rounded border border-line px-1.5 py-px text-[10px]">Ctrl K</kbd>
      </button>
      <button onClick={onSearch} className="focus-ring ml-auto rounded p-1.5 text-fg-2 md:hidden" aria-label="Search">
        <Search size={17} />
      </button>

      <div className="hidden items-center gap-2 rounded-md border border-ok/15 bg-ok/[0.06] px-2.5 py-1 text-[11.5px] font-medium text-ok xl:flex">
        <span className="live-dot" /> Operational
        <span className="num text-fg-3">· {sim.latency ?? 760} ms</span>
      </div>

      <ModeSwitch />
      <ThemeToggle />

      <div className="relative">
        <button
          onClick={(e) => {
            e.stopPropagation();
            setMenu(menu === "notif" ? null : "notif");
          }}
          className="focus-ring relative grid size-8 place-items-center rounded-md text-fg-2 transition-colors hover:bg-ink/[0.04] hover:text-fg"
          aria-label="Notifications"
        >
          <Bell size={16} />
          <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-warn" />
        </button>
        <AnimatePresence>
          {menu === "notif" && (
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, y: -4, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.98 }}
              transition={{ duration: 0.14 }}
              className="absolute right-0 top-10 w-[340px] overflow-hidden rounded-lg border border-line-2 bg-pop shadow-[0_20px_60px_-16px_rgb(0_0_0/0.9)]"
            >
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <span className="text-[13px] font-medium">Notifications</span>
                <button
                  className="text-[11.5px] text-fg-3 hover:text-fg"
                  onClick={() => {
                    setMenu(null);
                    toast({ title: "All notifications marked as read", tone: "ok" });
                  }}
                >
                  Mark all read
                </button>
              </div>
              {notifs.map((n, i) => (
                <button
                  key={i}
                  onClick={() => {
                    nav(n.to);
                    setMenu(null);
                  }}
                  className="flex w-full gap-3 border-b border-line px-4 py-3 text-left transition-colors last:border-0 hover:bg-ink/[0.03]"
                >
                  <span className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", n.tone === "warn" ? "bg-warn" : n.tone === "ok" ? "bg-ok" : "bg-accent")} />
                  <span>
                    <span className="block text-[12.5px] font-medium text-fg">{n.title}</span>
                    <span className="mt-0.5 block text-[12px] text-fg-2">{n.body}</span>
                  </span>
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="relative">
        <button
          onClick={(e) => {
            e.stopPropagation();
            setMenu(menu === "profile" ? null : "profile");
          }}
          className="focus-ring rounded-full"
          aria-label="Profile"
        >
          <Avatar initials="GR" size={28} />
        </button>
        <AnimatePresence>
          {menu === "profile" && (
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, y: -4, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.98 }}
              transition={{ duration: 0.14 }}
              className="absolute right-0 top-10 w-[220px] overflow-hidden rounded-lg border border-line-2 bg-pop p-1 shadow-[0_20px_60px_-16px_rgb(0_0_0/0.9)]"
            >
              <div className="px-3 py-2.5">
                <div className="text-[13px] font-medium">Gowtham R</div>
                <div className="text-[11.5px] text-fg-3">Team SUPERNOVA · Admin</div>
              </div>
              <div className="my-1 h-px bg-line" />
              {[
                { icon: User, label: "Profile & languages", to: "/settings" },
                { icon: Settings, label: "Settings", to: "/settings" },
              ].map((m) => (
                <button
                  key={m.label}
                  onClick={() => {
                    nav(m.to);
                    setMenu(null);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-[12.5px] text-fg-2 hover:bg-ink/[0.05] hover:text-fg"
                >
                  <m.icon size={14} /> {m.label}
                </button>
              ))}
              <button
                onClick={() => {
                  setMenu(null);
                  toast({ title: "Sign-out is disabled in demo mode", tone: "neutral" });
                }}
                className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-[12.5px] text-fg-2 hover:bg-ink/[0.05] hover:text-fg"
              >
                <LogOut size={14} /> Sign out
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem("remi.sidebar") === "1");
  const [mobile, setMobile] = useState(false);
  const [palette, setPalette] = useState(false);
  const loc = useLocation();
  useEffect(() => localStorage.setItem("remi.sidebar", collapsed ? "1" : "0"), [collapsed]);
  useEffect(() => setMobile(false), [loc.pathname]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((p) => !p);
      }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);

  return (
    <div className="atmosphere flex h-full">
      <motion.aside
        animate={{ width: collapsed ? 64 : 236 }}
        transition={{ type: "spring", stiffness: 400, damping: 40 }}
        className="hidden shrink-0 border-r border-line bg-side/80 lg:block"
      >
        <Sidebar collapsed={collapsed} setCollapsed={setCollapsed} />
      </motion.aside>

      <AnimatePresence>
        {mobile && (
          <>
            <motion.div className="fixed inset-0 z-40 bg-black/60 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMobile(false)} />
            <motion.aside
              className="fixed inset-y-0 left-0 z-50 w-[260px] border-r border-line bg-side lg:hidden"
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: "spring", stiffness: 420, damping: 40 }}
            >
              <button onClick={() => setMobile(false)} className="absolute right-3 top-4 p-1 text-fg-3" aria-label="Close menu">
                <X size={16} />
              </button>
              <Sidebar collapsed={false} onNavigate={() => setMobile(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onMenu={() => setMobile(true)} onSearch={() => setPalette(true)} />
        <main className="scroll-thin min-h-0 flex-1 overflow-y-auto">{children}</main>
      </div>
      <CommandPalette open={palette} onClose={() => setPalette(false)} />
    </div>
  );
}

export { Badge };
