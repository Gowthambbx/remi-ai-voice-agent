// Remi · Prototype Development Phase deck, on the official Build with Google Gemini template backgrounds.
const pptxgen = require("pptxgenjs");
const fs = require("fs");
const path = require("path");
const IMG = (n) => path.join(__dirname, "img", n);
const meta = JSON.parse(fs.readFileSync(IMG("meta.json"), "utf8"));

const NAVY = "14245E", INK = "0F1016", MUTED = "525A70", TINT = "EEF2FB", LINE = "D6DCEB";
const BLUE = "4285F4", PURPLE = "6B5CE7", GREEN = "1E9E6A", AMBER = "C77700", WHITE = "FFFFFF";
const FONT = "Segoe UI";
const URL = "https://remi-live-157787341715.us-east1.run.app";
const GH = "https://github.com/Gowthambbx/remi-ai-voice-agent";

const pres = new pptxgen();
pres.layout = "LAYOUT_16x9"; // 10 x 5.625 in, same as the template
pres.title = "Remi · Prototype · Team SUPERNOVA";
pres.author = "Team SUPERNOVA";
pres.theme = { headFontFace: FONT, bodyFontFace: FONT };

const X0 = 0.34, W0 = 9.32, TOP = 0.86;

function content(title, notes) {
  const s = pres.addSlide();
  s.background = { path: IMG("bg_content.jpg") };
  s.addText(title, { x: X0, y: 0.62, w: W0, h: 0.5, fontFace: FONT, fontSize: 19, bold: true, color: NAVY, margin: 0, valign: "middle", isTextBox: true });
  if (notes) s.addNotes(notes);
  return s;
}
const T = (s, text, o) => s.addText(text, { fontFace: FONT, color: INK, margin: 0, isTextBox: true, valign: "top", ...o });
const card = (s, x, y, w, h, fill = TINT, line) =>
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.08, fill: { color: fill }, line: line ? { color: line, width: 1 } : { type: "none" } });
function img(s, key, x, y, w, maxH) {
  const [iw, ih] = meta[key];
  let h = (w * ih) / iw;
  if (maxH && h > maxH) { h = maxH; w = (h * iw) / ih; }
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: x - 0.03, y: y - 0.03, w: w + 0.06, h: h + 0.06, rectRadius: 0.05, fill: { color: "0B0F1A" }, line: { color: LINE, width: 1 },
    shadow: { type: "outer", color: "000000", opacity: 0.25, blur: 6, offset: 2, angle: 90 } });
  s.addImage({ path: IMG(key + ".jpg"), x, y, w, h, altText: key });
  return { x, y, w, h };
}
const bullets = (items, size = 11) => items.map((t, i) => {
  const runs = [];
  const m = t.match(/^\*\*(.+?)\*\*\s*(.*)$/);
  if (m) { runs.push({ text: m[1] + " ", options: { bold: true, color: NAVY, bullet: { indent: 11 }, fontSize: size, paraSpaceAfter: 5 } }); runs.push({ text: m[2], options: { fontSize: size, breakLine: i < items.length - 1 } }); }
  else runs.push({ text: t, options: { bullet: { indent: 11 }, fontSize: size, paraSpaceAfter: 5, breakLine: i < items.length - 1 } });
  return runs;
}).flat();
function circleNum(s, n, x, y, d = 0.34, fill = NAVY) {
  s.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: fill }, line: { type: "none" } });
  T(s, String(n), { x, y, w: d, h: d, align: "center", valign: "middle", fontSize: 12, bold: true, color: WHITE });
}

/* 1 · Cover */
{
  const s = pres.addSlide();
  s.background = { path: IMG("bg_cover.jpg") };
  const rows = [["Team Name : ", "SUPERNOVA"], ["Team Leader Name : ", "Gowtham R"], ["Problem Statement : ", "PS 03, Customer & Frontline Voice Agents"], ["Submission : ", "Prototype · Remi, a Gemini Live voice agent for US medical billing"]];
  rows.forEach(([a, b], i) => T(s, [{ text: a, options: { color: INK } }, { text: b, options: { bold: true, color: NAVY } }], { x: 0.55, y: 3.28 + i * 0.36, w: 9, h: 0.32, fontSize: 13.5, valign: "middle" }));
  s.addNotes("Team SUPERNOVA, PS 03. This deck covers the working prototype: what is built, how to try it, and how it meets each PS 03 requirement.");
}

