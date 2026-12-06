// Remi user manual → Remi_User_Manual.docx  (docx-js)
const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell, WidthType, ShadingType, BorderStyle,
  AlignmentType, HeadingLevel, LevelFormat, PageBreak, Header, Footer, PageNumber, TableOfContents, TabStopType,
  VerticalAlign, ExternalHyperlink,
} = require("docx");

const S = path.join(__dirname, "shots");
const FONT = "Segoe UI";
const ACC = "5B4BDB", ACC_SOFT = "EEECFF", INK = "1B1F2E", MUTED = "5C6378", LINE = "D9DCE6";
const CONTENT_W = 9026; // A4 with 1" margins, DXA

const scenarios = JSON.parse(fs.readFileSync(path.join(S, "scenarios.json"), "utf8"));

/* ---------- text helpers ---------- */
// **bold**, `code`
function runs(text, base = {}) {
  const out = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(new TextRun({ text: text.slice(last, m.index), ...base }));
    const t = m[0];
    if (t.startsWith("**")) out.push(new TextRun({ text: t.slice(2, -2), bold: true, ...base }));
    else out.push(new TextRun({ text: t.slice(1, -1), font: "Consolas", color: "3B2FB8", ...base }));
    last = m.index + t.length;
  }
  if (last < text.length) out.push(new TextRun({ text: text.slice(last), ...base }));
  return out;
}
const P = (text, opts = {}) => new Paragraph({ children: runs(text, opts.run || {}), spacing: { after: 140, line: 300 }, ...opts.p });
const H1 = (text) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(text)], pageBreakBefore: true });
const H2 = (text) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(text)] });
const H3 = (text) => new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun(text)] });
const bullet = (text, level = 0) => new Paragraph({ numbering: { reference: "bullets", level }, children: runs(text), spacing: { after: 80, line: 288 } });
let stepInstance = 0;
function steps(list) {
  stepInstance += 1;
  return list.map((t) => new Paragraph({ numbering: { reference: "steps", level: 0, instance: stepInstance }, children: runs(t), spacing: { after: 100, line: 288 } }));
}

const thin = { style: BorderStyle.SINGLE, size: 4, color: LINE };
const none = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const borders = { top: thin, bottom: thin, left: thin, right: thin };

function callout(kind, text) {
  const k = { tip: ["Tip", "E9F8F1", "1F9D6B"], note: ["Note", ACC_SOFT, ACC], important: ["Important", "FFF4E0", "C77700"] }[kind];
  return new Table({
    width: { size: CONTENT_W, type: WidthType.DXA }, columnWidths: [CONTENT_W],
    rows: [new TableRow({ children: [new TableCell({
      width: { size: CONTENT_W, type: WidthType.DXA },
      shading: { fill: k[1], type: ShadingType.CLEAR, color: "auto" },
      borders: { top: none, bottom: none, right: none, left: { style: BorderStyle.SINGLE, size: 24, color: k[2] } },
      margins: { top: 120, bottom: 120, left: 200, right: 200 },
      children: [new Paragraph({ children: [new TextRun({ text: k[0] + "   ", bold: true, color: k[2] }), ...runs(text)], spacing: { line: 288 } })],
    })] })],
  });
}
const gap = (after = 120) => new Paragraph({ children: [], spacing: { after } });

let figNo = 0;
function figure(file, caption, widthIn = 6.27) {
  figNo += 1;
  const buf = fs.readFileSync(path.join(S, file.replace(/\.png$/, ".jpg")));
  const w = Math.round(widthIn * 96), h = Math.round((w * 9) / 16);
  return [
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 120, after: 60 }, keepNext: true,
      children: [new ImageRun({ type: "jpg", data: buf, transformation: { width: w, height: h },
        altText: { title: caption, description: caption, name: file } })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 },
      children: [new TextRun({ text: `Figure ${figNo}. `, bold: true, color: ACC, size: 18 }), new TextRun({ text: caption, italics: true, color: MUTED, size: 18 })] }),
  ];
}

