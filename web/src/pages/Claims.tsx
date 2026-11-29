import { motion } from "framer-motion";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Download, FileText, PhoneOutgoing, Search, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Provenance, ProvenanceLegend, Origin } from "../components/claims/Provenance";
import { Badge, Button, DemoTag, Drawer, Empty, Input, Page, PageTitle, Select, Tone, cn, useToast } from "../components/shared/ui";
import { CLAIMS, Claim, ClaimStatus, PAYERS, fmtDate, fmtDateTime, fmtUSD } from "../data/mock";
import { useSim } from "../lib/callSim";

export const STATUS_TONE: Record<ClaimStatus, Tone> = {
  Denied: "crit",
  "In Review": "blue",
  Reprocessing: "accent",
  Paid: "ok",
  "Pending Info": "warn",
  Appealed: "neutral",
  Adjusted: "accent",
  "Written Off": "crit",
  Callback: "blue",
};

type SortKey = "id" | "patient" | "payer" | "billed" | "submitted" | "status" | "lastCall";
const PAGE = 10;

export function useClaims() {
  const sim = useSim();
  return useMemo(
    () =>
      CLAIMS.map((c) =>
        sim.mode === "live" && sim.live?.claim && c.id === sim.live.claim.id
          ? { ...c, status: String(sim.live.claim.status ?? c.status) as ClaimStatus, reference: (sim.live.claim.reference as string | undefined) ?? undefined, lastCall: new Date().toISOString() }
          : c.id === "CLM-4471"
          ? sim.claimWritten
            ? { ...c, status: (sim.approval === "rejected" ? "Appealed" : "Reprocessing") as ClaimStatus, reference: sim.approval === "rejected" ? "APL-20914" : "REF-88213", lastCall: "2026-11-27T09:42:00" }
            : { ...c, status: "Denied" as ClaimStatus, reference: undefined }
          : c,
      ),
    [sim.claimWritten, sim.approval, sim.mode, sim.live?.claim],
  );
}

