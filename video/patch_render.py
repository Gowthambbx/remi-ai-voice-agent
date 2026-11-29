"""One-off upgrade of render.py: cursor + clicks, zoom-through transitions, chapter labels, stereo mix with music/clicks/whooshes."""
import shutil

p = "render.py"
shutil.copy(p, "render_v1.py")
s = open(p, encoding="utf-8").read()


def rep(a, b):
    global s
    assert a in s, a[:70]
    s = s.replace(a, b, 1)


rep('''F_CHIP = ImageFont.truetype(r"C:\\Windows\\Fonts\\segoeuib.ttf", 21)''', open("patch_parts/cursor.py", encoding="utf-8").read())
rep('''    f = src_frame(sec).crop(tuple(int(v) for v in zoom_rect(seg, lt))).resize((FW, FH), Image.LANCZOS)''',
    '''    f = draw_cursor(src_frame(sec), sec).convert("RGB").crop(tuple(int(v) for v in zoom_rect(seg, lt))).resize((FW, FH), Image.LANCZOS)''')
rep('''def frame_at(t):
    for i, s in enumerate(segs):
        if s["start"] <= t < s["start"] + s["dur"] or i == len(segs) - 1:
            lt = t - s["start"]
            im = render_seg(s, lt)
            xf = s.get("xfade", 0.45)''', open("patch_parts/frames.py", encoding="utf-8").read())
rep('''                im = Image.blend(Image.new("RGBA", (W, H), (0, 0, 0, 255)), im, ease((s["dur"] - lt) / 0.8))
            return im''', '''                im = Image.blend(Image.new("RGBA", (W, H), (0, 0, 0, 255)), im, ease((s["dur"] - lt) / 0.8))
            return draw_chapter(im, t)''')
rep('''mix = voice * 1.0 + call * duck * 0.9 + sfx
peak = np.max(np.abs(mix)) or 1
mix = mix / max(1.0, peak / 0.97)
with wave.open("build_audio.wav", "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype("<i2").tobytes())''', open("patch_parts/audio.py", encoding="utf-8").read())
open(p, "w", encoding="utf-8").write(s)
print("patched")
