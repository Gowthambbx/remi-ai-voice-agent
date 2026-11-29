F_CHIP = ImageFont.truetype(r"C:\Windows\Fonts\segoeuib.ttf", 21)
F_CH = ImageFont.truetype(r"C:\Windows\Fonts\segoeuib.ttf", 26)


def _cursor_sprite(scale):
    k = 4
    pad = 8
    pts = [(0, 0), (0, 24), (6, 18.5), (10.5, 28), (14.5, 26.2), (10.2, 17), (18, 17)]
    inner = [(1.8, 4.2), (1.8, 19.8), (6.6, 15.4), (11.2, 24.9), (13, 24.1), (8.4, 15.1), (14.6, 15.1)]
    sz = (int((22 + pad * 2) * scale * k), int((32 + pad * 2) * scale * k))
    im = Image.new("RGBA", sz, (0, 0, 0, 0))
    tf = lambda L, dx=0, dy=0: [((x + pad + dx) * scale * k, (y + pad + dy) * scale * k) for x, y in L]
    shadow = Image.new("RGBA", sz, (0, 0, 0, 0))
    ImageDraw.Draw(shadow).polygon(tf(pts, 1.4, 2.0), fill=(0, 0, 0, 130))
    im.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(2.5 * k * scale)))
    d = ImageDraw.Draw(im)
    d.polygon(tf(pts), fill=(18, 20, 28, 255))
    d.polygon(tf(inner), fill=(255, 255, 255, 255))
    return im.resize((sz[0] // k, sz[1] // k), Image.LANCZOS), pad * scale


CUR, CUR_PAD = _cursor_sprite(1.6)
CUR_PRESS, CUR_PAD_P = _cursor_sprite(1.6 * 0.84)
CUR_CFG = edl.get("cursor", {})
WAY = sorted(CUR_CFG.get("path", []))
CLICKS = CUR_CFG.get("clicks", [])


def cursor_pos(sec):
    """Rest at each waypoint; glide to the next one during its last `mv` seconds, on a slight arc."""
    if not WAY:
        return None
    if sec <= WAY[0][0]:
        return WAY[0][1], WAY[0][2]
    for a, b in zip(WAY, WAY[1:]):
        if a[0] <= sec <= b[0]:
            mv = min(b[3] if len(b) > 3 else 0.85, b[0] - a[0])
            st = b[0] - mv
            if sec <= st:
                return a[1], a[2]
            e = (sec - st) / mv
            e = e * e * (3 - 2 * e)
            dx, dy = b[1] - a[1], b[2] - a[2]
            arc = math.sin(math.pi * e) * 0.07
            return a[1] + dx * e - dy * arc, a[2] + dy * e + dx * arc
    return WAY[-1][1], WAY[-1][2]


def draw_cursor(im, sec):
    pos = cursor_pos(sec)
    if not pos:
        return im
    im = im.convert("RGBA")  # a copy: cached source frames stay clean
    x, y = pos
    pressed = False
    for c in CLICKS:
        dt = sec - c
        if 0 <= dt < 0.55:
            r = 8 + 40 * (1 - (1 - dt / 0.55) ** 2)
            al = int(220 * (1 - dt / 0.55))
            ring = Image.new("RGBA", (120, 120), (0, 0, 0, 0))
            rd = ImageDraw.Draw(ring)
            rd.ellipse((60 - r, 60 - r, 60 + r, 60 + r), outline=(160, 150, 255, al), width=4)
            rd.ellipse((60 - r * 0.45, 60 - r * 0.45, 60 + r * 0.45, 60 + r * 0.45), fill=(160, 150, 255, al // 3))
            im.alpha_composite(ring, (int(x - 60), int(y - 60)))
        if 0 <= dt < 0.16:
            pressed = True
    spr, pad = (CUR_PRESS, CUR_PAD_P) if pressed else (CUR, CUR_PAD)
    im.alpha_composite(spr, (int(x - pad), int(y - pad)))
    return im