export default function Claims() {
  const claims = useClaims();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"All" | ClaimStatus>("All");
  const [payer, setPayer] = useState("All");
  const [sort, setSort] = useState<{ k: SortKey; dir: 1 | -1 }>({ k: "lastCall", dir: -1 });
  const [page, setPage] = useState(0);
  const openId = params.get("id");
  const open = claims.find((c) => c.id === openId) ?? null;
  const toast = useToast();

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    let r = claims.filter(
      (c) =>
        (status === "All" || c.status === status) &&
        (payer === "All" || c.payer === payer) &&
        (!s || [c.id, c.patient, c.payer, c.denial ?? "", c.reference ?? ""].some((x) => x.toLowerCase().includes(s))),
    );
    r = [...r].sort((a, b) => {
      const av = a[sort.k] ?? "",
        bv = b[sort.k] ?? "";
      return (av > bv ? 1 : av < bv ? -1 : 0) * sort.dir;
    });
    return r;
  }, [claims, q, status, payer, sort]);

  useEffect(() => setPage(0), [q, status, payer]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const rows = filtered.slice(page * PAGE, page * PAGE + PAGE);
  const counts = useMemo(() => {
    const m: Record<string, number> = { All: claims.length };
    claims.forEach((c) => (m[c.status] = (m[c.status] ?? 0) + 1));
    return m;
  }, [claims]);
  const outstanding = claims.filter((c) => c.status !== "Paid").reduce((s, c) => s + c.billed, 0);

  const Th = ({ k, children, right }: { k: SortKey; children: React.ReactNode; right?: boolean }) => (
    <th className={cn("px-4 py-2.5 font-medium", right && "text-right")}>
      <button
        onClick={() => setSort((s) => ({ k, dir: s.k === k ? ((s.dir * -1) as 1 | -1) : 1 }))}
        className={cn("label inline-flex items-center gap-1 transition-colors hover:text-fg-2", sort.k === k && "text-fg-2")}
      >
        {children}
        {sort.k === k && (sort.dir === 1 ? <ArrowUp size={11} /> : <ArrowDown size={11} />)}
      </button>
    </th>
  );

  return (
    <Page>
      <PageTitle
        kicker="Mock billing system"
        title="Claims"
        sub="Every field Remi writes is marked, and every money decision shows the specialist who approved it."
        right={
          <>
            <DemoTag>Synthetic patients</DemoTag>
            <Button icon={<Download size={14} />} onClick={() => toast({ title: "Export prepared", body: `${filtered.length} claims · CSV (demo)`, tone: "ok" })}>
              Export
            </Button>
          </>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { l: "Open claims", v: claims.filter((c) => c.status !== "Paid").length.toString() },
          { l: "Outstanding A/R", v: fmtUSD(outstanding) },
          { l: "Denied", v: (counts.Denied ?? 0).toString(), tone: "text-crit" },
          { l: "Touched by Remi · 7d", v: "31" },
        ].map((k) => (
          <div key={k.l} className="card px-4 py-3.5">
            <div className="label">{k.l}</div>
            <div className={cn("num mt-2 text-[22px] font-semibold tracking-tight", k.tone)}>{k.v}</div>
          </div>
        ))}
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-3 lg:flex-row lg:items-center">
          <Input icon={<Search size={14} />} placeholder="Search claim, patient, payer, reference…" value={q} onChange={(e) => setQ(e.target.value)} className="lg:w-[320px]" />
          <div className="scroll-thin flex gap-1 overflow-x-auto">
            {(["All", "Denied", "In Review", "Pending Info", "Reprocessing", "Appealed", "Paid"] as const).map((s) => (
              <button
                key={s}
                onClick={() => setStatus(s)}
                className={cn(
                  "focus-ring flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-[12px] transition-colors",
                  status === s ? "bg-ink/[0.07] text-fg shadow-[0_0_0_1px_rgb(255_255_255/0.07)_inset]" : "text-fg-3 hover:text-fg-2",
                )}
              >
                {s}
                <span className="num text-[10.5px] text-fg-3">{counts[s] ?? 0}</span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 lg:ml-auto">
            <Select value={payer} onChange={setPayer} options={[{ value: "All", label: "All payers" }, ...PAYERS.map((p) => ({ value: p, label: p }))]} />
            {(q || status !== "All" || payer !== "All") && (
              <Button
                variant="ghost"
                size="sm"
                icon={<X size={12} />}
                onClick={() => {
                  setQ("");
                  setStatus("All");
                  setPayer("All");
                }}
              >
                Clear
              </Button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-[13px]">
            <thead>
              <tr className="border-b border-line text-left">
                <Th k="id">Claim ID</Th>
                <Th k="patient">Patient</Th>
                <Th k="payer">Payer</Th>
                <Th k="billed" right>
                  Billed
                </Th>
                <Th k="submitted">Submitted</Th>
                <Th k="status">Status</Th>
                <th className="label px-4 py-2.5 font-medium">Denial reason</th>
                <Th k="lastCall">Last call</Th>
                <th className="label px-4 py-2.5 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c, i) => (
                <motion.tr
                  key={c.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: i * 0.015 }}
                  onClick={() => setParams({ id: c.id })}
                  className="group cursor-pointer border-b border-line transition-colors last:border-0 hover:bg-ink/[0.025]"
                >
                  <td className="px-4 py-3 font-mono text-[12px] text-fg">
                    <span className="flex items-center gap-2">
                      {c.id}
                      {c.id === "CLM-4471" && <Provenance origin="remi" compact />}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-fg-2">{c.patient}</td>
                  <td className="px-4 py-3 text-fg-2">{c.payer}</td>
                  <td className="num px-4 py-3 text-right text-fg">{fmtUSD(c.billed)}</td>
                  <td className="num px-4 py-3 text-fg-2">{fmtDate(c.submitted)}</td>
                  <td className="px-4 py-3">
                    <Badge tone={STATUS_TONE[c.status]} dot>
                      {c.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-fg-2">{c.denial ?? <span className="text-fg-3">—</span>}</td>
                  <td className="num px-4 py-3 text-fg-2">{c.lastCall ? fmtDateTime(c.lastCall) : <span className="text-fg-3">Never</span>}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        toast({ title: `Call queued · ${c.id}`, body: `Remi will call ${c.payer} on the simulated line (demo).`, tone: "accent" });
                      }}
                      className="focus-ring inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[12px] text-fg-3 opacity-70 transition-all hover:bg-accent/10 hover:text-accent group-hover:opacity-100"
                    >
                      <PhoneOutgoing size={12} /> Ask Remi
                    </button>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <Empty title="No claims match these filters" body="Try a different status, payer or search term." />}
        </div>

        <div className="flex items-center justify-between border-t border-line px-4 py-3 text-[12px] text-fg-3">
          <span className="num">
            {filtered.length === 0 ? 0 : page * PAGE + 1}–{Math.min(filtered.length, (page + 1) * PAGE)} of {filtered.length}
          </span>
          <div className="flex items-center gap-1">
            <Button size="sm" variant="ghost" disabled={page === 0} onClick={() => setPage((p) => p - 1)} icon={<ChevronLeft size={13} />}>
              Prev
            </Button>
            {Array.from({ length: pages }, (_, i) => (
              <button key={i} onClick={() => setPage(i)} className={cn("num size-7 rounded-md text-[12px]", page === i ? "bg-ink/[0.07] text-fg" : "hover:text-fg-2")}>
                {i + 1}
              </button>
            ))}
            <Button size="sm" variant="ghost" disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)}>
              Next <ChevronRight size={13} />
            </Button>
          </div>
        </div>
      </div>

      <Drawer open={!!open} onClose={() => setParams({})}>
        {open && <ClaimDetail claim={open} onClose={() => setParams({})} />}
      </Drawer>
    </Page>
  );
}