function table(headers, rows, widths, opts = {}) {
  const head = new TableRow({ tableHeader: true, children: headers.map((h, i) => new TableCell({
    width: { size: widths[i], type: WidthType.DXA }, borders, shading: { fill: ACC, type: ShadingType.CLEAR, color: "auto" },
    margins: { top: 90, bottom: 90, left: 120, right: 120 }, verticalAlign: VerticalAlign.CENTER,
    children: [new Paragraph({ children: [new TextRun({ text: h, bold: true, color: "FFFFFF", size: 19 })] })],
  })) });
  const body = rows.map((r, ri) => new TableRow({ cantSplit: true, children: r.map((c, i) => new TableCell({
    width: { size: widths[i], type: WidthType.DXA }, borders,
    shading: { fill: ri % 2 ? "F7F7FB" : "FFFFFF", type: ShadingType.CLEAR, color: "auto" },
    margins: { top: 80, bottom: 80, left: 120, right: 120 },
    children: String(c).split("\n").map((line) => new Paragraph({ children: runs(line, { size: 19, ...(i === 0 && opts.firstBold ? { bold: true } : {}) }), spacing: { line: 264 } })),
  })) }));
  return new Table({ width: { size: CONTENT_W, type: WidthType.DXA }, columnWidths: widths, rows: [head, ...body] });
}

// legend under a figure: numbered marker → what it is
function legend(items) {
  const W1 = 620, W2 = 2500, W3 = CONTENT_W - W1 - W2;
  return new Table({
    width: { size: CONTENT_W, type: WidthType.DXA }, columnWidths: [W1, W2, W3],
    rows: items.map(([n, name, desc]) => new TableRow({ cantSplit: true, children: [
      new TableCell({ width: { size: W1, type: WidthType.DXA }, borders, verticalAlign: VerticalAlign.CENTER,
        shading: { fill: ACC, type: ShadingType.CLEAR, color: "auto" }, margins: { top: 70, bottom: 70, left: 80, right: 80 },
        children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: String(n), bold: true, color: "FFFFFF" })] })] }),
      new TableCell({ width: { size: W2, type: WidthType.DXA }, borders, margins: { top: 70, bottom: 70, left: 120, right: 120 },
        shading: { fill: "F7F7FB", type: ShadingType.CLEAR, color: "auto" },
        children: [new Paragraph({ children: runs(name, { bold: true, size: 19 }) })] }),
      new TableCell({ width: { size: W3, type: WidthType.DXA }, borders, margins: { top: 70, bottom: 70, left: 120, right: 120 },
        children: [new Paragraph({ children: runs(desc, { size: 19 }), spacing: { line: 264 } })] }),
    ] })),
  });
}

/* ---------- content ---------- */
const URL = "https://remi-live-157787341715.us-east1.run.app";
const C = [];

// Cover
C.push(gap(1400));
C.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new ImageRun({ type: "png", data: fs.readFileSync(path.join(S, "logo.png")), transformation: { width: 120, height: 127 }, altText: { title: "Remi logo", description: "Remi logo", name: "logo" } })] }));
C.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 300, after: 60 }, children: [new TextRun({ text: "Remi", bold: true, size: 96, color: INK })] }));
C.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 400 }, children: [new TextRun({ text: "AI VOICE AGENT FOR US MEDICAL BILLING", size: 22, color: MUTED, characterSpacing: 60 })] }));
C.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 }, children: [new TextRun({ text: "User Manual", bold: true, size: 56, color: ACC })] }));
C.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 1400 }, children: [new TextRun({ text: "How to run payer calls with Remi, step by step", size: 26, color: MUTED })] }));
C.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 60 }, children: [new TextRun({ text: "Version 1.0  ·  29 November 2026", size: 20, color: MUTED })] }));
C.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 60 }, children: [new TextRun({ text: "Team SUPERNOVA  ·  Build with Google Gemini", size: 20, color: MUTED })] }));
C.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new ExternalHyperlink({ link: URL, children: [new TextRun({ text: URL, style: "Hyperlink", size: 20 })] })] }));

// Contents
C.push(new Paragraph({ pageBreakBefore: true, spacing: { after: 200 }, children: [new TextRun({ text: "Contents", bold: true, size: 40, color: INK })] }));
C.push(new TableOfContents("Contents", { hyperlink: true, headingStyleRange: "1-2" }));

