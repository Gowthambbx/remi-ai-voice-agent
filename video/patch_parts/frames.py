def _scaled(im, sc, alpha):
    w_, h_ = int(W * sc), int(H * sc)
    z = im.resize((w_, h_), Image.BILINEAR)
    if sc >= 1:
        z = z.crop(((w_ - W) // 2, (h_ - H) // 2, (w_ - W) // 2 + W, (h_ - H) // 2 + H))
    else:
        base = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        base.paste(z, ((W - w_) // 2, (H - h_) // 2))
        z = base
    if alpha < 1:
        z.putalpha(z.getchannel("A").point(lambda v: int(v * alpha)))
    return z


CHAPTERS = edl.get("chapters", [])


def draw_chapter(im, t):
    for c in CHAPTERS:
        lt = t - c["at"]
        if 0 <= lt < 3.4:
            a = max(0.0, min(1.0, lt / 0.4, (3.4 - lt) / 0.45))
            slide = (1 - ease(min(1, lt / 0.5))) * -70
            layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
            d = ImageDraw.Draw(layer)
            num, txt = c["num"], c["title"]
            nw, tw = F_CH.getlength(num), F_CH.getlength(txt)
            x0, y0 = FX + 26 + slide, FY + 22
            d.rounded_rectangle((x0, y0, x0 + nw + tw + 74, y0 + 58), 29, fill=(12, 15, 28, int(240 * a)), outline=(139, 128, 255, int(170 * a)), width=2)
            d.rounded_rectangle((x0 + 8, y0 + 8, x0 + 32 + nw, y0 + 50), 21, fill=(130, 117, 255, int(255 * a)))
            d.text((x0 + 20, y0 + 11), num, font=F_CH, fill=(255, 255, 255, int(255 * a)))
            d.text((x0 + nw + 50, y0 + 11), txt, font=F_CH, fill=(238, 241, 250, int(255 * a)))
            im.alpha_composite(layer)
    return im


def frame_at(t):
    for i, s in enumerate(segs):
        if s["start"] <= t < s["start"] + s["dur"] or i == len(segs) - 1:
            lt = t - s["start"]
            im = render_seg(s, lt)
            if s.get("trans") == "zoom" and i > 0 and lt < 0.7:
                p = segs[i - 1]
                prev = render_seg(p, p["dur"] - 1e-3)
                e = ease(lt / 0.7)
                out = Image.new("RGBA", (W, H), (7, 10, 18, 255))
                out.alpha_composite(_scaled(prev, 1 + 0.18 * e, 1 - e))
                out.alpha_composite(_scaled(im, 0.86 + 0.14 * e, e))
                return draw_chapter(out, t)
            xf = s.get("xfade", 0.45)
