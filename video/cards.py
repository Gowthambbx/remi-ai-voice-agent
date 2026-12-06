"""Render the stage background and title cards (1920x1080 PNG) from HTML."""
import asyncio, os
from playwright.async_api import async_playwright

LOGO = open(r"H:\remi\web\public\remi-logo.svg", encoding="utf-8").read()
LOGO = LOGO.replace('fill="white"', 'fill="url(#g)"').replace(
    ">", '><defs><linearGradient id="g" x1="0" y1="498" x2="471" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#4DA3FF"/><stop offset="1" stop-color="#8275FF"/></linearGradient></defs>', 1)

BASE = """<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;width:1920px;height:1080px;overflow:hidden;font-family:'Segoe UI Variable Display','Segoe UI',system-ui,sans-serif;color:#EEF1FA}
body{background:radial-gradient(1100px 700px at 12% 0%,rgba(130,117,255,.20),transparent 60%),radial-gradient(900px 600px at 100% 100%,rgba(77,163,255,.14),transparent 60%),#070A12;}
.grid{position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.025) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.025) 1px,transparent 1px);background-size:64px 64px;mask-image:radial-gradient(900px 600px at 50% 45%,#000,transparent)}
.c{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.logo svg{width:150px;height:auto;filter:drop-shadow(0 18px 50px rgba(130,117,255,.45))}
h1{font-size:132px;font-weight:700;letter-spacing:-.03em;margin:34px 0 0;line-height:1}
.k{font-size:22px;letter-spacing:.34em;font-weight:600;color:#9AA3BD;margin-top:22px}
p{font-size:42px;font-weight:500;color:#C9CFE0;margin:46px 0 0;line-height:1.3;max-width:1300px}
.g{background:linear-gradient(90deg,#4DA3FF,#8275FF);-webkit-background-clip:text;color:transparent}
.pills{display:flex;gap:14px;margin-top:54px}
.pill{font-size:24px;font-weight:600;padding:12px 24px;border-radius:999px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.04);color:#C9CFE0}
.url{font-size:26px;color:#9AA3BD;margin-top:40px;font-family:'Cascadia Mono',Consolas,monospace}
</style></head><body><div class="grid"></div>%s</body></html>"""

CARDS = {
    "bg": "",
    "intro": f"""<div class="c"><div class="logo">{LOGO}</div><h1>Remi</h1><div class="k">AI VOICE AGENT FOR MEDICAL BILLING</div>
      <p>Calls US insurance payers for your AR team.<br><span class="g">AI does the waiting. People make the decisions.</span></p></div>""",
    "outro": f"""<div class="c"><div class="logo">{LOGO}</div><h1 style="font-size:96px">Remi</h1>
      <p style="margin-top:34px"><span class="g">AI does the waiting. People make the decisions.</span></p>
      <div class="pills"><div class="pill">Gemini Live</div><div class="pill">Vertex AI</div><div class="pill">Cloud Run</div><div class="pill">Hinglish · Tanglish · Kanglish</div></div>
      <div class="url">remi-live-157787341715.us-east1.run.app</div>
      <div class="k" style="margin-top:30px">TEAM SUPERNOVA · BUILD WITH GOOGLE GEMINI</div></div>""",
}


async def main():
    os.makedirs("assets", exist_ok=True)
    async with async_playwright() as pw:
        b = await pw.chromium.launch(channel="chrome", headless=True)
        pg = await b.new_page(viewport={"width": 1920, "height": 1080})
        for name, body in CARDS.items():
            await pg.set_content(BASE.replace("%s", body))
            await pg.wait_for_timeout(300)
            await pg.screenshot(path=f"assets/{name}.png")
            print("assets/" + name + ".png")
        await b.close()


asyncio.run(main())