// 1 Welcome
C.push(H1("1. Welcome to Remi"));
C.push(P("Remi is an AI voice agent for accounts-receivable (AR) teams in India who work on US medical billing. Every day, AR specialists spend hours on hold with US insurance companies (payers) to check why a claim was denied, prove it was filed correctly and get it paid. Remi makes those calls for you."));
C.push(P("Remi talks to the insurance representative in real time using **Gemini Live** on Google Cloud Vertex AI. It reads the claim, follows the payer’s playbook, answers the rep’s verification questions, and writes the result back to the claim. When the call needs a person, it brings you in with a short ‘whisper’ in your own language."));
C.push(H2("1.1 Two ways of working"));
C.push(table(["Mode", "Who talks to the payer", "When it is used"], [
  ["Mode A · Autonomous", "Remi, end to end", "Routine status checks, missing information, claims stuck in review, duplicate denials, payer system down."],
  ["Mode B · Human assist", "Remi, until a decision is needed. Then you decide, or you take over the call", "Any money decision (approve reprocessing, accept a write-off, accept an adjustment or recoupment), or when the rep asks for a person."],
], [2300, 3000, 3726], { firstBold: true }));
C.push(gap());
C.push(callout("important", "**Money decisions are never automated.** Whenever a rep asks Remi to approve, accept or settle anything that changes money, Remi stops and hands the decision to a specialist. This rule cannot be switched off."));
C.push(gap());
C.push(H2("1.2 About this prototype"));
C.push(bullet("All patients, claims and amounts are **synthetic**. No real patient data is used."));
C.push(bullet("There is no real phone line. The insurance rep is played by a second Gemini voice agent (the **AI payer**), or by a person in a second browser tab."));
C.push(bullet("Live calls use real Google Gemini models, so you hear real AI voices and see real AI decisions."));

// 2 Getting started
C.push(H1("2. Before you start"));
C.push(H2("2.1 What you need"));
C.push(table(["Item", "Details"], [
  ["Browser", "Latest Google Chrome or Microsoft Edge on a laptop or desktop."],
  ["Microphone", "Needed for voice commands and for taking over a call. Any built-in or headset mic works."],
  ["Headphones", "Recommended, so the microphone does not pick up the call audio."],
  ["Internet", "A normal broadband connection. The call audio streams in real time."],
  ["Passcode", "The demo passcode shared with you by Team SUPERNOVA."],
], [2200, 6826], { firstBold: true }));
C.push(H2("2.2 Open Remi and sign in"));
C.push(...steps([
  `Open **${URL}** in Chrome.`,
  "Type the demo passcode in the **Passcode** box (1).",
  "Click **Enter** (2). Remi opens on the Overview page. You stay signed in on this browser for 14 days.",
  "When the browser asks to use your microphone, click **Allow**.",
]));
C.push(...figure("annot_login_crop.png", "The sign-in page", 4.6));
C.push(legend([[1, "Passcode", "Enter the demo passcode."], [2, "Enter", "Opens Remi."]]));
C.push(gap());
C.push(callout("note", "If nobody has used Remi for a while, the first page can take 5–10 seconds to load while the server wakes up. After that it is fast."));

// 3 Tour
C.push(H1("3. Finding your way around"));
C.push(P("Every page has the same frame: the menu on the left and the top bar across the top."));
C.push(...figure("annot_overview.png", "The Overview page with the main navigation"));
C.push(legend([
  [1, "Menu (sidebar)", "Switch between pages. A green number next to Live Operations shows calls in progress; a dot next to Human Assist means Remi needs you."],
  [2, "Search", "Find a claim, call or payer. Shortcut: **Ctrl + K**."],
  [3, "Demo / Live switch", "**Live** runs real Gemini calls. **Demo** plays a fixed, scripted call with no microphone and no cost, useful for a quick look."],
  [4, "Theme", "Switch between dark and light colours."],
]));
C.push(gap());
C.push(H2("3.1 The pages"));
C.push(table(["Page", "What you use it for"], [
  ["Overview", "Today at a glance: calls, autonomous resolution rate, active calls and recent activity."],
  ["Live Operations", "Start calls, watch Remi on a live call and use the call controls."],
  ["Human Assist", "Where Remi brings you in: the approval request, the whisper and the live conversation."],
  ["Claims", "Every claim with its status. Open one to see what Remi changed and the AI call note."],
  ["Call History", "Past calls with outcome, duration and whether a person joined."],
  ["Intelligence", "Trends: call volumes, denial reasons, payer behaviour and quality."],
  ["Knowledge Base", "Payer playbooks that Remi follows, such as phone-menu paths and appeal rules."],
  ["Settings", "Theme, call engine (Demo or Live), whisper language and the handoff rules."],
], [2200, 6826], { firstBold: true }));
C.push(gap());
C.push(callout("tip", "Use **Live** for real demonstrations. If you only want to show the screens without sound or a microphone, switch to **Demo**: the call is scripted and a yellow banner says so."));

