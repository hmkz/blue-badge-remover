#!/usr/bin/env python3
"""
Generate store promotional images (no external dependencies).

  store-assets/promo-small-440x280.png   (Chrome Web Store small promo tile / Edge small tile)
  store-assets/promo-marquee-1400x560.png (Chrome Web Store marquee / Edge large tile)

Screenshots (1280x800) must be captured from the real extension running on x.com.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gen_icons import render_size, sample_icon, write_png  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "store-assets")


def lerp(a, b, t):
    return a + (b - a) * t


def background(x, y, w, h):
    # Dark X-like diagonal gradient with subtle blue glow
    t = (x / w) * 0.6 + (y / h) * 0.4
    r = lerp(15, 22, t)
    g = lerp(20, 28, t)
    b = lerp(25, 40, t)
    return r, g, b


def render(w, h, icon_cx, icon_cy, icon_r, path, ss=2):
    buf = bytearray(w * h * 4)
    i = 0
    for y in range(h):
        for x in range(w):
            br, bg, bb = background(x, y, w, h)
            # glow behind icon
            d = math.hypot(x - icon_cx, y - icon_cy) / (icon_r * 2.4)
            glow = max(0.0, 1.0 - d) ** 2 * 0.35
            br, bg, bb = lerp(br, 29, glow), lerp(bg, 155, glow), lerp(bb, 240, glow)

            acc_r = acc_g = acc_b = 0.0
            for sy in range(ss):
                for sx in range(ss):
                    px = x + (sx + 0.5) / ss
                    py = y + (sy + 0.5) / ss
                    nx = (px - icon_cx) / icon_r
                    ny = (py - icon_cy) / icon_r
                    if abs(nx) <= 1 and abs(ny) <= 1:
                        cr, cg, cb, ca = sample_icon(nx, ny)
                    else:
                        cr = cg = cb = ca = 0
                    a = ca / 255.0
                    acc_r += cr * a + br * (1 - a)
                    acc_g += cg * a + bg * (1 - a)
                    acc_b += cb * a + bb * (1 - a)
            n = ss * ss
            buf[i] = int(acc_r / n)
            buf[i + 1] = int(acc_g / n)
            buf[i + 2] = int(acc_b / n)
            buf[i + 3] = 255
            i += 4
    write_png(path, w, h, buf)
    print("  wrote", os.path.relpath(path, ROOT))


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    render_size(300, os.path.join(OUT, "logo-300x300.png"))  # Edge Add-ons extension logo
    print("  wrote store-assets/logo-300x300.png")
    render(440, 280, 220, 140, 105, os.path.join(OUT, "promo-small-440x280.png"))
    render(1400, 560, 700, 280, 210, os.path.join(OUT, "promo-marquee-1400x560.png"), ss=1)
