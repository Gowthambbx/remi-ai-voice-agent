/* Deterministic compositor: renderAt(t) draws the exact frame for time t (seconds). */
const TL = window.TL;
const $ = (id) => document.getElementById(id);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, e) => a + (b - a) * e;
const eio = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const eout = (x) => 1 - Math.pow(1 - clamp(x), 3);
const eback = (x) => { x = clamp(x); const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const ramp = (t, a, d) => clamp((t - a) / d);
const inout = (lt, dur, fi = 0.35, fo = 0.35) => clamp(Math.min(lt / fi, (dur - lt) / fo));

const WX = 160, WY = 34, WW = 1600, WH = 900;
const TONES = { accent: "#8f85ff", ok: "#39d6a0", warn: "#ffb547", info: "#4DA3FF", crit: "#ff4d6d" };
const ICONS = {
  check: "✓", mic: '<svg viewBox="0 0 24 24" fill="none" stroke="#0b0d18" stroke-width="2.6" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  spark: "✦", alert: "!", info: "i", dot: "●", shield: '<svg viewBox="0 0 24 24" fill="#0b0d18"><path d="M12 2l8 3v6c0 5-3.4 9.4-8 11-4.6-1.6-8-6-8-11V5z"/></svg>',
};
const LOGO = `<svg viewBox="0 0 471 498" width="100%" height="100%"><defs><linearGradient id="lg" x1="0" y1="498" x2="471" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#4DA3FF"/><stop offset="1" stop-color="#9a7bff"/></linearGradient></defs>
<path fill="url(#lg)" d="M286.609 186.26C319.071 81.9545 161.77 18.6261 79.0615 0L462.845 0.080125C467.928 16.6864 469.788 33.6416 469.788 47.3613C462.845 246.601 302.199 288.264 227.405 282.715C259.335 244.399 280.178 202.447 286.609 186.26Z"/>
<path fill="url(#lg)" d="M235.849 497.362C83.8495 342.162 197 216.159 272.576 172.557C244.956 164.714 184.584 181.159 157.85 190.362C0.249893 253.562 -9.81677 421.362 4.84989 497.362H235.849Z"/>
<path fill="url(#lg)" d="M470.849 295.361C338.849 429.761 231.849 331.361 194.849 265.361C189.249 296.561 201.183 338.361 207.849 355.361C271.849 496.961 409.849 506.361 470.849 493.361V295.361Z"/></svg>`;

const scenes = TL.scenes;
const foot = scenes.filter((s) => s.kind !== "kinetic");
const firstFoot = foot[0], outro = scenes.find((s) => s.id === "outro");
const frameTs = TL.frames.map((f) => f[0]);

function sceneAt(t) {
  for (const s of scenes) if (t >= s.start && t < s.start + s.dur) return s;
  return scenes[scenes.length - 1];
}
function footAt(t) {
  // the footage scene that is showing (during a stinger: the next footage scene, frozen at its start)
  let s = sceneAt(t);
  if (s.kind !== "kinetic") return [s, t - s.start];
  const nxt = foot.find((f) => f.start >= s.start);
  if (nxt && s.id !== "outro") return [nxt, 0];
  const prv = [...foot].reverse().find((f) => f.start < s.start);
  return [prv || firstFoot, prv ? prv.dur - 0.001 : 0];
}
function srcTime(s, lt) { return s.kind === "hold" ? s.at : s.src[0] + lt * s.speed; }
function frameFor(sec) {
  let lo = 0, hi = frameTs.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (frameTs[m] <= sec) lo = m; else hi = m - 1; }
  return TL.frames[lo][1];
}
function zoomAt(s, lt) {
  const ks = s.zoom || [[0, 0, 0, 1920]];
  let k = ks[ks.length - 1];
  if (lt <= ks[0][0]) k = ks[0];
  else for (let i = 0; i < ks.length - 1; i++) {
    const a = ks[i], b = ks[i + 1];
    if (lt >= a[0] && lt <= b[0]) { const e = eio((lt - a[0]) / Math.max(1e-6, b[0] - a[0])); k = [0, lerp(a[1], b[1], e), lerp(a[2], b[2], e), lerp(a[3], b[3], e)]; break; }
  }
  let [, x, y, w] = k; const h = (w * 9) / 16;
  x = clamp(x, 0, 1920 - w); y = clamp(y, 0, 1080 - h);
  return { x, y, w, k: WW / w };
}

