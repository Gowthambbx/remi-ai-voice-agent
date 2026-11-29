import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, ArrowRight, Bot, Check, FastForward, Headphones, Languages, MessageSquareQuote, Play, Radio, ShieldCheck, Sparkles, Volume2, VolumeX, X } from "lucide-react";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Avatar, Badge, Button, Confidence, DemoTag, Page, Segmented, cn, useToast } from "../components/shared/ui";
import { Transcript } from "../components/transcript/Transcript";
import { RemiVisualizer } from "../components/voice-visualizer/RemiVisualizer";
import { fmtDur } from "../data/mock";
import { Lang, useSim } from "../lib/callSim";
import { useExtracted } from "./LiveOperations";
import { speakWhisper, stopWhisper } from "../lib/speak";

type Whisper = { key: string; next: string; missing: string; en: { key: string; next: string } };

function whisperFor(lang: Lang, phase: "remi" | "decision" | "captured"): Whisper {
  const W: Record<Lang, Record<typeof phase, Whisper>> = {
    Hinglish: {
      remi: {
        key: "Remi call sambhal raha hai — abhi aapko kuch karne ki zaroorat nahi.",
        next: "Agar rep koi decision maange, Remi aapko turant bulayega.",
        missing: "Abhi kuch missing nahi hai.",
        en: { key: "Remi is handling the call — nothing needed from you yet.", next: "If the rep asks for a decision, Remi will bring you in." },
      },
      decision: {
        key: "Filing proof hai, deadline se pehle bheja tha.",
        next: "Reference number aur reprocessing timeline pucho.",
        missing: "Reference number abhi tak nahi mila.",
        en: { key: "We have filing proof — it was sent before the deadline.", next: "Ask for the reference number and reprocessing timeline." },
      },
      captured: {
        key: "Reference mil gaya: REF-88213 · 14 din mein reprocess hoga.",
        next: "Call close kar do — Remi follow-up task bana dega.",
        missing: "Sab kuch mil gaya.",
        en: { key: "Reference captured: REF-88213 · reprocessing within 14 days.", next: "Close the call — Remi will create the follow-up task." },
      },
    },
    Tanglish: {
      remi: {
        key: "Remi call-a paathukittu irukku — ippo neenga onnum panna vendam.",
        next: "Rep decision kettaa, Remi udane ungala koopidum.",
        missing: "Ippo edhuvum missing illa.",
        en: { key: "Remi is handling the call — nothing needed from you yet.", next: "If the rep asks for a decision, Remi will bring you in." },
      },
      decision: {
        key: "Filing proof irukku, deadline-ku munnaadiye anuppitom.",
        next: "Reference number-um reprocessing timeline-um kelunga.",
        missing: "Reference number innum kidaikala.",
        en: { key: "We have filing proof — it was sent before the deadline.", next: "Ask for the reference number and reprocessing timeline." },
      },
      captured: {
        key: "Reference kidaichiduchu: REF-88213 · 14 naal-la reprocess aagum.",
        next: "Call-a mudinga — Remi follow-up task create pannum.",
        missing: "Ellaam kidaichiduchu.",
        en: { key: "Reference captured: REF-88213 · reprocessing within 14 days.", next: "Close the call — Remi will create the follow-up task." },
      },
    },
    Kanglish: {
      remi: {
        key: "Remi call nodkoltide — ivaga neevu enu maadbeku illa.",
        next: "Rep decision kelidre, Remi takshana nimmanna kareyutte.",
        missing: "Ivaga enu missing illa.",
        en: { key: "Remi is handling the call — nothing needed from you yet.", next: "If the rep asks for a decision, Remi will bring you in." },
      },
      decision: {
        key: "Filing proof ide, deadline munche kaluhisidvi.",
        next: "Reference number mattu reprocessing timeline kelri.",
        missing: "Reference number innu sikkilla.",
        en: { key: "We have filing proof — it was sent before the deadline.", next: "Ask for the reference number and reprocessing timeline." },
      },
      captured: {
        key: "Reference sikkitu: REF-88213 · 14 dinadalli reprocess aagutte.",
        next: "Call mugisi — Remi follow-up task create maadutte.",
        missing: "Ella sikkitu.",
        en: { key: "Reference captured: REF-88213 · reprocessing within 14 days.", next: "Close the call — Remi will create the follow-up task." },
      },
    },
  };
  return W[lang][phase];
}

