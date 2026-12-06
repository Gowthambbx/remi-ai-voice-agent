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
pres.title = "Remi · Prototype and Impact · Team SUPERNOVA";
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
  const rows = [["Team Name : ", "SUPERNOVA"], ["Team Leader Name : ", "Gowtham R"], ["Problem Statement : ", "PS 03, Customer & Frontline Voice Agents"], ["Submission : ", "Prototype and impact · Remi"]];
  rows.forEach(([a, b], i) => T(s, [{ text: a, options: { color: INK } }, { text: b, options: { bold: true, color: NAVY } }], { x: 0.55, y: 3.28 + i * 0.36, w: 9, h: 0.32, fontSize: 13.5, valign: "middle" }));
  s.addNotes("Team SUPERNOVA, PS 03. This deck covers only the working prototype and its impact.");
}

/* 2 · The prototype */
{
  const s = content("The prototype: Remi, live and working",
    "Remi is deployed on Cloud Run. Judges can open the link, enter the passcode, switch to Live and run a real Gemini Live call against the AI payer.");
  T(s, "Remi is a Gemini Live voice agent that calls US insurance payers for India-based medical billing (AR) teams. It talks to the rep in real time, proves the claim from the record, captures the reference and updates the claim. Any money decision goes to the specialist, with a whisper in Hinglish, Tanglish or Kanglish.",
    { x: X0, y: 1.2, w: 5.0, h: 1.3, fontSize: 11.5, color: INK, lineSpacingMultiple: 1.12 });
  T(s, bullets([
    "**Mode A:** Remi makes the call and finishes it alone.",
    "**Mode B:** money decisions go to the specialist: approve, reject or take over.",
    "**Voice command:** start a call by speaking Hinglish, Tanglish, Kanglish or English.",
    "**Deployed** on Google Cloud Run; code, results and impact on GitHub.",
  ], 11), { x: X0, y: 2.7, w: 5.0, h: 2.3 });
  const links = [
    ["Working prototype", URL, URL, "Passcode supernova-8170 · Chrome · allow mic · click Live"],
    ["GitHub repository", GH, GH, "Code, README with impact and cost, test results"],
    ["Demo video", "media/Remi_Demo.mp4 in the repo", GH + "/blob/main/media/Remi_Demo.mp4", "A real recorded Gemini Live call"],
  ];
  links.forEach(([h, t, link, sub], i) => {
    const y = 1.2 + i * 1.02;
    card(s, 5.6, y, 4.06, 0.88);
    T(s, h, { x: 5.77, y: y + 0.08, w: 3.8, h: 0.24, fontSize: 10.5, bold: true, color: NAVY });
    T(s, [{ text: t, options: { hyperlink: { url: link }, color: BLUE, underline: { style: "sng" } } }], { x: 5.77, y: y + 0.34, w: 3.8, h: 0.22, fontSize: 8.5 });
    T(s, sub, { x: 5.77, y: y + 0.58, w: 3.8, h: 0.24, fontSize: 8.5, color: MUTED });
  });
  card(s, 5.6, 4.32, 4.06, 0.78, "EAF7F1");
  T(s, [{ text: "One live call at a time. ", options: { bold: true, color: GREEN } }, { text: "If another evaluator is on a call you can watch it, then start yours when it ends (about 2 minutes).", options: { color: INK } }],
    { x: 5.77, y: 4.4, w: 3.8, h: 0.62, fontSize: 9 });
}

