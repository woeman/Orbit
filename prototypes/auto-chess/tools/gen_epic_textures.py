#!/usr/bin/env python3
"""Environment art for the auto-chess view: a painted sky, Enceladus relief,
Saturn and its rings, and the plates cut from ChatGPT's paintings.

    python3 tools/gen_epic_textures.py [sky] [moon] [saturn] [plates] [title]

Needs numpy and Pillow. Everything is worked out on the unit sphere, so there is
no seam and no pinching at the poles. enceladus-cracks.png is the fracture
network from the first version of the moon, kept so the moon stays recognisable.
"""
import sys
import numpy as np
from PIL import Image
from gen_env_textures import REPO, OUT_DIR, make_perm, perlin3, fbm3, ridged_mf3, sphere_grid, smoothstep

CONCEPTS = REPO / "docs/art/concepts"


def blur(a, s):
    """Gaussian blur that wraps east-west. Quarter size is plenty for wide ones."""
    h, w = a.shape
    fy = np.fft.fftfreq(2 * h)[:, None]
    fx = np.fft.rfftfreq(w)[None, :]
    k = np.exp(-2 * (np.pi * s) ** 2 * (fx * fx + fy * fy)).astype(np.float32)
    m = np.concatenate([a, a[::-1]], 0)
    return np.fft.irfft2(np.fft.rfft2(m) * k, s=m.shape)[:h].astype(np.float32)


def mix(a, b, t):
    return a + (b - a) * t[..., None]


def rgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255


