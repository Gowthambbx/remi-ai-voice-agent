"""Re-shoot Call History and measure element centres (1920x1080 image coords) for numbered markers."""
import asyncio, json
from playwright.async_api import async_playwright

OUT = r"H:\remi\manual\shots"
SITE = "http://localhost:5173"


async def main():
    res = {}
    async with async_playwright() as pw:
        b = await pw.chromium.launch(channel="chrome", headless=True)
        ctx = await b.new_context(viewport={"width": 1536, "height": 864}, device_scale_factor=1.25)
        await ctx.add_init_script("localStorage.setItem('remi.mode','live');localStorage.setItem('remi.theme','dark');")
        p = await ctx.new_page()

        async def box(page_key, name, loc):
            try:
                bb = await loc.first.bounding_box(timeout=3000)
            except Exception:
                bb = None
            if bb:
                res.setdefault(page_key, {})[name] = [round((bb["x"] + bb["width"] / 2) * 1.25), round((bb["y"] + bb["height"] / 2) * 1.25),
                                                      round(bb["width"] * 1.25), round(bb["height"] * 1.25)]

        await p.goto(SITE + "/calls"); await p.wait_for_timeout(2500)
        await p.screenshot(path=f"{OUT}/history.png")

        await p.goto(SITE + "/live"); await p.wait_for_timeout(2500)
        L = "live"
        await box(L, "sidebar", p.locator("aside"))
        await box(L, "search", p.get_by_text("Search claims, calls, payers"))
        await box(L, "modeswitch", p.get_by_role("radiogroup", name="Call engine"))
        await box(L, "theme", p.get_by_role("button", name="Switch to light mode"))
        await box(L, "relay", p.get_by_text("Relay online"))
        await box(L, "sound", p.get_by_role("button", name="Sound off"))
        await box(L, "start", p.get_by_role("button", name="Start live call"))
        await box(L, "speak", p.get_by_role("button", name="Speak a command"))
        await box(L, "payer_ai", p.get_by_role("button", name="AI payer (Gemini rep)"))
        await box(L, "payer_person", p.get_by_role("button", name="Person in payer tab"))
        await box(L, "scenario", p.locator("select"))
        await box(L, "queue", p.get_by_text("CALL QUEUE", exact=False))
        await box(L, "orb", p.get_by_text("READY FOR A LIVE CALL", exact=False))
        await box(L, "claimpanel", p.get_by_text("CURRENT CLAIM", exact=False))
        await box(L, "mute", p.get_by_role("button", name="Mute"))
        await box(L, "interrupt", p.get_by_role("button", name="Interrupt Remi"))
        await box(L, "pause", p.get_by_role("button", name="Pause"))
        await box(L, "takeover", p.get_by_role("button", name="Take over call"))
        await box(L, "endcall", p.get_by_role("button", name="End call"))

        await p.goto(SITE + "/assist"); await p.wait_for_timeout(2500)
        A = "assist"
        for n, t in [("hinglish", "Hinglish"), ("tanglish", "Tanglish"), ("kanglish", "Kanglish")]:
            await box(A, n, p.get_by_role("button", name=t, exact=True))
        await box(A, "play", p.get_by_role("button", name="Play"))
        await box(A, "voice", p.get_by_text("Voice on"))
        await box(A, "english", p.get_by_role("button", name="English"))
        await box(A, "keyfact", p.get_by_text("KEY FACT", exact=False))
        await box(A, "facts", p.get_by_text("EXTRACTED KEY FACTS", exact=False))
        await box(A, "missing", p.get_by_text("MISSING INFORMATION", exact=False))
        await box(A, "convo", p.get_by_text("LIVE PAYER CONVERSATION", exact=False))
        await box(A, "takeover", p.get_by_role("button", name="Take over call"))

        await p.goto(SITE + "/settings"); await p.wait_for_timeout(2500)
        S = "settings"
        await box(S, "theme", p.get_by_text("Theme", exact=True))
        await box(S, "engine", p.get_by_text("Demo script or live Gemini", exact=True))
        await box(S, "whisper", p.get_by_text("Whisper language", exact=True))
        await box(S, "payerlang", p.get_by_text("Payer-facing language", exact=True))
        await box(S, "handoff", p.get_by_text("HANDOFF TRIGGERS", exact=False))

        await p.goto(SITE + "/claims"); await p.wait_for_timeout(2500)
        C = "claims"
        await box(C, "kpis", p.get_by_text("OPEN CLAIMS", exact=False))
        await box(C, "search", p.get_by_placeholder("Search claim", exact=False))
        await box(C, "row", p.get_by_text("CLM-4471"))
        await b.close()
    json.dump(res, open(f"{OUT}/boxes.json", "w"), indent=1)
    print(json.dumps(res, indent=0))


asyncio.run(main())
