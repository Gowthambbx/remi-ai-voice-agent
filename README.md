<div align="center">

<img src="docs/logo.png" width="84" alt="Remi logo" />

# Remi

**A Gemini Live voice agent that calls US insurance payers for India-based medical billing (AR) teams.**
*AI does the waiting. People make the decisions.*

[Live demo](https://remi-live-157787341715.us-east1.run.app) · [Demo video](media/Remi_Demo.mp4) · [User manual (PDF)](docs/Remi_User_Manual.pdf) · [Test scenarios](docs/SCENARIOS.md)

**Live demo passcode: `supernova-8170`** · open in Chrome, allow the microphone, and click **Live** in the top bar

*One live call at a time: if someone else is already on a call you can watch it live, and start your own when it ends (about 2 minutes).*

Team SUPERNOVA · Build with Google Gemini

</div>

![Remi on a live call with the AI payer](docs/screenshots/hero_live_call.jpg)

---

## The problem

AR specialists in India spend hours every day on hold with US insurance companies, chasing denied and underpaid claims. The calls are repetitive (verify the provider, give the claim number, prove timely filing, ask for a reference number), but some moments need real judgement: **accepting a write-off, a partial payment or a recoupment is a money decision**.

## What Remi does

| | **Mode A · Autonomous** | **Mode B · Human assist** |
|---|---|---|
| Who talks to the payer | Remi, end to end | Remi until a decision is needed, then the specialist decides or takes over |
| Typical calls | Status checks, missing info, claims in review, duplicates, payer system down | Approve reprocessing, retro-auth write-off risk, underpayment offers, recoupments, second-level appeals, a rep who wants a person |
| What the specialist sees | The finished claim and an AI call note | An approval request, a spoken **whisper** in Hinglish, Tanglish or Kanglish, and the live conversation |

**Money decisions are never automated.** When a rep asks Remi to approve, accept or settle anything that changes money, Remi says *"one moment, let me bring in my billing specialist"* and hands the decision to a person. This guardrail is enforced in the tool layer, not just the prompt.

<table>
<tr>
<td width="50%"><img src="docs/screenshots/hero_whisper.jpg" alt="Hinglish whisper calling the specialist in" /></td>
<td width="50%"><img src="docs/screenshots/hero_claim_note.jpg" alt="Claim updated with an AI call note" /></td>
</tr>
<tr>
<td align="center"><sub>Remi whispers to the specialist in Hinglish, with an English translation</sub></td>
<td align="center"><sub>After the call: claim updated, decision logged, AI call note</sub></td>
</tr>
</table>

## Impact

Estimates for one claim-status call. The method and sources are below each table, so every number can be checked.

| | Manual call today | With Remi |
|---|---|---|
| Specialist time per call | **~24 min** on the phone, mostly on hold | **0 min** when Remi finishes alone; **under 1 min** when a decision is needed (14 s from handoff to approval in the recorded demo call) |
| Specialist time saved | | **~22–24 min per call** |
| Calls one specialist can cover per 8-hour day | **~20** (480 ÷ 24) | **~200+**: the specialist only reviews notes and makes decisions (about 2 min per call on average); Remi does the talking and the waiting |
| Notes typed by hand | Every call | None: Remi writes the status, reference, follow-up task and call note |

<sub>24 minutes per manual claim-status call is from the 2023 CAQH Index (as summarised by UHIN). "200+" assumes about half of calls need a 1-minute decision and every call gets a 1-minute review; it is a planning estimate, not a measured result.</sub>

### Cost per call

Gemini Live is billed on audio streamed in and out. At the Live API audio list prices we used in our cost model ($0.005 per minute in, $0.018 per minute out):

| Per 24-minute payer call | Per call | Per call-minute |
|---|---|---|
| Remi streams the whole call, hold included (24 min in, 3 min speaking) | **$0.17** | **$0.007** |
| Remi pauses streaming during hold music (about 6 min of talk in, 3 min out) | **$0.08** | **$0.004** |
| Whisper, voice command and call note (Gemini Flash + TTS) | < $0.01 | – |
| Phone line to the US (telephony at about $0.014/min) | $0.34 | $0.014 |

So the AI itself costs **under 1 cent per call-minute** ($0.004–0.007). Including a US phone line, the total is about **$0.018–0.021 per minute**, within the **$0.011–0.023 per minute** the Indian market expects. For comparison, 24 minutes of an AR specialist's time at about $340 a month costs roughly $0.74–0.80. These are list-price estimates; check current Vertex AI pricing for `gemini-3.8-live` before using them for a business case.

### Response time

Remi answers about **1.5 s** after the rep stops talking (median 1.57 s, 90% of turns under 2.3 s in the latest full test run). That figure is measured from the rep's last sound to Remi's first sound, and it includes a **deliberate 0.8 s end-of-turn wait** (`SILENCE_MS` in `server/call_session.py`). Without that wait, Remi talked over reps who paused mid-sentence while reading a number. Gemini's own response after the wait is about 0.5–0.9 s. On a phone call to a payer, where reps pause, look things up and put callers on hold, this feels natural.

To get closer to 1 second, we would shorten that wait to about 0.5 s with smarter end-of-turn detection, and split the single system prompt into smaller per-stage prompts (verification, status, decision, wrap-up). Smaller prompts also lower the cost per turn.

## Highlights

- **Real-time voice** with **Gemini Live** (`gemini-3.8-live`) on Vertex AI: barge-in, natural turn-taking, about 1.5 s per turn (see [Response time](#response-time)).
- **Voice commands in Indian languages.** The specialist says *"Remi, Aetna ka timely filing denied claim hai, CLM 4471. Unko call karke status check karo"*. Gemini Flash understands it, finds the claim and Remi dials.
- **An AI payer to call.** A second Gemini Live agent plays the insurance rep from a persona and a fixed set of facts, so every scenario is a real, unscripted conversation. A person can also play the rep from a browser tab.
- **Agentic tools with guardrails.** Only six declared tools can touch data: `get_claim`, `lookup_playbook`, `dial_payer`, `write_claim_status`, `create_task`, `request_transfer`. Money statuses are rejected unless a specialist approved them.
- **Warm handoff.** Hinglish / Tanglish / Kanglish whispers (text and voice) that update after every rep turn. The specialist can approve, reject, or take over with their own microphone and hand back to Remi.
- **Grounded call notes.** After each call Gemini writes a structured note (what the payer said, what Remi provided, decision, reference, next step, follow-up), saved on the claim with *Written by Remi* / *Approved by specialist* tags.
- **13 test scenarios**, from simple status checks to complex negotiations. See [docs/SCENARIOS.md](docs/SCENARIOS.md).
- **Premium operations console**: live call orb, transcript, tool log, claims, call history, analytics, playbooks, dark and light themes, and a scripted Demo mode that needs no microphone.

## Architecture

```mermaid
flowchart LR
  subgraph Browser["Browser (React + Vite)"]
    C[Specialist console<br/>Live Ops · Human Assist · Claims]
    P[Payer tab<br/>optional human rep]
  end
  subgraph Relay["Relay (FastAPI on Cloud Run)"]
    WS1[/ws/specialist/]
    WS2[/ws/payer/]
    S[CallSession<br/>tools · guardrails · store]
    API[REST /api/*]
  end
  subgraph Vertex["Google Cloud · Vertex AI"]
    L1[Gemini Live<br/>Remi]
    L2[Gemini Live<br/>AI payer rep]
    F[Gemini Flash<br/>commands · whispers · notes]
    T[Gemini TTS<br/>whisper voice]
  end
  C <-- PCM audio + events --> WS1
  P <-- PCM audio --> WS2
  WS1 & WS2 --- S
  C -- REST --> API --- S
  S <-- bidirectional audio + tool calls --> L1
  S <-- bidirectional audio --> L2
  S --> F
  S --> T
```

- **Audio path.** The browser captures the mic at the device rate and downsamples to 16 kHz PCM16 in an AudioWorklet. The relay bridges audio between the specialist, Remi (Gemini Live, 24 kHz out) and the payer (AI agent or browser tab). Frames carry a one-byte source tag (1 = Remi, 2 = payer, 3 = specialist) and each voice plays on its own timeline in the browser.
- **Call control.** `CallSession` owns the state machine (Remi, handoff, human, ended): the greeting gate (Remi waits for the rep to greet), barge-in flushes, the handoff and takeover flow, auto hang-up after goodbye once the claim is written, and an idle watchdog.
- **Whispers and notes.** Gemini Flash produces the multilingual whisper JSON after every rep turn; Gemini TTS speaks it (words only, cached). After the call, Flash writes the call note.
- **Hosting.** One container: the Vite build is served by FastAPI, behind an optional passcode gate (`REMI_PASSCODE`, cookie-based, WebSockets included).

## Repository layout

```
server/            FastAPI relay: Gemini Live sessions, AI payer, tools, guardrails, store
  main.py          REST + WebSocket endpoints, voice commands, TTS
  call_session.py  Call state machine, audio bridge, handoff/takeover, call notes
  payer_agent.py   The AI insurance rep (second Gemini Live session)
  payer_sim.py     Scenario registry (+ scripted fallback payer)
  scenarios.py     10 extra scenarios with synthetic claims and rep facts
  tools.py         The six declared tools and the money guardrail
  prompts.py       Remi system prompt, whisper and call-note prompts
  tts.py           Whisper voice (Gemini TTS)
  hosting.py       Passcode gate + serving the built web app
  store.py         In-memory claims, playbooks, notes, audit (synthetic seed data)
  tests/           Automated scenario suite (AI payer vs Remi) and results
web/               React 19 + TypeScript + Tailwind v4 console
  src/pages        Overview, Live Operations, Human Assist, Claims, Call History,
                   Intelligence, Knowledge Base, Settings, Payer line
  src/lib          Live call client, audio capture/playback, demo simulator, whisper voice
docs/              User manual (DOCX + PDF), scenarios, screenshots
media/             Demo video (1:59)
video/             How the demo video was made: recorder, HTML motion-graphics compositor,
                   Chirp 3 HD narration, Lyria music, audio mix
manual/            Generator for the Word user manual (docx-js)
Dockerfile         Single container for Cloud Run (web build + relay)
```

## Run it locally

**Prerequisites:** Python 3.11+, Node 20+, a Google Cloud project with the **Vertex AI API** enabled, and Application Default Credentials:

```bash
gcloud auth application-default login
gcloud config set project <your-project-id>
```

> The code uses the project `supernova-516007` (in `server/call_session.py`, `server/payer_sim.py`, `server/tts.py` and `server/tests/sim_payer.py`). Replace it with your own project ID.

**1. Relay (port 8000)**

```bash
cd server
python -m venv .venv && .venv/Scripts/activate      # Windows; on macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --port 8000
```

**2. Web app (port 5173)**

```bash
cd web
npm install
npm run dev
```

Open http://localhost:5173, click **Live** in the top bar, then go to **Live Operations** and either **Speak a command** or pick a scenario and click **Start live call**. On Windows, `start-remi.ps1` starts both servers.

### Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `REMI_LIVE_MODEL` | `gemini-3.8-live` | Gemini Live model for Remi and the AI payer |
| `REMI_PASSCODE` | *(empty)* | When set, the whole app (including WebSockets) requires this passcode |
| `REMI_STATIC` | `./static` | Folder with the built web app, served by FastAPI |

## Deploy to Cloud Run

```bash
gcloud run deploy remi --source . --region us-central1 \
  --allow-unauthenticated --max-instances 1 --min-instances 0 \
  --timeout 3600 --memory 1Gi --cpu 1 --session-affinity \
  --set-env-vars REMI_PASSCODE=<choose-a-passcode>
```

The Cloud Run service account needs **Vertex AI User**. The store is in memory, so keep `--max-instances 1` (a Firestore-backed store is sketched in `server/store_firestore.py`).

## Testing

`server/tests/run_suite.py` runs scenarios end to end: it starts a locked test call against the AI payer, plays the specialist (approving, rejecting or taking over with a synthetic voice) and scores the result against the expected outcome. Results are written to `server/tests/results/`.

```bash
cd server
python tests/run_suite.py                     # all scenarios
python tests/run_suite.py underpaid recoupment # just these
```

### Latest results

Every run is a real Gemini Live conversation with the AI payer, so wording varies between runs. A scenario passes only if Remi routes it correctly (hands off or finishes alone), records the expected status **and** the exact reference number, with no errors.

| Run | Passed | Correct routing | Routine calls finished alone | Reply latency (median, range) |
|---|---|---|---|---|
| Final full run, all 13 scenarios ([summary](server/tests/results/summary.md)) | **11 / 13** | **13 / 13** | **6 / 6** | 1.57 s median, 90% of 78 turns under 2.3 s (one 23 s outlier: the recoupment stall described below) |
| Re-check of the two failures after fixing them ([summary](server/tests/results/recheck-after-fixes/summary.md)) | **2 / 2** | 2 / 2 | – | 1.51 s (1.4–1.6 s) |

What the two failures in the full run were, and what we changed:

- **Underpayment:** Remi handled the negotiation correctly but heard the reference as ADJ-77144 instead of ADJ-77104 (one digit, over a voice line). Remi already reads every reference back digit by digit so a human rep can correct it; the re-check recorded ADJ77104.
- **Recoupment:** the outcome and reference were right, but Remi asked for the specialist several times while waiting and said goodbye before writing the claim, so the call did not hang up by itself. Handoffs now fire once, and the hang-up also triggers after the claim is written.

Earlier runs also surfaced, and we fixed: Remi claiming to be a person when a rep asked if it was automated (Remi now always says it is an AI assistant and offers a person); relaying both options of a two-option offer; handing off before the rep had stated the options; and treating a case number as something other than a reference.

## The demo video

[`media/Remi_Demo.mp4`](media/Remi_Demo.mp4) is built from a **real recorded Gemini Live call**, not a mock-up:

1. `video/record.py` drives the app in headless Chrome, speaks the Hinglish command through a fake microphone and records 1080p frames, the call audio and every relay event on one clock.
2. `video/compose/` is an HTML motion-graphics compositor (`renderAt(t)` draws any frame deterministically): kinetic titles, camera moves, spotlights, callouts, captions.
3. `video/drive.py` renders the frames in parallel in Chrome; `video/mix2.py` mixes the **Chirp 3 HD** narration, the real call audio, the whisper voice and a **Lyria** music bed.

## Safety and data

- All patients, claims, member IDs and amounts are **synthetic**. No real PHI is used.
- Remi can only act through six declared tools, and money statuses require a recorded human decision.
- Every call keeps its transcript, tool calls and decisions (with who made them) for audit.
- A production version would run on HIPAA-eligible Google Cloud services with a BAA.

## Built with

Gemini Live · Gemini Flash · Gemini TTS · Cloud Text-to-Speech (Chirp 3 HD) · Lyria · Vertex AI · Cloud Run · Cloud Build · FastAPI · React · TypeScript · Tailwind CSS · Vite

---

<sub>Team SUPERNOVA · Build with Google Gemini · 2026</sub>