def save(name, col, q):
    # A little noise hides banding in the dark parts.
    n = np.random.default_rng(3).normal(0, 0.004, col.shape[:2])[..., None] if col.ndim == 3 else 0
    Image.fromarray((np.clip(col + n, 0, 1) * 255 + 0.5).astype(np.uint8)).save(OUT_DIR / name, quality=q, subsampling=0 if "normal" in name else 2)
    print(name, (OUT_DIR / name).stat().st_size // 1024, "KB")


def sky(w=2048, h=1024):
    x, y, z = sphere_grid(w, h)[:3]
    P = [make_perm(s) for s in (11, 12, 13, 14, 15)]
    # Warped space gives the clouds their swept, brushed look.
    wx = fbm3(x * 1.7, y * 1.7, z * 1.7, P[0], 3); wy = fbm3(x * 1.7 + 7, y * 1.7, z * 1.7, P[1], 3); wz = fbm3(x * 1.7, y * 1.7 + 5, z * 1.7, P[2], 3)
    X, Y, Z = x + wx * .75, y + wy * .75, z + wz * .75
    n = np.array([0.34, 0.80, 0.50]); n /= np.linalg.norm(n)
    core = np.array([0.55, -0.55, 0.62]); core -= n * core.dot(n); core /= np.linalg.norm(core)
    lat = x * n[0] + y * n[1] + z * n[2] + wx * .16
    toCore = np.clip(x * core[0] + y * core[1] + z * core[2], -1, 1)
    band = np.exp(-(lat / (0.20 + 0.13 * smoothstep(0.3, 1, toCore))) ** 2)
    cloud = fbm3(X * 3.1, Y * 3.1, Z * 3.1, P[3], 6, gain=.56) * .5 + .5
    fil = ridged_mf3(X * 2.3, Y * 2.3, Z * 2.3, P[4], 6)
    dust = ridged_mf3(X * 3.6 + 3, Y * 3.6, Z * 3.6, P[1], 5)
    wide = fbm3(x * 1.2 + 9, y * 1.2, z * 1.2, P[2], 3) * .5 + .5
    col = np.ones((h, w, 3), np.float32) * rgb("#0b0910")
    # The Milky Way: cream at the heart, rose and violet along the arms, torn by dust.
    glow = band * (0.35 + 0.9 * cloud) * (0.62 + 0.75 * smoothstep(-0.6, 1.0, toCore))
    arm = mix(np.broadcast_to(rgb("#5a4670"), col.shape), np.broadcast_to(rgb("#d9b88a"), col.shape), smoothstep(0.1, 1.0, toCore) * smoothstep(0.35, 1.0, band))
    col += arm * (glow ** 1.25)[..., None] * .60
    lane = smoothstep(0.42, 0.80, dust) * np.exp(-((lat - .02) / .13) ** 2)
    col *= (1 - .80 * lane)[..., None]
    # Gas: oxidised teal on one side of the sky, magenta and violet on the other.
    f = smoothstep(0.42, 0.95, fil) * smoothstep(0.40, 0.66, wide)
    f2 = smoothstep(0.45, 1.0, fil * .6 + cloud * .5) * smoothstep(0.52, 0.32, wide)
    col += rgb("#2f7274") * (f * (.28 + .35 * cloud))[..., None]
    col += rgb("#8c3f6a") * (f2 * (.25 + .40 * cloud))[..., None]
    col += rgb("#6c4d94") * (smoothstep(.48, .8, cloud) * smoothstep(.35, .7, wide) * .12)[..., None]
    col += rgb("#cf743a") * (smoothstep(.72, 1.0, fil) * f2 * .34)[..., None]
    # Unresolved stars, thick in the band.
    r = np.random.default_rng(5).random((h, w), np.float32)
    s = (r > 1 - .010 * (0.12 + band * (1 - .8 * lane))).astype(np.float32) * np.random.default_rng(6).random((h, w), np.float32) ** 2
    col += (blur(s, .5) * .8)[..., None] * rgb("#efe2c8")
    grey = col.mean(-1, keepdims=True); col = grey + (col - grey) * .74                             # sun-faded, never neon
    save("sky.jpg", np.clip(col, 0, 1) ** 1.02, 84)


def craters(h, x, y, z, n, seed, rmin, rmax):
    rng = np.random.default_rng(seed)
    H, W = h.shape
    P = np.stack([x, y, z], -1)
    for _ in range(n):
        cy = rng.uniform(-0.72, 0.995)
        if cy < 0.1 and rng.random() < .6: cy = rng.uniform(0.1, .99)
        a = rng.uniform(0, 2 * np.pi); s = np.sqrt(1 - cy * cy)
        c = np.array([s * np.cos(a), cy, s * np.sin(a)], np.float32)
        r = rmin * (rmax / rmin) ** (rng.random() ** 2.4)
        lat0 = np.arccos(cy) / np.pi * H; dy = r * 1.9 / np.pi * H
        a0, a1 = int(max(0, lat0 - dy)), int(min(H, lat0 + dy + 1))
        d = np.sqrt(np.maximum(0, 2 - 2 * (P[a0:a1] @ c))) / r
        soft = rng.uniform(.35, 1)
        bowl = np.where(d < 1, (d * d - 1) * .85, 0) + np.exp(-((d - 1.02) / .17) ** 2) * .42 + np.exp(-(d / .16) ** 2) * (.25 if r > .05 else 0)
        h[a0:a1] += (bowl * r * soft * .52 * (d < 1.9)).astype(np.float32)


def moon(w=2048, h=1024):
    x, y, z = sphere_grid(w, h)[:3]
    P = [make_perm(s) for s in (21, 22, 23, 24)]
    crack = np.asarray(Image.open(OUT_DIR / "enceladus-cracks.png").convert("L").resize((w, h), Image.BICUBIC), np.float32) / 255
    wx = fbm3(x * 2.4, y * 2.4, z * 2.4, P[0], 4); wz = fbm3(x * 2.4 + 5, y * 2.4, z * 2.4, P[1], 4)
    base = fbm3(x * 1.6, y * 1.6, z * 1.6, P[2], 4)
    # Sulci: ice crumpled into long wavering ridges, strongest in the south.
    ridge = ridged_mf3((x + wx * .5) * 5.5, (y + wz * .5) * 2.6, (z + wx * .4) * 5.5, P[3], 5)
    fine = ridged_mf3(x * 17 + wx * 5, y * 13 + wz * 5, z * 17, P[1], 4)
    region = smoothstep(-.16, .22, fbm3(x * 1.3 + 2, y * 1.3, z * 1.3, P[0], 3) - y * .32)
    H = base * .034 + ridge * (.012 + .038 * region) + fine * (.006 + .008 * region)
    pits = np.zeros_like(H); craters(pits, x, y, z, 420, 8, .009, .085)
    H += pits * (1 - .75 * region)
    # Fractures: a trench with ice heaved up on both shoulders.
    near, wide = blur(crack, 3), blur(crack, 9)
    H += (wide * .055 + near * .012 - crack * .052)
    ao = H - blur(H, 7); ao2 = H - blur(H, 26)
    lit = np.clip(.5 + ao * 30 + ao2 * 5, 0, 1)
    pale, grey, deep = rgb("#f1ede2"), rgb("#b4bfc3"), rgb("#6d838c")
    col = mix(np.broadcast_to(deep, (h, w, 3)), np.broadcast_to(grey, (h, w, 3)), smoothstep(.10, .42, lit))
    col = mix(col, np.broadcast_to(pale, (h, w, 3)), smoothstep(.34, .72, lit))
    tone = fbm3(x * 3 + 3, y * 3, z * 3, P[2], 5)
    col = mix(col, col * np.array([.88, .85, .80], np.float32), smoothstep(.05, .40, tone) * .8)        # dust
    col = mix(col, col * np.array([.72, .87, .92], np.float32), smoothstep(.05, .6, wide * 1.6) * .8)   # blue ice by the cracks
    col = mix(col, np.broadcast_to(rgb("#1d5a62"), col.shape), np.clip(crack * 1.05, 0, 1) * .92)
    save("moon-color.jpg", col, 86)
    # Relief as a normal map, true to the sphere.
    clat = np.maximum(np.sqrt(np.maximum(0, 1 - y * y)), .04)
    du = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) * w / (4 * np.pi) / clat
    dv = np.gradient(H, axis=0) * h / np.pi
    k = 1.25
    nx, ny = -du * k, dv * k
    l = np.sqrt(nx * nx + ny * ny + 1)
    save("moon-normal.jpg", np.stack([nx / l, ny / l, 1 / l], -1) * .5 + .5, 74)