/* 2 · Prototype brief */
{
  const s = content("Prototype brief: Remi is built, deployed and taking calls",
    "Everything on this slide is working in the deployed prototype. Latency is what the console shows on live calls (about 1.5 s per turn). 13 scenarios ship in the app. Money decisions are blocked in the tool layer unless a specialist approves.");
  T(s, "Remi is a working Gemini Live voice agent for India-based AR teams doing US medical billing. It calls the insurance payer, works the claim, and brings the specialist in, with a whisper in Hinglish, Tanglish or Kanglish, whenever a money decision is needed.",
    { x: X0, y: 1.2, w: 5.75, h: 0.95, fontSize: 11.5, color: INK, lineSpacingMultiple: 1.12 });
  T(s, bullets([
    "**Mode A (built).** Remi calls the payer on Gemini Live, verifies, proves timely filing from the claim record, gets the reference number and writes the result.",
    "**Mode B (built).** On any money decision Remi hands off. The specialist approves, rejects or takes over the call with their own mic.",
    "**Voice command (built).** The specialist starts a call by speaking Hinglish, Tanglish, Kanglish or English.",
    "**Deployed.** Live on Google Cloud Run, code public on GitHub.",
  ], 10.5), { x: X0, y: 2.2, w: 5.75, h: 2.9 });
  const stats = [["~1.5 s", "Remi's response time per turn on live calls, shown in the console"], ["13", "test scenarios, from status checks to recoupment disputes"], ["0", "money decisions automated: a specialist approves every one"]];
  stats.forEach(([n, l], i) => {
    const y = 1.2 + i * 1.3;
    card(s, 6.35, y, 3.3, 1.12);
    T(s, n, { x: 6.55, y: y + 0.1, w: 2.9, h: 0.5, fontSize: 26, bold: true, color: NAVY });
    T(s, l, { x: 6.55, y: y + 0.6, w: 2.95, h: 0.45, fontSize: 9.5, color: MUTED });
  });
}

/* 3 · Links */
{
  const s = content("Try the prototype: links for the judges",
    "The working prototype is live on Cloud Run behind a passcode. Open it in Chrome, allow the microphone and switch to Live in the top bar. The GitHub repo has the code, the user manual and the demo video.");
  img(s, "overview", X0, 1.22, 4.95);
  const items = [
    ["Working prototype", URL, URL, "Passcode supernova-8170 · open in Chrome, allow the mic, click Live"],
    ["GitHub repository", GH, GH, "Code, UI, integrations, README, user manual and scenarios"],
    ["Demo video (1:59)", "media/Remi_Demo.mp4 in the GitHub repo", GH + "/blob/main/media/Remi_Demo.mp4", "A real recorded Gemini Live call, start to finish"],
    ["User manual", "docs/Remi_User_Manual.pdf in the GitHub repo", GH + "/blob/main/docs/Remi_User_Manual.pdf", "23 pages, step by step with screenshots"],
  ];
  items.forEach(([h, t, link, sub], i) => {
    const y = 1.22 + i * 0.95;
    card(s, 5.55, y, 4.1, 0.82);
    T(s, h, { x: 5.72, y: y + 0.08, w: 3.8, h: 0.24, fontSize: 10.5, bold: true, color: NAVY });
    T(s, [{ text: t, options: { hyperlink: { url: link }, color: BLUE, underline: { style: "sng" } } }], { x: 5.72, y: y + 0.32, w: 3.85, h: 0.22, fontSize: 8.5 });
    T(s, sub, { x: 5.72, y: y + 0.55, w: 3.85, h: 0.22, fontSize: 8.5, color: MUTED });
  });
}

