"""Paints Iapetus for the campaign: one half black as soot, one half snow, a
ridge round the equator. Writes art/env/iapetus-color.jpg and -normal.jpg.
The soot must match isSoot() in src/campaign/rules.js: SOOT below is the same
direction. Run: python3 tools/gen_iapetus.py (needs numpy, pillow)."""
import math, os
import numpy as np
from PIL import Image

W, H = 1536, 768
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'art', 'env')
SOOT = np.array([math.cos(math.radians(126)), 0.0, math.sin(math.radians(126))])
rs = np.random.RandomState(1671)

u = (np.arange(W) + .5) / W * 2 * math.pi
v = (np.arange(H) + .5) / H * math.pi
sv, cv = np.sin(v)[:, None], np.cos(v)[:, None]
# three.js sphere: x = -cos(u) sin(v), y = cos(v), z = sin(u) sin(v)
D = np.stack([-np.cos(u)[None] * sv, np.repeat(cv, W, 1), np.sin(u)[None] * sv], -1).astype(np.float32)


def noise3(p, seed):
    r = np.random.RandomState(seed)
    g = r.rand(32, 32, 32).astype(np.float32)
    i = np.floor(p).astype(int); f = p - i; f = f * f * (3 - 2 * f); i &= 31; j = (i + 1) & 31
    x0, y0, z0 = i[..., 0], i[..., 1], i[..., 2]; x1, y1, z1 = j[..., 0], j[..., 1], j[..., 2]
    fx, fy, fz = f[..., 0], f[..., 1], f[..., 2]
    a = g[x0, y0, z0] * (1 - fx) + g[x1, y0, z0] * fx; b = g[x0, y1, z0] * (1 - fx) + g[x1, y1, z0] * fx
    c = g[x0, y0, z1] * (1 - fx) + g[x1, y0, z1] * fx; d = g[x0, y1, z1] * (1 - fx) + g[x1, y1, z1] * fx
    return (a * (1 - fy) + b * fy) * (1 - fz) + (c * (1 - fy) + d * fy) * fz


def fbm(s, seed, n=5):
    return sum(noise3(D * s * 2 ** k + 40, seed + k) * .5 ** (k + 1) for k in range(n)) / (1 - .5 ** n)


rough = fbm(6, 1, 6)
height = (fbm(2.2, 9, 5) - .5) * .05 + (rough - .5) * .02
rays = np.zeros((H, W), np.float32); floor = np.zeros((H, W), np.float32)

# Craters, big ones first so the small ones cut into them.
sizes = np.sort(np.concatenate([[.42, .33, .27, .24, .2], .02 + .16 * rs.rand(150) ** 3.2, .008 + .022 * rs.rand(1300) ** 2]))[::-1]
for k, R in enumerate(sizes):
    n = rs.normal(size=3); n /= np.linalg.norm(n)
    reach = R * 1.9; lat = math.acos(max(-1, min(1, n[1])))
    y0, y1 = max(0, int((lat - reach) / math.pi * H)), min(H, int((lat + reach) / math.pi * H) + 2)
    lon = math.atan2(n[2], -n[0]) % (2 * math.pi); s = min(math.sin(max(.001, lat - reach)) if lat - reach > 0 else 0, math.sin(lat + reach) if lat + reach < math.pi else 0)
    half = W // 2 if s <= reach else int(math.asin(min(1, math.sin(reach) / max(1e-3, s))) / (2 * math.pi) * W) + 3
    xs = np.arange(W) if half >= W // 2 else np.arange(int(lon / (2 * math.pi) * W) - half, int(lon / (2 * math.pi) * W) + half + 1) % W
    d = np.arccos(np.clip(D[y0:y1][:, xs] @ n.astype(np.float32), -1, 1)) / R * (1 + .16 * (rough[y0:y1][:, xs] - .5))
    depth = .085 * R ** .8 * (.55 if R > .2 else 1)
    bowl = np.where(d < 1, (d ** 2.6 - 1) * depth, 0); rim = np.exp(-((d - 1) / .15) ** 2) * depth * .55; peak = np.exp(-(d / .16) ** 2) * depth * .5 if R > .1 else 0
    height[y0:y1][:, xs]  # keep the window obvious
    yy = np.arange(y0, y1)[:, None]
    height[yy, xs] = height[yy, xs] * np.where(d < 1, .35 + .65 * np.clip(d, 0, 1) ** 4, 1) + bowl + rim + peak
    floor[yy, xs] = np.maximum(floor[yy, xs] * np.clip(d, 0, 1), np.clip(1 - d, 0, 1))

lon = np.arctan2(D[..., 2], D[..., 0])
ridge = np.exp(-(np.arcsin(np.clip(D[..., 1], -1, 1)) / .028) ** 2) * (.55 + .8 * noise3(np.stack([np.cos(lon), np.sin(lon), lon * 0], -1) * 9 + 50, 5))
side = D @ SOOT.astype(np.float32)
height = height + ridge * .03 * np.clip(side * 2 + .9, .25, 1)

# Soot: thick on one half, breaking up into streaks along the line, gone at the poles.
warp = (fbm(3.2, 31, 5) - .5) * .55 + (fbm(14, 47, 4) - .5) * .34
edge = side - .1 * np.abs(D[..., 1]) ** 2 - .25 * np.clip(np.abs(D[..., 1]) - .72, 0, 1) + warp * np.exp(-(side / .34) ** 2) - .02
soot = np.clip(edge / .07 + .5, 0, 1); soot = soot * soot * (3 - 2 * soot)
speck = np.clip((fbm(26, 63, 3) - .63) * 9, 0, 1) * np.exp(-((side + .22) / .22) ** 2); soot = np.clip(soot + speck * .8, 0, 1)

g = fbm(9, 77, 5)
snow = np.array([226, 214, 194]) * (.74 + .42 * g)[..., None] + np.array([6, 2, -10]) * (fbm(4, 88, 3) - .5)[..., None] * 4
black = np.array([64, 46, 36]) * (.62 + .75 * g)[..., None]
black = black * (1 + .5 * (ridge * .8)[..., None])
c = snow * (1 - soot[..., None]) + black * soot[..., None]
c *= (1 - .22 * floor * (1 - soot * .4))[..., None]
c += (np.clip(height * 14, -.3, .4) * 60 * (1 - .6 * soot))[..., None]
# Soot pools in the bright half's crater floors.
pool = np.clip(floor * 1.6 - .5, 0, 1) * np.exp(-((side + .3) / .3) ** 2); c = c * (1 - .72 * pool[..., None]) + np.array([50, 36, 28]) * .72 * pool[..., None]
Image.fromarray(np.clip(c, 0, 255).astype(np.uint8)).save(f'{OUT}/iapetus-color.jpg', quality=84)

dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / 2 * (W / (2 * math.pi)) / np.maximum(.12, sv)
dy = np.gradient(height, axis=0) * (H / math.pi)
n = np.stack([-dx, dy, np.ones_like(dx)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
Image.fromarray(((n * .5 + .5) * 255).astype(np.uint8)).save(f'{OUT}/iapetus-normal.jpg', quality=82)
np.save('/tmp/work/iap_h.npy', height.astype(np.float32)) if os.path.isdir('/tmp/work') else None