const CALLOUT: Record<Lang, string> = {
  Hinglish: "Gowtham, payer reprocessing ka approval maang raha hai. Ye money decision hai, kya aap abhi join kar sakte ho?",
  Tanglish: "Gowtham, payer reprocessing-ku approval kekkuraanga. Idhu money decision, neenga ippo join panna mudiyuma?",
  Kanglish: "Gowtham, payer reprocessing ge approval keltidaare. Idu money decision, neevu ivaga join aagtira?",
};
const calloutFrom = (lang: Lang, reason: string) =>
  lang === "Hinglish"
    ? `Gowtham, payer ko aapki zaroorat hai: ${reason}. Kya aap abhi join kar sakte ho?`
    : lang === "Tanglish"
      ? `Gowtham, payer-ku ungaloda decision venum: ${reason}. Neenga ippo join panna mudiyuma?`
      : `Gowtham, payer ge nimma decision beku: ${reason}. Neevu ivaga join aagtira?`;

/** The whisper text for the current moment (shared by the Human Assist page and the app-wide voice). */
export function useWhisperText() {
  const sim = useSim();
  const ex = useExtracted();
  const phase = ex.reference ? "captured" : sim.control === "remi" ? "remi" : "decision";
  const liveW = sim.mode === "live" ? sim.live?.whisper : null;
  const liveLang = liveW ? (sim.lang === "Hinglish" ? liveW.hinglish : sim.lang === "Kanglish" ? liveW.kanglish ?? liveW.hinglish : liveW.tanglish) : null;
  const liveClaim = (sim.mode === "live" ? sim.live?.claim : null) as { reference?: string; timeline?: string } | null;
  // In live mode every whisper is built from real data: the claim Remi wrote, Gemini's whisper, or a neutral status.
  let whisperSource = "Grounded · Aetna playbook v3.2 §4 + claim record";
  let w: Whisper;
  if (sim.mode === "live") {
    if (liveClaim?.reference) {
      const ref = liveClaim.reference, tl = liveClaim.timeline ?? "the payer's timeline";
      w =
        sim.lang === "Kanglish"
          ? { key: `Reference sikkitu: ${ref} · ${tl} alli reprocess aagutte.`, next: "Call mugisi — Remi follow-up task create maadutte.", missing: "Ella sikkitu.", en: { key: `Reference captured: ${ref} · ${tl}.`, next: "Close the call; Remi creates the follow-up." } }
          : sim.lang === "Hinglish"
          ? { key: `Reference mil gaya: ${ref} · ${tl} mein reprocess hoga.`, next: "Call close kar do — Remi follow-up task bana dega.", missing: "Sab kuch mil gaya.", en: { key: `Reference captured: ${ref} · ${tl}.`, next: "Close the call; Remi creates the follow-up." } }
          : { key: `Reference kidaichiduchu: ${ref} · ${tl}-la reprocess aagum.`, next: "Call-a mudinga — Remi follow-up task create pannum.", missing: "Ellaam kidaichiduchu.", en: { key: `Reference captured: ${ref} · ${tl}.`, next: "Close the call; Remi creates the follow-up." } };
      whisperSource = "From the claim record Remi just wrote";
    } else if (liveLang) {
      w = { key: liveLang.key, next: liveLang.next, missing: liveLang.missing ?? "", en: { key: liveW?.english?.key ?? "", next: liveW?.english?.next ?? "" } };
      whisperSource = "Written live by Gemini 3.8 Flash from the call transcript";
    } else if (sim.control === "handoff") {
      w = { key: "Remi is writing your whisper…", next: "Gemini is reading the call so far.", missing: "", en: { key: "Generating whisper", next: "" } };
      whisperSource = "Gemini 3.8 Flash · generating";
    } else {
      w = whisperFor(sim.lang, "remi");
      whisperSource = "Remi has the call · no action needed";
    }
  } else {
    w = whisperFor(sim.lang, phase);
  }
  const liveCallout = (liveLang as { callout?: string } | null)?.callout;
  const callout = sim.mode === "live" ? liveCallout ?? (sim.live?.handoffReason ? calloutFrom(sim.lang, sim.live.handoffReason) : "") : CALLOUT[sim.lang];
  return { phase, w, whisperSource, callout, liveCallout, liveLang };
}

