"""Paints the campaign's war map: Saturn behind it, a portrait of each moon,
and Iapetus large enough to draw a route across. Writes art/war/. Needs
art/env/iapetus-color.jpg first (tools/gen_iapetus.py).
Run: python3 tools/gen_war_map.py [only,these] (needs numpy, pillow)."""
import math, os, sys
import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ENV, OUT = os.path.join(HERE, '..', 'art', 'env'), os.path.join(HERE, '..', 'art', 'war')
ONLY = set(sys.argv[1].split(',')) if len(sys.argv) > 1 else None


def want(k): return ONLY is None or k in ONLY
def tex(n): return np.asarray(Image.open(f'{ENV}/{n}').convert('RGB'))
def unit(v): v = np.array(v, np.float32); return v / np.linalg.norm(v)
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


GRID = {}
def noise3(p, seed):
    if seed not in GRID: GRID[seed] = np.random.RandomState(seed).rand(32, 32, 32).astype(np.float32)
    g = GRID[seed]; i = np.floor(p).astype(np.int32); f = (p - i).astype(np.float32); f = f * f * (3 - 2 * f); i &= 31; j = (i + 1) & 31
    x0, y0, z0, x1, y1, z1 = i[..., 0], i[..., 1], i[..., 2], j[..., 0], j[..., 1], j[..., 2]
    fx, fy, fz = f[..., 0], f[..., 1], f[..., 2]
    a = g[x0, y0, z0] * (1 - fx) + g[x1, y0, z0] * fx; b = g[x0, y1, z0] * (1 - fx) + g[x1, y1, z0] * fx
    c = g[x0, y0, z1] * (1 - fx) + g[x1, y0, z1] * fx; d = g[x0, y1, z1] * (1 - fx) + g[x1, y1, z1] * fx
    return (a * (1 - fy) + b * fy) * (1 - fz) + (c * (1 - fy) + d * fy) * fz
def fbm(D, s, seed, n=5): return sum(noise3(D * s * 2 ** k + 40, seed + k) * .5 ** (k + 1) for k in range(n)) / (1 - .5 ** n)


def ball(n, r=.92):
    """Unit normals of a sphere filling r of an n-pixel square, and its soft edge."""
    a = (np.arange(n) + .5) / n * 2 - 1; x, y = np.meshgrid(a / r, -a / r); q = x * x + y * y
    k = 1 / np.sqrt(np.maximum(1, q)); z = np.sqrt(np.maximum(0, 1 - q))
    edge = np.clip((1 - np.sqrt(q)) * n * r / 2 + .5, 0, 1)
    return np.stack([x * k, y * k, z], -1).astype(np.float32), edge.astype(np.float32), q


def craters(N, h, floor, seed, sizes, deep=1.0, at=None):
    rs = np.random.RandomState(seed); rough = fbm(N, 9, seed + 200, 4)
    for k, R in enumerate(sorted(sizes, reverse=True)):
        c = unit(at[k]) if at and k < len(at) else unit(rs.normal(size=3) + np.array([0, 0, .6]))
        if c[2] < -.35: continue
        n = N.shape[0]; cx, cy, w = (c[0] * .92 + 1) * n / 2, (1 - c[1] * .92) * n / 2, R * 2 * n / 2 + 3
        x0, x1, y0, y1 = max(0, int(cx - w)), min(n, int(cx + w)), max(0, int(cy - w)), min(n, int(cy + w))
        if x1 <= x0 or y1 <= y0: continue
        s = (slice(y0, y1), slice(x0, x1)); d = np.arccos(np.clip(N[s] @ c, -1, 1)) / R * (1 + .16 * (rough[s] - .5)); z = .085 * R ** .8 * deep
        bowl = np.where(d < 1, (d ** 2.6 - 1) * z, 0); rim = np.exp(-((d - 1) / .15) ** 2) * z * .55; peak = np.exp(-(d / .15) ** 2) * z * .6 if R > .12 else 0
        h[s] = h[s] * np.where(d < 1, .35 + .65 * np.clip(d, 0, 1) ** 4, 1) + bowl + rim + peak
        floor[s] = np.maximum(floor[s] * np.clip(d, 0, 1), np.clip(1 - d, 0, 1))


def light(N, h, sun, bump=1.0, wrap=0.0):
    n = N.shape[0]; gy, gx = np.gradient(h * bump * n * .46)
    M = N + np.stack([-gx, gy, np.zeros_like(gx)], -1); M /= np.linalg.norm(M, axis=-1, keepdims=True)
    return np.clip((M @ sun + wrap) / (1 + wrap), 0, 1) * smooth(-.12, .12, N @ sun + wrap)


SUN = unit([-.72, .46, .52])
def sizes(seed, big, mid, small):
    r = np.random.RandomState(seed); return list(big) + list(.03 + .16 * r.rand(mid) ** 3) + list(.008 + .025 * r.rand(small) ** 2)