// 4 First call
C.push(H1("4. Making a live call (Mode A)"));
C.push(H2("4.1 The Live Operations screen"));
C.push(...figure("annot_live.png", "Live Operations before a call"));
C.push(legend([
  [1, "Speak a command", "Start a call by voice, in Hinglish, Tanglish, Kanglish or English."],
  [2, "Payer", "**AI payer (Gemini rep)**: an AI plays the insurance rep. **Person in payer tab**: a person plays the rep in a second tab (see chapter 8)."],
  [3, "Scenario", "The claim situation to test. ◆ marks a complex scenario. See chapter 9 for the full list."],
  [4, "Start live call", "Starts the call with the chosen payer and scenario. Becomes **Restart call** during a call."],
  [5, "Sound on / off", "Turn on to hear the call through your speakers or headphones."],
  [6, "Status", "**Relay online** means Remi’s call server is reachable. **Payer · AI simulator** shows who plays the rep."],
  [7, "Remi", "The animated orb shows what Remi is doing: ready, thinking, speaking, listening, or waiting for your approval."],
  [8, "Call controls", "**Mute** your microphone, **Interrupt Remi** while it talks, or **Pause** the call."],
  [9, "Take over / End call", "Take the call yourself, or end it."],
]));
C.push(H2("4.2 Option A: start a call with your voice"));
C.push(...steps([
  "Go to **Live Operations**.",
  "Click **Speak a command**. The button turns red and shows a timer and a level meter while it listens.",
  "Say what you need in your own words, for example: “Remi, Aetna ka timely filing denied claim hai, CLM 4471. Unko call karke status check karo.”",
  "Click **Stop**. Gemini shows what it understood: your words, the language, the intent, the payer and the matching claim.",
  "Check the details, then click **Call <payer> now** (for example, **Call Aetna now**).",
]));
C.push(...figure("annot_rec_command.png", "Remi listening to a spoken command"));
C.push(legend([[1, "Stop · timer", "Click Stop when you finish speaking. Recording stops by itself after 12 seconds."]]));
C.push(...figure("annot_rec_understood.png", "What Gemini understood from the command"));
C.push(legend([
  [1, "Your words", "What you said, with the detected language (for example, Hinglish)."],
  [2, "Understood", "The intent, payer and status Gemini picked out, and the matching claim."],
  [3, "Remi’s reply", "Remi confirms in the same language."],
  [4, "Call now", "Starts the call for the matched claim."],
]));
C.push(gap());
C.push(callout("tip", "Commands work in Hinglish, Tanglish, Kanglish or English, for example “Aetna ke denied claims ka status nikalo”, “Cigna underpaid claim check pannunga” or “Humana claim status nodi heli”."));
C.push(H2("4.3 Option B: start a call manually"));
C.push(...steps([
  "Go to **Live Operations**.",
  "Under **Payer**, choose **AI payer (Gemini rep)**.",
  "Under **Scenario**, choose the claim situation, for example **Timely-filing denial → reprocessing needs approval**.",
  "Click **Sound on** if you want to listen.",
  "Click **Start live call**.",
]));
C.push(H2("4.4 While Remi is on the call"));
C.push(P("Remi first checks the claim and the payer’s playbook, then dials. The AI payer answers and the conversation runs by itself. You can watch, listen, or step in at any time."));
C.push(...figure("annot_rec_calling.png", "Remi speaking with the Aetna representative"));
C.push(legend([
  [1, "Call status", "Call duration, connection quality and Remi’s response time (latency)."],
  [2, "Remi", "The orb pulses with Remi’s voice. The label says what Remi is doing and the call stage."],
  [3, "Current claim and payer", "The claim Remi is working on and who is on the line."],
  [4, "Take over / End call", "Step in yourself at any time, or end the call."],
]));
C.push(gap());
C.push(table(["Orb label", "Meaning"], [
  ["Ready for a live call", "No call in progress."],
  ["Remi is thinking", "Remi is checking the claim, the playbook or dialling."],
  ["Remi is speaking", "Remi is talking to the rep."],
  ["Remi is listening", "The rep is talking."],
  ["Approval required (orange)", "The rep asked for a decision only a person can make. Remi is waiting for you."],
  ["Call complete", "Remi recorded the result, said goodbye and hung up."],
], [3000, 6026], { firstBold: true }));
C.push(gap());
C.push(callout("note", "In an autonomous scenario Remi finishes on its own: it reads back the reference number, updates the claim, creates any follow-up task and hangs up. You do not need to do anything."));

