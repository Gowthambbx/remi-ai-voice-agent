<div align="center">

<img src="web/public/remi-logo.svg" width="84" alt="Remi logo" />

# Remi

**A Gemini Live voice agent that calls US insurance payers for India-based medical billing (AR) teams.**
*AI does the waiting. People make the decisions.*

[Live demo](https://remi-157787341715.us-central1.run.app) · [Demo video](media/Remi_Demo.mp4) · [User manual (PDF)](docs/Remi_User_Manual.pdf) · [Test scenarios](docs/SCENARIOS.md)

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

## Highlights

- **Real-time voice** with **Gemini Live** (`gemini-3.8-live`) on Vertex AI: barge-in, natural turn-taking, about 1.5 s response time.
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