/* ---------- background ---------- */
const ctx = $("parts").getContext("2d");
const P = Array.from({ length: 90 }, (_, i) => { const r = (n) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); }; return { x: r(1), y: r(2), v: 8 + r(3) * 26, s: 0.8 + r(4) * 2.2, p: r(5) * 6.28, h: r(6) }; });
function drawBg(t) {
  const bl = [["b1", "rgba(130,117,255,.42)", 0.11, 0.07, 300, 200, -200, -260], ["b2", "rgba(77,163,255,.32)", 0.08, 0.12, 1200, 500, 900, 300], ["b3", "rgba(255,90,210,.20)", 0.06, 0.09, 600, 900, 300, 500]];
  for (const [id, c, fx, fy, ax, ay, cx, cy] of bl) {
    const e = $(id);
    e.style.background = `radial-gradient(circle at 50% 50%, ${c}, transparent 62%)`;
    e.style.transform = `translate(${cx + Math.sin(t * fx * 6.28) * ax * 0.5 - 300}px, ${cy + Math.cos(t * fy * 6.28) * ay * 0.4 - 300}px)`;
  }
  $("grid").style.transform = `translateY(${(t * 18) % 80}px)`;
  ctx.clearRect(0, 0, 1920, 1080);
  for (const p of P) {
    const x = (p.x * 1920 + Math.sin(t * 0.3 + p.p) * 30) % 1920, y = (((p.y * 1080 - t * p.v) % 1080) + 1080) % 1080;
    const a = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2 + p.p));
    ctx.fillStyle = p.h > 0.5 ? `rgba(160,150,255,${a})` : `rgba(120,190,255,${a})`;
    ctx.beginPath(); ctx.arc(x, y, p.s, 0, 6.283); ctx.fill();
  }
}

/* ---------- window ---------- */
function winState(t) {
  const inA = firstFoot.start - 0.7, outA = outro.start;
  let s = 1, rx = 0, ry = 0, y = 0, o = 1;
  if (t < inA) o = 0;
  else if (t < inA + 1.0) { const e = eout((t - inA) / 1.0); s = lerp(0.62, 1, e); rx = lerp(32, 0, e); ry = lerp(-14, 0, e); y = lerp(160, 0, e); o = clamp((t - inA) / 0.4); }
  if (t >= outA) { const e = eio((t - outA) / 0.8); s = lerp(1, 0.78, e); rx = lerp(0, -24, e); y = lerp(0, -80, e); o = 1 - e; }
  // gentle float, like a camera breathing
  rx += Math.sin(t * 0.55) * 0.9; ry += Math.cos(t * 0.42) * 1.2; y += Math.sin(t * 0.8) * 4;
  return { s, rx, ry, y, o };
}

/* ---------- cursor ---------- */
const WAY = TL.cursor.path, CLICKS = TL.cursor.clicks;
function cursorPos(sec) {
  if (sec <= WAY[0][0]) return [WAY[0][1], WAY[0][2]];
  for (let i = 0; i < WAY.length - 1; i++) {
    const a = WAY[i], b = WAY[i + 1];
    if (sec >= a[0] && sec <= b[0]) {
      const mv = Math.min(b[3] || 0.85, b[0] - a[0]), st = b[0] - mv;
      if (sec <= st) return [a[1], a[2]];
      const e = eio((sec - st) / mv), dx = b[1] - a[1], dy = b[2] - a[2], arc = Math.sin(Math.PI * e) * 0.08;
      return [a[1] + dx * e - dy * arc, a[2] + dy * e + dx * arc];
    }
  }
  const l = WAY[WAY.length - 1]; return [l[1], l[2]];
}