// 5 Mode B
C.push(H1("5. When Remi needs you (Mode B)"));
C.push(P("When the rep asks for a money decision, or asks to speak to a person, Remi tells the rep “one moment, let me bring in my billing specialist”, keeps the rep company, and calls you in."));
C.push(H2("5.1 How Remi calls you in"));
C.push(bullet("The orb on Live Operations turns orange and says **Approval required**."));
C.push(bullet("A dot appears next to **Human Assist** in the menu, and the notification bell shows the request."));
C.push(bullet("Remi speaks a short whisper to you in your language, for example: “Gowtham, payer ko aapki zaroorat hai: reprocessing approval. Kya aap abhi join kar sakte ho?”"));
C.push(...figure("annot_rec_handoff_orb.png", "Remi asking for a specialist"));
C.push(legend([[1, "Approval required", "Remi has paused for your decision. The rep stays on the line."], [2, "Human Assist", "Open this page to decide."]]));
C.push(H2("5.2 The Human Assist screen"));
C.push(...figure("annot_rec_assist.png", "Human Assist with an approval request"));
C.push(legend([
  [1, "Approval required", "What the rep is asking for, such as “Reprocessing approval”, and what each answer means."],
  [2, "Reject", "Say no, decline or dispute. Remi tells the rep."],
  [3, "Take over call", "Talk to the rep yourself (see 5.4)."],
  [4, "Approve", "Say yes. Remi tells the rep and continues the call."],
  [5, "Remi calls you in", "The spoken whisper as text. It plays automatically."],
  [6, "Whisper controls", "**Play** to hear it again, **Voice on/off**, and **English** to see the English version."],
  [7, "Language", "Choose **Hinglish**, **Tanglish** or **Kanglish** for the whisper."],
  [8, "Live payer conversation", "Everything the rep and Remi said, as it happens."],
]));
C.push(H2("5.3 Approve or reject a decision"));
C.push(...steps([
  "Open **Human Assist** (or click the request in the notification bell).",
  "Read the **Approval required** banner and listen to the whisper. Check the key facts and the conversation if you need more detail.",
  "Click **Approve** to say yes, or **Reject** to say no or dispute.",
  "Remi tells the rep your decision, asks for the reference number and the timeline, reads the reference number back, and finishes the call.",
]));
C.push(...figure("rec_approved.png", "After approval, Remi continues the call and the decision is logged under your name"));
C.push(callout("important", "Your decision is recorded under your name and shown on the claim as **Approved by specialist**. Remi never makes this choice for you."));
C.push(gap());
C.push(H2("5.4 Take over the call yourself"));
C.push(...steps([
  "Click **Take over call** (on Human Assist or Live Operations).",
  "If the browser asks for the microphone, click **Allow**.",
  "Talk to the rep directly. Remi stops talking but keeps listening and keeps the whisper up to date.",
  "When you are done, click **Return to Remi**. Remi picks up from where you left off, including what you agreed.",
]));
C.push(callout("tip", "If the whisper does not play by itself, click anywhere on the page once, then click **Play**. Browsers block sound until you interact with the page."));

// 6 After the call
C.push(H1("6. After the call"));
C.push(P("When the call ends, Remi updates the claim and writes a summary note. Nothing is left for you to type."));
C.push(H2("6.1 Find the claim"));
C.push(...steps([
  "Open **Claims** from the menu.",
  "Use the search box or the status filters to find the claim, for example **CLM-4471**.",
  "Click the claim to open its details.",
]));
C.push(...figure("annot_claims.png", "The Claims list"));
C.push(legend([
  [1, "Summary", "Open claims, outstanding amount, denied claims and how many Remi touched today."],
  [2, "Search and filters", "Search by claim, patient, payer or reference, or filter by status."],
  [3, "Claim row", "Click to open the claim."],
]));
C.push(H2("6.2 What Remi wrote on the claim"));
C.push(...figure("annot_rec_note.png", "Claim details with the AI call note"));
C.push(legend([
  [1, "Status", "The new status, for example Reprocessing."],
  [2, "Reference no.", "The payer’s reference number, read back and confirmed on the call."],
  [3, "Decision", "The money decision, marked **Approved by specialist**."],
  [4, "Call notes", "A full summary written by Remi: what the payer said, what Remi provided, the decision, the reference, the next step and the follow-up."],
]));
C.push(gap());
C.push(P("Fields written by Remi carry a **Written by Remi** tag. Fields from the billing system carry a **Billing system** tag, so you always know where a value came from."));
C.push(H2("6.3 Call History, Intelligence and Knowledge Base"));
C.push(...figure("history.png", "Call History: every call, its outcome and whether a person joined", 4.3));
C.push(...figure("intelligence.png", "Intelligence: call outcomes, denial reasons and quality trends", 4.3));
C.push(...figure("knowledge.png", "Knowledge Base: the payer playbooks Remi follows", 4.3));