def saturn(w=2048, h=1024):
    x, y, z = sphere_grid(w, h)[:3]
    P = [make_perm(s) for s in (31, 32, 33)]
    lat = np.arcsin(np.clip(y, -1, 1))
    # Bands shear: storms smear along the latitude lines.
    curl = fbm3(x * 3, y * 11, z * 3, P[0], 5); curl2 = fbm3(x * 9, y * 34, z * 9, P[1], 5, gain=.6)
    amp = .020 + .030 * np.exp(-((lat + .42) / .16) ** 2) + .022 * np.exp(-((lat - .30) / .10) ** 2)
    L = lat + curl * amp * 2.2 + curl2 * amp * 1.1
    rng = np.random.default_rng(4)
    t = np.linspace(-1.7, 1.7, 700)
    v = sum(a * np.interp(t, np.linspace(-1.7, 1.7, n), rng.random(n)) for n, a in ((13, .5), (31, .30), (90, .17), (240, .09)))
    v = (v - v.min()) / (v.max() - v.min())
    b = np.interp(L, t, v).astype(np.float32)
    stops = [(0, "#6f4027"), (.25, "#a2602f"), (.45, "#c58a4b"), (.65, "#ddb277"), (.85, "#efd7a8"), (1, "#f3e6c8")]
    col = np.stack([np.interp(b, [s[0] for s in stops], [rgb(s[1])[c] for s in stops]) for c in range(3)], -1).astype(np.float32)
    streak = fbm3(x * 7 + curl * 2, y * 80, z * 7, P[2], 4)
    col *= (1 + streak * .07 + curl2 * .13)[..., None]
    pole = smoothstep(.95, 1.45, np.abs(lat))
    col = mix(col, col * np.array([.62, .66, .70], np.float32), pole)
    save("saturn.jpg", col, 86)
    # Rings by radius: C, B, the Cassini gap, A with the Encke gap, then F.
    n = 1024; r = (np.arange(n) + .5) / n
    rr = np.random.default_rng(9)
    grain = sum(a * np.interp(r, np.linspace(0, 1, m), rr.random(m)) for m, a in ((60, .4), (170, .35), (420, .35))) - .5
    dens = np.interp(r, [0, .02, .20, .215, .40, .60, .615, .64, .66, .675, .90, .905, .915, .92, .955, .958, .975, .980, .985, 1],
                        [0, .12, .26, .72, .92, .96, .10, .05, .10, .66, .60, .04, .04, .58, .52, 0, 0, .34, 0, 0])
    a = np.clip(dens * (1 + grain * .8), 0, 1)
    c = np.stack([np.interp(np.clip(dens + grain * .5, 0, 1), [0, .5, 1], v3) for v3 in ((.42, .74, .93), (.33, .60, .83), (.27, .46, .66))], -1)
    img = np.concatenate([c, a[:, None]], -1)
    Image.fromarray((np.repeat(img[None], 4, 0) * 255).astype(np.uint8), "RGBA").save(OUT_DIR / "rings.png")


