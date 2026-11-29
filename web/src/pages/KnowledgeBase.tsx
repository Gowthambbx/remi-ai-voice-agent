import { AnimatePresence, motion } from "framer-motion";
import { BookMarked, Hash, Plus, Search, ShieldCheck, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge, Button, DemoTag, Input, Page, PageTitle, Tone, cn, useToast } from "../components/shared/ui";
import { PLAYBOOKS, fmtDate } from "../data/mock";

const ST: Record<string, Tone> = { Active: "ok", Review: "warn", Draft: "neutral" };

export default function KnowledgeBase() {
  const [sel, setSel] = useState(PLAYBOOKS[0].payer);
  const [q, setQ] = useState("");
  const [test, setTest] = useState("");
  const [answer, setAnswer] = useState<null | { rule: string; tag: string; body: string }>(null);
  const toast = useToast();
  const pb = PLAYBOOKS.find((p) => p.payer === sel)!;
  const list = useMemo(() => PLAYBOOKS.filter((p) => p.payer.toLowerCase().includes(q.toLowerCase()) || p.rules.some((r) => r.title.toLowerCase().includes(q.toLowerCase()))), [q]);

  const ask = () => {
    const s = test.toLowerCase();
    if (!s.trim()) return;
    const words = s.split(/\W+/).filter((w) => w.length > 3);
    const best = pb.rules
      .map((r) => ({ r, score: words.filter((w) => (r.title + " " + r.body).toLowerCase().includes(w)).length }))
      .sort((a, b) => b.score - a.score)[0];
    setAnswer(best && best.score > 0 ? { rule: best.r.title, tag: best.r.tag, body: best.r.body } : { rule: "No grounded rule found", tag: "—", body: "Remi would not answer from memory. It hands off or asks the rep to clarify." });
  };

  return (
    <Page>
      <PageTitle
        kicker="Grounding"
        title="Knowledge base"
        sub="Payer playbooks Remi looks up before it speaks. Every grounded answer in a live call links back to a rule here."
        right={
          <>
            <DemoTag>Synthetic playbooks</DemoTag>
            <Button variant="primary" icon={<Plus size={14} />} onClick={() => toast({ title: "New playbook draft", body: "Editing ships with the backend. Demo only.", tone: "accent" })}>
              New playbook
            </Button>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
        <div className="card overflow-hidden">
          <div className="border-b border-line p-3">
            <Input icon={<Search size={14} />} placeholder="Search payers or rules…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="flex flex-col p-1.5">
            {list.map((p) => (
              <button
                key={p.payer}
                onClick={() => {
                  setSel(p.payer);
                  setAnswer(null);
                }}
                className={cn("relative rounded-md px-3 py-3 text-left transition-colors", sel === p.payer ? "bg-ink/[0.05]" : "hover:bg-ink/[0.025]")}
              >
                {sel === p.payer && <motion.span layoutId="kb-sel" className="absolute bottom-2.5 left-0 top-2.5 w-[2px] rounded-full bg-accent" />}
                <div className="flex items-center justify-between">
                  <span className="text-[13.5px] font-medium">{p.payer}</span>
                  <Badge tone={ST[p.status]} dot>
                    {p.status}
                  </Badge>
                </div>
                <div className="mt-1.5 flex items-center gap-3 text-[11.5px] text-fg-3">
                  <span className="font-mono">{p.version}</span>
                  <span>Updated {fmtDate(p.updated)}</span>
                  <span>{p.rules.length} rules</span>
                </div>
              </button>
            ))}
          </div>
        </div>

        <AnimatePresence mode="wait">
          <motion.div key={pb.payer} initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -8 }} transition={{ duration: 0.22 }} className="flex flex-col gap-4">
            <div className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <BookMarked size={16} className="text-accent" />
                    <h2 className="text-[18px] font-semibold tracking-tight">{pb.payer} playbook</h2>
                    <span className="font-mono text-[12px] text-fg-3">{pb.version}</span>
                  </div>
                  <div className="mt-1 text-[12.5px] text-fg-2">
                    {pb.phone} · last updated {fmtDate(pb.updated)}
                  </div>
                </div>
                <Badge tone={ST[pb.status]} dot>
                  {pb.status}
                </Badge>
              </div>
              <div className="mt-5">
                <div className="label mb-2">Phone menu path</div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {pb.ivr.map((s, i) => (
                    <span key={s} className="flex items-center gap-1.5">
                      <span className="rounded-md border border-line bg-bg/60 px-2.5 py-1 text-[12px] text-fg-2">{s}</span>
                      {i < pb.ivr.length - 1 && <span className="text-fg-3">→</span>}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="card overflow-hidden">
              <div className="flex items-center justify-between border-b border-line px-5 py-3">
                <span className="label">Rules & procedures</span>
                <span className="text-[11.5px] text-fg-3">{pb.rules.length} rules</span>
              </div>
              {pb.rules.map((r, i) => (
                <motion.div
                  key={r.title}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04 }}
                  className={cn("group flex gap-4 border-b border-line px-5 py-4 transition-colors last:border-0 hover:bg-ink/[0.015]", answer?.rule === r.title && "bg-accent/[0.05]")}
                >
                  <span className="mt-0.5 flex h-6 shrink-0 items-center gap-1 rounded border border-line px-1.5 font-mono text-[11px] text-fg-3">
                    <Hash size={10} />
                    {r.tag.replace("§", "")}
                  </span>
                  <div className="flex-1">
                    <div className="text-[13.5px] font-medium">{r.title}</div>
                    <div className="mt-1 text-[13px] leading-relaxed text-fg-2">{r.body}</div>
                  </div>
                  {r.title.toLowerCase().includes("escalation") || r.body.toLowerCase().includes("decision") ? <Badge tone="warn">Hand-off rule</Badge> : null}
                </motion.div>
              ))}
            </div>

            <div className="card p-5">
              <div className="flex items-center gap-2">
                <Sparkles size={14} className="text-accent" />
                <span className="text-[13.5px] font-medium">Test grounding</span>
                <span className="text-[12px] text-fg-3">· ask what a rep might ask, see which rule Remi would cite</span>
              </div>
              <div className="mt-3 flex gap-2">
                <Input placeholder={`e.g. "What is the timely filing limit?"`} value={test} onChange={(e) => setTest(e.target.value)} onKeyDown={(e) => e.key === "Enter" && ask()} className="flex-1" />
                <Button variant="primary" onClick={ask}>
                  Look up
                </Button>
              </div>
              <AnimatePresence>
                {answer && (
                  <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-3 rounded-lg border-l-2 border-accent bg-accent/[0.05] p-3.5">
                    <div className="flex items-center gap-2 text-[12px] text-accent">
                      <ShieldCheck size={13} /> lookup_playbook → {pb.payer} {pb.version} {answer.tag}
                    </div>
                    <div className="mt-1.5 text-[13px] font-medium">{answer.rule}</div>
                    <div className="mt-1 text-[12.5px] leading-relaxed text-fg-2">{answer.body}</div>
                  </motion.div>
                )}
              </AnimatePresence>
              <div className="mt-2 text-[11px] text-fg-3">Keyword match in demo mode. The real lookup runs as a Gemini tool call.</div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </Page>
  );
}