def portrait(k):
    n = 720; N, edge, q = ball(n); h = (fbm(N, 2.4, 5, 5) - .5) * .05 + (fbm(N, 9, 15, 4) - .5) * .014; floor = np.zeros((n, n), np.float32); g = fbm(N, 7, 77, 5)[..., None]
    if k in ('iapetus', 'enceladus'):
        t = tex('iapetus-color.jpg' if k == 'iapetus' else 'moon-color.jpg'); lon0 = math.radians(36 if k == 'iapetus' else 60)
        f = np.array([math.cos(lon0), 0, math.sin(lon0)]); right = np.array([f[2], 0, -f[0]])
        D = N[..., :1] * right + N[..., 1:2] * np.array([0, 1, 0]) + N[..., 2:] * f
        u = np.arctan2(D[..., 2], -D[..., 0]) % (2 * math.pi) / (2 * math.pi); v = np.arccos(np.clip(D[..., 1], -1, 1)) / math.pi
        c = t[np.clip((v * t.shape[0]).astype(int), 0, t.shape[0] - 1), (u * t.shape[1]).astype(int) % t.shape[1]].astype(np.float32)
        h = c.mean(-1) / 255 * .012 + h * .5; craters(N, h, floor, 3, sizes(3, [.2] if k == 'iapetus' else [], 30, 200), .7)
        if k == 'iapetus': c = c * 1.12 + 6
    elif k == 'titan':
        band = np.sin(N[..., 1] * 7 + fbm(N, 3, 3, 4) * 3)[..., None]; c = np.array([214, 146, 62]) * (.86 + .16 * g) + band * np.array([10, 8, 4]); h *= 0
    elif k == 'hyperion':
        c = np.array([176, 146, 112]) * (.7 + .55 * g); craters(N, h, floor, 41, sizes(41, [.55, .34, .3, .26, .24, .22, .2, .19, .18, .17, .16], 220, 500), 1.9, [[.15, .1, 1]])
        c = c * (1 - .75 * smooth(.25, .9, floor))[..., None]
    elif k == 'rhea':
        c = np.array([196, 190, 180]) * (.72 + .45 * g); craters(N, h, floor, 51, sizes(51, [.36, .28, .2, .18], 150, 900), .9); ray = unit([.42, -.2, .85]); d = np.arccos(np.clip(N @ ray, -1, 1)); c = c + (np.exp(-(d / .34) ** 2) * (.4 + 1.1 * fbm(N, 13, 60, 3)) * 62)[..., None]
    elif k == 'dione':
        c = np.array([188, 190, 192]) * (.68 + .42 * g); craters(N, h, floor, 61, sizes(61, [.26, .2, .17], 110, 700), .8)
        w = np.zeros((n, n), np.float32)
        for a, b, p in [(2.2, .5, 0), (1.4, -.9, 1.3), (-.8, 1.9, 2.1), (2.9, 1.5, 4)]: s = N[..., 0] * a + N[..., 1] * b + (fbm(N, 3.2, 70 + int(p * 10), 5) - .5) * 1.5; w = np.maximum(w, np.exp(-((np.sin(s * 3.2 + p)) / .1) ** 2) * smooth(.42, .62, fbm(N, 2.2, 90 + int(p * 10), 3)))
        c = c + (w * 72)[..., None]; h = h + w * .008
    elif k == 'tethys':
        c = np.array([214, 214, 208]) * (.76 + .36 * g); craters(N, h, floor, 71, sizes(71, [.42, .16], 150, 800), .75, [[-.62, .35, .7]])
        s = N[..., 0] * .82 + N[..., 1] * .5 - .24 + (fbm(N, 3, 81, 4) - .5) * .3; can = np.exp(-(s / .055) ** 2) * smooth(-.95, -.6, N[..., 1] - N[..., 0] * .4); h = h - can * .05; c = c * (1 - .3 * can[..., None])
    elif k == 'mimas':
        c = np.array([200, 196, 190]) * (.72 + .42 * g); craters(N, h, floor, 81, sizes(81, [], 200, 700), .9); craters(N, h, floor, 82, [.46], 2.1, [[-.2, .14, 1]]); c = c * (1 - .18 * smooth(.2, .8, floor))[..., None]
    else:
        c = np.array([104, 92, 84]) * (.55 + .7 * g); craters(N, h, floor, 91, sizes(91, [.4, .3, .26, .2], 160, 600), 1.3)
    if k in ('hyperion', 'phoebe'): # neither is round
        ang = np.arctan2(N[..., 1], N[..., 0]); lump = 1 - (.13 if k == 'hyperion' else .07) * (.5 + .5 * np.sin(ang * 2 + .7)) - .07 * fbm(np.stack([np.cos(ang), np.sin(ang), ang * 0], -1), 2.6, 99, 4)
        edge = np.clip((lump - np.sqrt(q)) * n * .46 + .5, 0, 1); N = N.copy(); N[..., :2] *= (1 + .35 * smooth(.6, 1, np.sqrt(q) / lump))[..., None]; N[..., 2] = np.sqrt(np.maximum(.0, 1 - np.minimum(1, q / lump ** 2))); N /= np.linalg.norm(N, axis=-1, keepdims=True) + 1e-6
    l = light(N, h, SUN, 1.15, .12 if k == 'titan' else 0)
    rim = (1 - N[..., 2]) ** 3; out = c * (l[..., None] * 1.18 + np.array([.045, .06, .075])) + (rim * .16)[..., None] * np.array([60, 110, 120]) * smooth(-.2, .6, -(N @ SUN))[..., None]
    a = edge
    if k == 'titan': # air: a soft orange edge with a blue haze over it
        r = np.sqrt(q); out = out * (1 - .25 * smooth(.8, 1, r))[..., None] + (smooth(.72, 1, r) * smooth(-.35, .5, N @ SUN))[..., None] * np.array([70, 62, 74]); halo = np.exp(-np.clip(r - 1, 0, 9) / .018) * (r >= 1) * .6 * smooth(-.4, .5, N @ SUN); a = np.maximum(edge, halo); out = np.where((r >= .995)[..., None], np.array([112, 118, 168]) * smooth(-.3, .5, N @ SUN)[..., None], out)
    out = 255 * np.clip(out / 255, 0, 1) ** .94
    im = Image.fromarray(np.dstack([np.clip(out, 0, 255), a * 255]).astype(np.uint8), 'RGBA').resize((340, 340), Image.LANCZOS)
    im.save(f'{OUT}/{k}.webp', quality=82, alpha_quality=85, method=6)


