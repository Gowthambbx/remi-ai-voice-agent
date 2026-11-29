"""Record one real Remi run: 1080p screencast frames + the call audio + every relay event, on one clock.
usage: python record.py raw/run1        (needs the relay on :8000 and the website on :5173)"""
import asyncio, base64, json, os, sys, time, wave

import websockets
from playwright.async_api import async_playwright

OUT = sys.argv[1] if len(sys.argv) > 1 else "raw/run1"
SITE = "http://localhost:5173"
os.makedirs(f"{OUT}/frames", exist_ok=True)
os.makedirs(f"{OUT}/speak", exist_ok=True)

events: list[tuple[float, dict]] = []
audio: list[tuple[float, int, bytes]] = []
marks: dict[str, float] = {}
state = {"control": None, "claim": False, "note": False}


def mark(name: str) -> None:
    marks[name] = time.time()
    print(f"{marks[name]:.2f} {name}", flush=True)


async def tap(stop: asyncio.Event) -> None:
    """A second console socket that hears exactly what the specialist hears."""
    async with websockets.connect("ws://localhost:8000/ws/specialist?client=recorder", max_size=None) as s:
        while not stop.is_set():
            try:
                m = await asyncio.wait_for(s.recv(), 0.5)
            except asyncio.TimeoutError:
                continue
            ts = time.time()
            if isinstance(m, bytes):
                audio.append((ts, m[0], m[1:]))
                continue
            e = json.loads(m)
            events.append((ts, e))
            if e.get("type") == "state":
                state["control"] = e.get("control")
            elif e.get("type") == "claim":
                state["claim"] = True
            elif e.get("type") == "note":
                state["note"] = True
            elif e.get("type") == "line":
                ln = e["line"]
                if ln.get("final", True):
                    pass


async def wait_for(cond, timeout: float, step: float = 0.25) -> bool:
    t = time.time()
    while time.time() - t < timeout:
        if cond():
            return True
        await asyncio.sleep(step)
    return False


def save() -> None:
    json.dump({"marks": marks, "frames": FRAMES, "events": events}, open(f"{OUT}/log.json", "w"), indent=0, default=str)
    with open(f"{OUT}/audio.bin", "wb") as f:
        for ts, kind, pcm in audio:
            f.write(json.dumps({"ts": ts, "kind": kind, "n": len(pcm)}).encode() + b"\n")
            f.write(pcm)


FRAMES: list = []