/* ---------- kinetic scenes ---------- */
function kIntro(lt, d) {
  const out = eio(ramp(lt, d - 0.75, 0.75));
  const p1 = Math.max(0, 1 - ramp(lt, 3.15, 0.35));
  const w = (txt, at, cls, size, y, extra = "") => {
    const e = eback(ramp(lt, at, 0.5)), a = ramp(lt, at, 0.25) * p1;
    return `<div class="k ${cls}" style="top:${y}px;font-size:${size}px;opacity:${a};transform:translateY(${(1 - e) * 60}px) scale(${lerp(0.85, 1, e) + (1 - p1) * 0.3});${extra}">${txt}</div>`;
  };
  let h = "";
  h += w("Every day,", 0.15, "", 58, 250, "color:#aab2cc;font-weight:600");
  h += w("AR teams lose", 0.55, "black", 118, 330, "letter-spacing:-.02em");
  h += w("HOURS ON HOLD", 1.05, "black grad", 176, 470, "letter-spacing:-.03em");
  // ticking hold timer
  const tk = ramp(lt, 1.6, 0.3) * p1, secs = Math.floor(2400 + lt * 900);
  const hh = String(Math.floor(secs / 3600)).padStart(2, "0"), mm = String(Math.floor(secs / 60) % 60).padStart(2, "0"), ss = String(secs % 60).padStart(2, "0");
  h += `<div class="k" style="top:690px;opacity:${tk}"><span class="pill" style="font-family:'Cascadia Mono',Consolas,monospace;font-size:34px;box-shadow:0 0 0 2px rgba(255,77,109,.7),0 0 30px rgba(255,77,109,.35)"><span style="color:#ff4d6d">●</span> ON HOLD ${hh}:${mm}:${ss}</span></div>`;
  h += `<div class="k" style="top:800px;opacity:${tk * 0.9};font-size:30px;color:#aab2cc">…with US insurance payers</div>`;
  // logo reveal
  const L = 3.5, lg = eback(ramp(lt, L, 0.7)), la = ramp(lt, L, 0.2) * (1 - out);
  const burst = ramp(lt, L, 0.9);
  h += `<div style="position:absolute;left:960px;top:420px;width:10px;height:10px;opacity:${(1 - burst) * 0.9 * (lt > L ? 1 : 0)};transform:translate(-50%,-50%) scale(${1 + burst * 160});border-radius:50%;background:radial-gradient(circle,#fff,rgba(150,140,255,.8) 40%,transparent 70%)"></div>`;
  for (let i = 0; i < 3; i++) {
    const r = ramp(lt, L + i * 0.18, 1.1);
    if (lt > L + i * 0.18) h += `<div style="position:absolute;left:960px;top:420px;width:${200 + r * 900}px;height:${200 + r * 900}px;transform:translate(-50%,-50%);border-radius:50%;border:3px solid rgba(150,140,255,${(1 - r) * 0.7 * (1 - out)})"></div>`;
  }
  h += `<div style="position:absolute;left:960px;top:400px;width:210px;height:222px;opacity:${la};transform:translate(-50%,-50%) scale(${lg * (1 + out * 0.4)}) rotate(${(1 - lg) * -25}deg);filter:drop-shadow(0 20px 60px rgba(130,117,255,.7))">${LOGO}</div>`;
  const name = "Remi".split("").map((c, i) => { const e = eback(ramp(lt, L + 0.35 + i * 0.08, 0.5)); return `<span style="display:inline-block;opacity:${ramp(lt, L + 0.35 + i * 0.08, 0.2)};transform:translateY(${(1 - e) * 50}px)">${c}</span>`; }).join("");
  h += `<div class="k black" style="top:540px;font-size:150px;letter-spacing:-.03em;opacity:${1 - out};transform:scale(${1 + out * 0.3})">${name}</div>`;
  const tg = ramp(lt, L + 0.9, 0.4) * (1 - out);
  h += `<div class="k" style="top:735px;font-size:38px;font-weight:600;opacity:${tg};transform:translateY(${(1 - eout(ramp(lt, L + 0.9, 0.5))) * 24}px)">AI voice agent for <span class="grad" style="font-weight:800">US medical billing</span></div>`;
  const pills = ["Gemini Live", "Vertex AI", "Cloud Run"].map((p, i) => { const e = eback(ramp(lt, L + 1.3 + i * 0.12, 0.45)); return `<span class="pill" style="opacity:${ramp(lt, L + 1.3 + i * 0.12, 0.2)};transform:scale(${e})">${p}</span>`; }).join("");
  h += `<div class="k" style="top:820px;opacity:${1 - out}">${pills}</div>`;
  return h;
}