/* 4 · Flow */
{
  const s = content("One call, end to end: from a spoken command to an updated claim",
    "This is the exact flow shown in the demo video, recorded live: Hinglish command, Gemini Live call with the AI payer, money-decision handoff with a Hinglish whisper, approval, reference number, claim note.");
  const steps = [
    ["Speak", "“Aetna ka timely filing denied claim hai, CLM 4471. Unko call karke status check karo.”", "Gemini Flash"],
    ["Remi calls", "Checks the claim and the Aetna playbook, dials. The AI payer answers and verifies.", "Gemini Live"],
    ["Money question", "“Do you approve reprocessing?” Remi: “One moment, let me bring in my billing specialist.”", "Guardrail"],
    ["Specialist decides", "A Hinglish whisper (voice + text) calls them in. They approve, reject or take over.", "Gemini TTS"],
    ["Claim updated", "Status Reprocessing, REF88213 read back, follow-up task, AI call note on the claim.", "Gemini Flash"],
  ];
  const w = 1.72, gap = 0.18;
  steps.forEach(([h, d, tag], i) => {
    const x = X0 + i * (w + gap);
    card(s, x, 1.3, w, 3.35, i === 2 ? "FFF4E0" : TINT);
    circleNum(s, i + 1, x + 0.15, 1.45, 0.4, i === 2 ? AMBER : NAVY);
    T(s, h, { x: x + 0.15, y: 1.98, w: w - 0.3, h: 0.32, fontSize: 12, bold: true, color: NAVY });
    T(s, d, { x: x + 0.15, y: 2.34, w: w - 0.28, h: 1.75, fontSize: 9.5, color: INK, lineSpacingMultiple: 1.1 });
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: x + 0.15, y: 4.18, w: w - 0.3, h: 0.3, rectRadius: 0.15, fill: { color: WHITE }, line: { color: LINE, width: 1 } });
    T(s, tag, { x: x + 0.15, y: 4.18, w: w - 0.3, h: 0.3, fontSize: 8.5, bold: true, color: PURPLE, align: "center", valign: "middle" });
    if (i < steps.length - 1) s.addShape(pres.shapes.RIGHT_ARROW, { x: x + w + 0.02, y: 2.88, w: 0.14, h: 0.16, fill: { color: "9AA6C8" }, line: { type: "none" } });
  });
  T(s, "Real recorded run: the demo video shows this exact call with live Gemini audio.", { x: X0, y: 4.78, w: W0, h: 0.28, fontSize: 9, color: MUTED, italic: true });
}

/* 5 · Mode A */
{
  const s = content("Mode A: Remi runs the payer call by itself",
    "Live Operations during a real call. The orb follows Remi's voice; tools light up as they run; the latency sparkline shows each turn's response time.");
  img(s, "live_call", X0, 1.2, 5.95, 3.95);
  const pts = [
    ["Real-time voice", "Gemini Live in both directions; the rep can interrupt Remi mid-sentence (barge-in)."],
    ["Agentic tools", "get_claim, lookup_playbook and dial_payer fire before Remi speaks; results stream to the console."],
    ["Grounded answers", "Remi cites the clearinghouse acceptance date from the claim record to prove timely filing."],
    ["Visible latency", "Per-turn response time is measured and shown live: about 1.5 s on the deployed prototype."],
  ];
  pts.forEach(([h, d], i) => {
    const y = 1.2 + i * 0.97;
    circleNum(s, i + 1, 6.62, y + 0.02, 0.32, PURPLE);
    T(s, h, { x: 7.05, y, w: 2.6, h: 0.28, fontSize: 11, bold: true, color: NAVY });
    T(s, d, { x: 7.05, y: y + 0.28, w: 2.62, h: 0.62, fontSize: 9, color: MUTED });
  });
}