async def main() -> None:
    stop = asyncio.Event()
    tap_task = asyncio.create_task(tap(stop))

    async def autosave():
        while not stop.is_set():
            await asyncio.sleep(5)
            save()

    asyncio.create_task(autosave())
    await asyncio.sleep(1)

    async with async_playwright() as pw:
        browser = await pw.chromium.launch(
            channel="chrome",  # the bundled build won't spawn on this PC; a fresh temp profile is used, not yours
            headless=True,
            args=[
                "--use-fake-ui-for-media-stream",
                "--use-fake-device-for-media-stream",
                f"--use-file-for-fake-audio-capture={os.path.abspath('raw/command_pad.wav')}%noloop",
                "--autoplay-policy=no-user-gesture-required",
            ],
        )
        ctx = await browser.new_context(viewport={"width": 1536, "height": 864}, device_scale_factor=1.25, permissions=["microphone"])
        await ctx.add_init_script("localStorage.setItem('remi.mode','live'); localStorage.setItem('remi.theme','dark');")
        page = await ctx.new_page()

        async def on_resp(r):
            if "/api/speak" in r.url and r.status == 200:
                try:
                    b = await r.body()
                    ts = time.time()
                    open(f"{OUT}/speak/{ts:.3f}.wav", "wb").write(b)
                    print(f"{ts:.2f} whisper audio {len(b)} bytes", flush=True)
                except Exception as e:
                    print("speak body failed", e)

        page.on("response", lambda r: asyncio.ensure_future(on_resp(r)))

        await page.goto(SITE + "/")
        await page.wait_for_timeout(2500)

        cdp = await ctx.new_cdp_session(page)
        frames = FRAMES

        def on_frame(p):
            ts = p["metadata"].get("timestamp", time.time())
            path = f"{OUT}/frames/{len(frames):05d}.jpg"
            open(path, "wb").write(base64.b64decode(p["data"]))
            frames.append((ts, path))
            asyncio.ensure_future(cdp.send("Page.screencastFrameAck", {"sessionId": p["sessionId"]}))

        cdp.on("Page.screencastFrame", on_frame)
        await cdp.send("Page.startScreencast", {"format": "jpeg", "quality": 92, "maxWidth": 1920, "maxHeight": 1080, "everyNthFrame": 1})
        await page.mouse.move(960, 540)

        nav = lambda href: page.click(f'aside a[href="{href}"], nav a[href="{href}"]', timeout=8000)

        # 1 · overview
        mark("overview")
        await page.wait_for_timeout(4000)
        await page.mouse.wheel(0, 500)
        await page.wait_for_timeout(2500)
        await page.mouse.wheel(0, -500)
        await page.wait_for_timeout(1500)

        # 2 · live operations + spoken command
        mark("live")
        await nav("/live")
        await page.wait_for_timeout(3000)
        mark("command")
        await page.get_by_role("button", name="Speak a command").click()
        await page.wait_for_timeout(8200)
        await page.get_by_role("button", name="Stop").click()
        await page.get_by_role("button", name="Call Aetna now").wait_for(timeout=40000)
        mark("understood")
        await page.wait_for_timeout(3500)
        await page.get_by_role("button", name="Call Aetna now").click()
        mark("call_start")

        # 3 · Remi runs the call until the rep asks for a money decision
        ok = await wait_for(lambda: state["control"] == "handoff" or (state["control"] == "human"), 240)
        mark("handoff" if ok else "handoff_timeout")
        await page.wait_for_timeout(2500)

        # 4 · human assist: whisper card + voice, then approve
        await nav("/assist")
        mark("assist")
        await page.wait_for_timeout(11000)
        await page.get_by_role("button", name="Approve").first.click()
        mark("approved")
        await page.wait_for_timeout(2500)

        # 5 · back to the call: Remi finishes, writes the claim, hangs up
        await nav("/live")
        mark("resume")
        await wait_for(lambda: state["control"] == "ended", 120)
        mark("ended")
        await page.wait_for_timeout(3000)

        # 6 · claim with the AI call note
        await wait_for(lambda: state["note"], 40)
        await nav("/claims")
        mark("claims")
        save()
        await page.wait_for_timeout(1500)
        try:
            await page.get_by_text("CLM-4471").first.click()
        except Exception as e:
            print("claim row click failed", e)
        await page.wait_for_timeout(4000)
        await page.mouse.wheel(0, 700)
        await page.wait_for_timeout(4000)
        try:
            await page.get_by_role("button", name="Close").first.click(timeout=3000)
        except Exception:
            await page.keyboard.press("Escape")
        await page.wait_for_timeout(800)

        # 7 · intelligence
        await nav("/intelligence")
        mark("intelligence")
        await page.wait_for_timeout(6000)
        save()
        mark("end")

        await cdp.send("Page.stopScreencast")
        await page.wait_for_timeout(500)
        await browser.close()

    stop.set()
    await tap_task
    json.dump({"marks": marks, "frames": frames, "events": events}, open(f"{OUT}/log.json", "w"), indent=0, default=str)
    # raw call audio, kept as arrival-stamped frames; mixing happens in compose
    with open(f"{OUT}/audio.bin", "wb") as f:
        for ts, kind, pcm in audio:
            f.write(json.dumps({"ts": ts, "kind": kind, "n": len(pcm)}).encode() + b"\n")
            f.write(pcm)
    print("frames", len(frames), "audio frames", len(audio), "events", len(events))


asyncio.run(main())