def sky(w, h, seed, crop):
    base = Image.open(f'{ENV}/sky.jpg').convert('RGB'); W, H = base.size; x, y, s = crop
    im = base.crop((int(x * W), int(y * H), int(x * W + s * H * w / h), int(y * H + s * H))).resize((w, h), Image.BICUBIC).filter(ImageFilter.GaussianBlur(3))
    a = np.asarray(im).astype(np.float32) * .62 + np.array([4, 6, 9]); r = np.random.RandomState(seed); st = np.zeros((h, w, 3), np.float32)
    for m, amp in ((1500, 120), (260, 210), (40, 255)):
        X, Y = r.randint(1, w - 1, m), r.randint(1, h - 1, m); tint = np.array([[1, .9, .78], [.82, .92, 1], [1, 1, 1]])[r.randint(0, 3, m)]; v = (amp * (.35 + .65 * r.rand(m)))[:, None] * tint; st[Y, X] += v
        if amp > 200: st[Y, X - 1] += v * .35; st[Y, X + 1] += v * .35; st[Y - 1, X] += v * .35; st[Y + 1, X] += v * .35
    return a + st


def saturn_map():
    """Saturn low on the right, rings thrown wide, the Sun off to the left."""
    w, h = 900, 1200; img = sky(w, h, 7, (.08, .1, .75)); cx, cy, R = 812., 1010., 262.; sun = unit([-.86, .36, .36])
    roll, B = math.radians(-19), math.radians(17); ax = np.array([math.sin(-roll) * math.cos(B), math.cos(roll) * math.cos(B), math.sin(B)]) # ring axis
    X, Y = np.meshgrid((np.arange(w) + .5 - cx) / R, -(np.arange(h) + .5 - cy) / R); rt = np.asarray(Image.open(f'{ENV}/rings.png').convert('RGBA')).astype(np.float32)[0]
    e1 = unit(np.cross([0, 0, 1], ax)); e2 = np.cross(ax, e1)
    t = tex('saturn.jpg').astype(np.float32); q = X * X + Y * Y; z = np.sqrt(np.maximum(0, 1 - q)); N = np.stack([X, Y, z], -1); la = np.arcsin(np.clip(N @ ax, -1, 1)); lo = np.arctan2(N @ e2, N @ e1)
    c = t[np.clip(((.5 - la / math.pi) * t.shape[0]).astype(int), 0, t.shape[0] - 1), ((lo / (2 * math.pi) + .5) * t.shape[1]).astype(int) % t.shape[1]]
    def ring(r): i = np.clip((r - 1.24) / (2.27 - 1.24), 0, 1); s = rt[(i * (len(rt) - 1)).astype(int)]; return s[..., :3], s[..., 3] / 255 * ((r > 1.24) & (r < 2.27))
    l = np.clip(N @ sun, 0, 1) ** .8; k = -(N @ ax) / (sun @ ax); hit = N + k[..., None] * sun; _, sh = ring(np.linalg.norm(hit, axis=-1)); l = l * (1 - .72 * sh * (k > 0))
    disc = np.clip((1 - np.sqrt(q)) * R + .5, 0, 1)[..., None]; img = img * (1 - disc) + (c * (l[..., None] * 1.12 + .02)) * disc
    zr = -(X * ax[0] + Y * ax[1]) / ax[2]; P = np.stack([X, Y, zr], -1); rr = np.linalg.norm(P, axis=-1); col, a = ring(rr)
    front = (q > 1) | (zr > z); b = P @ sun; dark = (b < 0) & (np.sqrt(np.maximum(0, rr ** 2 - b ** 2)) < 1); a = (a * front * .94)[..., None]
    img = img * (1 - a) + col * (1.0 * np.where(dark, .05, 1))[..., None] * a
    # Quiet behind the moons: darker to the left and at the top.
    v = .42 + .58 * smooth(-.1, 1.0, (np.arange(w)[None] / w * .7 + np.arange(h)[:, None] / h * .75)); img *= v[..., None]
    glow = np.asarray(Image.fromarray(np.clip(img - 120, 0, 255).astype(np.uint8)).resize((225, 300)).filter(ImageFilter.GaussianBlur(9)).resize((w, h), Image.BICUBIC)).astype(np.float32)
    Image.fromarray(np.clip(img + glow * .5, 0, 255).astype(np.uint8)).save(f'{OUT}/map.jpg', quality=80, optimize=True, progressive=True)


