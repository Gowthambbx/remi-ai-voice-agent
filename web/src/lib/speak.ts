/* Remi speaks a whisper to the specialist (only in their own browser, never to the payer).
   Server voice = Gemini TTS via /api/speak; if that fails, the browser's own voice (Indian English if installed).

   Browsers block sound a page starts by itself until the person has clicked on it. We keep ONE audio element and
   "unlock" it on the first click/key press anywhere, so later whispers can play automatically. */

let token = 0;
const el = typeof Audio !== "undefined" ? new Audio() : (null as unknown as HTMLAudioElement);
let unlocked = false;
// 0.1 s of silence, used to unlock the element inside a user gesture
const SILENCE = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQQAAACAgICA";

function unlock() {
  if (unlocked || !el) return;
  el.src = SILENCE;
  el.play()
    .then(() => {
      unlocked = true;
      el.pause();
    })
    .catch(() => {});
  if ("speechSynthesis" in window) speechSynthesis.speak(new SpeechSynthesisUtterance("")); // primes the browser voice too
}
if (typeof window !== "undefined") {
  window.addEventListener("pointerdown", unlock, { capture: true });
  window.addEventListener("keydown", unlock, { capture: true });
}

export const audioUnlocked = () => unlocked;

export function stopWhisper() {
  token++;
  el?.pause();
  if ("speechSynthesis" in window) speechSynthesis.cancel();
}

function browserVoice(text: string, onStart: () => void, onEnd: () => void) {
  if (!("speechSynthesis" in window)) return onEnd();
  const u = new SpeechSynthesisUtterance(text);
  const voices = speechSynthesis.getVoices();
  u.voice = voices.find((v) => v.lang === "en-IN") ?? voices.find((v) => v.lang.startsWith("hi")) ?? voices.find((v) => v.lang.startsWith("en")) ?? null;
  u.rate = 1.05;
  u.onstart = onStart;
  u.onend = onEnd;
  u.onerror = onEnd;
  speechSynthesis.speak(u);
}

export interface SpeakHooks {
  onPreparing?: () => void;
  onStart?: () => void;
  onEnd?: () => void;
  /** Sound was blocked by the browser: call `retry` from a click to play it. */
  onBlocked?: (retry: () => void) => void;
}

/** Speak `text` in the given whisper language. Newer calls cancel older ones. */
export async function speakWhisper(text: string, lang: string, hooks: SpeakHooks = {}) {
  stopWhisper();
  const my = ++token;
  const start = () => my === token && hooks.onStart?.();
  const end = () => my === token && hooks.onEnd?.();
  hooks.onPreparing?.();
  let url: string | null = null;
  try {
    const r = await fetch("/api/speak", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, lang }) });
    if (!r.ok) throw new Error(String(r.status));
    url = URL.createObjectURL(await r.blob());
  } catch {
    if (my === token) browserVoice(text, start, end);
    return;
  }
  if (my !== token) return URL.revokeObjectURL(url);
  const play = () => {
    el.onplay = start;
    el.onended = end;
    el.onerror = end;
    el.src = url!;
    return el.play();
  };
  try {
    await play();
  } catch {
    // autoplay blocked: hand the caller a retry it can run from a click
    end();
    hooks.onBlocked?.(() => {
      unlock();
      play().catch(() => browserVoice(text, start, end));
    });
  }
}
