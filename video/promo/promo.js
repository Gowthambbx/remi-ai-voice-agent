/* Remi 30 s promo · deterministic renderAt(t) */
const TL = window.TL;
const $ = (id) => document.getElementById(id);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, e) => a + (b - a) * e;
const eio = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const eout = (x) => 1 - Math.pow(1 - clamp(x), 3);
const eback = (x, s = 2.2) => { x = clamp(x); const c3 = s + 1; return 1 + c3 * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2); };
const ramp = (t, a, d) => clamp((t - a) / d);
const P = TL.P;
const WX = 210, WY = 178, WW = 1500, WH = 844;
const LOGO = `<svg viewBox="0 0 471 498" width="100%" height="100%"><defs><linearGradient id="lg" x1="0" y1="498" x2="471" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#4DA3FF"/><stop offset="1" stop-color="#a07bff"/></linearGradient></defs>
<path fill="url(#lg)" d="M286.609 186.26C319.071 81.9545 161.77 18.6261 79.0615 0L462.845 0.080125C467.928 16.6864 469.788 33.6416 469.788 47.3613C462.845 246.601 302.199 288.264 227.405 282.715C259.335 244.399 280.178 202.447 286.609 186.26Z"/>
<path fill="url(#lg)" d="M235.849 497.362C83.8495 342.162 197 216.159 272.576 172.557C244.956 164.714 184.584 181.159 157.85 190.362C0.249893 253.562 -9.81677 421.362 4.84989 497.362H235.849Z"/>
<path fill="url(#lg)" d="M470.849 295.361C338.849 429.761 231.849 331.361 194.849 265.361C189.249 296.561 201.183 338.361 207.849 355.361C271.849 496.961 409.849 506.361 470.849 493.361V295.361Z"/></svg>`;
const STAR = `<svg viewBox="0 0 100 100" width="100%" height="100%"><defs><linearGradient id="sg" x1="0" y1="100" x2="100" y2="0"><stop offset="0" stop-color="#4DA3FF"/><stop offset=".5" stop-color="#9d8cff"/><stop offset="1" stop-color="#ff74d4"/></linearGradient></defs>
<path fill="url(#sg)" d="M50 0 C53 30 70 47 100 50 C70 53 53 70 50 100 C47 70 30 53 0 50 C30 47 47 30 50 0Z"/></svg>`;

const SC = TL.scenes;
const sceneAt = (t) => SC.find((s) => t >= s.start && t < s.start + s.dur) || SC[SC.length - 1];
const frameTs = TL.frames.map((f) => f[0]);
function frameFor(sec) { let lo = 0, hi = frameTs.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (frameTs[m] <= sec) lo = m; else hi = m - 1; } return TL.frames[lo][1]; }
function zoomAt(ks, lt) {
  let k = ks[ks.length - 1];
  if (lt <= ks[0][0]) k = ks[0];
  else for (let i = 0; i < ks.length - 1; i++) { const a = ks[i], b = ks[i + 1]; if (lt >= a[0] && lt <= b[0]) { const e = eio((lt - a[0]) / Math.max(1e-6, b[0] - a[0])); k = [0, lerp(a[1], b[1], e), lerp(a[2], b[2], e), lerp(a[3], b[3], e)]; break; } }
  let [, x, y, w] = k; const h = (w * 9) / 16; x = clamp(x, 0, 1920 - w); y = clamp(y, 0, 1080 - h); return { x, y, w, k: WW / w };
}
const beatPulse = (t) => { const b = t / P, f = b - Math.floor(b); return Math.exp(-(f * P) / 0.09); };

