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

