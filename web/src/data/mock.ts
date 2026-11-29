// All data in this file is SYNTHETIC demo data. No real patients, payers' internal data, or calls.

export type Mode = "Autonomous" | "Human Assist";
export type ClaimStatus =
  | "Denied"
  | "In Review"
  | "Reprocessing"
  | "Paid"
  | "Pending Info"
  | "Appealed"
  | "Adjusted"
  | "Written Off"
  | "Callback";

export interface Claim {
  id: string;
  patient: string;
  payer: string;
  billed: number;
  submitted: string; // ISO date
  status: ClaimStatus;
  denial: string | null;
  lastCall: string | null; // ISO date-time
  reference?: string;
  cpt?: string;
  dos?: string;
  npi?: string;
}

export const PAYERS = [
  "Aetna",
  "Cigna",
  "UnitedHealthcare",
  "Humana",
  "BCBS Texas",
  "Anthem",
  "Medicare (Novitas)",
] as const;

export const SPECIALISTS = [
  { name: "Gowtham R", initials: "GR", lang: "Tanglish" },
  { name: "Priya Sharma", initials: "PS", lang: "Hinglish" },
  { name: "Arjun Mehta", initials: "AM", lang: "Hinglish" },
  { name: "Kavya Iyer", initials: "KI", lang: "Tanglish" },
  { name: "Nandini Rao", initials: "NR", lang: "Kanglish" },
];

const first = ["Jordan", "Avery", "Morgan", "Riley", "Casey", "Taylor", "Quinn", "Reese", "Skyler", "Parker", "Rowan", "Emerson", "Hayden", "Finley", "Sawyer", "Blake"];
const last = ["Doe-A", "Sample", "Testwell", "Demo", "Placeholder", "Synth", "Mockley", "Fictus", "Example", "Notreal"];
const denials = ["Timely filing", "Missing information", "Eligibility", "Prior authorization", "Coding (CO-97)", "Duplicate claim", null];
const statuses: ClaimStatus[] = ["Denied", "In Review", "Reprocessing", "Paid", "Pending Info", "Appealed"];

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}
const rnd = seeded(42);
const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rnd() * arr.length)];

const hero: Claim[] = [
  { id: "CLM-4471", patient: "Jordan Sample", payer: "Aetna", billed: 1240, submitted: "2026-09-02", status: "Reprocessing", denial: "Timely filing", lastCall: "2026-11-27T09:42:00", reference: "REF-88213", cpt: "99214", dos: "2026-08-21", npi: "1999999984" },
  { id: "CLM-4502", patient: "Avery Testwell", payer: "Cigna", billed: 865, submitted: "2026-09-18", status: "Denied", denial: "Missing information", lastCall: "2026-11-26T15:10:00", cpt: "97110", dos: "2026-09-05", npi: "1999999984" },
  { id: "CLM-4519", patient: "Morgan Demo", payer: "UnitedHealthcare", billed: 2310, submitted: "2026-10-01", status: "In Review", denial: null, lastCall: "2026-11-25T11:24:00", cpt: "29881", dos: "2026-09-19", npi: "1999999984" },
  { id: "CLM-4533", patient: "Riley Fictus", payer: "Humana", billed: 412, submitted: "2026-10-04", status: "Denied", denial: "Eligibility", lastCall: null, cpt: "99213", dos: "2026-09-28", npi: "1999999984" },
  { id: "CLM-4548", patient: "Casey Mockley", payer: "BCBS Texas", billed: 1780, submitted: "2026-10-09", status: "Denied", denial: "Prior authorization", lastCall: "2026-11-24T10:05:00", cpt: "72148", dos: "2026-10-01", npi: "1999999984" },
  // claims used by the live AI-payer scenarios (synthetic)
  { id: "CLM-5001", patient: "Taylor Synth", payer: "Cigna", billed: 640, submitted: "2026-08-20", status: "Paid", denial: "Underpaid ($410 of $640)", lastCall: null, cpt: "99215", dos: "2026-08-12", npi: "1999999984" },
  { id: "CLM-5002", patient: "Quinn Mockley", payer: "UnitedHealthcare", billed: 975, submitted: "2026-10-15", status: "Denied", denial: "Duplicate claim", lastCall: null, cpt: "93000", dos: "2026-07-30", npi: "1999999984" },
  { id: "CLM-5004", patient: "Skyler Demo", payer: "Humana", billed: 1150, submitted: "2026-09-20", status: "In Review", denial: null, lastCall: null, cpt: "99204", dos: "2026-09-15", npi: "1999999984" },
  { id: "CLM-5005", patient: "Parker Sample", payer: "Anthem", billed: 330, submitted: "2026-10-11", status: "In Review", denial: null, lastCall: null, cpt: "99212", dos: "2026-10-05", npi: "1999999984" },
  { id: "CLM-5006", patient: "Rowan Testwell", payer: "UnitedHealthcare", billed: 2050, submitted: "2026-09-08", status: "Paid", denial: null, lastCall: null, cpt: "27447", dos: "2026-09-02", npi: "1999999984" },
  { id: "CLM-5007", patient: "Emerson Fictus", payer: "Anthem", billed: 3400, submitted: "2026-06-28", status: "Appealed", denial: "Medical necessity", lastCall: null, cpt: "29827", dos: "2026-06-20", npi: "1999999984" },
  { id: "CLM-5008", patient: "Hayden Example", payer: "UnitedHealthcare", billed: 860, submitted: "2026-10-18", status: "In Review", denial: null, lastCall: null, cpt: "99214", dos: "2026-10-12", npi: "1999999984" },
  { id: "CLM-5009", patient: "Finley Synth", payer: "Cigna", billed: 1320, submitted: "2026-08-30", status: "In Review", denial: null, lastCall: null, cpt: "45378", dos: "2026-08-25", npi: "1999999984" },
];