function kStinger(lt, d, s) {
  const inE = eout(ramp(lt, 0, 0.38)), outE = eio(ramp(lt, d - 0.42, 0.42));
  const x = (1 - inE) * 1920 - outE * 1920;
  const skew = (1 - inE) * -12 + outE * -12;
  const tE = eback(ramp(lt, 0.18, 0.55)), sE = eout(ramp(lt, 0.45, 0.45));
  let h = `<div style="position:absolute;inset:0;transform:translateX(${x}px) skewX(${skew}deg)"><div id="panel"></div><div id="panelgrid" style="transform:translateX(${-lt * 40}px)"></div>`;
  h += `<div style="position:absolute;left:0;top:0;width:100%;height:100%;opacity:.5;background:radial-gradient(800px 500px at ${30 + lt * 30}% 40%,rgba(255,255,255,.35),transparent 60%)"></div>`;
  h += `<div class="k bahn" style="top:300px;font-size:300px;line-height:1;letter-spacing:${lerp(0.4, 0.04, tE)}em;opacity:${ramp(lt, 0.18, 0.2)};transform:scale(${lerp(1.35, 1, tE)});color:#fff;text-shadow:0 20px 80px rgba(0,0,0,.35)">${s.title}</div>`;
  h += `<div class="k" style="top:640px;font-size:64px;font-weight:800;opacity:${sE};transform:translateY(${(1 - sE) * 40}px);color:#fff">${s.sub}</div>`;
  h += `<div style="position:absolute;left:${lerp(-400, 2200, ramp(lt, 0.1, 1.6))}px;top:0;width:180px;height:1080px;background:linear-gradient(90deg,transparent,rgba(255,255,255,.25),transparent);transform:skewX(-20deg)"></div></div>`;
  return h;
}