/* 6 · Mode B */
{
  const s = content("Mode B: the specialist makes every money decision",
    "Human Assist during the handoff. The approval banner shows what the rep asked; the whisper plays automatically in the specialist's language; Approve, Reject or Take over call. The decision is logged under the specialist's name.");
  img(s, "assist", 4.3, 1.2, 5.35, 3.95);
  card(s, X0, 1.2, 3.75, 1.55, "FDF2FA");
  T(s, "WHISPER · HINGLISH (spoken + text)", { x: X0 + 0.18, y: 1.3, w: 3.4, h: 0.22, fontSize: 8, bold: true, color: "B0307C", charSpacing: 1 });
  T(s, "“Gowtham, payer ko aapki zaroorat hai: reprocessing approval. Kya aap abhi join kar sakte ho?”", { x: X0 + 0.18, y: 1.55, w: 3.45, h: 0.75, fontSize: 11, italic: true, color: INK });
  T(s, "The payer needs you: reprocessing approval. Can you join now?", { x: X0 + 0.18, y: 2.3, w: 3.45, h: 0.38, fontSize: 8.5, color: MUTED });
  T(s, bullets([
    "**Approve or Reject** in one click; Remi relays it, reads back the reference number and closes the call.",
    "**Take over call** to talk to the rep with your own mic, then Return to Remi hands back with full context.",
    "**Tanglish and Kanglish** whispers too, with an English toggle.",
    "**Logged:** the claim shows “Approved by specialist” with the name.",
  ], 9.5), { x: X0, y: 2.95, w: 3.75, h: 2.2 });
}

/* 7 · Command + result */
{
  const s = content("Speak in your language, get the result on the claim",
    "Top: Gemini Flash turns a spoken Hinglish command into intent, payer and the matching claim. Right: after the call, the claim has the new status, the reference number, the specialist's decision and an AI call note.");
  T(s, "1 · Voice command, understood by Gemini", { x: X0, y: 1.18, w: 6, h: 0.25, fontSize: 10.5, bold: true, color: NAVY });
  img(s, "command", X0, 1.48, 6.2);
  T(s, bullets([
    "**Heard:** the exact Hinglish words, with the language detected.",
    "**Understood:** intent (claim status), payer (Aetna), status (denied) and 1 matching claim, CLM-4471.",
    "**Reply:** Remi confirms in Hinglish, then one click starts the call.",
  ], 9.5), { x: X0, y: 3.02, w: 6.1, h: 1.2 });
  card(s, X0, 4.3, 6.2, 0.82);
  T(s, [{ text: "2 · After the call  ", options: { bold: true, color: NAVY } }, { text: "Status Reprocessing · REF88213 · decision “Approved by specialist” · follow-up task · AI call note with what the payer said, what Remi provided, the decision and the next step.", options: { color: INK } }],
    { x: X0 + 0.15, y: 4.38, w: 5.9, h: 0.68, fontSize: 9.5 });
  img(s, "note", 6.95, 1.2, 2.7, 3.95);
}

/* 8 · Features */
{
  const s = content("Features built in the prototype",
    "All six are implemented and visible in the demo video and the live prototype.");
  const f = [
    ["Real-time voice calls", "Gemini Live on Vertex AI, natural turn-taking, barge-in, about 1.5 s per turn."],
    ["An AI payer to call", "A second Gemini Live agent plays the insurance rep from a persona and facts, or a person plays it in a browser tab."],
    ["Indian-language commands and whispers", "Hinglish, Tanglish and Kanglish, as text and voice, with an English toggle."],
    ["Grounded, guarded actions", "Six declared tools. Money statuses are rejected unless a specialist decided."],
    ["Warm handoff and takeover", "Approve, reject or take over with your mic; Remi resumes with what was agreed."],
    ["Call notes and audit trail", "An AI note on every claim; transcript, tool calls and decisions logged with who made them."],
  ];
  const w = 2.98, h = 1.72;
  f.forEach(([t, d], i) => {
    const x = X0 + (i % 3) * (w + 0.19), y = 1.22 + Math.floor(i / 3) * (h + 0.18);
    card(s, x, y, w, h);
    s.addShape(pres.shapes.OVAL, { x: x + 0.18, y: y + 0.18, w: 0.4, h: 0.4, fill: { color: GREEN }, line: { type: "none" } });
    T(s, "✓", { x: x + 0.18, y: y + 0.18, w: 0.4, h: 0.4, fontSize: 14, bold: true, color: WHITE, align: "center", valign: "middle" });
    T(s, t, { x: x + 0.7, y: y + 0.18, w: w - 0.85, h: 0.42, fontSize: 11, bold: true, color: NAVY, valign: "middle" });
    T(s, d, { x: x + 0.18, y: y + 0.72, w: w - 0.36, h: 0.92, fontSize: 9.5, color: INK, lineSpacingMultiple: 1.08 });
  });
}