/* ---------- background ---------- */
const pctx = $("parts").getContext("2d"), sctx = $("streaks").getContext("2d");
const R = (i, n) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); };
const PTS = Array.from({ length: 110 }, (_, i) => ({ x: R(i, 1), y: R(i, 2), v: 30 + R(i, 3) * 90, s: 0.8 + R(i, 4) * 2.4, p: R(i, 5) * 6.28, h: R(i, 6) }));
function drawBg(t, problem) {
  const mix = (a, b) => a.map((v, i) => Math.round(lerp(v, b[i], problem)));
  const c1 = mix([130, 117, 255], [255, 60, 80]), c2 = mix([77, 163, 255], [255, 120, 60]), c3 = mix([255, 90, 210], [140, 20, 40]);
  const bl = [["b1", c1, 0.42, 0.16, 0.11, -300, -300], ["b2", c2, 0.34, 0.12, 0.17, 900, 250], ["b3", c3, 0.26, 0.09, 0.13, 300, 500]];
  for (const [id, c, a, fx, fy, cx, cy] of bl) {
    const e = $(id);
    e.style.background = `radial-gradient(circle at 50% 50%, rgba(${c[0]},${c[1]},${c[2]},${a}), transparent 62%)`;
    e.style.transform = `translate(${cx + Math.sin(t * fx * 6.28) * 300 - 300}px, ${cy + Math.cos(t * fy * 6.28) * 220 - 300}px) scale(${1 + 0.06 * beatPulse(t)})`;
  }
  $("grid").style.transform = `translateY(${(t * 60) % 90}px)`;
  sctx.clearRect(0, 0, 1920, 1080);
  for (let i = 0; i < 7; i++) {
    const sp = 900 + R(i, 7) * 900, ph = R(i, 8) * 4000, x = ((t * sp + ph) % 4200) - 1200, y = R(i, 9) * 1080;
    const g = sctx.createLinearGradient(x, y, x + 520, y - 200);
    g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(0.5, `rgba(${problem > 0.5 ? "255,150,150" : "170,160,255"},0.16)`); g.addColorStop(1, "rgba(255,255,255,0)");
    sctx.strokeStyle = g; sctx.lineWidth = 2 + R(i, 10) * 3; sctx.beginPath(); sctx.moveTo(x, y); sctx.lineTo(x + 520, y - 200); sctx.stroke();
  }
  pctx.clearRect(0, 0, 1920, 1080);
  for (const p of PTS) {
    const x = (p.x * 1920 + Math.sin(t * 0.5 + p.p) * 40) % 1920, y = (((p.y * 1080 - t * p.v) % 1080) + 1080) % 1080;
    const a = 0.25 + 0.6 * (0.5 + 0.5 * Math.sin(t * 3 + p.p));
    pctx.fillStyle = problem > 0.5 ? `rgba(255,140,140,${a})` : p.h > 0.5 ? `rgba(170,160,255,${a})` : `rgba(130,200,255,${a})`;
    pctx.beginPath(); pctx.arc(x, y, p.s, 0, 6.283); pctx.fill();
  }
}

/* ---------- cursor ---------- */
const WAY = TL.cursor.path, CLICKS = TL.cursor.clicks;
function cursorPos(sec) {
  if (sec <= WAY[0][0]) return [WAY[0][1], WAY[0][2]];
  for (let i = 0; i < WAY.length - 1; i++) { const a = WAY[i], b = WAY[i + 1];
    if (sec >= a[0] && sec <= b[0]) { const mv = Math.min(b[3] || 0.85, b[0] - a[0]), st = b[0] - mv; if (sec <= st) return [a[1], a[2]];
      const e = eio((sec - st) / mv), dx = b[1] - a[1], dy = b[2] - a[2], arc = Math.sin(Math.PI * e) * 0.08; return [a[1] + dx * e - dy * arc, a[2] + dy * e + dx * arc]; } }
  const l = WAY[WAY.length - 1]; return [l[1], l[2]];
}