function ClaimDetail({ claim, onClose }: { claim: Claim; onClose: () => void }) {
  const sim = useSim();
  const toast = useToast();
  const hero = claim.id === "CLM-4471";
  const written = hero && sim.claimWritten;
  const decided = sim.approval === "approved" || sim.approval === "rejected";

  const fields: { k: string; v: React.ReactNode; o: Origin }[] = [
    { k: "Status", v: <Badge tone={STATUS_TONE[claim.status]} dot>{claim.status}</Badge>, o: written ? "remi" : "system" },
    { k: "Reference no.", v: claim.reference ? <span className="font-mono">{claim.reference}</span> : "—", o: written ? "remi" : "system" },
    { k: "Decision", v: hero ? (sim.approval === "approved" ? "Reprocessing approved" : sim.approval === "rejected" ? "Reprocessing declined" : "Pending") : "—", o: hero && decided ? "human" : "system" },
    { k: "Denial reason", v: claim.denial ?? "—", o: hero && sim.lines.length > 8 ? "remi" : "system" },
    { k: "Payer", v: claim.payer, o: "system" },
    { k: "Billed amount", v: fmtUSD(claim.billed), o: "system" },
    { k: "Date of service", v: claim.dos ? fmtDate(claim.dos) : "—", o: "system" },
    { k: "CPT", v: <span className="font-mono">{claim.cpt}</span>, o: "system" },
  ];

  const timeline = hero
    ? [
        { t: "Sep 2", text: "Claim submitted · clearinghouse ACK-55120", o: "system" as Origin },
        { t: "Oct 30", text: "Denied · timely filing (CO-29)", o: "system" as Origin },
        ...(sim.lines.length > 0 ? [{ t: "Nov 27 09:23", text: "Remi called Aetna (simulated line)", o: "remi" as Origin }] : []),
        ...(sim.lines.length > 8 ? [{ t: "Nov 27 09:31", text: "Denial reason & filing proof captured", o: "remi" as Origin }] : []),
        ...(decided ? [{ t: "Nov 27 09:42", text: sim.approval === "approved" ? "Reprocessing approved · Gowtham R" : "Reprocessing declined · Gowtham R", o: "human" as Origin }] : []),
        ...(written ? [{ t: "Nov 27 09:43", text: "write_claim_status → " + claim.status + " · " + claim.reference, o: "remi" as Origin }] : []),
        ...(written ? [{ t: "Nov 27 09:43", text: "create_task → check status Dec 11", o: "remi" as Origin }] : []),
      ]
    : [
        { t: fmtDate(claim.submitted), text: "Claim submitted", o: "system" as Origin },
        ...(claim.denial ? [{ t: "+28d", text: `Denied · ${claim.denial}`, o: "system" as Origin }] : []),
        ...(claim.lastCall ? [{ t: fmtDateTime(claim.lastCall), text: `Remi called ${claim.payer} · status ${claim.status}`, o: "remi" as Origin }] : []),
      ];

  return (
    <div className="flex min-h-full flex-col">
      <div className="sticky top-0 z-10 flex items-start justify-between border-b border-line bg-bg-2/95 px-6 py-5 backdrop-blur">
        <div>
          <div className="flex items-center gap-2">
            <FileText size={15} className="text-fg-3" />
            <span className="font-mono text-[18px] font-semibold tracking-tight">{claim.id}</span>
            <Badge tone={STATUS_TONE[claim.status]} dot>
              {claim.status}
            </Badge>
          </div>
          <div className="mt-1.5 text-[12.5px] text-fg-2">
            {claim.patient} <span className="text-fg-3">(synthetic)</span> · {claim.payer} · {fmtUSD(claim.billed)}
          </div>
        </div>
        <button onClick={onClose} className="focus-ring rounded p-1 text-fg-3 hover:text-fg" aria-label="Close">
          <X size={18} />
        </button>
      </div>

      <div className="flex flex-col gap-6 p-6">
        <div>
          <div className="mb-3 flex items-center justify-between">
            <span className="label">Fields</span>
            <ProvenanceLegend />
          </div>
          <div className="grid grid-cols-1 overflow-hidden rounded-lg border border-line sm:grid-cols-2">
            {fields.map((f) => (
              <div key={f.k} className={cn("border-b border-line p-3.5 sm:odd:border-r", f.o === "remi" && "bg-accent/[0.04]", f.o === "human" && "bg-warn/[0.04]")}>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-fg-3">{f.k}</span>
                  <Provenance origin={f.o} compact />
                </div>
                <div className="mt-1.5 text-[13.5px] text-fg">{f.v}</div>
              </div>
            ))}
          </div>
        </div>

        <CallNotes claimId={claim.id} />

        <div>
          <div className="label mb-2">Call summary</div>
          <div className="rounded-lg border border-line bg-bg/60 p-4 text-[13.5px] leading-relaxed text-fg">
            {hero
              ? written && sim.mode === "live" && sim.live?.claim?.summary
                ? String(sim.live.claim.summary)
                : written
                ? sim.approval === "rejected"
                  ? "Denied for timely filing; proof was sent in time. Specialist declined reprocessing and chose the appeal path (APL-20914)."
                  : "Denied for timely filing; proof was sent in time. Payer approved reprocessing in 14 days."
                : "Call in progress on the simulated Aetna line. Summary is written when the call wraps up."
              : claim.lastCall
                ? `Remi confirmed status “${claim.status}” with ${claim.payer}${claim.denial ? `; denial reason: ${claim.denial.toLowerCase()}` : ""}.`
                : "No calls yet. Ask Remi to call the payer to capture status."}
            <div className="mt-2 flex items-center gap-1.5 text-[11px] text-fg-3">
              <Provenance origin="remi" /> generated from transcript
            </div>
          </div>
        </div>

        {(written || !hero) && (
          <div>
            <div className="label mb-2">Follow-up</div>
            <div className="flex items-center justify-between rounded-lg border border-ok/20 bg-ok/[0.05] p-3.5">
              <div className="text-[13px] text-fg">{hero ? "Check status in 14 days · Dec 11, 2026" : claim.status === "Paid" ? "No follow-up needed" : "Re-check status in 7 days"}</div>
              <Badge tone="ok">create_task</Badge>
            </div>
          </div>
        )}

        <div>
          <div className="label mb-3">Activity timeline</div>
          <ol className="relative">
            <span className="absolute bottom-2 left-[5px] top-2 w-px bg-line" />
            {timeline.map((e, i) => (
              <li key={i} className="relative flex gap-3 pb-3.5 last:pb-0">
                <span className={cn("relative z-10 mt-1.5 size-[11px] shrink-0 rounded-full border-2 border-bg-2", e.o === "remi" ? "bg-accent" : e.o === "human" ? "bg-warn" : "bg-fg-3")} />
                <div className="flex-1">
                  <div className="text-[13px] text-fg">{e.text}</div>
                  <div className="num mt-0.5 text-[11px] text-fg-3">{e.t}</div>
                </div>
                <Provenance origin={e.o} compact />
              </li>
            ))}
          </ol>
        </div>

        <div>
          <div className="label mb-2">Audit log</div>
          <div className="overflow-hidden rounded-lg border border-line font-mono text-[11.5px]">
            {[
              ["09:43:12", "remi", "write_claim_status", written ? `status=${claim.status} ref=${claim.reference}` : "—"],
              ["09:42:58", "gowtham.r", "decision", decided ? sim.approval : "—"],
              ["09:31:40", "remi", "lookup_playbook", "aetna/v3.2#4"],
              ["09:23:04", "remi", "get_claim", claim.id],
            ]
              .filter(() => hero)
              .concat(hero ? [] : [["—", "system", "import", "837P batch"]])
              .map((r, i) => (
                <div key={i} className="grid grid-cols-[72px_86px_1fr] gap-2 border-b border-line px-3 py-2 last:border-0 sm:grid-cols-[72px_86px_140px_1fr]">
                  <span className="text-fg-3">{r[0]}</span>
                  <span className={r[1] === "remi" ? "text-accent" : r[1] === "system" ? "text-fg-3" : "text-warn"}>{r[1]}</span>
                  <span className="text-fg-2">{r[2]}</span>
                  <span className="hidden truncate text-fg-3 sm:block">{r[3]}</span>
                </div>
              ))}
          </div>
        </div>
      </div>

      <div className="sticky bottom-0 mt-auto flex gap-2 border-t border-line bg-bg-2/95 p-4 backdrop-blur">
        <Button variant="primary" className="flex-1" icon={<PhoneOutgoing size={14} />} onClick={() => toast({ title: `Call queued · ${claim.id}`, body: "Simulated payer line (demo).", tone: "accent" })}>
          Ask Remi to call payer
        </Button>
        <Button onClick={onClose}>Close</Button>
      </div>
    </div>
  );
}