/* 3 · How it works */
{
  const s = content("How it works: one call, end to end",
    "This exact flow is in the demo video, recorded live.");
  const steps = [
    ["Speak", "“Aetna ka timely filing denied claim hai, CLM 4471. Unko call karke status check karo.”", "Gemini Flash"],
    ["Remi calls", "Checks the claim and the Aetna playbook, dials, verifies with the rep in real time.", "Gemini Live"],
    ["Money question", "“Do you approve reprocessing?” Remi: “One moment, let me bring in my billing specialist.”", "Guardrail"],
    ["Specialist decides", "A Hinglish whisper (voice + text) calls them in. Approve, reject or take over.", "Gemini TTS"],
    ["Claim updated", "Reprocessing, REF88213 read back, follow-up task, AI call note on the claim.", "Gemini Flash"],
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
  T(s, "Built on Gemini Live, Gemini Flash and Gemini TTS on Vertex AI · deployed on Cloud Run", { x: X0, y: 4.78, w: W0, h: 0.28, fontSize: 9, color: MUTED, italic: true });
}

/* 4 · In action */
{
  const s = content("The prototype in action",
    "Left: Mode A, Remi on a live call with the AI payer. Right: Mode B, the approval request and the Hinglish whisper that calls the specialist in.");
  T(s, "Mode A · Remi runs the call", { x: X0, y: 1.16, w: 4.5, h: 0.28, fontSize: 11.5, bold: true, color: NAVY });
  const a = img(s, "live_call", X0, 1.5, 4.5);
  T(s, "Live voice, barge-in, tools running, ~1.5 s per turn", { x: X0, y: a.y + a.h + 0.1, w: 4.5, h: 0.25, fontSize: 9, color: MUTED });
  T(s, "Mode B · the specialist decides", { x: 5.14, y: 1.16, w: 4.5, h: 0.28, fontSize: 11.5, bold: true, color: AMBER });
  const b = img(s, "assist", 5.14, 1.5, 4.5, 2.83);
  T(s, "“Gowtham, payer ko aapki zaroorat hai: reprocessing approval. Kya aap abhi join kar sakte ho?”", { x: 5.14, y: b.y + b.h + 0.1, w: 4.5, h: 0.42, fontSize: 9, italic: true, color: INK });
}

/* 5 · Tested */
{
  const s = content("Tested on 13 real calls with an AI payer",
    "Every test is a real Gemini Live conversation: Remi against a second Gemini agent playing the insurance rep. A scenario passes only with correct routing, the right status and the exact reference number.");
  const stats = [["11/13", "passed on the final full run; both failures fixed and re-checked 2/2"], ["13/13", "correct routing: hand off or finish alone"], ["6/6", "routine calls finished with no person"], ["1.57 s", "median reply time; 90% of turns under 2.3 s"]];
  stats.forEach(([n, l], i) => {
    const x = X0 + i * 2.36;
    card(s, x, 1.22, 2.2, 1.45);
    T(s, n, { x: x + 0.16, y: 1.32, w: 1.95, h: 0.55, fontSize: 26, bold: true, color: NAVY });
    T(s, l, { x: x + 0.16, y: 1.9, w: 1.95, h: 0.7, fontSize: 9, color: MUTED });
  });
  T(s, bullets([
    "**Routine (6):** missing info, claim in review, eligibility ended, duplicate, claim not on file, payer system down.",
    "**Specialist decides (7):** reprocessing approval, retro-auth write-off risk, underpayment offer, recoupment, second-level appeal, conflicting payment, a rep who wants a person.",
    "**Found and fixed by testing:** Remi now always says it is an AI when asked; relays exactly one option of a two-option offer; hands off only once options are stated; hangs up cleanly.",
  ], 10), { x: X0, y: 2.9, w: W0, h: 2.2 });
}

/* 6 · Impact */
{
  const s = content("The impact",
    "Estimates for one claim-status call. 24 minutes per manual call is from the 2023 CAQH Index (via UHIN). Cost uses Gemini Live API audio list prices and US telephony list prices. Method in the README.");
  const big = [["23 min", "saved per call", "from ~24 min on hold to under 1 min of specialist time"], ["10×", "calls per specialist", "~20 a day manually → 200+ a day with Remi"], ["<1¢/min", "AI cost", "≈ $0.004–0.007 per call-minute ($0.08–0.17 per call)"]];
  big.forEach(([n, l, d], i) => {
    const x = X0 + i * 3.16;
    card(s, x, 1.2, 2.98, 1.95, "EAF7F1");
    T(s, n, { x: x + 0.2, y: 1.32, w: 2.6, h: 0.75, fontSize: 34, bold: true, color: GREEN });
    T(s, l, { x: x + 0.2, y: 2.06, w: 2.6, h: 0.32, fontSize: 13, bold: true, color: NAVY });
    T(s, d, { x: x + 0.2, y: 2.42, w: 2.62, h: 0.62, fontSize: 9.5, color: MUTED });
  });
  const rows = [
    ["AI only (Gemini Live audio)", "$0.08–0.17", "$0.004–0.007"],
    ["AI + US phone line (telephony ~$0.014/min)", "$0.42–0.51", "$0.018–0.021"],
    ["What the Indian market expects to pay", "", "$0.011–0.023"],
    ["Same call made manually (AR specialist ~$340/month)", "$0.74–0.80", "+ 24 min of a person"],
  ];
  const head = ["Per 24-minute payer call", "Per call", "Per minute"].map((h) => ({ text: h, options: { bold: true, color: WHITE, fill: { color: NAVY } } }));
  s.addTable([head, ...rows.map((r, i) => r.map((c, j) => ({ text: c, options: { bold: j > 0 && i < 2, color: j === 0 ? INK : NAVY, fill: { color: i === 1 ? "EAF7F1" : i % 2 ? WHITE : TINT } } })))],
    { x: X0, y: 3.32, w: W0, colW: [4.9, 2.0, 2.42], fontFace: FONT, fontSize: 9.5, border: { type: "solid", pt: 0.5, color: LINE }, margin: [3, 6, 3, 6], rowH: 0.34 });
}

/* 7 · Thank you */
{
  const s = pres.addSlide();
  s.background = { path: IMG("bg_thanks.jpg") };
  T(s, [{ text: "Prototype: ", options: { bold: true } }, { text: URL, options: { hyperlink: { url: URL }, color: "CFE0FF" } }, { text: "  ·  passcode supernova-8170", options: {} }],
    { x: 0.5, y: 4.78, w: 9, h: 0.25, fontSize: 10, color: WHITE, align: "center" });
  T(s, [{ text: "GitHub: ", options: { bold: true } }, { text: GH, options: { hyperlink: { url: GH }, color: "CFE0FF" } }],
    { x: 0.5, y: 5.05, w: 9, h: 0.25, fontSize: 10, color: WHITE, align: "center" });
}

pres.writeFile({ fileName: path.join(__dirname, "Remi_Prototype_Impact_Deck.pptx") }).then((f) => console.log("wrote", f));