// 7 Settings
C.push(H1("7. Settings"));
C.push(...figure("annot_settings.png", "Settings"));
C.push(legend([
  [1, "Theme", "**Dark** (default) or **Light** for bright rooms and projectors."],
  [2, "Call engine", "**Demo script** plays a fixed offline call. **Live Gemini** runs real Gemini voice calls."],
  [3, "Whisper language", "The language Remi uses to coach you: **Hinglish**, **Tanglish** or **Kanglish**. Calls with US payers are always in English."],
]));
C.push(gap());
C.push(P("Further down, **Handoff triggers** list when Remi brings in a person (money decisions are always on), and **Guardrails** list the only six actions Remi is allowed to take on data: `get_claim`, `lookup_playbook`, `dial_payer`, `write_claim_status`, `create_task` and `request_transfer`."));
C.push(...figure("overview_light.png", "The same screen in the light theme", 4.2));

// 8 Payer line
C.push(H1("8. Playing the insurance rep yourself"));
C.push(P("Instead of the AI payer, a person can play the insurance rep. This is useful to test how Remi handles unexpected answers or interruptions."));
C.push(...steps([
  `Open a second browser tab at **${URL}/payer** and leave it open.`,
  "Click **Test microphone** to check your mic works.",
  "In the first tab, on **Live Operations**, choose **Person in payer tab** under Payer, choose a scenario and click **Start live call**.",
  "When the payer tab rings, click **Answer**. Speak as the rep. You can read the suggested lines on the right.",
  "Click **Hang up** to end the call.",
]));
C.push(...figure("annot_payer.png", "The simulated payer line"));
C.push(legend([
  [1, "Line status", "Waiting for a call, Incoming call, On call or Call ended."],
  [2, "Test microphone", "Checks your microphone before the call."],
  [3, "Rep lines you can read", "A script for the timely-filing scenario. The highlighted line triggers the approval handoff."],
  [4, "What Remi heard", "Live transcript of the call."],
]));
C.push(gap());
C.push(callout("important", "Use headphones if both tabs are open on the same laptop, otherwise Remi may hear its own voice."));

// 9 Scenarios
C.push(H1("9. Test scenarios"));
C.push(P("Thirteen synthetic claim situations are built in. Choose one under **Scenario** on Live Operations. **Handoff** scenarios need your decision; **Autonomous** ones finish without you."));
C.push(table(["#", "Scenario", "Payer", "Type", "What happens"],
  scenarios.map((s, i) => [String(i + 1), s.title.replace(" (complex)", "").replace(" (complex negotiation)", "") + (s.complexity === "Complex" ? "\n◆ Complex" : ""), s.payer, s.kind === "handoff" ? "Handoff" : "Autonomous", s.expect]),
  [420, 2700, 1350, 1150, 3406]));

// 10 Troubleshooting
C.push(H1("10. Troubleshooting"));
C.push(table(["Problem", "What to do"], [
  ["The microphone does not work", "Click the icon on the left of the address bar → Microphone → **Allow**, then reload. In Windows, check Settings → Privacy & security → Microphone and allow the browser. Close Teams, Zoom or Meet if they are using the mic."],
  ["I cannot hear the call", "Click **Sound on** on Live Operations, and check your volume and output device."],
  ["The whisper does not play by itself", "Click anywhere on the page once, then click **Play** on Human Assist. Make sure **Voice on** is selected."],
  ["“Relay offline” is shown", "The call server is not reachable. Reload the page. On the hosted site, wait 10 seconds for it to wake up."],
  ["The page shows a yellow “scripted demo” banner", "You are in Demo mode. Click **Live** in the top bar or **Switch to Live Gemini** in the banner."],
  ["“A test call is running” when starting a call", "Another call is in progress. Wait for it to end, or end it, then start again."],
  ["The first load is slow", "The server sleeps when nobody uses it. The first load takes 5–10 seconds; after that it is fast."],
  ["Remi does not understand my command", "Name the payer (Aetna, Cigna, UnitedHealthcare, Humana, BCBS or Anthem) and, if you can, the claim number. Speak close to the mic."],
], [3000, 6026], { firstBold: true }));