/* 9 · Architecture */
{
  const s = content("Architecture, as built",
    "Browser talks to one relay on Cloud Run over WebSockets (PCM16 audio + JSON events). The relay holds two Gemini Live sessions (Remi and the AI payer) and calls Gemini Flash and TTS. Tools run in the relay against the mock billing store.");
  const box = (x, y, w, h, title, fill, lines, tc = NAVY) => {
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.08, fill: { color: fill }, line: { color: LINE, width: 1 } });
    T(s, title, { x: x + 0.15, y: y + 0.1, w: w - 0.3, h: 0.3, fontSize: 11, bold: true, color: tc });
    lines.forEach((l, i) => {
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: x + 0.15, y: y + 0.48 + i * 0.62, w: w - 0.3, h: 0.52, rectRadius: 0.06, fill: { color: WHITE }, line: { color: LINE, width: 0.75 } });
      T(s, [{ text: l[0], options: { bold: true, color: INK, breakLine: true } }, { text: l[1], options: { color: MUTED } }], { x: x + 0.25, y: y + 0.52 + i * 0.62, w: w - 0.45, h: 0.46, fontSize: 8, valign: "middle" });
    });
  };
  box(X0, 1.22, 2.55, 3.15, "Browser", TINT, [["Specialist console", "React · mic in, call audio out"], ["Human Assist", "Approve · Reject · Take over"], ["Payer tab (optional)", "A person plays the rep"], ["Voice command", "Hinglish · Tanglish · Kanglish"]]);
  box(3.32, 1.22, 2.95, 3.15, "Relay · FastAPI on Cloud Run", "F3F0FF", [["CallSession", "State machine, audio bridge, barge-in"], ["Six declared tools", "Money guardrail in the tool layer"], ["Mock billing store", "Synthetic claims, playbooks, notes"], ["Passcode gate", "Cookie auth for pages and sockets"]], PURPLE);
  box(6.7, 1.22, 2.96, 3.15, "Vertex AI · Gemini", "EAF2FF", [["Gemini Live · Remi", "gemini-3.8-live, function calling"], ["Gemini Live · AI payer", "Persona + facts per scenario"], ["Gemini 3.8 Flash", "Commands, whispers, call notes"], ["Gemini TTS", "Whisper voice for the specialist"]], BLUE);
  const arrow = (x1, x2, label) => {
    s.addShape(pres.shapes.LINE, { x: x1, y: 2.8, w: x2 - x1, h: 0, line: { color: "7A86A8", width: 1.5, beginArrowType: "triangle", endArrowType: "triangle" } });
  };
  arrow(2.91, 3.3); arrow(6.29, 6.68);
  T(s, [{ text: "Browser ⇄ relay: ", options: { bold: true, color: NAVY } }, { text: "WebSockets, 16 kHz PCM16 mic in, 24 kHz Remi audio out, JSON events.   ", options: { color: INK } },
        { text: "Relay ⇄ Gemini: ", options: { bold: true, color: NAVY } }, { text: "bidirectional audio streams and function calls.", options: { color: INK } }],
    { x: X0, y: 4.52, w: W0, h: 0.55, fontSize: 9 });
}

