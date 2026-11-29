# Remi · AI Voice Operations (UI prototype)

Team SUPERNOVA · Build with Google Gemini · PS 03

UI-only prototype. **All data is synthetic** and the call is a **scripted simulation** on a simulated payer line, not a real phone call.

## Run

```powershell
H:\remi\start-remi.ps1
```

This starts the relay (backend, port 8000) in its own window and the website (port 5173). For the scripted demo only, `cd H:\remi\web; npm run dev` is enough.

## Live Gemini mode (Level 1)

1. On **Live Operations**, switch **Demo script → Live Gemini**.
2. Payer: **AI payer (simulated)** (default). A scripted insurance rep with a synthetic Gemini TTS voice answers by itself. Pick a scenario:
   - *Timely-filing denial → reprocessing needs approval* (handoff, you approve or reject)
   - *Missing information → resolved without a person* (fully autonomous)
   - *Claim stuck in review → status and reference captured* (fully autonomous)
3. Click **Start live call**. Sound turns on; you hear Remi (real Gemini Live voice) and the AI rep.
4. On a money decision the screen turns amber: **Approve** or **Reject** on Human Assist.
5. Remi relays the decision, captures the reference, writes the claim and creates the follow-up.

Optional: **Person in payer tab** lets a human play the rep at `/payer` (use headphones; the tab has a mic test).

Test a scenario from the command line: `cd H:\remi\server\tests; ..\..\.venv\Scripts\python.exe run_scenario.py timely-filing approve`

Automated test without a human: `cd H:\remi\server\tests; ..\..\.venv\Scripts\python.exe sim_payer.py` (a text-to-speech robot plays the rep). Add `--ui` to start the call from the website instead.

Backend code: `H:\remi\server` (`main.py` API + WebSockets, `call_session.py` relay, `tools.py` six tools + guardrail, `store.py` synthetic data, `prompts.py`).

## Screens

| Route | Screen |
|---|---|
| `/` | Overview / command center |
| `/live` | Live Operations (Mode A): visualizer, transcript, intelligence panel, controls |
| `/assist` | Human Assist (Mode B): Hinglish/Tanglish whisper, approval, warm transfer |
| `/claims` | Claims table + detail panel with Remi / specialist provenance |
| `/calls` | Call history + full call report |
| `/intelligence` | Analytics (demo data) |
| `/knowledge` | Payer playbooks + grounding test |
| `/settings` | Language, handoff triggers, guardrails |

Demo tip: on `/assist`, click **Jump to decision moment**, then **Approve**. CLM-4471 updates on `/claims`.

## Where the backend plugs in later

- `src/lib/callSim.tsx`: the scripted call engine. Replace it with the Gemini Live relay (WebSocket); the screens only read its state.
- `src/data/mock.ts`: synthetic claims, calls and playbooks. Replace it with the mock billing API.
- `src/components/voice-visualizer/RemiVisualizer.tsx`: accepts a real audio level (`levelRef`).