function kOutro(lt, d) {
  let h = "";
  const cardsOut = eio(ramp(lt, 3.7, 0.6));
  const cards = [
    ["3", "Indian languages", "Hinglish · Tanglish · Kanglish"],
    ["Live", "real-time voice", "Gemini Live on Vertex AI"],
    ["0", "money decisions automated", "a human approves every one"],
  ];
  cards.forEach((c, i) => {
    const at = 0.55 + i * 0.28, e = eback(ramp(lt, at, 0.6)), a = ramp(lt, at, 0.2) * (1 - cardsOut);
    const x = 960 + (i - 1) * 560 - 250, y = 330 - cardsOut * 80;
    h += `<div class="card" style="left:${x}px;top:${y}px;opacity:${a};transform:translateY(${(1 - e) * 120}px) scale(${lerp(0.8, 1, e)}) rotate(${(1 - e) * (i - 1) * 6}deg)">
      <div class="big black grad">${c[0]}</div><div class="t1">${c[1]}</div><div class="t2">${c[2]}</div></div>`;
  });
  const L = 4.1, lg = eback(ramp(lt, L, 0.7)), la = ramp(lt, L, 0.2);
  const fin = 1 - ramp(lt, d - 0.6, 0.6);
  const burst = ramp(lt, L, 0.9);
  if (lt > L) h += `<div style="position:absolute;left:960px;top:330px;width:10px;height:10px;opacity:${(1 - burst) * 0.8};transform:translate(-50%,-50%) scale(${1 + burst * 140});border-radius:50%;background:radial-gradient(circle,#fff,rgba(150,140,255,.8) 40%,transparent 70%)"></div>`;
  h += `<div style="position:absolute;left:960px;top:320px;width:170px;height:180px;opacity:${la * fin};transform:translate(-50%,-50%) scale(${lg});filter:drop-shadow(0 20px 60px rgba(130,117,255,.7))">${LOGO}</div>`;
  h += `<div class="k black" style="top:430px;font-size:120px;letter-spacing:-.03em;opacity:${ramp(lt, L + 0.3, 0.3) * fin}">Remi</div>`;
  const tg = eout(ramp(lt, L + 0.6, 0.5));
  h += `<div class="k" style="top:600px;font-size:54px;font-weight:800;opacity:${tg * fin};transform:translateY(${(1 - tg) * 30}px)"><span class="grad">AI does the waiting. People make the decisions.</span></div>`;
  h += `<div class="k" style="top:720px;font-size:30px;font-family:'Cascadia Mono',Consolas,monospace;color:#c8cde0;opacity:${ramp(lt, L + 1.0, 0.4) * fin}">remi-live-157787341715.us-east1.run.app</div>`;
  h += `<div class="k" style="top:800px;font-size:24px;letter-spacing:.32em;font-weight:700;color:#8e97b3;opacity:${ramp(lt, L + 1.2, 0.4) * fin}">TEAM SUPERNOVA · BUILD WITH GOOGLE GEMINI</div>`;
  return h;
}

/* ---------- captions ---------- */
const KW = new Set(["hours", "remi", "remi.", "gemini", "live,", "hinglish,", "tanglish,", "kanglish", "hinglish.", "money", "never", "specialist,", "one", "click", "ai", "note.", "decisions.", "waiting.", "itself,", "itself."]);
function chunks(text) {
  if (text.length < 62) return [text];
  const mid = text.length / 2; let best = -1, bd = 1e9;
  for (let i = 0; i < text.length; i++) if (/[,.]/.test(text[i]) && text[i + 1] === " " && Math.abs(i - mid) < bd) { bd = Math.abs(i - mid); best = i; }
  return best < 0 ? [text] : [text.slice(0, best + 1), text.slice(best + 2)];
}
function drawCaption(t) {
  let html = "", show = 0;
  for (const n of TL.narr) {
    if (t < n.at - 0.05 || t > n.at + n.dur + 0.35) continue;
    const parts = chunks(n.text), total = n.text.length;
    let off = 0;
    for (const p of parts) {
      const a0 = n.at + (n.dur * off) / total, a1 = n.at + (n.dur * (off + p.length + 1)) / total;
      off += p.length + 1;
      if (t >= a0 - 0.05 && (t < a1 || p === parts[parts.length - 1])) {
        let c = 0;
        html = p.split(" ").map((wd) => {
          const wt = a0 + ((a1 - a0) * c) / p.length; c += wd.length + 1;
          const e = eout(ramp(t, wt - 0.12, 0.22));
          const kw = KW.has(wd.toLowerCase().replace(/[^a-z.,]/g, "")) ? "kw" : "";
          return `<span class="${kw}" style="opacity:${0.18 + 0.82 * e};transform:translateY(${(1 - e) * 14}px)">${wd}</span>`;
        }).join("");
        show = Math.min(ramp(t, n.at - 0.05, 0.15), clamp((n.at + n.dur + 0.35 - t) / 0.25));
        break;
      }
    }
  }
  $("capn").innerHTML = html; $("cap").style.opacity = show;
  // real voices: speech bubble
  let b = "";
  for (const d of TL.dialog) {
    if (t >= d.at - 0.1 && t < d.at + d.dur + 0.3) {
      const e = eback(ramp(t, d.at - 0.1, 0.4)), a = Math.min(ramp(t, d.at - 0.1, 0.15), clamp((d.at + d.dur + 0.3 - t) / 0.25));
      const c = { Remi: "#9d94ff", "Aetna rep": "#4DA3FF", Specialist: "#ffb547", Whisper: "#ff7ad9" }[d.who] || "#9d94ff";
      b = `<div style="--c:${c};opacity:${a};transform:scale(${lerp(0.85, 1, e)});transform-origin:50% 100%;display:flex;flex-direction:column;align-items:center;gap:6px">
        <div class="row"><span class="who">${d.who}</span><span class="tx">${d.text}</span></div>${d.en ? `<div class="en">${d.en}</div>` : ""}</div>`;
    }
  }
  $("bub").innerHTML = b;
  if (b) $("cap").style.opacity = 0;
}