/* 10 · Technologies */
{
  const s = content("Technologies used in the prototype",
    "All Google Cloud services run in one project with budget alerts and a spend cap. No real patient data is used.");
  const rows = [
    ["Voice and AI", "Gemini Live (gemini-3.8-live) on Vertex AI", "Real-time voice for Remi and the AI payer: barge-in, function calling, transcription"],
    ["Language", "Gemini 3.8 Flash", "Indian-language voice commands, multilingual whispers, call notes"],
    ["Speech", "Gemini TTS", "Speaks the whisper to the specialist"],
    ["Relay", "Python, FastAPI, WebSockets", "Session control, audio bridge, tools and guardrails"],
    ["Front end", "React 19, TypeScript, Tailwind CSS, Vite", "Console, Human Assist, Claims, Call History, Intelligence"],
    ["Hosting", "Cloud Run, Cloud Build, Artifact Registry", "One container, scales to zero, passcode gate"],
    ["Data", "In-memory store with synthetic seed data", "Mock billing system and payer playbooks (Firestore-ready)"],
    ["Testing", "Automated scenario suite", "Runs Remi against the AI payer and scores each outcome"],
  ];
  const head = ["Layer", "Technology", "Role"].map((h) => ({ text: h, options: { bold: true, color: WHITE, fill: { color: NAVY } } }));
  s.addTable([head, ...rows.map((r, i) => r.map((c, j) => ({ text: c, options: { bold: j === 0, color: j === 0 ? NAVY : INK, fill: { color: i % 2 ? WHITE : TINT } } })))],
    { x: X0, y: 1.2, w: W0, colW: [1.35, 3.25, 4.72], fontFace: FONT, fontSize: 9, border: { type: "solid", pt: 0.5, color: LINE }, margin: [3, 6, 3, 6], rowH: 0.4 });
}

/* 11 · Gemini usage + agent design */
{
  const s = content("How Gemini powers Remi, and how the agent works",
    "Left: which Gemini capabilities the prototype uses. Middle: Remi's loop. Right: the guardrails, enforced in code.");
  card(s, X0, 1.2, 3.05, 3.9);
  T(s, "How Gemini is used", { x: X0 + 0.18, y: 1.3, w: 2.8, h: 0.3, fontSize: 11.5, bold: true, color: NAVY });
  T(s, bullets([
    "Gemini Live on both sides of the call: Remi and the AI rep",
    "Barge-in: the rep or specialist can interrupt any time",
    "Function calling runs the six backend tools",
    "Live transcription feeds the transcript, whispers and audit",
    "Gemini Flash: Indian-language commands, whispers, call notes",
    "Gemini TTS speaks the whisper to the specialist",
  ], 9.3), { x: X0 + 0.15, y: 1.65, w: 2.8, h: 3.35 });
  const steps = [["Listen", "Hears the rep or specialist, handles interruptions"], ["Understand", "Intent, claim context, what the rep is asking"], ["Ground", "Claim record and payer playbook first"], ["Act", "A declared tool, such as write_claim_status"], ["Hand off", "Any money decision goes to the specialist"]];
  steps.forEach(([h, d], i) => {
    const y = 1.22 + i * 0.78;
    circleNum(s, i + 1, 3.62, y + 0.05, 0.36, i === 4 ? AMBER : NAVY);
    T(s, h, { x: 4.08, y, w: 2.3, h: 0.26, fontSize: 10.5, bold: true, color: NAVY });
    T(s, d, { x: 4.08, y: y + 0.27, w: 2.35, h: 0.42, fontSize: 8.8, color: MUTED });
  });
  card(s, 6.6, 1.2, 3.06, 3.9, "FFF4E0");
  T(s, "Guardrails (in code)", { x: 6.78, y: 1.3, w: 2.8, h: 0.3, fontSize: 11.5, bold: true, color: AMBER });
  T(s, bullets([
    "Only six declared tools can change data",
    "Money statuses are rejected without a recorded human decision",
    "Remi reads back every reference number",
    "Every field Remi writes is tagged “Written by Remi”",
    "Transcript, tool calls and decisions kept for audit",
  ], 9.3), { x: 6.75, y: 1.65, w: 2.8, h: 3.35 });
}