// 11 Safety
C.push(H1("11. Safety, privacy and data"));
C.push(bullet("**Money decisions always go to a person.** Remi cannot approve, accept, settle or write off anything on its own."));
C.push(bullet("**Only six declared actions** can change data, and every change is tagged as written by Remi or approved by a specialist."));
C.push(bullet("**Every call is recorded for audit:** transcript, tool calls and decisions, with who made each decision."));
C.push(bullet("**Synthetic data only.** This prototype uses made-up patients and claims. A production version would run on HIPAA-eligible Google Cloud services."));
C.push(bullet("**The demo is protected by a passcode.** Do not share the passcode outside the evaluation team."));

// 12 Glossary
C.push(H1("12. Glossary"));
C.push(table(["Term", "Meaning"], [
  ["AR (accounts receivable)", "The team that follows up on unpaid or denied insurance claims."],
  ["Payer", "The US insurance company that pays the claim, such as Aetna or Cigna."],
  ["Denial", "The payer refused to pay a claim, with a reason such as timely filing or no prior authorisation."],
  ["Timely filing", "The rule that a claim must reach the payer within a set number of days after the date of service."],
  ["Reprocessing", "The payer looks at a denied claim again, usually after proof is given."],
  ["Reference number", "The payer’s ID for the call or request. Remi always reads it back to confirm."],
  ["Recoupment", "The payer takes back money it says it overpaid."],
  ["Handoff / warm transfer", "Remi passes the call to a specialist with full context."],
  ["Whisper", "A short private message from Remi to the specialist, spoken and written, in Hinglish, Tanglish or Kanglish."],
  ["Hinglish / Tanglish / Kanglish", "Everyday mixes of Hindi, Tamil or Kannada with English."],
  ["Gemini Live", "Google’s real-time voice AI that Remi uses to talk on the call."],
  ["Relay", "Remi’s call server that connects the browser, Gemini and the payer line."],
], [3000, 6026], { firstBold: true }));

/* ---------- document ---------- */
const doc = new Document({
  creator: "Team SUPERNOVA", title: "Remi User Manual", description: "User manual for Remi, the AI voice agent for US medical billing",
  features: { updateFields: true },
  styles: {
    default: { document: { run: { font: FONT, size: 21, color: INK } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: 40, bold: true, color: INK }, paragraph: { spacing: { before: 0, after: 240 }, keepNext: true, outlineLevel: 0,
          border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: ACC, space: 6 } } } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: 28, bold: true, color: ACC }, paragraph: { spacing: { before: 320, after: 140 }, keepNext: true, outlineLevel: 1 } },
      { id: "Heading3", name: "Heading 3", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: 23, bold: true, color: INK }, paragraph: { spacing: { before: 200, after: 100 }, keepNext: true, outlineLevel: 2 } },
    ],
  },
  numbering: { config: [
    { reference: "bullets", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 300 } } } },
                                     { level: 1, format: LevelFormat.BULLET, text: "–", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 1000, hanging: 300 } } } }] },
    { reference: "steps", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT,
      style: { run: { bold: true, color: ACC }, paragraph: { indent: { left: 540, hanging: 360 } } } }] },
  ] },
  sections: [{
    properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1440, right: 1440, bottom: 1300, left: 1440 } }, titlePage: true },
    headers: { default: new Header({ children: [new Paragraph({ tabStops: [{ type: TabStopType.RIGHT, position: CONTENT_W }],
      border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: LINE, space: 4 } },
      children: [new TextRun({ text: "Remi · User Manual", size: 17, color: MUTED }), new TextRun({ text: "\tAI voice agent for US medical billing", size: 17, color: MUTED })] })] }) },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: "Page ", size: 17, color: MUTED }), new TextRun({ children: [PageNumber.CURRENT], size: 17, color: MUTED })] })] }) },
    children: C,
  }],
});

Packer.toBuffer(doc).then((b) => { fs.writeFileSync(path.join(__dirname, "Remi_User_Manual.docx"), b); console.log("wrote Remi_User_Manual.docx", b.length); });
