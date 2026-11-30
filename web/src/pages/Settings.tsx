import { motion } from "framer-motion";
import { useState } from "react";
import { Avatar, Badge, Button, DemoTag, Page, PageTitle, Segmented, cn, useToast } from "../components/shared/ui";
import { SPECIALISTS } from "../data/mock";
import { useSim } from "../lib/callSim";
import { setMode } from "../lib/liveCall";
import { useTheme } from "../components/layout/AppShell";
import { CloudUsage } from "../components/settings/CloudUsage";

function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!on)} className={cn("focus-ring relative h-5 w-9 rounded-full transition-colors", on ? "bg-accent" : "bg-ink/10")} role="switch" aria-checked={on}>
      <motion.span layout transition={{ type: "spring", stiffness: 600, damping: 35 }} className={cn("absolute top-0.5 size-4 rounded-full bg-white shadow", on ? "right-0.5" : "left-0.5")} />
    </button>
  );
}

function Row({ title, body, children }: { title: string; body: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 border-b border-line py-4 last:border-0 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <div className="text-[13.5px] font-medium">{title}</div>
        <div className="mt-0.5 text-[12.5px] text-fg-2">{body}</div>
      </div>
      {children}
    </div>
  );
}

export default function SettingsPage() {
  const sim = useSim();
  const toast = useToast();
  const [theme, setThemeMode] = useTheme();
  const [threshold, setThreshold] = useState(0.75);
  const [t, setT] = useState({ money: true, person: true, conflict: true, ivr: true, noise: true, record: true });

  return (
    <Page className="max-w-[980px]">
      <PageTitle kicker="Workspace · SUPERNOVA" title="Settings" sub="How Remi speaks, when it hands off, and what it is allowed to change." right={<DemoTag>Saved locally · demo</DemoTag>} />

      <CloudUsage />

      <div className="card mb-4 px-5">
        <div className="label pt-5">Appearance</div>
        <Row title="Theme" body="Dark is the default command-center look. Light suits bright rooms and projectors.">
          <Segmented value={theme} onChange={setThemeMode} options={[{ value: "dark", label: "Dark" }, { value: "light", label: "Light" }]} />
        </Row>
      </div>

      <div className="card mb-4 px-5">
        <div className="label pt-5">Call engine</div>
        <Row title="Demo script or live Gemini" body="Demo plays a fixed script offline. Live runs a real Gemini Live voice call through the relay (needs the backend on port 8000, uses Google Cloud credit).">
          <Segmented value={sim.mode} onChange={(m) => setMode(m)} options={[{ value: "demo", label: "Demo script" }, { value: "live", label: "Live Gemini" }]} />
        </Row>
      </div>

      <div className="card px-5">
        <div className="label pt-5">Voice & language</div>
        <Row title="Whisper language" body="Language Remi uses to coach specialists mid-call.">
          <Segmented value={sim.lang} onChange={sim.setLang} options={[{ value: "Hinglish", label: "Hinglish" }, { value: "Tanglish", label: "Tanglish" }, { value: "Kanglish", label: "Kanglish" }]} />
        </Row>
        <Row title="Payer-facing language" body="US payer calls are always conducted in English.">
          <Badge tone="blue">English · en-US</Badge>
        </Row>
        <Row title="Background noise handling" body="Proactive audio ignores call-floor chatter and hold music.">
          <Toggle on={t.noise} onChange={(v) => setT({ ...t, noise: v })} />
        </Row>
      </div>

      <div className="card mt-4 px-5">
        <div className="label pt-5">Handoff triggers</div>
        <Row title="Rep asks for an approval or decision" body="Money decisions always go to a specialist. This cannot be turned off.">
          <Badge tone="warn">Always on</Badge>
        </Row>
        <Row title="Rep asks for a person" body="Warm transfer with context.">
          <Toggle on={t.person} onChange={(v) => setT({ ...t, person: v })} />
        </Row>
        <Row title="Conflicting or low-confidence answer" body={`Hand off when confidence drops below ${threshold.toFixed(2)}.`}>
          <div className="flex items-center gap-3">
            <input type="range" min={0.5} max={0.95} step={0.01} value={threshold} onChange={(e) => setThreshold(+e.target.value)} className="w-36 accent-[#8275ff]" />
            <Toggle on={t.conflict} onChange={(v) => setT({ ...t, conflict: v })} />
          </div>
        </Row>
        <Row title="Phone menu dead end or failed authentication" body="Escalate instead of retrying indefinitely.">
          <Toggle on={t.ivr} onChange={(v) => setT({ ...t, ivr: v })} />
        </Row>
      </div>

      <div className="card mt-4 px-5">
        <div className="label pt-5">Guardrails</div>
        <Row title="Only declared tools can change data" body="get_claim · lookup_playbook · dial_payer · write_claim_status · create_task · request_transfer">
          <Badge tone="ok">Enforced</Badge>
        </Row>
        <Row title="Record calls for audit" body="Transcripts and tool calls are kept in the audit trail.">
          <Toggle on={t.record} onChange={(v) => setT({ ...t, record: v })} />
        </Row>
        <Row title="Data" body="Prototype uses synthetic data only. Production would use HIPAA-eligible services under a BAA.">
          <Badge tone="neutral">Synthetic</Badge>
        </Row>
      </div>

      <div className="card mt-4 p-5">
        <div className="label mb-3">Team SUPERNOVA</div>
        <div className="grid gap-2 sm:grid-cols-2">
          {SPECIALISTS.map((s, i) => (
            <div key={s.name} className="flex items-center gap-3 rounded-lg border border-line bg-bg/40 p-3">
              <Avatar initials={s.initials} size={30} tone={(["accent", "blue", "ok", "warn"] as const)[i]} />
              <div className="flex-1">
                <div className="text-[13px] font-medium">{s.name}</div>
                <div className="text-[11.5px] text-fg-3">AR specialist · {s.lang}</div>
              </div>
              {i === 0 && <Badge tone="accent">Admin</Badge>}
            </div>
          ))}
        </div>
      </div>

      <div className="mt-5 flex justify-end gap-2">
        <Button onClick={() => toast({ title: "Changes discarded", tone: "neutral" })}>Discard</Button>
        <Button variant="primary" onClick={() => toast({ title: "Settings saved", body: "Applied to new calls (demo).", tone: "ok" })}>
          Save changes
        </Button>
      </div>
    </Page>
  );
}