interface VoiceCtx {
  voiceOn: boolean;
  setVoiceOn: (on: boolean) => void;
  speaking: boolean;
  preparing: boolean;
  say: (text: string) => void;
}
const WhisperVoiceCtx = createContext<VoiceCtx | null>(null);
export const useWhisperVoice = () => useContext(WhisperVoiceCtx)!;

/** App-wide spoken whispers: Remi calls you in and reads tips aloud on ANY screen (only you hear it). */
export function WhisperVoiceProvider({ children }: { children: React.ReactNode }) {
  const sim = useSim();
  const { phase, w, callout, liveCallout } = useWhisperText();
  const [voiceOn, setVoiceOnState] = useState(() => localStorage.getItem("remi.voiceWhisper") !== "0");
  const [speaking, setSpeaking] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [blocked, setBlocked] = useState<null | (() => void)>(null);
  const spoken = useRef<Set<string>>(new Set());
  const nav = useNavigate();

  const say = (text: string) => {
    if (!text.trim()) return;
    setBlocked(null);
    speakWhisper(text, sim.lang, {
      onPreparing: () => setPreparing(true),
      onStart: () => {
        setPreparing(false);
        setSpeaking(true);
        sim.live?.duck?.(true);
      },
      onEnd: () => {
        setPreparing(false);
        setSpeaking(false);
        sim.live?.duck?.(false);
      },
      onBlocked: (retry) => {
        setPreparing(false);
        setBlocked(() => retry);
      },
    });
  };
  const setVoiceOn = (on: boolean) => {
    setVoiceOnState(on);
    localStorage.setItem("remi.voiceWhisper", on ? "1" : "0");
    if (!on) {
      stopWhisper();
      setSpeaking(false);
      setPreparing(false);
      setBlocked(null);
      sim.live?.duck?.(false);
    }
  };

  const whisperReady = !w.key.endsWith("…");
  const handoff = sim.approval === "pending" && sim.control === "handoff";
  // 1) the payer needs you: call-in + key fact + next question, in one go
  useEffect(() => {
    if (!voiceOn || !handoff) return;
    const k = `callout|${sim.live?.callId ?? "demo"}|${sim.lang}`;
    if (spoken.current.has(k)) return;
    const speakNow = (withTip: boolean) => {
      if (spoken.current.has(k)) return;
      spoken.current.add(k);
      const tip = withTip && whisperReady ? ` ${w.key} ${w.next}` : "";
      if (tip) spoken.current.add(`${w.key} ${w.next}`);
      say(`${callout}${tip}`);
    };
    // live: wait (up to 4 s) for Gemini's call-in and whisper; demo: speak straight away
    if (sim.mode === "demo" || (liveCallout && whisperReady)) {
      speakNow(true);
      return;
    }
    const t = window.setTimeout(() => speakNow(true), 4000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voiceOn, handoff, liveCallout, whisperReady, sim.lang]);
  // 2) every new tip during the handoff, while you have the call, and once the result is in
  useEffect(() => {
    if (!voiceOn || !whisperReady) return;
    if (!(sim.control === "handoff" || sim.control === "human" || phase === "captured")) return;
    const text = `${w.key} ${w.next}`;
    if (spoken.current.has(text)) return;
    if (handoff && !spoken.current.has(`callout|${sim.live?.callId ?? "demo"}|${sim.lang}`)) return; // the call-in goes first
    spoken.current.add(text);
    say(text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voiceOn, w.key, w.next, sim.control, phase, whisperReady]);
  // a new call starts fresh
  useEffect(() => {
    spoken.current.clear();
  }, [sim.live?.callId]);

  return (
    <WhisperVoiceCtx.Provider value={{ voiceOn, setVoiceOn, speaking, preparing, say }}>
      {children}
      <AnimatePresence>
        {(blocked || preparing || speaking) && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="fixed bottom-5 left-1/2 z-[95] -translate-x-1/2"
          >
            {blocked ? (
              <button
                onClick={() => {
                  const r = blocked;
                  setBlocked(null);
                  r();
                }}
                className="flex items-center gap-2 rounded-full border border-accent/40 bg-accent px-4 py-2.5 text-[13px] font-semibold text-white shadow-[0_10px_30px_-8px_#8275ff]"
              >
                <Volume2 size={15} /> Tap to hear Remi's whisper
              </button>
            ) : (
              <button
                onClick={() => nav("/assist")}
                className="flex items-center gap-2 rounded-full border border-accent/30 bg-pop/95 px-4 py-2 text-[12.5px] font-medium text-accent shadow-[0_10px_30px_-10px_rgb(0_0_0/0.6)] backdrop-blur"
              >
                <span className="flex h-3 items-end gap-[2px]">
                  {[0, 1, 2, 3].map((i) => (
                    <motion.span key={i} className="w-[2px] rounded-full bg-accent" animate={{ height: preparing ? ["40%", "60%", "40%"] : ["30%", "100%", "45%", "85%", "30%"] }} transition={{ duration: preparing ? 1.2 : 0.8, repeat: Infinity, delay: i * 0.1 }} />
                  ))}
                </span>
                {preparing ? "Preparing Remi's whisper…" : `Remi is whispering · ${sim.lang}`}
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </WhisperVoiceCtx.Provider>
  );
}

export default function HumanAssist() {
  const sim = useSim();
  const toast = useToast();
  const nav = useNavigate();
  const ex = useExtracted();
  const [showEn, setShowEn] = useState(false);
  const [transfer, setTransfer] = useState(false);
  const prev = useRef(sim.control);
  const { phase, w, whisperSource, callout } = useWhisperText();
  const { voiceOn, setVoiceOn, speaking, preparing, say } = useWhisperVoice();

  useEffect(() => {
    if (prev.current !== "human" && sim.control === "human") {
      setTransfer(true);
      const t = setTimeout(() => setTransfer(false), 2600);
      prev.current = sim.control;
      return () => clearTimeout(t);
    }
    prev.current = sim.control;
  }, [sim.control]);

  const humanish = sim.control === "human" || sim.control === "handoff";

  const missing = [
    { k: "Denial reason", ok: !!ex.denial },
    { k: "Filing proof", ok: !!ex.proof },
    { k: "Specialist decision", ok: sim.approval === "approved" || sim.approval === "rejected" },
    { k: "Reference number", ok: !!ex.reference },
    { k: "Reprocessing timeline", ok: !!ex.timeline },
  ];

  return (
    <Page>
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="label mb-2">Mode B · Human-assisted live coaching</div>
          <h1 className="text-[26px] font-semibold tracking-[-0.025em] md:text-[28px]">Whisper mode</h1>
          <p className="mt-1.5 max-w-2xl text-[14px] text-fg-2">Remi listens to the payer, grounds every fact, and whispers to you in your language. You make every money decision.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            value={sim.lang}
            onChange={(l) => {
              sim.setLang(l);
              toast({ title: `Whisper language · ${l}`, tone: "accent" });
            }}
            options={[
              { value: "Hinglish", label: "Hinglish" },
              { value: "Tanglish", label: "Tanglish" },
              { value: "Kanglish", label: "Kanglish" },
            ]}
          />
          {sim.control === "remi" && sim.mode === "demo" && (
            <Button icon={<FastForward size={14} />} onClick={() => sim.skipToHandoff()}>
              Jump to decision moment
            </Button>
          )}
          {sim.control === "ended" && (
            <Button icon={<Radio size={14} />} onClick={sim.restart}>
              {sim.mode === "live" ? "Start a new live call" : "Restart demo call"}
            </Button>
          )}
        </div>
      </div>

      {/* approval alert */}
      <AnimatePresence>
        {sim.approval === "pending" && (
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8, height: 0, marginBottom: 0 }} className="mb-4">
            <div className="relative overflow-hidden rounded-[10px] border border-warn/35 bg-warnbg p-5">
              <motion.div className="pointer-events-none absolute inset-0 bg-[radial-gradient(600px_200px_at_0%_0%,rgb(245_185_92/0.16),transparent)]" animate={{ opacity: [0.6, 1, 0.6] }} transition={{ duration: 2.4, repeat: Infinity }} />
              <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center">
                <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-warn/15 text-warn">
                  <AlertTriangle size={20} />
                </span>
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold tracking-[0.16em] text-warn">APPROVAL REQUIRED</span>
                    <Badge tone="warn">Money decision · never automated</Badge>
                  </div>
                  <div className="mt-1.5 text-[15px] text-fg">
                    “{sim.mode === "live" && sim.live?.handoffReason ? sim.live.handoffReason : "The payer is asking whether the specialist approves claim reprocessing."}”
                  </div>
                  <div className="mt-1 text-[12.5px] text-fg-2">
                    {sim.mode === "live" ? `${sim.live?.claimId} · Approve = yes / accept · Reject = no / decline or dispute. Take over to talk to the rep yourself.` : "CLM-4471 · Aetna · $1,240 billed · denial: timely filing · proof of filing on record"}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="danger"
                    icon={<X size={14} />}
                    onClick={() => {
                      sim.reject();
                      toast({ title: sim.mode === "live" ? "Declined" : "Reprocessing declined", body: "Recorded as your decision · Remi tells the rep", tone: "crit" });
                    }}
                  >
                    Reject
                  </Button>
                  <Button
                    icon={<Headphones size={14} />}
                    onClick={() => {
                      sim.takeOver();
                      toast({ title: "You have the call", body: "Speak to the payer directly. Remi keeps whispering.", tone: "warn" });
                    }}
                  >
                    Take over call
                  </Button>
                  <Button
                    variant="warn"
                    icon={<Check size={14} />}
                    onClick={() => {
                      sim.approve();
                      toast({ title: sim.mode === "live" ? "Approved" : "Reprocessing approved", body: "Decision logged under Gowtham R · Remi tells the rep", tone: "ok" });
                    }}
                  >
                    Approve
                  </Button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* approval controls after take over without decision */}
      {sim.control === "human" && sim.approval === "pending" ? null : null}

      <div className="grid gap-4 xl:grid-cols-[1.15fr_1fr]">
        {/* LEFT · whisper + facts */}
        <div className="flex flex-col gap-4">
          {/* WHISPER CARD */}
          <div className="relative rounded-[12px] p-px [background:linear-gradient(135deg,rgb(130_117_255/0.7),rgb(77_163_255/0.25)_40%,rgb(255_255_255/0.06)_70%)]">
            <div className="relative overflow-hidden rounded-[11px] bg-pop p-6 md:p-7">
              <div className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-accent/15 blur-3xl" />
              <div className="relative flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="grid size-7 place-items-center rounded-md bg-accent/15 text-accent">
                    <MessageSquareQuote size={14} />
                  </span>
                  <span className="text-[11px] font-semibold tracking-[0.16em] text-accent-soft">REMI WHISPERS · {sim.lang.toUpperCase()}</span>
                </div>
                <div className="flex items-center gap-2">
                  {(speaking || preparing) && (
                    <span className="flex items-center gap-1.5 text-[11px] font-medium text-accent">
                      <span className="flex h-3 items-end gap-[2px]">
                        {[0, 1, 2, 3].map((i) => (
                          <motion.span key={i} className="w-[2px] rounded-full bg-accent" animate={{ height: ["30%", "100%", "45%", "85%", "30%"] }} transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.1 }} />
                        ))}
                      </span>
                      {preparing ? "Preparing…" : "Whispering…"}
                    </span>
                  )}
                  <button
                    onClick={() => say(sim.approval === "pending" && sim.control === "handoff" && callout ? `${callout} ${w.key} ${w.next}` : `${w.key} ${w.next}`)}
                    className="focus-ring flex items-center gap-1.5 rounded px-2 py-1 text-[11px] text-fg-3 transition-colors hover:text-fg-2"
                    title="Hear this whisper"
                  >
                    <Play size={12} /> Play
                  </button>
                  <button
                    onClick={() => setVoiceOn(!voiceOn)}
                    className={cn("focus-ring flex items-center gap-1.5 rounded px-2 py-1 text-[11px] transition-colors", voiceOn ? "bg-accent/10 text-accent" : "text-fg-3 hover:text-fg-2")}
                    title={voiceOn ? "Remi speaks whispers automatically" : "Whispers are silent"}
                  >
                    {voiceOn ? <Volume2 size={12} /> : <VolumeX size={12} />} Voice {voiceOn ? "on" : "off"}
                  </button>
                  <button onClick={() => setShowEn((s) => !s)} className={cn("focus-ring flex items-center gap-1.5 rounded px-2 py-1 text-[11px] transition-colors", showEn ? "bg-ink/[0.06] text-fg" : "text-fg-3 hover:text-fg-2")}>
                    <Languages size={12} /> English
                  </button>
                  <Badge tone="ok" live>
                    Private to you
                  </Badge>
                </div>
              </div>

              {sim.approval === "pending" && sim.control === "handoff" && callout && (
                <div className="relative mt-4 rounded-md border border-warn/25 bg-warn/[0.07] px-3 py-2 text-[13px] text-fg">
                  <span className="mr-2 text-[10.5px] font-semibold uppercase tracking-wider text-warn">Remi calls you in</span>“{callout}”
                </div>
              )}

              <AnimatePresence mode="wait">
                <motion.div key={sim.lang + phase} initial={{ opacity: 0, y: 8, filter: "blur(6px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0)" }} exit={{ opacity: 0, y: -6, filter: "blur(4px)" }} transition={{ duration: 0.4 }} className="relative">
                  <div className="mt-6 text-[11px] font-medium uppercase tracking-[0.12em] text-fg-3">Key fact</div>
                  <div className="mt-2 text-[22px] font-medium leading-snug tracking-[-0.015em] text-fg md:text-[26px]">“{w.key}”</div>
                  {showEn && <div className="mt-1.5 text-[13px] italic text-fg-3">{w.en.key}</div>}

                  <div className="mt-6 rounded-lg border border-accent/20 bg-accent/[0.06] p-4">
                    <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-accent">
                      <ArrowRight size={12} /> Next question
                    </div>
                    <div className="mt-2 text-[17px] leading-snug text-fg">“{w.next}”</div>
                    {showEn && <div className="mt-1 text-[12.5px] italic text-fg-3">{w.en.next}</div>}
                  </div>
                </motion.div>
              </AnimatePresence>

              <div className="relative mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] text-fg-3">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck size={13} className="text-ok" /> {whisperSource}
                </span>
                <span className="flex items-center gap-2">
                  Confidence <Confidence value={sim.mode === "live" ? Number.NaN : phase === "remi" ? 0.9 : phase === "decision" ? 0.88 : 0.94} compact />
                </span>
              </div>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="card p-5">
              <div className="label mb-3">Extracted key facts</div>
              {[
                { k: "Claim", v: "CLM-4471 · $1,240" },
                { k: "Denial", v: ex.denial ?? "—" },
                { k: "Proof", v: ex.proof ?? "—" },
                { k: "Decision", v: ex.decision ?? "—" },
                { k: "Reference", v: ex.reference ?? "—" },
              ].map((f) => (
                <div key={f.k} className="flex items-center justify-between border-b border-line py-2 text-[12.5px] last:border-0">
                  <span className="text-fg-3">{f.k}</span>
                  <span className={cn(f.v === "—" ? "text-fg-3" : "text-fg")}>{f.v}</span>
                </div>
              ))}
            </div>
            <div className="card p-5">
              <div className="label mb-3">Missing information</div>
              {missing.map((m) => (
                <div key={m.k} className="flex items-center gap-2.5 py-1.5 text-[12.5px]">
                  <span className={cn("grid size-4 place-items-center rounded-full", m.ok ? "bg-ok/15 text-ok" : "border border-dashed border-warn/50 text-warn")}>{m.ok ? <Check size={10} strokeWidth={3} /> : null}</span>
                  <span className={m.ok ? "text-fg-2 line-through decoration-fg-3/40" : "text-fg"}>{m.k}</span>
                  {!m.ok && <span className="ml-auto text-[10.5px] font-medium uppercase tracking-wider text-warn">Ask</span>}
                </div>
              ))}
            </div>
          </div>

          <div className="card p-5">
            <div className="label mb-3">Conversation context</div>
            <div className="grid gap-4 sm:grid-cols-3">
              <Ctx k="Detected language" v={<span className="flex items-center gap-1.5">Payer · English <span className="text-fg-3">/</span> You · {sim.lang}</span>} />
              <Ctx k="Call stage" v={sim.stage} />
              <Ctx k="Duration" v={<span className="num">{fmtDur(sim.elapsed)}</span>} />
              <Ctx k="Rep sentiment" v={humanish ? "Waiting on decision" : "Cooperative"} />
              <Ctx k="Handoff trigger" v={sim.control === "remi" ? "—" : "Rep asked for approval"} />
              <Ctx k="In control" v={sim.control === "human" ? <span className="text-warn">Gowtham R</span> : sim.control === "ended" ? "—" : <span className="text-accent">Remi</span>} />
            </div>
          </div>
        </div>

        {/* RIGHT · live payer conversation */}
        <div className={cn("card relative flex h-[640px] flex-col overflow-hidden xl:h-auto xl:max-h-[760px] xl:min-h-[640px] transition-colors duration-700", sim.control === "human" && "border-warn/25")}>
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="label">Live payer conversation</span>
              <DemoTag>Simulated line</DemoTag>
            </div>
            <span className="num text-[12px] text-fg-2">{fmtDur(sim.elapsed)}</span>
          </div>

          {/* control strip */}
          <div className="relative flex items-center gap-3 border-b border-line px-4 py-3">
            <div className={cn("flex items-center gap-2 rounded-md px-2 py-1.5 transition-all", sim.control !== "human" ? "bg-accent/10" : "opacity-50")}>
              <span className="grid size-6 place-items-center rounded-full bg-gradient-to-br from-[#4da3ff] to-[#8275ff] text-white">
                <Bot size={12} />
              </span>
              <div className="leading-tight">
                <div className="text-[12px] font-medium">Remi</div>
                <div className="text-[10.5px] text-fg-3">{sim.control === "human" ? "Whispering" : "On the line"}</div>
              </div>
            </div>
            <div className="relative h-px flex-1 bg-line">
              <motion.span
                className={cn("absolute -top-[3px] size-[7px] rounded-full", sim.control === "human" ? "bg-warn shadow-[0_0_10px_#f5b95c]" : "bg-accent shadow-[0_0_10px_#8275ff]")}
                animate={{ left: sim.control === "human" ? "calc(100% - 7px)" : "0%" }}
                transition={{ type: "spring", stiffness: 60, damping: 14 }}
              />
            </div>
            <div className={cn("flex items-center gap-2 rounded-md px-2 py-1.5 transition-all", sim.control === "human" ? "bg-warn/10 shadow-[0_0_0_1px_rgb(245_185_92/0.25)_inset]" : "opacity-60")}>
              <Avatar initials="GR" size={24} tone="warn" />
              <div className="leading-tight">
                <div className="text-[12px] font-medium">Gowtham R</div>
                <div className="text-[10.5px] text-fg-3">{sim.control === "human" ? "In control" : "Standing by"}</div>
              </div>
            </div>
          </div>

          <div className="relative h-[120px] border-b border-line">
            <RemiVisualizer state={sim.control === "human" ? "human" : sim.control === "handoff" ? "idle" : sim.voice} variant="wave" paused={sim.paused} />
          </div>

          <Transcript lines={sim.lines} compact typing={sim.voice === "processing" ? "Remi" : null} className="min-h-0 flex-1" />

          <div className="flex flex-wrap gap-2 border-t border-line p-3">
            {sim.control === "human" ? (
              <Button
                className="flex-1"
                onClick={() => {
                  sim.resume();
                  toast({ title: "Remi resumes the call", tone: "accent" });
                }}
                icon={<Bot size={14} />}
              >
                Remi resumes
              </Button>
            ) : (
              <Button
                className="flex-1"
                variant={sim.control === "handoff" ? "warn" : "secondary"}
                disabled={sim.control === "ended"}
                onClick={() => {
                  sim.takeOver();
                  toast({ title: "You have the call", body: "Warm transfer with context complete.", tone: "warn" });
                }}
                icon={<Headphones size={14} />}
              >
                Take over call
              </Button>
            )}
            <Button variant="ghost" onClick={() => nav("/live")} icon={<Sparkles size={14} />}>
              Command center
            </Button>
          </div>

          {/* warm transfer overlay */}
          <AnimatePresence>
            {transfer && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-10 grid place-items-center bg-pop/90 backdrop-blur-sm">
                <div className="flex flex-col items-center px-6 text-center">
                  <div className="flex items-center gap-6">
                    <motion.span initial={{ scale: 1 }} animate={{ scale: 0.85, opacity: 0.6 }} transition={{ duration: 1.2 }} className="grid size-14 place-items-center rounded-full bg-gradient-to-br from-[#4da3ff] to-[#8275ff] text-white shadow-[0_0_30px_#8275ff]">
                      <Bot size={22} />
                    </motion.span>
                    <div className="relative h-px w-28 bg-ink/10">
                      {[0, 1, 2].map((i) => (
                        <motion.span key={i} className="absolute -top-[2px] size-[5px] rounded-full bg-warn" initial={{ left: 0, opacity: 0 }} animate={{ left: "100%", opacity: [0, 1, 0] }} transition={{ duration: 1, delay: i * 0.25, repeat: 1 }} />
                      ))}
                    </div>
                    <motion.span initial={{ scale: 0.8, opacity: 0.6 }} animate={{ scale: 1.08, opacity: 1 }} transition={{ duration: 1.2, delay: 0.5 }} className="rounded-full shadow-[0_0_30px_#f5b95c]">
                      <Avatar initials="GR" size={56} tone="warn" />
                    </motion.span>
                  </div>
                  <div className="mt-6 text-[11px] font-semibold tracking-[0.18em] text-warn">WARM TRANSFER</div>
                  <div className="mt-2 text-[16px] font-medium">Control moved to Gowtham R</div>
                  <div className="mt-1 text-[12.5px] text-fg-2">Handed over with claim, transcript, playbook source and next question.</div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </Page>
  );
}

function Ctx({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div>
      <div className="text-[11px] text-fg-3">{k}</div>
      <div className="mt-1 text-[13px] text-fg">{v}</div>
    </div>
  );
}
