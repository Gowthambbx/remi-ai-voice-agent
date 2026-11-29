"""Numbered markers + highlight boxes on manual screenshots → shots/annot_<name>.png (1600 px wide)."""
import json
from PIL import Image, ImageDraw, ImageFont

D = r"H:\remi\manual\shots"
B = json.load(open(f"{D}/boxes.json"))
F = ImageFont.truetype(r"C:\Windows\Fonts\segoeuib.ttf", 30)
ACC = (124, 108, 255)


def m(page, key, pad=6):
    x, y, w, h = B[page][key]
    return [x, y, w + pad * 2, h + pad * 2]


SPEC = {
    "overview": [
        (1, *m("live", "sidebar", 0)), (2, *m("live", "search")), (3, *m("live", "modeswitch")), (4, *m("live", "theme")),
    ],
    "live": [
        (1, *m("live", "speak")), (2, *m("live", "payer_ai")[:2], 330, 42), (3, *m("live", "scenario")), (4, *m("live", "start")),
        (5, *m("live", "sound")), (6, *m("live", "relay")), (7, 1057, 640, 640, 300), (8, 895, 991, 420, 54), (9, 1304, 1044, 330, 54),
    ],
    "rec_command": [(1, 470, 173, 330, 52)],
    "rec_understood": [(1, 800, 220, 1000, 40), (2, 680, 296, 700, 38), (3, 600, 366, 560, 34), (4, *m("live", "start")[:0], 1792, 341, 200, 46)],
    "rec_calling": [(1, 800, 597, 330, 100), (2, 1056, 800, 520, 300), (3, 1690, 790, 390, 470), (4, 1304, 1044, 330, 54)],
    "rec_handoff_orb": [(1, 1056, 800, 520, 300), (2, 157, 313, 240, 44)],
    "rec_assist": [(1, 1118, 355, 1580, 150), (2, 1475, 354, 130, 46), (3, 1615, 354, 160, 46), (4, 1790, 354, 150, 46),
                   (5, 757, 593, 790, 78), (6, 785, 525, 240, 40), (7, 1656, 248, 270, 44), (8, 1560, 700, 640, 520)],
    "rec_note": [(1, 1329, 249, 140, 40), (2, 1612, 247, 300, 46), (3, 1360, 342, 300, 50), (4, 1560, 700, 680, 500)],
    "settings": [(1, 1040, 352, 1650, 74), (2, 1040, 510, 1650, 74), (3, 1040, 668, 1650, 74)],
    "payer": [(1, 1054, 108, 150, 36), (2, 790, 525, 190, 44), (3, 1408, 580, 490, 400), (4, 1408, 840, 490, 100)],
    "login": [(1, 960, 540, 410, 66), (2, 960, 610, 410, 62)],
    "claims": [(1, 1095, 305, 1580, 130), (2, *m("claims", "search")), (3, 1095, 546, 1580, 44)],
}


def draw(name, marks):
    im = Image.open(f"{D}/{name}.png").convert("RGBA")
    ov = Image.new("RGBA", im.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    for n, cx, cy, w, h in marks:
        x0, y0, x1, y1 = cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2
        d.rounded_rectangle((x0, y0, x1, y1), 12, outline=(*ACC, 255), width=4)
        d.rounded_rectangle((x0 - 3, y0 - 3, x1 + 3, y1 + 3), 14, outline=(255, 255, 255, 90), width=2)
        r = 24
        mx, my = max(r + 4, min(im.width - r - 4, x0)), max(r + 4, min(im.height - r - 4, y0))
        d.ellipse((mx - r - 3, my - r - 3, mx + r + 3, my + r + 3), fill=(255, 255, 255, 255))
        d.ellipse((mx - r, my - r, mx + r, my + r), fill=(*ACC, 255))
        t = str(n)
        tw = d.textlength(t, font=F)
        d.text((mx - tw / 2, my - 21), t, font=F, fill=(255, 255, 255, 255))
    im.alpha_composite(ov)
    im.convert("RGB").resize((1600, 900), Image.LANCZOS).save(f"{D}/annot_{name}.png", optimize=True)
    print("annotated", name)


for k, v in SPEC.items():
    draw(k, v)