/* ---------- kinetic scenes ---------- */
function word(txt, lt, at, cls, size, y, extra = "", out = 0) {
  const e = eback(ramp(lt, at, 0.34), 2.6), a = ramp(lt, at, 0.12) * (1 - out);
  return `<div class="k ${cls}" style="top:${y}px;font-size:${size}px;opacity:${a};transform:scale(${lerp(1.9, 1, e) + out * 0.5});filter:blur(${(1 - e) * 6}px);${extra}">${txt}</div>`;
}
function kHook(lt, d) {
  const out = eio(ramp(lt, d - 0.3, 0.3));
  const shake = Math.exp(-Math.max(0, lt - 2 * P) / 0.12) * (lt > 2 * P ? 1 : 0);
  let h = `<div style="position:absolute;inset:0;transform:translate(${Math.sin(lt * 90) * 14 * shake}px,${Math.cos(lt * 70) * 10 * shake}px)">`;
  h += word("EVERY DAY,", lt, 0.05, "", 54, 190, "color:#ffb3b3;font-weight:800;letter-spacing:.3em", out);
  h += word("AR teams lose", lt, P, "blk", 112, 260, "letter-spacing:-.02em", out);
  h += word("HOURS", lt, 2 * P, "blk", 290, 360, "letter-spacing:-.03em;background:linear-gradient(90deg,#ff5a6e,#ffb347);-webkit-background-clip:text;color:transparent;line-height:1", out);
  h += word("on hold.", lt, 4 * P, "blk", 112, 660, "color:#fff", out);
  const tk = ramp(lt, 5 * P, 0.2) * (1 - out), secs = Math.floor(3 * 3600 + 47 * 60 + lt * 1700);
  const f = (n) => String(n).padStart(2, "0");
  h += `<div class="k" style="top:820px;opacity:${tk};transform:scale(${eback(ramp(lt, 5 * P, 0.3))})"><span class="chip" style="font-family:'Cascadia Mono',Consolas,monospace;font-size:44px;box-shadow:0 0 0 3px rgba(255,77,109,.9),0 0 50px rgba(255,77,109,.5)"><span style="color:#ff4d6d">●</span> ON HOLD ${f(Math.floor(secs / 3600))}:${f(Math.floor(secs / 60) % 60)}:${f(secs % 60)}</span></div>`;
  // ringing phone rings around
  for (let i = 0; i < 3; i++) { const r = ((lt * 1.3 + i / 3) % 1); h += `<div style="position:absolute;left:1640px;top:200px;width:${120 + r * 260}px;height:${120 + r * 260}px;transform:translate(-50%,-50%);border-radius:50%;border:3px solid rgba(255,90,110,${(1 - r) * 0.6 * (1 - out)})"></div>`; }
  h += `<div style="position:absolute;left:1640px;top:200px;transform:translate(-50%,-50%) rotate(${Math.sin(lt * 40) * 14}deg);font-size:90px;opacity:${1 - out}">📞</div>`;
  return h + "</div>";
}
function kStats(lt, d) {
  const out = eio(ramp(lt, d - 0.25, 0.25));
  let h = "";
  const stat = (x, at, num, unit, label) => {
    const e = eback(ramp(lt, at, 0.4)), a = ramp(lt, at, 0.12) * (1 - out), n = Math.round(num * eout(ramp(lt, at, 0.55)));
    return `<div class="stat" style="left:${x - 260}px;top:250px;opacity:${a};transform:scale(${lerp(1.6, 1, e)})">
      <div class="blk" style="font-size:210px;line-height:1;letter-spacing:-.04em;background:linear-gradient(180deg,#fff,#ffb3b3);-webkit-background-clip:text;color:transparent">${unit === "$" ? "$" + n : n}</div>
      <div style="font-size:52px;font-weight:900;color:#ff6b7d;margin-top:6px">${unit === "$" ? "DOLLARS" : unit}</div>
      <div style="font-size:30px;color:#d9dcea;margin-top:10px;font-weight:600">${label}</div></div>`;
  };
  h += stat(560, 0.05, 24, "MINUTES", "on hold, per claim call");
  h += stat(1360, 1.28, 12, "$", "in staff cost, per call");
  const e3 = eback(ramp(lt, 2.4, 0.35));
  h += `<div class="k blk" style="top:800px;font-size:86px;opacity:${ramp(lt, 2.4, 0.1) * (1 - out)};transform:scale(${lerp(1.8, 1, e3)}) skewX(-6deg);color:#fff;letter-spacing:.02em">EVERY. SINGLE. <span style="color:#ff4d6d">CALL.</span></div>`;
  return h;
}
function kMeet(lt, d) {
  const out = eio(ramp(lt, d - 0.35, 0.35));
  let h = "";
  const burst = ramp(lt, 0, 0.8);
  h += `<div style="position:absolute;left:960px;top:430px;width:10px;height:10px;opacity:${(1 - burst) * 0.95};transform:translate(-50%,-50%) scale(${1 + burst * 260});border-radius:50%;background:radial-gradient(circle,#fff,rgba(150,140,255,.85) 40%,transparent 70%)"></div>`;
  for (let i = 0; i < 4; i++) { const r = ramp(lt, i * 0.12, 1.0); h += `<div style="position:absolute;left:960px;top:430px;width:${150 + r * 1500}px;height:${150 + r * 1500}px;transform:translate(-50%,-50%);border-radius:50%;border:4px solid rgba(160,150,255,${(1 - r) * 0.8})"></div>`; }
  const lg = eback(ramp(lt, 0.02, 0.55), 2.8);
  h += `<div style="position:absolute;left:960px;top:390px;width:250px;height:264px;transform:translate(-50%,-50%) scale(${lg * (1 + out * 0.6)}) rotate(${(1 - lg) * -40}deg);opacity:${1 - out};filter:drop-shadow(0 20px 80px rgba(130,117,255,.9))">${LOGO}</div>`;
  const name = "Remi".split("").map((c, i) => { const e = eback(ramp(lt, 0.18 + i * 0.06, 0.4), 2.6); return `<span style="display:inline-block;opacity:${ramp(lt, 0.18 + i * 0.06, 0.1)};transform:translateY(${(1 - e) * 80}px) scale(${lerp(1.4, 1, e)})">${c}</span>`; }).join("");
  h += `<div class="k blk" style="top:560px;font-size:200px;letter-spacing:-.03em;opacity:${1 - out};transform:scale(${1 + out * 0.4})">${name}</div>`;
  h += `<div class="k" style="top:830px;font-size:42px;font-weight:700;opacity:${ramp(lt, 0.7, 0.25) * (1 - out)}">The AI voice agent for <span class="grad" style="font-weight:900">US medical billing</span></div>`;
  return h;
}
function kTech(lt, d) {
  const out = eio(ramp(lt, d - 0.25, 0.25));
  let h = "";
  const e0 = eback(ramp(lt, 0.0, 0.4));
  h += `<div class="k blk" style="top:70px;font-size:80px;opacity:${ramp(lt, 0, 0.12) * (1 - out)};transform:scale(${lerp(1.6, 1, e0)})">Built with <span class="grad">Google AI</span></div>`;
  const st = eback(ramp(lt, 0.05, 0.5));
  h += `<div style="position:absolute;left:960px;top:560px;width:200px;height:200px;transform:translate(-50%,-50%) scale(${st * (1 + 0.08 * beatPulse(lt + 99))}) rotate(${lt * 40}deg);opacity:${1 - out};filter:drop-shadow(0 0 60px rgba(157,140,255,.9))">${STAR}</div>`;
  const cards = [["Gemini Live", "real-time voice calls", 400, 330], ["Gemini Flash", "commands · whispers · notes", 1520, 330], ["Gemini TTS", "the whisper voice", 400, 640], ["Vertex AI", "models & agents", 1520, 640], ["Cloud Run", "deployed & live", 960, 860]];
  cards.forEach(([n, dsc, x, y], i) => {
    const at = 0.15 + i * P * 0.75, e = eback(ramp(lt, at, 0.4), 2.4), a = ramp(lt, at, 0.12) * (1 - out);
    h += `<div class="tech" style="left:${x - 165}px;top:${y - 95}px;opacity:${a};transform:scale(${lerp(0.3, 1, e)}) translateY(${(1 - e) * 40}px)"><div class="n grad">${n}</div><div class="d">${dsc}</div></div>`;
    // connector line to the star
    h += `<svg style="position:absolute;left:0;top:0;width:1920px;height:1080px;opacity:${a * 0.5}"><line x1="960" y1="560" x2="${lerp(960, x, eout(ramp(lt, at, 0.4)))}" y2="${lerp(560, y, eout(ramp(lt, at, 0.4)))}" stroke="#9d8cff" stroke-width="2" stroke-dasharray="6 8"/></svg>`;
  });
  return h;
}
function kOutro(lt, d) {
  let h = "";
  const fin = 1 - ramp(lt, d - 0.45, 0.45);
  const burst = ramp(lt, 0, 0.8);
  h += `<div style="position:absolute;left:960px;top:330px;width:10px;height:10px;opacity:${(1 - burst) * 0.9};transform:translate(-50%,-50%) scale(${1 + burst * 200});border-radius:50%;background:radial-gradient(circle,#fff,rgba(150,140,255,.85) 40%,transparent 70%)"></div>`;
  const lg = eback(ramp(lt, 0.02, 0.55), 2.6);
  h += `<div style="position:absolute;left:960px;top:300px;width:190px;height:200px;transform:translate(-50%,-50%) scale(${lg});opacity:${fin};filter:drop-shadow(0 20px 70px rgba(130,117,255,.8))">${LOGO}</div>`;
  h += word("Remi", lt, 0.15, "blk", 150, 410, `letter-spacing:-.03em;opacity:${fin}`);
  const t1 = eout(ramp(lt, 0.75, 0.35)), t2 = eout(ramp(lt, 1.45, 0.35));
  h += `<div class="k blk" style="top:610px;font-size:62px;opacity:${t1 * fin};transform:translateY(${(1 - t1) * 30}px)">AI does the waiting.</div>`;
  h += `<div class="k blk" style="top:690px;font-size:62px;opacity:${t2 * fin};transform:translateY(${(1 - t2) * 30}px)"><span class="grad">You make the decisions.</span></div>`;
  if (window.TL.impact) {
    const chips = window.TL.impact.map((c, i) => { const at = 1.9 + i * 0.16, e = eback(ramp(lt, at, 0.35)); return `<span class="chip" style="font-size:30px;padding:14px 28px;opacity:${ramp(lt, at, 0.1) * fin};display:inline-block;transform:scale(${lerp(0.4, 1, e)});box-shadow:0 0 0 2.5px rgba(57,214,160,.75),0 0 40px -6px rgba(57,214,160,.7)"><b style="color:#5ff0bd">${c[0]}</b> ${c[1]}</span>`; }).join("");
    h += `<div class="k" style="top:790px">${chips}</div>`;
  }
  const t3 = ramp(lt, 2.5, 0.3) * fin, ty = window.TL.impact ? 900 : 830;
  h += `<div class="k" style="top:${ty}px;font-size:28px;font-weight:700;letter-spacing:.28em;color:#b6bdd6;opacity:${t3}">TEAM SUPERNOVA · BUILD WITH GOOGLE GEMINI</div>`;
  h += `<div class="k" style="top:${ty + 52}px;font-size:26px;font-family:'Cascadia Mono',Consolas,monospace;color:#d6dbef;opacity:${t3}">github.com/Gowthambbx/remi-ai-voice-agent</div>`;
  return h;
}

