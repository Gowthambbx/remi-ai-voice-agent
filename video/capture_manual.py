"""Screenshots + page text for the user manual (local app, live mode, dark theme, 1920x1080)."""
import asyncio, json, os, bisect
from PIL import Image
from playwright.async_api import async_playwright

OUT = r"H:\remi\manual\shots"
os.makedirs(OUT, exist_ok=True)
SITE = "http://localhost:5173"
texts = {}


async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(channel="chrome", headless=True)
        ctx = await b.new_context(viewport={"width": 1536, "height": 864}, device_scale_factor=1.25)
        await ctx.add_init_script("if(!sessionStorage.getItem('x')){localStorage.setItem('remi.mode','live');localStorage.setItem('remi.theme','dark');sessionStorage.setItem('x','1')}")
        p = await ctx.new_page()

        async def shot(name, path=None, wait=2500, full=False):
            if path:
                await p.goto(SITE + path)
            await p.wait_for_timeout(wait)
            await p.screenshot(path=f"{OUT}/{name}.png", full_page=full)
            texts[name] = await p.evaluate("document.querySelector('main')?.innerText || document.body.innerText")
            print("shot", name)

        await shot("overview", "/")
        await shot("live", "/live")
        await shot("assist", "/assist")
        await shot("claims", "/claims")
        try:
            await p.get_by_text("CLM-4471").first.click()
            await shot("claim_drawer", wait=1500)
            await p.keyboard.press("Escape")
        except Exception as e:
            print("drawer", e)
        await shot("history", "/history")
        await shot("intelligence", "/intelligence")
        await shot("knowledge", "/knowledge")
        await shot("settings", "/settings")
        await shot("settings_full", "/settings", full=True)
        # demo mode live page
        await p.evaluate("localStorage.setItem('remi.mode','demo')")
        await shot("live_demo", "/live", wait=4000)
        await p.evaluate("localStorage.setItem('remi.mode','live')")
        # light theme
        await p.evaluate("localStorage.setItem('remi.theme','light')")
        await shot("overview_light", "/")
        await p.evaluate("localStorage.setItem('remi.theme','dark')")
        await shot("payer", "/payer")
        # hosted login page (no passcode entered)
        await p.goto("https://remi-live-157787341715.us-east1.run.app/")
        await shot("login", wait=2500)
        await b.close()

    # live-call moments from the recorded real call (1536x864 frames → 1920x1080)
    L = json.load(open(r"H:\remi\video\raw\run1\log.json"))
    T0 = L["marks"]["overview"]
    fr = sorted((float(a), b_) for a, b_ in L["frames"])
    ts = [f[0] for f in fr]
    for name, t in [("rec_command", 15.0), ("rec_understood", 50.5), ("rec_calling", 72.0), ("rec_handoff_orb", 122.6),
                    ("rec_assist", 134.6), ("rec_approved", 136.4), ("rec_reference", 150.0), ("rec_ended", 162.0), ("rec_note", 176.5)]:
        path = os.path.join(r"H:\remi\video", fr[max(0, bisect.bisect_right(ts, T0 + t) - 1)][1])
        Image.open(path).convert("RGB").resize((1920, 1080), Image.LANCZOS).save(f"{OUT}/{name}.png")
        print("frame", name)
    json.dump(texts, open(f"{OUT}/texts.json", "w", encoding="utf-8"), indent=1, ensure_ascii=False)


asyncio.run(main())
