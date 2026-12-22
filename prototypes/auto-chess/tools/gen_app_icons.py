# Draws the home-screen icons: Enceladus (the game's own moon texture) with an
# amber orbit. Run from prototypes/auto-chess: python3 tools/gen_app_icons.py
import math
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = '../orbit-auto-chess-icons'
BG = (17, 21, 20)
AMBER = (238, 179, 102)
TILT = math.radians(-24)
TEX = np.asarray(Image.open('art/env/enceladus-color.jpg').convert('RGB')).astype(float)


def draw(size, moon, corner):
    """moon: moon radius as a share of the icon. corner: rounded corner share, 0 for full bleed."""
    n = size * 4
    c = n / 2
    r = moon * n
    yy, xx = np.mgrid[0:n, 0:n]
    x, y = (xx - c) / r, (yy - c) / r
    d2 = x * x + y * y
    z = np.sqrt(np.clip(1 - d2, 0, 1))
    h, w, _ = TEX.shape
    u = ((np.arctan2(x, z) / (2 * math.pi) + 0.27) % 1 * (w - 1)).astype(int)
    v = ((np.arcsin(np.clip(y, -1, 1)) / math.pi + 0.5) * (h - 1)).astype(int)
    light = np.clip(-0.62 * x - 0.5 * y + 0.6 * z, 0, 1) ** 0.8
    shade = TEX[v, u] * (0.07 + 1.0 * light)[..., None]
    rgba = np.dstack([np.clip(shade, 0, 255), np.where(d2 <= 1, 255, 0)]).astype('uint8')
    ball = Image.fromarray(rgba, 'RGBA')

    def ring(front):
        lay = Image.new('RGBA', (n, n), AMBER + (0,))
        dr = ImageDraw.Draw(lay)
        a, b = r * 1.5, r * 0.44
        pts = []
        for i in range(181):
            t = math.pi * i / 180 + (0 if front else math.pi)
            px, py = a * math.cos(t), b * math.sin(t)
            pts.append((c + px * math.cos(TILT) - py * math.sin(TILT),
                        c + px * math.sin(TILT) + py * math.cos(TILT)))
        dr.line(pts, fill=AMBER + (255,), width=int(r * 0.075))
        k = r * 0.0375
        for px, py in pts:  # round the joints so the tight ends stay clean
            dr.ellipse((px - k, py - k, px + k, py + k), fill=AMBER + (255,))
        if front:  # one ship on the orbit
            sx, sy = pts[52]
            k = r * 0.15
            dr.ellipse((sx - k, sy - k, sx + k, sy + k), fill=(247, 210, 153, 255))
        return lay

    img = Image.new('RGBA', (n, n), BG + (255,))
    back, front = ring(False), ring(True)
    glow = Image.alpha_composite(back, front).resize((size, size)).filter(ImageFilter.GaussianBlur(size * 0.025)).resize((n, n))
    for lay in (glow, back, ball, front):
        img = Image.alpha_composite(img, lay)
    if corner:
        mask = Image.new('L', (n, n), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, n - 1, n - 1), n * corner, fill=255)
        img.putalpha(mask)
        return img.resize((size, size), Image.LANCZOS)
    return img.resize((size, size), Image.LANCZOS).convert('RGB')


os.makedirs(OUT, exist_ok=True)
draw(192, 0.29, 0.2).save(f'{OUT}/icon-192.png')
draw(512, 0.29, 0.2).save(f'{OUT}/icon-512.png')
# Maskable art stays inside the central 80% circle that Android may crop to.
draw(512, 0.25, 0).save(f'{OUT}/icon-maskable-512.png')
draw(180, 0.27, 0).save(f'{OUT}/apple-touch-icon.png')
