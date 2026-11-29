import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(channel="chrome",headless=True)
        ctx=await b.new_context(viewport={"width":1536,"height":864})
        await ctx.add_init_script("localStorage.setItem('remi.mode','live');localStorage.setItem('remi.theme','dark');")
        p=await ctx.new_page(); out={}
        await p.goto("http://localhost:5173/live"); await p.wait_for_timeout(2500)
        async def box(name, loc):
            bb=await loc.bounding_box()
            if bb: out[name]=[round((bb["x"]+bb["width"]/2)*1.25),round((bb["y"]+bb["height"]/2)*1.25)]
        for h in ["/","/live","/assist","/claims","/intelligence"]:
            await box("nav"+h, p.locator(f'aside a[href="{h}"]').first)
        await box("speak", p.get_by_role("button",name="Speak a command"))
        await box("start_live", p.get_by_role("button",name="Start live call"))
        await p.click('aside a[href="/claims"]'); await p.wait_for_timeout(1500)
        await box("row4471", p.get_by_text("CLM-4471").first)
        print(json.dumps(out))
        await b.close()
asyncio.run(main())