def plates():
    """Two cut-outs from ChatGPT's paintings on black, for the sky to add on: the
    Entity from the title painting, and the galaxy from "Missing Stars" (batch 03)."""
    src = Image.open(CONCEPTS / "title-screen-entity.png").convert("RGB")
    out = Image.new("RGB", (1024, 512))
    def cut(box, size, power, lift):
        im = np.asarray(src.crop(box).resize(size, Image.LANCZOS), np.float32) / 255
        v, u = np.mgrid[0:size[1], 0:size[0]]
        r = np.sqrt(((u + .5) / size[0] * 2 - 1) ** 2 + ((v + .5) / size[1] * 2 - 1) ** 2)
        im = np.clip(im - lift, 0, 1) * smoothstep(1.0, power, r)[..., None]
        return Image.fromarray((np.clip(im, 0, 1) * 255).astype(np.uint8))
    out.paste(cut(ENTITY, (512, 512), .45, .07), (0, 0))
    src = Image.open(OUT_DIR / "src-galaxy.jpg").convert("RGB")
    out.paste(cut((0, 0, 512, 512), (512, 512), .35, .05), (512, 0))
    out.save(OUT_DIR / "plates.jpg", quality=86)


def title():
    """The title painting without the dark box behind its old lettering. The hole
    is filled with the painting's own bone and shadow, mirrored in from above and
    below. A stopgap until ChatGPT repaints it."""
    ui = REPO / "prototypes/auto-chess/art/ui"
    a = np.asarray(Image.open(ui / "title-bg.jpg").convert("RGB"), np.float32) / 255
    y0, y1, x0, x1 = 432, 622, 120, 780
    down, up = a[2 * y0 - y1:y0, x0:x1][::-1], a[y1:2 * y1 - y0, x0:x1][::-1]
    v, u = np.mgrid[0:y1 - y0, 0:x1 - x0].astype(np.float32)
    n = fbm3(u / 60, v / 60, u * 0 + .5, make_perm(2), 4)
    t = smoothstep(.25, .75, v / (y1 - y0) + n * .5)
    fill = mix(down, up, t) * .72
    edge = smoothstep(0, 46, np.minimum(u, (x1 - x0) - u) + n * 30) * smoothstep(0, 14, np.minimum(v, (y1 - y0) - v))
    a = a.copy(); a[y0:y1, x0:x1] = mix(a[y0:y1, x0:x1], fill, edge)
    Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).crop((14, 14, 886, 1586)).save(ui / "title-epic.jpg", quality=86)


ENTITY = (60, 40, 700, 400)

if __name__ == "__main__":
    for job in sys.argv[1:] or ["sky", "moon", "saturn", "plates", "title"]:
        {"sky": sky, "moon": moon, "saturn": saturn, "plates": plates, "title": title}[job]()