/** Notes Remi wrote after each call: the whole conversation summarised, attached to the claim. */
function CallNotes({ claimId }: { claimId: string }) {
  const sim = useSim();
  const [open, setOpen] = useState<string | null>(null);
  const demo =
    sim.mode === "demo" && claimId === "CLM-4471" && sim.claimWritten
      ? [
          {
            callId: "CALL-90412",
            claimId,
            at: "2026-11-27T09:43:00",
            author: "Remi",
            decisionBy: "Gowtham R",
            tookOver: false,
            durationSec: 1121,
            transcript: [],
            text: "Nov 27 · Called Aetna (Dana) re CLM-4471 · reprocessing approved\nPayer said: denied for timely filing, received past the 90-day limit.\nRemi provided: clearinghouse acceptance ACK-55120 dated Sep 2 (inside the window).\nDecision: reprocessing APPROVED by specialist Gowtham R (money decision handed off).\nReference: REF-88213 · reprocessing within 14 days.\nNext step: none for the provider.\nFollow-up: check status on Dec 11.",
          },
        ]
      : [];
  const notes = sim.mode === "live" ? (sim.live?.notes ?? []).filter((n) => n.claimId === claimId) : demo;
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <span className="label">Call notes</span>
        <span className="text-[11px] text-fg-3">{notes.length ? `${notes.length} note${notes.length > 1 ? "s" : ""} · written by Remi after each call` : ""}</span>
      </div>
      {notes.length === 0 ? (
        <div className="rounded-lg border border-dashed border-line px-4 py-3 text-[12.5px] text-fg-3">
          No call notes yet. When Remi finishes a call on this claim, it summarises the whole conversation here.
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {notes.map((n) => (
            <div key={n.callId} className="rounded-lg border border-line bg-bg/60 p-4">
              <div className="mb-2 flex flex-wrap items-center gap-2 text-[11px] text-fg-3">
                <Provenance origin="remi" />
                {n.decisionBy && <Provenance origin="human" />}
                <span className="num">{fmtDateTime(n.at)}</span>
                <span>· {n.callId}</span>
                <span className="num">· {Math.floor(n.durationSec / 60)}m {n.durationSec % 60}s</span>
                {n.tookOver && <Badge tone="warn">Specialist took over</Badge>}
              </div>
              <div className="whitespace-pre-line text-[13px] leading-relaxed text-fg">{n.text}</div>
              {n.transcript.length > 0 && (
                <button onClick={() => setOpen(open === n.callId ? null : n.callId)} className="mt-2 text-[11.5px] text-accent hover:underline">
                  {open === n.callId ? "Hide full transcript" : `Show full transcript (${n.transcript.length} lines)`}
                </button>
              )}
              {open === n.callId && (
                <div className="mt-2 max-h-[240px] overflow-y-auto rounded-md border border-line bg-bg p-3 font-mono text-[11.5px] leading-relaxed text-fg-2 scroll-thin">
                  {n.transcript.map((t, i) => (
                    <div key={i}>{t}</div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