const generated: Claim[] = Array.from({ length: 43 }, (_, i) => {
  const status = pick(statuses);
  const denial = status === "Paid" || status === "In Review" ? null : pick(denials) ?? "Missing information";
  const month = 8 + Math.floor(rnd() * 3);
  const day = 1 + Math.floor(rnd() * 27);
  const hasCall = rnd() > 0.25;
  return {
    id: `CLM-${4560 + i * 7}`,
    patient: `${pick(first)} ${pick(last)}`,
    payer: pick(PAYERS),
    billed: Math.round(180 + rnd() * 4200),
    submitted: `2026-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
    status,
    denial,
    lastCall: hasCall ? `2026-11-${String(10 + Math.floor(rnd() * 17)).padStart(2, "0")}T${String(9 + Math.floor(rnd() * 8)).padStart(2, "0")}:${String(Math.floor(rnd() * 59)).padStart(2, "0")}:00` : null,
    reference: status === "Reprocessing" || status === "Paid" ? `REF-${80000 + Math.floor(rnd() * 9999)}` : undefined,
    cpt: pick(["99213", "99214", "97110", "72148", "29881", "93000"]),
    dos: `2026-${String(month).padStart(2, "0")}-${String(Math.max(1, day - 7)).padStart(2, "0")}`,
    npi: "1999999984",
  };
});

export const CLAIMS: Claim[] = [...hero, ...generated];

// ---------- Live operations ----------
export interface LiveCall {
  id: string;
  claimId: string;
  payer: string;
  specialist: string;
  startedSecAgo: number;
  operation: string;
  mode: Mode;
  confidence: number;
  status: "Calling" | "IVR" | "On hold" | "Speaking" | "Handoff" | "Queued" | "Wrapping up";
}

export const LIVE_CALLS: LiveCall[] = [
  { id: "CALL-90412", claimId: "CLM-4471", payer: "Aetna", specialist: "Gowtham R", startedSecAgo: 372, operation: "Asking for reprocessing timeline", mode: "Autonomous", confidence: 0.91, status: "Speaking" },
  { id: "CALL-90415", claimId: "CLM-4548", payer: "BCBS Texas", specialist: "Priya Sharma", startedSecAgo: 641, operation: "Rep requests approval decision", mode: "Human Assist", confidence: 0.74, status: "Handoff" },
  { id: "CALL-90417", claimId: "CLM-4626", payer: "Humana", specialist: "Arjun Mehta", startedSecAgo: 288, operation: "Holding for claims department", mode: "Autonomous", confidence: 0.88, status: "On hold" },
  { id: "CALL-90418", claimId: "CLM-4682", payer: "UnitedHealthcare", specialist: "Kavya Iyer", startedSecAgo: 94, operation: "Navigating IVR · NPI entry", mode: "Autonomous", confidence: 0.95, status: "IVR" },
  { id: "CALL-90421", claimId: "CLM-4502", payer: "Cigna", specialist: "Gowtham R", startedSecAgo: 0, operation: "Queued · next in line", mode: "Autonomous", confidence: 0.9, status: "Queued" },
  { id: "CALL-90422", claimId: "CLM-4519", payer: "UnitedHealthcare", specialist: "Gowtham R", startedSecAgo: 0, operation: "Queued", mode: "Autonomous", confidence: 0.9, status: "Queued" },
];

// Scripted demo call — CLM-4471 · Aetna (simulated payer line)
export type Speaker = "Payer" | "Remi" | "IVR" | "System" | "Specialist";
export interface ScriptLine {
  speaker: Speaker;
  text: string; // supports [[fact]] / [[ok:fact]] / [[warn:fact]] highlight markup
  stage: string;
  tool?: string;
  interrupted?: boolean;
  latencyMs?: number;
  handoff?: boolean;
  source?: string;
}

export const DEMO_SCRIPT: ScriptLine[] = [
  { speaker: "System", text: "Simulated payer line connected · Aetna provider services (demo)", stage: "Dialing", tool: "dial_payer" },
  { speaker: "IVR", text: "Thank you for calling. For claims, press 2. For eligibility, press 3.", stage: "IVR menu" },
  { speaker: "Remi", text: "[DTMF 2] · Claims", stage: "IVR menu", latencyMs: 410 },
  { speaker: "IVR", text: "Please enter the provider NPI followed by the pound key.", stage: "IVR menu" },
  { speaker: "Remi", text: "[DTMF] NPI [[1999999984]] #", stage: "IVR menu", latencyMs: 380 },
  { speaker: "System", text: "On hold · music detected · Remi is waiting (04:40)", stage: "On hold" },
  { speaker: "Payer", text: "Aetna claims, this is Dana. Can I get the claim number and date of service?", stage: "Verification" },
  { speaker: "Remi", text: "Sure — claim [[CLM-4471]], date of service [[August 21, 2026]], billed [[$1,240]].", stage: "Verification", tool: "get_claim", latencyMs: 820 },
  { speaker: "Payer", text: "I see it. It was [[warn:denied for timely filing]]. It came in past the 90-day limit.", stage: "Status capture" },
  { speaker: "Remi", text: "Our records show proof of timely filing was sent on Septem—", stage: "Status capture", tool: "lookup_playbook", interrupted: true, latencyMs: 760, source: "Aetna playbook v3.2 · §4 Timely filing appeals" },
  { speaker: "Payer", text: "Sorry — do you have the clearinghouse acceptance report?", stage: "Status capture" },
  { speaker: "Remi", text: "Yes. Clearinghouse accepted it on [[ok:September 2, 2026]], inside the window. Report ID [[ACK-55120]].", stage: "Status capture", latencyMs: 690, source: "Claim record · clearinghouse ACK" },
  { speaker: "Payer", text: "Okay, that works. I can send it for reprocessing. Do you [[warn:approve reprocessing]] on this claim?", stage: "Decision", handoff: true },
];

export const DEMO_SCRIPT_AFTER: ScriptLine[] = [
  { speaker: "Specialist", text: "Yes, we approve reprocessing. Can I get a reference number and the timeline?", stage: "Specialist in control" },
  { speaker: "Payer", text: "Reference is [[ok:REF-88213]]. Expect reprocessing within [[ok:14 days]].", stage: "Specialist in control" },
  { speaker: "Remi", text: "Captured. Writing status and creating a 14-day follow-up.", stage: "Wrap-up", tool: "write_claim_status", latencyMs: 540 },
  { speaker: "System", text: "Follow-up task created · Check CLM-4471 status on Dec 11", stage: "Wrap-up", tool: "create_task" },
];

export const TOOLS = [
  { name: "get_claim", desc: "Fetch claim record from billing system" },
  { name: "lookup_playbook", desc: "Ground answer in payer playbook" },
  { name: "dial_payer", desc: "Place call on simulated payer line" },
  { name: "write_claim_status", desc: "Write status + reference to claim" },
  { name: "create_task", desc: "Create follow-up task" },
  { name: "request_transfer", desc: "Warm transfer to specialist" },
] as const;

// ---------- Activity ----------
export const ACTIVITY = [
  { t: "09:42", kind: "handoff", text: "Human handoff · CLM-4548 · approval requested by BCBS rep", who: "Priya Sharma" },
  { t: "09:39", kind: "status", text: "Status updated · CLM-4410 → Paid · REF-81102", who: "Remi" },
  { t: "09:36", kind: "task", text: "Follow-up created · CLM-4392 · re-check in 7 days", who: "Remi" },
  { t: "09:31", kind: "extract", text: "Claim info extracted · CLM-4471 · denial reason, filing date", who: "Remi" },
  { t: "09:28", kind: "connect", text: "Payer connected · Aetna · after 04:40 hold", who: "Remi" },
  { t: "09:23", kind: "call", text: "Call initiated · CLM-4471 · simulated Aetna line", who: "Remi" },
  { t: "09:18", kind: "status", text: "Status updated · CLM-4377 → In Review", who: "Remi" },
  { t: "09:11", kind: "handoff", text: "Human handoff · CLM-4365 · rep asked for a person", who: "Arjun Mehta" },
] as const;

// ---------- Performance series ----------
export const HOURLY = [
  { h: "08:00", autonomous: 14, assisted: 4 },
  { h: "09:00", autonomous: 22, assisted: 6 },
  { h: "10:00", autonomous: 31, assisted: 7 },
  { h: "11:00", autonomous: 28, assisted: 9 },
  { h: "12:00", autonomous: 19, assisted: 5 },
  { h: "13:00", autonomous: 25, assisted: 6 },
  { h: "14:00", autonomous: 33, assisted: 8 },
  { h: "15:00", autonomous: 29, assisted: 7 },
];

export const WEEKLY = [
  { d: "Mon", calls: 186, resolved: 0.74, latency: 840, confidence: 0.86 },
  { d: "Tue", calls: 204, resolved: 0.76, latency: 810, confidence: 0.87 },
  { d: "Wed", calls: 221, resolved: 0.77, latency: 790, confidence: 0.88 },
  { d: "Thu", calls: 198, resolved: 0.75, latency: 820, confidence: 0.87 },
  { d: "Fri", calls: 236, resolved: 0.79, latency: 760, confidence: 0.89 },
  { d: "Sat", calls: 142, resolved: 0.8, latency: 740, confidence: 0.9 },
  { d: "Sun", calls: 97, resolved: 0.81, latency: 730, confidence: 0.9 },
];

export const DENIALS = [
  { name: "Timely filing", value: 34, color: "#8275FF" },
  { name: "Missing information", value: 27, color: "#4DA3FF" },
  { name: "Eligibility", value: 21, color: "#39D6A0" },
  { name: "Other", value: 18, color: "#626B82" },
];

export const PAYER_STATS = [
  { payer: "Aetna", hold: 4.7, response: 1.2, resolution: 0.82, calls: 312 },
  { payer: "UnitedHealthcare", hold: 9.8, response: 1.6, resolution: 0.71, calls: 288 },
  { payer: "Cigna", hold: 6.1, response: 1.1, resolution: 0.79, calls: 241 },
  { payer: "Humana", hold: 7.4, response: 1.4, resolution: 0.76, calls: 197 },
  { payer: "BCBS Texas", hold: 11.2, response: 1.9, resolution: 0.64, calls: 164 },
  { payer: "Anthem", hold: 5.9, response: 1.3, resolution: 0.8, calls: 132 },
];

// ---------- Call history ----------
export interface CallRecord {
  id: string;
  claimId: string;
  payer: string;
  type: "Claim status" | "Eligibility" | "Benefits" | "Appeal follow-up";
  durationSec: number;
  outcome: "Resolved" | "Handed off" | "Failed" | "Callback needed";
  human: boolean;
  cost: number;
  date: string;
}

const outcomes: CallRecord["outcome"][] = ["Resolved", "Resolved", "Resolved", "Resolved", "Handed off", "Callback needed", "Failed"];
const types: CallRecord["type"][] = ["Claim status", "Claim status", "Eligibility", "Benefits", "Appeal follow-up"];
const r2 = seeded(7);
export const CALLS: CallRecord[] = [
  { id: "CALL-90412", claimId: "CLM-4471", payer: "Aetna", type: "Claim status", durationSec: 1121, outcome: "Handed off", human: true, cost: 0.47, date: "2026-11-27T09:23:00" },
  ...Array.from({ length: 39 }, (_, i) => {
    const outcome = outcomes[Math.floor(r2() * outcomes.length)];
    const dur = Math.round(420 + r2() * 1500);
    return {
      id: `CALL-${90410 - i * 3}`,
      claimId: CLAIMS[Math.floor(r2() * CLAIMS.length)].id,
      payer: PAYERS[Math.floor(r2() * PAYERS.length)],
      type: types[Math.floor(r2() * types.length)],
      durationSec: dur,
      outcome,
      human: outcome === "Handed off",
      cost: +((dur / 60) * 0.0238).toFixed(2),
      date: `2026-11-${String(27 - Math.floor(i / 5)).padStart(2, "0")}T${String(9 + (i % 8)).padStart(2, "0")}:${String(Math.floor(r2() * 59)).padStart(2, "0")}:00`,
    } satisfies CallRecord;
  }),
];

// ---------- Knowledge base ----------
export interface Playbook {
  payer: string;
  version: string;
  updated: string;
  status: "Active" | "Draft" | "Review";
  phone: string;
  ivr: string[];
  rules: { title: string; body: string; tag: string }[];
}

export const PLAYBOOKS: Playbook[] = [
  {
    payer: "Aetna",
    version: "v3.2",
    updated: "2026-11-20",
    status: "Active",
    phone: "Simulated line · demo",
    ivr: ["Press 2 · Claims", "Press 1 · Claim status", "Enter NPI + #", "Say 'representative' after 2 prompts"],
    rules: [
      { title: "Timely filing limit", body: "90 days from date of service for participating providers. Clearinghouse acceptance report (999/277CA) is accepted as proof of timely filing.", tag: "§4" },
      { title: "Reprocessing request", body: "Rep may reprocess on call if proof is provided. Always capture reference number and expected turnaround (typically 14 days).", tag: "§4.2" },
      { title: "Authentication", body: "Rep verifies NPI, Tax ID last 4, patient DOB and claim number before disclosing status.", tag: "§1" },
      { title: "Escalation", body: "Approval or write-off decisions must be confirmed by the billing specialist. Remi requests transfer.", tag: "§7" },
    ],
  },
  {
    payer: "UnitedHealthcare",
    version: "v2.8",
    updated: "2026-11-14",
    status: "Active",
    phone: "Simulated line · demo",
    ivr: ["Say 'claims'", "Enter Tax ID", "Enter claim number", "Press 0 for agent"],
    rules: [
      { title: "Timely filing limit", body: "90 days for participating providers; corrected claims within 90 days of original determination.", tag: "§3" },
      { title: "Reconsideration", body: "Reconsideration must be filed within 12 months. Capture case number and fax target.", tag: "§5" },
      { title: "Hold behaviour", body: "Expect long holds after 11:00 ET. Remi stays on hold up to 25 minutes before scheduling callback.", tag: "§2" },
    ],
  },
  {
    payer: "Cigna",
    version: "v2.1",
    updated: "2026-11-02",
    status: "Active",
    phone: "Simulated line · demo",
    ivr: ["Press 1 · Provider", "Press 3 · Claims", "Enter claim number"],
    rules: [
      { title: "Missing information denials", body: "Ask which element is missing (e.g. referring provider NPI). Corrected claim can be resubmitted electronically.", tag: "§2" },
      { title: "Call reference", body: "Cigna issues a call reference ID at the start of every call — capture before ending.", tag: "§1" },
    ],
  },
  {
    payer: "Humana",
    version: "v1.9",
    updated: "2026-10-28",
    status: "Review",
    phone: "Simulated line · demo",
    ivr: ["Say 'claim status'", "Enter NPI", "Enter member ID"],
    rules: [
      { title: "Eligibility denials", body: "Confirm coverage dates and plan type; ask whether secondary coverage is on file.", tag: "§3" },
    ],
  },
  {
    payer: "BCBS Texas",
    version: "v1.4",
    updated: "2026-10-11",
    status: "Draft",
    phone: "Simulated line · demo",
    ivr: ["Press 2 · Claims", "Enter prefix + member ID"],
    rules: [
      { title: "Prior authorization", body: "Retro-auth is reviewed case by case; requires specialist decision. Remi hands off.", tag: "§6" },
    ],
  },
];

// ---------- Helpers ----------
export const fmtUSD = (n: number, d = 0) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: d, maximumFractionDigits: d });

export const fmtDur = (sec: number) => {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
};

export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });

export const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