/* 12 · PS03 requirements */
{
  const s = content("PS 03 requirements: how the prototype covers each one",
    "Each row is visible in the demo video and can be checked in the live prototype.");
  const rows = [
    ["Live voice, natural turn-taking, interruption", "Gemini Live call with the AI payer; barge-in cuts Remi's audio instantly; “Interrupt Remi” control"],
    ["Indian language or code-switched speech", "Hinglish voice command understood by Gemini; whispers in Hinglish, Tanglish or Kanglish, spoken and written"],
    ["Response grounded in organisational knowledge", "get_claim and lookup_playbook run before Remi answers; Remi cites the claim's clearinghouse acceptance date"],
    ["A real backend action (mock is fine)", "write_claim_status and create_task update the mock billing system; Claims shows “Written by Remi”"],
    ["Human oversight and handoff", "Money decisions trigger a warm handoff; Approve, Reject or Take over; the decision is logged by name"],
    ["Visible response latency", "Per-turn latency counter and sparkline on Live Operations (about 1.5 s on the deployed prototype)"],
    ["Bonus: call insights", "AI call note on every claim; Intelligence page with outcomes, denial reasons and payer trends"],
  ];
  const head = ["Requirement", "How the prototype shows it"].map((h) => ({ text: h, options: { bold: true, color: WHITE, fill: { color: NAVY } } }));
  s.addTable([head, ...rows.map((r, i) => [
    { text: "✓  " + r[0], options: { bold: true, color: NAVY, fill: { color: i % 2 ? WHITE : TINT } } },
    { text: r[1], options: { color: INK, fill: { color: i % 2 ? WHITE : TINT } } }])],
    { x: X0, y: 1.2, w: W0, colW: [3.1, 6.22], fontFace: FONT, fontSize: 9, border: { type: "solid", pt: 0.5, color: LINE }, margin: [3, 6, 3, 6], rowH: 0.45 });
}

/* 13 · Scenarios */
{
  const s = content("Tested on 13 synthetic payer scenarios",
    "Every scenario is a real Gemini Live conversation with the AI payer, which follows a persona and a fixed set of facts. Six should finish without a person; seven need the specialist. The automated suite plays the specialist and scores the outcome.");
  const col = (x, title, color, fill, items) => {
    card(s, x, 1.2, 3.5, 3.35, fill);
    T(s, title, { x: x + 0.18, y: 1.28, w: 3.2, h: 0.3, fontSize: 11, bold: true, color });
    T(s, items.map((t, i) => ({ text: t, options: { bullet: { indent: 11 }, breakLine: i < items.length - 1, paraSpaceAfter: 9 } })), { x: x + 0.15, y: 1.68, w: 3.25, h: 2.85, fontSize: 10.5, color: INK });
  };
  col(X0, "Remi finishes alone (6)", GREEN, "EAF7F1", ["Missing information · Cigna", "Claim stuck in review · UnitedHealthcare", "Eligibility ended, bill other plan · Humana", "Duplicate denial, already paid · UnitedHealthcare", "◆ Claim not on file, member ID typo · Humana", "Payer system down, schedule callback · Anthem"]);
  col(3.98, "Specialist decides (7)", AMBER, "FFF4E0", ["Timely filing → approve reprocessing · Aetna", "◆ No prior auth, retro-auth write-off risk · BCBS TX", "◆ Underpayment: $180 now or $230 dispute · Cigna", "◆ Overpayment: accept $300 recoupment? · UHC", "◆ Second-level appeal or accept denial · Anthem", "Rep refuses an AI, specialist takes over · UHC", "◆ Conflicting payment: accept $980? · Cigna"]);
  card(s, 7.62, 1.2, 2.04, 3.35);
  T(s, "Test harness", { x: 7.78, y: 1.28, w: 1.8, h: 0.3, fontSize: 11, bold: true, color: NAVY });
  T(s, "run_suite.py starts a locked call against the AI payer, plays the specialist (approve, reject, or take over with a synthetic voice) and checks the final status and reference against the expected outcome.", { x: 7.78, y: 1.68, w: 1.78, h: 2.85, fontSize: 10, color: INK, lineSpacingMultiple: 1.12 });
  T(s, "◆ complex scenario · all patients, claims and amounts are synthetic", { x: X0, y: 4.68, w: W0, h: 0.26, fontSize: 9, color: MUTED, italic: true });
}

