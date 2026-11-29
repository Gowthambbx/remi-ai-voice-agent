"""Render the HTML compositor frame by frame.
  python drive.py stills 2,5,9.5          → raw/v3_<t>.jpg
  python drive.py video out.mp4 [workers] → silent H.264 video (then mix2.py adds audio)"""
import asyncio, json, os, subprocess, sys

import imageio_ffmpeg
from playwright.async_api import async_playwright

FPS = 30
FF = imageio_ffmpeg.get_ffmpeg_exe()
COMP = os.environ.get("COMP", "compose")
URL = "file:///" + os.path.abspath(f"{COMP}/index.html").replace("\\", "/")
TOTAL = json.load(open(os.environ.get("TLJSON") or (f"{COMP}/timeline.json" if COMP != "compose" else "timeline.json")))["total"]
STILL = os.environ.get("STILL", "v3")


async def page_for(pw):
    b = await pw.chromium.launch(channel="chrome", headless=True, args=["--allow-file-access-from-files", "--force-color-profile=srgb"])
    p = await b.new_page(viewport={"width": 1920, "height": 1080})
    await p.goto(URL)
    await p.evaluate("window.ready")
    return b, p


async def stills(ts):
    async with async_playwright() as pw:
        b, p = await page_for(pw)
        for t in ts:
            await p.evaluate(f"renderAt({t})")
            await p.screenshot(path=f"raw/{STILL}_{t:05.1f}.jpg", type="jpeg", quality=90)
            print("still", t)
        await b.close()


async def worker(pw, k, a, b, tmp):
    br, p = await page_for(pw)
    ff = subprocess.Popen([FF, "-y", "-v", "error", "-f", "image2pipe", "-framerate", str(FPS), "-c:v", "mjpeg", "-i", "-",
                           "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-pix_fmt", "yuv420p", tmp], stdin=subprocess.PIPE)
    for i in range(a, b):
        await p.evaluate(f"renderAt({i / FPS})")
        ff.stdin.write(await p.screenshot(type="jpeg", quality=94))
        if (i - a) % 150 == 0:
            print(f"worker {k}: {i - a}/{b - a}", flush=True)
    ff.stdin.close()
    ff.wait()
    await br.close()


async def video(out, n):
    total = int(TOTAL * FPS)
    cuts = [round(total * j / n) for j in range(n + 1)]
    parts = [f"raw/part{j}.mp4" for j in range(n)]
    async with async_playwright() as pw:
        await asyncio.gather(*[worker(pw, j, cuts[j], cuts[j + 1], parts[j]) for j in range(n)])
    with open("raw/parts.txt", "w") as f:
        f.writelines(f"file '{os.path.basename(x)}'\n" for x in parts)
    subprocess.run([FF, "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", "raw/parts.txt", "-c", "copy", out], check=True)
    print("wrote", out)


if __name__ == "__main__":
    if sys.argv[1] == "stills":
        asyncio.run(stills([float(x) for x in sys.argv[2].split(",")]))
    else:
        asyncio.run(video(sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 4))