def iapetus_stage():
    """Iapetus filling the screen, seen from over Long Ear: soot left, snow right."""
    w, h = 900, 1200; img = sky(w, h, 21, (.5, .15, .6)) * .7; cx, cy, R = 450., 660., 540.; X, Y = np.meshgrid((np.arange(w) + .5 - cx) / R, -(np.arange(h) + .5 - cy) / R)
    q = X * X + Y * Y; k = 1 / np.sqrt(np.maximum(1, q)); N = np.stack([X * k, Y * k, np.sqrt(np.maximum(0, 1 - q))], -1).astype(np.float32)
    f = unit([math.cos(math.radians(36)), .12, math.sin(math.radians(36))]); right = unit([f[2], 0, -f[0]]); up = np.cross(f, right) * -1; up = up * np.sign(up[1])
    D = N[..., :1] * right + N[..., 1:2] * up + N[..., 2:] * f; t = tex('iapetus-color.jpg').astype(np.float32); m = tex('iapetus-normal.jpg').astype(np.float32) / 127.5 - 1
    fx = np.arctan2(D[..., 2], -D[..., 0]) % (2 * math.pi) / (2 * math.pi) * t.shape[1]; fy = np.arccos(np.clip(D[..., 1], -1, 1)) / math.pi * t.shape[0] - .5
    def pick(a): x0, y0 = np.floor(fx).astype(int), np.clip(np.floor(fy).astype(int), 0, a.shape[0] - 2); u, v = (fx - x0)[..., None], (fy - y0)[..., None]; W = a.shape[1]; return (a[y0, x0 % W] * (1 - u) + a[y0, (x0 + 1) % W] * u) * (1 - v) + (a[y0 + 1, x0 % W] * (1 - u) + a[y0 + 1, (x0 + 1) % W] * u) * v
    c, b = pick(t), pick(m); fine = fbm(D, 60, 5, 3)[..., None]; M = N + b[..., :1] * np.array([1, 0, 0]) * 1.1 + b[..., 1:2] * np.array([0, 1, 0]) * 1.1; M /= np.linalg.norm(M, axis=-1, keepdims=True)
    sun = unit([-.5, .66, .56]); l = np.clip(M @ sun, 0, 1) * smooth(-.1, .15, N @ sun); c = c * (.8 + .4 * fine); lum = c.mean(-1, keepdims=True); c = np.where(lum < 90, c * 1.35 + 4, c * .92)
    disc = np.clip((1 - np.sqrt(q)) * R + .5, 0, 1)[..., None]; img = img * (1 - disc) + c * (l[..., None] * 1.02 + .05) * disc
    r = np.sqrt(q); img += (np.exp(-np.clip(r - 1, 0, 9) / .03) * (r >= 1) * smooth(-.2, .8, N @ sun) * 26)[..., None] * np.array([1, .93, .8])
    img *= (.86 - .3 * smooth(.75, 1, np.arange(h) / h))[:, None, None]
    Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(f'{OUT}/iapetus-stage.jpg', quality=78, optimize=True, progressive=True)


os.makedirs(OUT, exist_ok=True)
for k in ['phoebe', 'iapetus', 'titan', 'hyperion', 'rhea', 'dione', 'tethys', 'mimas', 'enceladus']:
    if want(k): portrait(k)
if want('map'): saturn_map()
if want('stage'): iapetus_stage()