/* ---------- footage scenes ---------- */
function clipAt(sc, lt) { let a = 0; for (const c of sc.clips) { if (lt < a + c.dur || c === sc.clips[sc.clips.length - 1]) return [c, lt - a, a]; a += c.dur; } }
const FOOT = SC.filter((s) => s.clips);
function winState(t) {
  const first = FOOT[0], last = FOOT[FOOT.length - 1];
  const a = first.start - 0.25, z = last.start + last.dur;
  let o = 1, s = 1, rx = 0, ry = 0, x = 0, y = 0, blur = 0;
  if (t < a) o = 0;
  else if (t < a + 0.6) { const e = eout((t - a) / 0.6); s = lerp(0.55, 1, e); rx = lerp(40, 0, e); y = lerp(200, 0, e); o = clamp((t - a) / 0.25); }
  if (t >= z - 0.05) { const e = eio((t - z + 0.05) / 0.35); s = lerp(1, 0.7, e); rx = lerp(0, -30, e); y = lerp(0, -120, e); o = 1 - e; }
  const sc = sceneAt(t);
  if (sc.clips && sc !== first) { const lt = t - sc.start; if (lt < 0.24) { const e = eout(lt / 0.24); x = (1 - e) * 420; blur = (1 - e) * 16; } }
  s *= 1 + 0.018 * beatPulse(t);
  rx += Math.sin(t * 0.9) * 1.2; ry += Math.cos(t * 0.7) * 1.8;
  return { o, s, rx, ry, x, y, blur };
}