/* ---------- main ---------- */
let curSrc = "";
window.renderAt = async (t) => {
  drawBg(t);
  const sc = sceneAt(t);
  const [fs, flt] = footAt(t);
  const sec = srcTime(fs, flt);
  const z = zoomAt(fs, flt);
  // window
  const w = winState(t);
  const win = $("win");
  win.style.opacity = w.o;
  win.style.transform = `translateY(${w.y}px) rotateX(${w.rx}deg) rotateY(${w.ry}deg) scale(${w.s})`;
  $("glow").style.background = `conic-gradient(from ${t * 40}deg, #8275FF, #4DA3FF, #23D5C4, #ff6fd8, #8275FF)`;
  $("glow").style.boxShadow = `0 40px 140px -30px rgba(110,100,255,.65), 0 0 80px -20px rgba(77,163,255,.5)`;
  $("screen").style.transform = `scale(${z.k}) translate(${-z.x}px, ${-z.y}px)`;
  // flash on hard cuts
  let fl = 0;
  const i = foot.indexOf(fs);
  if (i > 0 && fs.kind === "rec" && foot[i - 1].kind === "rec") {
    const gap = fs.src[0] - foot[i - 1].src[1];
    if (gap > 1.5 && sc === fs) fl = 0.35 * (1 - ramp(flt, 0, 0.22));
  }
  $("flash").style.opacity = fl;
  // cursor
  const [cx, cy] = cursorPos(sec);
  let press = 1, rip = "";
  for (const c of CLICKS) {
    const dt = sec - c;
    if (dt >= 0 && dt < 0.6) {
      const r = 10 + 70 * eout(dt / 0.6), a = 1 - dt / 0.6;
      rip += `<div class="ripple" style="left:${cx - r}px;top:${cy - r}px;width:${2 * r}px;height:${2 * r}px;opacity:${a}"></div>`;
    }
    if (dt >= 0 && dt < 0.18) press = 0.82;
  }
  $("ripples").innerHTML = rip;
  $("cursor").style.transform = `translate(${cx - 4}px, ${cy - 4}px) scale(${press * 1.15})`;
  // spotlights (in screen coordinates, they zoom with the screen)
  let sp = "";
  for (const s of fs.spots || []) {
    if (flt >= s.a && flt <= s.b) {
      const a = Math.min(ramp(flt, s.a, 0.35), clamp((s.b - flt) / 0.35)), [x0, y0, x1, y1] = s.r, pad = 10 + 4 * Math.sin(t * 6);
      sp += `<div class="spot" style="left:${x0 - pad}px;top:${y0 - pad}px;width:${x1 - x0 + 2 * pad}px;height:${y1 - y0 + 2 * pad}px;opacity:${a}"></div>`;
    }
  }
  $("spots").innerHTML = sp;
  // ui overlays
  const onFoot = sc.kind !== "kinetic";
  const uiA = onFoot ? 1 : 0;
  const map = (x, y) => [WX + (x - z.x) * z.k, WY + (y - z.y) * z.k];
  let co = "";
  for (const c of onFoot ? sc.callouts || [] : []) {
    const lt = t - sc.start - c.at;
    if (lt < 0 || lt > c.dur) continue;
    const e = eback(ramp(lt, 0, 0.45)), a = clamp(Math.min(lt / 0.15, (c.dur - lt) / 0.3)), col = TONES[c.tone || "accent"];
    let px, py;
    if (c.anchor) {
      const [ax, ay] = map(c.anchor[0], c.anchor[1]);
      px = ax + (c.dx || 0); py = ay + (c.dy || 0);
      const dx = ax - px, dy = ay - py, len = Math.hypot(dx, dy), ang = (Math.atan2(dy, dx) * 180) / Math.PI;
      co += `<div class="line" style="--c:${col};width:${len * eout(ramp(lt, 0.1, 0.35))}px;transform:translate(${px}px,${py}px) rotate(${ang}deg);opacity:${a}"></div>`;
      co += `<div class="adot" style="--c:${col};transform:translate(${ax - 9}px,${ay - 9}px) scale(${eback(ramp(lt, 0.25, 0.4)) * (1 + 0.15 * Math.sin(t * 8))});opacity:${a}"></div>`;
    } else [px, py] = c.stage;
    co += `<div class="callout" style="--c:${col};opacity:${a};transform:translate(${px}px,${py}px) translate(-50%,-50%) scale(${lerp(0.5, 1, e)})"><span class="ic">${ICONS[c.icon] || "✓"}</span>${c.text}</div>`;
  }
  $("callouts").innerHTML = co;
  let ts = "";
  if (onFoot) (sc.toasts || []).forEach((o, j) => {
    const lt = t - sc.start - o.at;
    if (lt < 0) return;
    const e = eback(ramp(lt, 0, 0.5)), a = ramp(lt, 0, 0.15) * clamp((sc.dur - (t - sc.start)) / 0.3);
    ts += `<div class="toast" style="left:${WX + WW - 650 + (1 - e) * 300}px;top:${WY + 140 + j * 96}px;opacity:${a}"><span class="ck">✓</span><div><div class="nm">${o.name}()</div><div class="tx">${o.text}</div></div></div>`;
  });
  $("toasts").innerHTML = ts;
  const badge = (id, on, html) => { const e = $(id); e.style.opacity = on ? uiA : 0; if (html !== undefined) e.innerHTML = html; };
  const lp = onFoot ? clamp((t - sc.start) / 0.3) : 0;
  badge("live", sc.live && onFoot);
  $("live").querySelector(".rd").style.opacity = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 7));
  $("live").style.transform = `scale(${lerp(0.7, 1, eback(lp))})`;
  badge("chip", sc.chip && onFoot, sc.chip ? `<span style="color:#9d94ff">●</span>${sc.chip}` : "");
  $("chip").style.transform = `scale(${lerp(0.7, 1, eback(lp))})`;
  badge("ff", sc.ff && onFoot, sc.ff ? `<span style="color:#4DA3FF;font-weight:900">⏩ ${sc.speed}×</span>${sc.ff}` : "");
  $("ff").style.transform = `translateX(-50%) scale(${lerp(0.7, 1, eback(lp))})`;
  drawCaption(t);
  $("prog").style.width = `${(t / TL.total) * 1920}px`;
  // kinetic layer
  let k = "";
  if (sc.id === "intro") k = kIntro(t - sc.start, sc.dur);
  else if (sc.id === "outro") k = kOutro(t - sc.start, sc.dur);
  else if (sc.kind === "kinetic") k = kStinger(t - sc.start, sc.dur, sc);
  $("kin").innerHTML = k;
  if (sc.kind === "kinetic" && sc.id !== "intro" && sc.id !== "outro") { $("cap").style.opacity = 0; $("bub").innerHTML = ""; }
  // final fade to black
  $("stage").style.opacity = t > TL.total - 0.6 ? clamp((TL.total - t) / 0.6) : 1;
  // footage frame
  const want = frameFor(sec);
  if (want !== curSrc) {
    curSrc = want;
    const img = $("img");
    img.src = want;
    try { await img.decode(); } catch (e) {}
  }
  return true;
};
window.ready = document.fonts.ready.then(() => true);