/* 14 · Cost & deployment */
{
  const s = content("Run cost and deployment",
    "The per-call figure is the list-price estimate from the idea phase (telephony, recording, Gemini audio in and out). It has not yet been re-measured on the prototype's newer model. Hosting scales to zero, so an idle demo costs nothing.");
  const stats = [["$0.57", "estimated model + telephony cost per attempted call, at list prices"], ["~$12", "for the same call made manually by a specialist (about 24 minutes)"], ["$0", "idle cost: the Cloud Run service scales to zero between calls"]];
  stats.forEach(([n, l], i) => {
    const x = X0 + i * 3.16;
    card(s, x, 1.25, 2.98, 1.55);
    T(s, n, { x: x + 0.2, y: 1.38, w: 2.6, h: 0.6, fontSize: 28, bold: true, color: NAVY });
    T(s, l, { x: x + 0.2, y: 2.02, w: 2.6, h: 0.7, fontSize: 9.5, color: MUTED });
  });
  T(s, bullets([
    "**Deployed** on Cloud Run (us-central1) as one container: the React build plus the FastAPI relay, built with Cloud Build.",
    "**Secured** with a passcode gate on pages and WebSockets; Vertex AI access through the service account only, no API keys in code.",
    "**Controlled spend:** project budget alerts and a monthly spend cap on Vertex AI.",
    "**Estimate, not a measurement:** run cost excludes hosting, review staff and specialist time on transferred calls.",
  ], 10), { x: X0, y: 3.05, w: W0, h: 2.0 });
}

/* 15 · Next */
{
  const s = content("What comes next",
    "The prototype proves the call loop and the human-in-the-loop design. Next: real phone lines, real billing systems, more languages, and a pilot to measure containment.");
  const items = [
    ["Real phone calls", "Telephony (Twilio or SIP) with phone-menu navigation and long holds."],
    ["Real billing systems", "Connectors to practice-management and clearinghouse APIs; Firestore persistence."],
    ["More languages", "Hindi and Tamil calls to Indian insurers and TPAs, using the same agent."],
    ["Production readiness", "HIPAA-eligible services with a BAA, PHI redaction, and a pilot to validate 80% containment."],
  ];
  items.forEach(([h, d], i) => {
    const x = X0 + (i % 2) * 4.73, y = 1.25 + Math.floor(i / 2) * 1.85;
    card(s, x, y, 4.59, 1.65);
    circleNum(s, i + 1, x + 0.22, y + 0.25, 0.46, i === 3 ? GREEN : BLUE);
    T(s, h, { x: x + 0.85, y: y + 0.27, w: 3.5, h: 0.4, fontSize: 13, bold: true, color: NAVY, valign: "middle" });
    T(s, d, { x: x + 0.85, y: y + 0.75, w: 3.55, h: 0.8, fontSize: 10, color: INK });
  });
}

/* 16 · Thank you */
{
  const s = pres.addSlide();
  s.background = { path: IMG("bg_thanks.jpg") };
  T(s, [{ text: "Prototype: ", options: { bold: true } }, { text: URL, options: { hyperlink: { url: URL }, color: "CFE0FF" } }, { text: "  ·  passcode supernova-8170", options: {} }],
    { x: 0.5, y: 4.78, w: 9, h: 0.25, fontSize: 10, color: WHITE, align: "center" });
  T(s, [{ text: "GitHub: ", options: { bold: true } }, { text: GH, options: { hyperlink: { url: GH }, color: "CFE0FF" } }],
    { x: 0.5, y: 5.05, w: 9, h: 0.25, fontSize: 10, color: WHITE, align: "center" });
  s.addNotes("Thank you. Links to the live prototype and the GitHub repository are on this slide.");
}

pres.writeFile({ fileName: path.join(__dirname, "Remi_Prototype_Deck.pptx") }).then((f) => console.log("wrote", f));