/* ---------- main ---------- */
let curSrc = "";
window.renderAt = async (t) => {
  const sc = sceneAt(t), lt = t - sc.start;
  const MEET = SC.find((z) => z.id === "meet").start, OUT = SC.find((z) => z.id === "outro").start;
  const problem = t < MEET ? 1 : 0;
  drawBg(t, problem);
  $("white").style.opacity = Math.max(t >= MEET ? (1 - ramp(t, MEET, 0.3)) * 0.95 : 0, t >= OUT ? (1 - ramp(t, OUT, 0.25)) * 0.6 : 0);
  // footage
  const fsc = sc.clips ? sc : (t < FOOT[0].start ? FOOT[0] : FOOT[FOOT.length - 1]);
  const flt = sc.clips ? lt : (t < FOOT[0].start ? 0 : fsc.dur - 0.001);
  const [clip, clt, cstart] = clipAt(fsc, flt);
  const sec = clip.hold ? clip.src : clip.src + clt;
  const z = zoomAt(clip.zoom, clt);
  const w = winState(t);
  $("win").style.opacity = w.o;
  $("win").style.transform = `translate(${w.x}px,${w.y}px) rotateX(${w.rx}deg) rotateY(${w.ry}deg) scale(${w.s})`;
  $("win").style.filter = w.blur > 0.3 ? `blur(${w.blur}px)` : "none";
  $("glow").style.background = `conic-gradient(from ${t * 90}deg, ${fsc.warn ? "#ffb347, #ff5a6e, #ffd166, #ffb347" : "#8275FF, #4DA3FF, #23D5C4, #ff6fd8, #8275FF"})`;
  $("glow").style.boxShadow = `0 50px 160px -30px ${fsc.warn ? "rgba(255,170,70,.7)" : "rgba(110,100,255,.75)"}`;
  $("screen").style.transform = `scale(${z.k}) translate(${-z.x}px, ${-z.y}px)`;
  $("flash").style.opacity = cstart > 0 && sc.clips ? 0.5 * (1 - ramp(clt, 0, 0.14)) : sc.clips && lt < 0.2 ? 0.35 * (1 - lt / 0.2) : 0;
  // cursor + clicks
  const [cx, cy] = cursorPos(sec);
  let rip = "", press = 1;
  for (const c of CLICKS) { const dt = sec - c; if (dt >= 0 && dt < 0.6) { const r = 12 + 80 * eout(dt / 0.6); rip += `<div class="ripple" style="left:${cx - r}px;top:${cy - r}px;width:${2 * r}px;height:${2 * r}px;opacity:${1 - dt / 0.6}"></div>`; } if (dt >= 0 && dt < 0.18) press = 0.8; }
  $("ripples").innerHTML = rip;
  $("cursor").style.transform = `translate(${cx - 4}px, ${cy - 4}px) scale(${press * 1.2})`;
  $("cursor").style.opacity = clip.stamp ? 1 : 0;
  // spotlight
  let sp = "";
  if (clip.spot && sc.clips) { const a = Math.min(ramp(clt, 0.12, 0.25), clamp((clip.dur - clt) / 0.2)); const [x0, y0, x1, y1] = clip.spot, pad = 12 + 5 * Math.sin(t * 8);
    sp = `<div class="spot" style="left:${x0 - pad}px;top:${y0 - pad}px;width:${x1 - x0 + 2 * pad}px;height:${y1 - y0 + 2 * pad}px;opacity:${a}"></div>`; }
  $("spots").innerHTML = sp;
  // overlays
  const map = (x, y) => [WX + (x - z.x) * z.k, WY + (y - z.y) * z.k];
  let ov = "";
  if (sc.clips) {
    if (sc.live) ov += `<div class="badge" style="left:${WX + 26}px;top:${WY + 24}px;box-shadow:0 0 0 3px rgba(255,77,109,.9),0 0 40px rgba(255,77,109,.5);transform:scale(${eback(ramp(lt, 0.1, 0.3))})"><span style="width:16px;height:16px;border-radius:50%;background:#ff4d6d;opacity:${0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 9))}"></span>LIVE · real Gemini call</div>`;
    if (clip.pop) { const pl = clt - clip.pop.at; if (pl >= 0) { const e = eback(pl / 0.35, 2.4), [ax, ay] = map(...clip.pop.anchor);
      ov += `<div class="pop" style="--c:#39d6a0;transform:translate(${ax}px,${ay - 120}px) translate(-50%,-50%) scale(${lerp(0.3, 1, e)})"><span class="ic">✓</span>${clip.pop.text}</div>`; } }
    for (const [i, o] of (clip.toasts || []).entries()) { const pl = clt - o.at; if (pl >= 0) { const e = eback(pl / 0.35); ov += `<div class="toast" style="left:${WX + WW - 640 + (1 - e) * 400}px;top:${WY + 90 + i * 110}px;opacity:${clamp(pl / 0.1)}">${o.t}</div>`; } }
    for (const b of clip.bubble || []) { const pl = clt - b.at; if (pl >= 0 && pl < b.dur) { const e = eback(pl / 0.3), c = b.who === "Remi" ? "#9d94ff" : "#4DA3FF";
      ov += `<div class="bub" style="--c:${c};top:${WY + WH - 130}px;opacity:${Math.min(clamp(pl / 0.1), clamp((b.dur - pl) / 0.15))};transform:translateX(-50%) scale(${lerp(0.6, 1, e)})"><span class="who">${b.who}</span><span class="tx">${b.text}</span></div>`; } }
    if (clip.stamp) { const pl = clt - clip.stamp.at; if (pl >= 0) { const e = eback(pl / 0.3, 3); ov += `<div class="stamp" style="left:${WX + 120}px;top:${WY + WH - 250}px;transform:rotate(-7deg) scale(${lerp(2.4, 1, e)});opacity:${clamp(pl / 0.08)}">✓ ${clip.stamp.text}</div>`; } }
    if (clip.whisper) {
      const W = clip.whisper, pl = clt - W.at, e = eback(ramp(clt, W.at - 0.15, 0.4));
      if (pl > -0.15) {
        const words = W.text.split(" "), prog = clamp(pl / W.dur);
        const lit = words.map((wd, i) => { const on = prog * words.length > i; return `<span style="opacity:${on ? 1 : 0.28};color:${on ? "#fff" : "#c9c3e6"}">${wd}</span>`; }).join(" ");
        let bars = ""; for (let i = 0; i < 28; i++) { const amp = pl > 0 && pl < W.dur ? 0.25 + 0.75 * Math.abs(Math.sin(t * 13 + i * 1.7) * Math.sin(t * 5.3 + i)) : 0.12; bars += `<span style="display:inline-block;width:6px;margin:0 2px;height:${8 + amp * 46}px;border-radius:3px;background:linear-gradient(180deg,#ff8fd8,#9d8cff)"></span>`; }
        const langs = ["Hinglish", "Tanglish", "Kanglish"].map((l, i) => `<span style="padding:8px 18px;border-radius:999px;font-size:22px;font-weight:800;${i === 0 ? "background:#ff74d4;color:#1a0b1c" : "background:rgba(255,255,255,.08);color:#cfd3e6"}">${l}</span>`).join(" ");
        ov += `<div class="wcard" style="left:${WX + 90}px;top:${WY + WH - 330}px;width:${WW - 180}px;opacity:${clamp((pl + 0.15) / 0.2)};transform:translateY(${(1 - e) * 60}px) scale(${lerp(0.85, 1, e)})">
          <div style="display:flex;align-items:center;justify-content:space-between"><div style="display:flex;align-items:center;gap:14px"><span style="font-size:30px">🎧</span><span style="font-size:24px;font-weight:900;letter-spacing:.14em;color:#ff9fe0">REMI WHISPERS TO YOU · VOICE ON</span></div><div>${langs}</div></div>
          <div style="display:flex;align-items:center;gap:22px;margin-top:14px"><div style="flex:none;height:56px;display:flex;align-items:center">${bars}</div>
          <div style="font-size:36px;font-weight:800;line-height:1.25">${lit}</div></div>
          <div style="font-size:24px;color:#b8bdd6;font-style:italic;margin-top:10px">${W.en}</div></div>`;
      }
    }
    if (sc.sub) sc.sub.split(" · ").forEach((s, i) => { const at = 1.6 + i * P * 0.5, e = eback(ramp(lt, at, 0.3)); if (lt >= at && lt < sc.dur) ov += `<div class="badge" style="left:${WX + 300 + i * 320}px;top:${WY + WH - 110}px;box-shadow:0 0 0 3px #9d8cff,0 0 40px rgba(157,140,255,.6);font-size:34px;transform:scale(${lerp(0.3, 1, e)})">${s}</div>`; });
  }
  $("ov").innerHTML = ov;
  // headline
  let hd = "";
  if (sc.headline) {
    const words = sc.headline.split(" "), n = words.length;
    hd = words.map((wd, i) => { const at = 0.04 + i * 0.07, e = eback(ramp(lt, at, 0.3), 2.6), last = i >= n - (sc.hl || 1);
      return `<span class="w ${last ? (sc.warn ? "amber" : "grad") : ""}" style="opacity:${ramp(lt, at, 0.1)};transform:translateY(${(1 - e) * 50}px) scale(${lerp(1.5, 1, e)})">${wd}</span>`; }).join("");
  }
  $("head").innerHTML = hd;
  // kinetic
  let k = "";
  if (sc.id === "hook") k = kHook(lt, sc.dur);
  else if (sc.id === "stats") k = kStats(lt, sc.dur);
  else if (sc.id === "meet") k = kMeet(lt, sc.dur);
  else if (sc.id === "tech") k = kTech(lt, sc.dur);
  else if (sc.id === "outro") k = kOutro(lt, sc.dur);
  $("kin").innerHTML = k;
  $("bar").style.width = `${(t / TL.total) * 1920}px`;
  $("stage").style.opacity = t > TL.total - 0.35 ? clamp((TL.total - t) / 0.35) : 1;
  const want = frameFor(sec);
  if (want !== curSrc) { curSrc = want; const im = $("img"); im.src = want; try { await im.decode(); } catch (e) {} }
  return true;
};
window.ready = document.fonts.ready.then(() => true);
