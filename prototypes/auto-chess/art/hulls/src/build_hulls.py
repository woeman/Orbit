#!/usr/bin/env python3
"""Generate all 10 Orbit auto-chess ship hull GLB models (5 classes x armada/hunter).

Style:
  - Armada: faded 1970s-80s sci-fi paperback industrial machinery (Moebius / Chris Foss / Alien)
    darker oxidised teal, heavy rust, welded repair patches, scorch marks, dense riveted panel detail,
    zero crew windows or cockpits.
  - Hunter: same class silhouettes visibly split and overtaken from within — torn peeled-back metal,
    creeping pale bone ribs and sinew, asymmetric clusters of sweeping horns pushing through thick
    ruptured roots, uneven crimson eyes near the bow, pale bone silhouette edges and dim crimson
    seam glow so outlines read cleanly against black space at 60 px.

Coordinate convention (glTF / Three.js):
  +Z = bow (forward), +Y = dorsal (up), +X = starboard (right), origin (0, 0, 0) at hull centre.

Budgets (per docs/art/briefs/auto-chess-hulls.md):
  Corvette   < 1,500 tris, 512x512 atlas,  < 1.5 MB
  Destroyer  < 3,000 tris, 1024x1024 atlas, < 1.5 MB
  Cruiser    < 3,000 tris, 1024x1024 atlas, < 1.5 MB
  Battleship < 5,000 tris, 1024x1024 atlas, < 1.5 MB
  Titan      < 8,000 tris, 1024x1024 atlas, < 1.5 MB
  1 embedded PNG texture per ship, 2 materials sharing that texture (hull + emissive).
  11 empty hardpoint nodes matching docs/art/briefs/auto-chess-hulls.md.
"""

import io
import json
import math
import struct
from pathlib import Path
import numpy as np
from PIL import Image

OUT_DIR = Path(__file__).resolve().parent.parent

# Exact hardpoint specifications from docs/art/briefs/auto-chess-hulls.md
HULL_SPECS = {
    "corvette": {
        "length": 0.90,
        "radius": 0.12,
        "max_tris": 1500,
        "tex_size": 512,
        "hp": {
            "hp_coil":    [0.0,   0.15,  0.11],
            "hp_spine":   [0.0,   0.07,  0.79],
            "hp_flak":    [0.0,   0.0,   0.05],
            "hp_veil_R":  [0.11,  0.0,  -0.23],
            "hp_veil_L":  [-0.11, 0.0,  -0.23],
            "hp_mast":    [0.0,   0.23, -0.14],
            "hp_plate":   [0.0,   0.0,   0.11],
            "hp_drive_R": [0.16, -0.02, -0.38],
            "hp_drive_L": [-0.16,-0.02, -0.38],
            "hp_engine":  [0.0,   0.0,  -0.52],
            "hp_muzzle":  [0.0,   0.0,   0.44],
        },
    },
    "destroyer": {
        "length": 1.30,
        "radius": 0.15,
        "max_tris": 3000,
        "tex_size": 1024,
        "hp": {
            "hp_coil":    [0.0,   0.18,  0.16],
            "hp_spine":   [0.0,   0.08,  1.14],
            "hp_flak":    [0.0,   0.0,   0.07],
            "hp_veil_R":  [0.14,  0.0,  -0.33],
            "hp_veil_L":  [-0.14, 0.0,  -0.33],
            "hp_mast":    [0.0,   0.26, -0.20],
            "hp_plate":   [0.0,   0.0,   0.16],
            "hp_drive_R": [0.19, -0.02, -0.55],
            "hp_drive_L": [-0.19,-0.02, -0.55],
            "hp_engine":  [0.0,   0.0,  -0.75],
            "hp_muzzle":  [0.0,   0.0,   0.50],
        },
    },
    "cruiser": {
        "length": 1.40,
        "radius": 0.15,
        "max_tris": 3000,
        "tex_size": 1024,
        "hp": {
            "hp_coil":    [0.0,   0.18,  0.17],
            "hp_spine":   [0.0,   0.08,  1.23],
            "hp_flak":    [0.0,   0.0,   0.07],
            "hp_veil_R":  [0.14,  0.0,  -0.35],
            "hp_veil_L":  [-0.14, 0.0,  -0.35],
            "hp_mast":    [0.0,   0.26, -0.21],
            "hp_plate":   [0.0,   0.0,   0.17],
            "hp_drive_R": [0.19, -0.02, -0.59],
            "hp_drive_L": [-0.19,-0.02, -0.59],
            "hp_engine":  [0.0,   0.0,  -0.81],
            "hp_muzzle":  [0.0,   0.45,  0.07],
        },
    },
    "battleship": {
        "length": 1.75,
        "radius": 0.30,
        "max_tris": 5000,
        "tex_size": 1024,
        "hp": {
            "hp_coil":    [0.0,   0.33,  0.21],
            "hp_spine":   [0.0,   0.17,  1.54],
            "hp_flak":    [0.0,   0.0,   0.09],
            "hp_veil_R":  [0.27,  0.0,  -0.44],
            "hp_veil_L":  [-0.27, 0.0,  -0.44],
            "hp_mast":    [0.0,   0.41, -0.26],
            "hp_plate":   [0.0,   0.0,   0.21],
            "hp_drive_R": [0.34, -0.02, -0.73],
            "hp_drive_L": [-0.34,-0.02, -0.73],
            "hp_engine":  [0.0,   0.0,  -1.01],
            "hp_muzzle":  [0.0,   0.36,  0.46],
        },
    },
    "titan": {
        "length": 2.40,
        "radius": 0.34,
        "max_tris": 8000,
        "tex_size": 1024,
        "hp": {
            "hp_coil":    [0.0,   0.37,  0.29],
            "hp_spine":   [0.0,   0.19,  2.11],
            "hp_flak":    [0.0,   0.0,   0.12],
            "hp_veil_R":  [0.31,  0.0,  -0.60],
            "hp_veil_L":  [-0.31, 0.0,  -0.60],
            "hp_mast":    [0.0,   0.45, -0.36],
            "hp_plate":   [0.0,   0.0,   0.29],
            "hp_drive_R": [0.38, -0.02, -1.01],
            "hp_drive_L": [-0.38,-0.02, -1.01],
            "hp_engine":  [0.0,   0.0,  -1.39],
            "hp_muzzle":  [0.0,   0.0,   1.28],
        },
    },
}

# ==============================================================================
# Procedural 1970s-80s Paperback Weathered Atlas Texture (4x4 swatch grid)
# ==============================================================================

T_PRIMARY   = (0, 0)  # Armada: dark weathered teal  | Hunter: ruptured obsidian carapace
T_RIBBED    = (1, 0)  # Armada: heavy ribbed teal    | Hunter: split hull with crimson-marrow seams
T_TRIM      = (2, 0)  # Armada: grimed dusty cream   | Hunter: pale weathered bone ribs/edges
T_ACCENT    = (3, 0)  # Armada: worn ochre hazard    | Hunter: horn/thorn gradient (root->pale bone)
T_STEEL     = (0, 1)  # Armada: dark riveted steel   | Hunter: torn blackened hull iron
T_NOZZLE    = (1, 1)  # Armada: scorched nozzle metal| Hunter: ossified nozzle alloy
T_RADIATOR  = (2, 1)  # Armada: soot-stained louvres | Hunter: bone-veined tattered membrane
T_BAND      = (3, 1)  # Armada: teal+ochre+rust band | Hunter: warped carapace + pale bone crust
T_BLIND     = (0, 2)  # Armada: bolted blind sensor  | Hunter: gnarled bone brow hood
T_COIL      = (1, 2)  # Armada: verdigris copper/iron| Hunter: crimson-black sinew/tendrils
T_GLOW_ENG  = (2, 2)  # Emissive: engine glow
T_GLOW_CORE = (3, 2)  # Emissive: narrow reactor slit glow
T_GLOW_EYE  = (0, 3)  # Emissive: amber optics / crimson predator eyes
T_PATCH     = (1, 3)  # Armada: welded repair patches| Hunter: creeping bone over torn metal
T_GLOW_RIM  = (2, 3)  # Emissive: dim ochre trim / dim crimson rim-fissure glow for black-space contrast
T_SCORCH    = (3, 3)  # Armada: heavy soot & rust aft| Hunter: bright pale bone rim-crest (high contrast)


def _hex(h):
    h = h.lstrip("#")
    return np.array([int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)], dtype=np.float32)


def _fbm(h, w, rng, octaves=(4, 8, 16, 32, 64), weights=(0.38, 0.28, 0.18, 0.10, 0.06)):
    out = np.zeros((h, w), dtype=np.float32)
    yy = np.linspace(0, 1, h, endpoint=False)
    xx = np.linspace(0, 1, w, endpoint=False)
    for freq, wt in zip(octaves, weights):
        grid = rng.random((freq, freq)).astype(np.float32)
        gy = yy * freq
        gx = xx * freq
        y0 = np.floor(gy).astype(np.int32) % freq
        x0 = np.floor(gx).astype(np.int32) % freq
        y1 = (y0 + 1) % freq
        x1 = (x0 + 1) % freq
        fy = (gy - np.floor(gy))[:, None]
        fx = (gx - np.floor(gx))[None, :]
        sy = fy * fy * (3 - 2 * fy)
        sx = fx * fx * (3 - 2 * fx)
        v00 = grid[y0[:, None], x0[None, :]]
        v10 = grid[y0[:, None], x1[None, :]]
        v01 = grid[y1[:, None], x0[None, :]]
        v11 = grid[y1[:, None], x1[None, :]]
        val = (v00 * (1 - sx) + v10 * sx) * (1 - sy) + (v01 * (1 - sx) + v11 * sx) * sy
        out += val * wt
    return out


def _add_scorch_spots(img, ts, rng, count=4, strength=0.42):
    """Add irregular charcoal-soot scorch smudges (wear from combat/thrusters/welds)."""
    y, x = np.mgrid[0:ts, 0:ts].astype(np.float32)
    n = _fbm(ts, ts, rng, octaves=(6, 16, 32), weights=(0.45, 0.35, 0.20))
    for _ in range(count):
        cx = rng.uniform(0.12, 0.88) * ts
        cy = rng.uniform(0.12, 0.88) * ts
        rx = rng.uniform(0.10, 0.26) * ts
        ry = rng.uniform(0.10, 0.26) * ts
        d2 = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
        spot = np.exp(-d2 * 1.4) * np.clip(n * 1.5, 0.2, 1.0)
        img *= (1.0 - strength * spot[..., None])
    return img


def _add_panels(img, ts, rng, nx=3, ny=4, seam_dark=0.58, edge_lift=0.14, rivets=True,
                rust_col=None, rust_amt=0.58, weld_patches=False, patch_col=None, steel_col=None):
    """Dense industrial plating: staggered seams, fine sub-panels, welded replacement patches,
    chipped paint edges, heavy rivets, and rust streaks dripping from seams."""
    y, x = np.mgrid[0:ts, 0:ts].astype(np.float32)
    pw, ph = ts / nx, ts / ny
    row = np.floor(y / ph)
    xs = (x + (row % 2) * (pw * 0.5)) % ts
    du = np.minimum(xs % pw, pw - (xs % pw))
    dv = np.minimum(y % ph, ph - (y % ph))
    edge = np.minimum(du, dv)

    # Panel-to-panel tonal variation (weathered sun-faded plates)
    pid = (np.floor(xs / pw).astype(np.int32) * 17 + row.astype(np.int32) * 31) % 23
    tones = rng.uniform(-14, 12, 23).astype(np.float32)
    img += tones[pid][..., None]

    # Optional welded salvage replacement panels with dark burnt weld seams
    if weld_patches and patch_col is not None:
        wp_mask = (pid == 3) | (pid == 11) | (pid == 19)
        if steel_col is not None:
            st_mask = (pid == 7) | (pid == 15)
            img[st_mask] = img[st_mask] * 0.30 + steel_col * 0.70
        img[wp_mask] = img[wp_mask] * 0.28 + patch_col * 0.72
        # Dark heat-affected weld halo around replaced panels
        weld_ring = (edge < ts * 0.022) & (wp_mask | ((pid == 7) | (pid == 15) if steel_col is not None else False))
        img[weld_ring] *= 0.68

    # Secondary micro-subpanel inspection hatches inside larger plates
    sub_u = np.minimum((xs * 2) % pw, pw - ((xs * 2) % pw))
    sub_v = np.minimum((y * 2) % ph, ph - ((y * 2) % ph))
    sub_edge = np.minimum(sub_u, sub_v)
    sub_seam = np.exp(-((sub_edge / max(1.0, ts * 0.0045)) ** 2))
    img *= (1.0 - (seam_dark * 0.36) * sub_seam[..., None])

    # Deep primary weld seam
    seam = np.exp(-((edge / max(1.2, ts * 0.0085)) ** 2))
    img *= (1.0 - seam_dark * seam[..., None])

    # Chipped worn metal edges along seams
    chip_n = _fbm(ts, ts, rng, octaves=(8, 24, 48), weights=(0.3, 0.4, 0.3))
    chip = np.exp(-(((edge - ts * 0.015) / max(1.2, ts * 0.009)) ** 2)) * np.clip((chip_n - 0.36) * 2.8, 0, 1)
    img += (edge_lift * 255.0) * chip[..., None]

    # Heavy industrial rivets along panel borders
    if rivets:
        step = max(6, ts // 20)
        inset = max(3, int(ts * 0.026))
        on_u = np.abs(du - inset) < max(1.1, ts * 0.006)
        on_v = np.abs(dv - inset) < max(1.1, ts * 0.006)
        rx = np.abs((xs % step) - step * 0.5) < max(1.1, ts * 0.006)
        ry = np.abs((y % step) - step * 0.5) < max(1.1, ts * 0.006)
        riv = (on_u & ry) | (on_v & rx)
        img[riv] *= 0.54

    # Heavy rust & oil streaks bleeding from seams and blotchy corrosion patches
    if rust_col is not None:
        sn = _fbm(ts, ts, rng, octaves=(6, 18, 42), weights=(0.35, 0.40, 0.25))
        drip = np.exp(-(y % ph) / (ph * 0.40)) * np.clip((sn - 0.40) * 3.0, 0, 1)
        blotch = np.clip((sn - 0.58) * 3.2, 0, 1) * np.exp(-edge / (ts * 0.06))
        r_blend = np.clip((drip * 0.75 + blotch * 0.9) * rust_amt, 0, 0.80)[..., None]
        img = img * (1.0 - r_blend) + rust_col[None, None, :] * r_blend

    return img


def make_atlas(side: str, size: int, seed: int) -> bytes:
    """Create one weathered painterly 4x4 atlas PNG for a ship."""
    rng = np.random.default_rng(seed)
    ts = size // 4
    atlas = np.zeros((size, size, 3), dtype=np.float32)

    def put(tile, arr):
        c, r = tile
        atlas[r * ts:(r + 1) * ts, c * ts:(c + 1) * ts] = np.clip(arr, 0, 255)

    def base_tile(col_a, col_b, grain=5.0):
        n = _fbm(ts, ts, rng)
        t = col_a[None, None, :] * (1 - n[..., None]) + col_b[None, None, :] * n[..., None]
        g_lo = rng.normal(0, grain, (ts // 2, ts // 2, 1)).astype(np.float32)
        t += np.repeat(np.repeat(g_lo, 2, axis=0), 2, axis=1)
        return t

    y, x = np.mgrid[0:ts, 0:ts].astype(np.float32)
    u, v = x / ts, y / ts

    if side == "armada":
        # Weathered oxidised teal & dusty cream lifted just enough to read over black space
        # while keeping heavy rust, scorch marks, welded patches & dark industrial mood
        teal_d  = _hex("#205256")
        teal    = _hex("#317073")
        teal_l  = _hex("#5ea39f")
        cream   = _hex("#dfd1b6")
        cream_d = _hex("#a6967c")
        ochre   = _hex("#c66c35")
        ochre_d = _hex("#853e1b")
        rust    = _hex("#753418")
        rust_d  = _hex("#52220e")
        steel   = _hex("#342d3b")
        steel_d = _hex("#1c1722")
        brass   = _hex("#986838")

        # (0,0) Darker oxidised teal hull with heavy rust, welded patches, scorches & dense panels
        t = base_tile(teal_d, teal_l, grain=5.5)
        t = _add_panels(t, ts, rng, nx=3, ny=4, seam_dark=0.60, edge_lift=0.14, rivets=True,
                        rust_col=rust, rust_amt=0.72, weld_patches=True, patch_col=cream_d, steel_col=steel)
        t = _add_scorch_spots(t, ts, rng, count=4, strength=0.38)
        put(T_PRIMARY, t)

        # (1,0) Heavy ribbed oxidised teal structural plating
        t = base_tile(teal_d, teal, grain=5.0)
        rib = 0.5 + 0.5 * np.sin(v * math.tau * 10)
        t *= (0.74 + 0.30 * rib[..., None])
        t = _add_panels(t, ts, rng, nx=3, ny=4, seam_dark=0.56, edge_lift=0.12, rivets=True,
                        rust_col=rust, rust_amt=0.68, weld_patches=True, patch_col=steel * 1.35)
        t = _add_scorch_spots(t, ts, rng, count=3, strength=0.35)
        put(T_RIBBED, t)

        # (2,0) Heavily weathered dusty cream armour trim with rust streaks & oil grime
        t = base_tile(cream_d, cream, grain=5.5)
        t = _add_panels(t, ts, rng, nx=3, ny=3, seam_dark=0.54, edge_lift=0.10, rivets=True,
                        rust_col=rust, rust_amt=0.62, weld_patches=True, patch_col=teal * 0.95)
        t = _add_scorch_spots(t, ts, rng, count=3, strength=0.32)
        put(T_TRIM, t)

        # (3,0) Worn burnt ochre hazard band (heavily chipped back to dark iron & rust)
        t = base_tile(ochre_d, ochre, grain=5.5)
        band_edge = (v < 0.13) | (v > 0.87)
        t[band_edge] = t[band_edge] * 0.30 + cream * 0.60
        pin = (np.abs(v - 0.15) < 0.024) | (np.abs(v - 0.85) < 0.024)
        t[pin] = steel_d
        chip = _fbm(ts, ts, rng, octaves=(6, 16, 36), weights=(0.3, 0.4, 0.3))
        mask = chip > 0.64
        t[mask] = t[mask] * 0.25 + steel * 0.75
        t = _add_panels(t, ts, rng, nx=3, ny=2, seam_dark=0.52, edge_lift=0.09, rivets=True, rust_col=rust_d, rust_amt=0.65)
        t = _add_scorch_spots(t, ts, rng, count=3, strength=0.36)
        put(T_ACCENT, t)

        # (0,1) Heavy charcoal structural steel & girder framing
        t = base_tile(steel_d, steel * 1.25, grain=5.0)
        t = _add_panels(t, ts, rng, nx=4, ny=4, seam_dark=0.58, edge_lift=0.13, rivets=True, rust_col=rust, rust_amt=0.55)
        put(T_STEEL, t)

        # (1,1) Heat-scorched dark forged nozzle & gun-barrel alloy
        t = base_tile(_hex("#141018"), _hex("#342d3b"), grain=4.5)
        grooves = 0.5 + 0.5 * np.sin(v * math.tau * 16)
        t *= (0.68 + 0.38 * grooves[..., None])
        heat = np.clip((v - 0.50) / 0.50, 0, 1)[..., None]
        t = t * (1 - 0.35 * heat) + ochre_d[None, None, :] * (0.35 * heat)
        t = _add_scorch_spots(t, ts, rng, count=3, strength=0.45)
        put(T_NOZZLE, t)

        # (2,1) Soot-stained industrial radiator cooling louvres
        t = base_tile(_hex("#1b1821"), _hex("#36313d"), grain=4.0)
        slats = np.where((np.sin(u * math.tau * 18) > 0), 1.15, 0.52)
        t *= slats[..., None]
        bar = (np.abs(v - 0.25) < 0.032) | (np.abs(v - 0.75) < 0.032)
        t[bar] = brass * 0.78
        t = _add_scorch_spots(t, ts, rng, count=4, strength=0.42)
        put(T_RADIATOR, t)

        # (3,1) Weathered dark teal hull with chipped ochre + cream livery band
        t = base_tile(teal_d, teal, grain=5.0)
        m_ochre = (v > 0.34) & (v < 0.66)
        m_cream = ((v > 0.26) & (v <= 0.34)) | ((v >= 0.66) & (v < 0.74))
        t[m_ochre] = ochre * 0.88
        t[m_cream] = cream * 0.86
        t = _add_panels(t, ts, rng, nx=3, ny=3, seam_dark=0.58, edge_lift=0.12, rivets=True, rust_col=rust, rust_amt=0.72)
        t = _add_scorch_spots(t, ts, rng, count=3, strength=0.36)
        put(T_BAND, t)

        # (0,2) Bolted blind sensor bulkhead (zero windows!)
        t = base_tile(steel, cream_d * 0.78, grain=5.0)
        t = _add_panels(t, ts, rng, nx=3, ny=3, seam_dark=0.60, edge_lift=0.12, rivets=True, rust_col=rust, rust_amt=0.58)
        slit = (np.abs(v - 0.5) < 0.035) & (u > 0.22) & (u < 0.78)
        t[slit] = _hex("#100c14")
        put(T_BLIND, t)

        # (1,2) Tarnished copper / verdigris conduits & accelerator coils
        t = base_tile(_hex("#5c3a1e"), _hex("#a87540"), grain=5.0)
        coil = 0.5 + 0.5 * np.sin(v * math.tau * 12)
        t *= (0.70 + 0.36 * coil[..., None])
        verd = _fbm(ts, ts, rng, octaves=(6, 16), weights=(0.5, 0.5))
        vm = np.clip((verd - 0.58) * 3.0, 0, 0.48)[..., None]
        t = t * (1 - vm) + teal_l[None, None, :] * vm
        put(T_COIL, t)

        # (2,2) Emissive: Warm burnt-ochre engine glow
        rad = np.sqrt((u - 0.5) ** 2 + (v - 0.5) ** 2) * 2.0
        k = np.clip(1.0 - rad, 0, 1)[..., None]
        t = _hex("#8c3414") * (1 - k) + _hex("#e8923a") * k
        t += _hex("#ffe8b0") * (np.clip(1.0 - rad * 1.45, 0, 1)[..., None] ** 1.6) * 0.60
        put(T_GLOW_ENG, t)

        # (3,2) Emissive: Titan narrow caged reactor slit glow (warm molten amber)
        n = _fbm(ts, ts, rng, octaves=(6, 16, 32), weights=(0.45, 0.35, 0.20))
        t = _hex("#a64416") * (1 - n[..., None]) + _hex("#f2b65c") * n[..., None]
        hot = np.clip(n * 1.3 - 0.35, 0, 1)[..., None]
        t = t * (1 - 0.45 * hot) + _hex("#ffefc4") * (0.45 * hot)
        put(T_GLOW_CORE, t)

        # (0,3) Emissive: Warm amber focus / pulse throat
        rad = np.sqrt((u - 0.5) ** 2 + (v - 0.5) ** 2) * 2.0
        k = np.clip(1.0 - rad * 0.85, 0, 1)[..., None]
        t = _hex("#9e481e") * (1 - k) + _hex("#f5ba5e") * k
        put(T_GLOW_EYE, t)

        # (1,3) Heavily patched salvage hull (mismatched bolted steel, rust & cream plates)
        t = base_tile(teal_d, teal, grain=5.5)
        p1 = ((u > 0.12) & (u < 0.56) & (v > 0.14) & (v < 0.62))
        p2 = ((u > 0.52) & (u < 0.88) & (v > 0.46) & (v < 0.88))
        t[p1] = cream_d * 0.85 + (cream - cream_d) * 0.35
        t[p2] = steel * 1.2 + rust * 0.28
        t = _add_panels(t, ts, rng, nx=3, ny=3, seam_dark=0.64, edge_lift=0.14, rivets=True, rust_col=rust, rust_amt=0.78)
        t = _add_scorch_spots(t, ts, rng, count=4, strength=0.40)
        put(T_PATCH, t)

        # (2,3) Emissive: Subtle warm amber hairline trim
        t = base_tile(_hex("#8a441a"), _hex("#cf743a"), grain=3.0)
        put(T_GLOW_RIM, t)

        # (3,3) Heavily scorched & rusted aft hull plating (near engine exhausts)
        t = base_tile(steel_d, teal_d, grain=5.0)
        t = _add_panels(t, ts, rng, nx=3, ny=4, seam_dark=0.62, edge_lift=0.10, rivets=True, rust_col=rust_d, rust_amt=0.75)
        t = _add_scorch_spots(t, ts, rng, count=6, strength=0.52)
        put(T_SCORCH, t)

    else:
        # HUNTER PALETTE: Split dark obsidian-iron (#1f1a22), high-readability pale desiccated bone
        # edges (#d8cbb2), sinew, and dim/bright crimson (#d45252) eyes & fissures
        obs_d   = _hex("#16111b")
        obs     = _hex("#27202e")
        obs_l   = _hex("#42364d")
        bone_d  = _hex("#827566")
        bone    = _hex("#c7b9a1")
        bone_l  = _hex("#e5d8c0")
        crim_d  = _hex("#6e1a26")
        crim    = _hex("#d45252")
        bruise  = _hex("#522a44")

        # (0,0) Warped & scarred obsidian ship-plating with bone-dust fissures
        t = base_tile(obs_d, obs_l, grain=5.0)
        n = _fbm(ts, ts, rng, (4, 10, 24), (0.45, 0.35, 0.20))
        crack = np.exp(-(((n - 0.5) / 0.028) ** 2))[..., None]
        t = t * (1 - 0.55 * crack) + bone_d[None, None, :] * (0.35 * crack) + crim_d[None, None, :] * (0.28 * crack)
        t = _add_panels(t, ts, rng, nx=3, ny=4, seam_dark=0.65, edge_lift=0.10, rivets=False, rust_col=bruise, rust_amt=0.50)
        put(T_PRIMARY, t)

        # (1,0) Split hull armour exposing dark sinew & crimson fissures
        t = base_tile(obs_d, obs, grain=5.0)
        furrow = np.sin(v * math.tau * 7 + _fbm(ts, ts, rng, (4, 12), (0.6, 0.4)) * 2.8)
        crest = np.clip(furrow, 0, 1)[..., None]
        pit = np.clip(-furrow, 0, 1)[..., None]
        t = t * (0.76 + 0.36 * crest) + bone_d[None, None, :] * (0.18 * (crest ** 3)) + crim_d[None, None, :] * (0.62 * (pit ** 1.6))
        put(T_RIBBED, t)

        # (2,0) Pale desiccated bone ribs & ossified plating (Beksinski texture — pops against black space!)
        t = base_tile(bone_d, bone_l, grain=5.5)
        n = _fbm(ts, ts, rng, octaves=(6, 18, 42), weights=(0.35, 0.4, 0.25))
        crack = np.exp(-(((n - 0.5) / 0.030) ** 2))
        t *= (1.0 - 0.48 * crack[..., None])
        fib = 0.5 + 0.5 * np.sin(u * math.tau * 14 + n * 5.0)
        t *= (0.88 + 0.16 * fib[..., None])
        put(T_TRIM, t)

        # (3,0) Swept thorn/horn gradient: ruptured dark crimson-black root (v=0) -> weathered pale bone blade (v=1)
        g = np.clip(v, 0, 1)[..., None]
        n = _fbm(ts, ts, rng, octaves=(6, 16, 32), weights=(0.4, 0.35, 0.25))
        t = obs_d * ((1 - g) ** 1.5) + bone * (g * (1 - g) * 2.6) + bone_l * (g ** 1.25)
        flute = 0.5 + 0.5 * np.sin(u * math.tau * 8 + n * 2.0)
        t *= (0.76 + 0.32 * flute[..., None])
        root_blood = np.exp(-((v - 0.12) / 0.09) ** 2)[..., None]
        t = t * (1 - 0.55 * root_blood) + crim_d * (0.55 * root_blood)
        put(T_ACCENT, t)

        # (0,1) Torn blackened hull iron (peeled armour petals around breaches)
        t = base_tile(_hex("#141019"), _hex("#342a3d"), grain=5.0)
        t = _add_panels(t, ts, rng, nx=3, ny=3, seam_dark=0.60, edge_lift=0.14, rivets=False, rust_col=crim_d, rust_amt=0.45)
        # Bright torn metallic bevel near top edge (v -> 1) so peeled petals catch rim light!
        tear = np.clip((v - 0.72) / 0.28, 0, 1)[..., None]
        t = t * (1 - 0.45 * tear) + bone[None, None, :] * (0.45 * tear)
        put(T_STEEL, t)

        # (1,1) Ossified bone-ribbed dark alloy (nozzles / claws)
        t = base_tile(obs_d, obs_l, grain=4.5)
        rings = 0.5 + 0.5 * np.sin(v * math.tau * 10)
        t = t * (0.65 + 0.35 * rings[..., None]) + bone[None, None, :] * (0.35 * (rings[..., None] ** 3))
        put(T_NOZZLE, t)

        # (2,1) Tattered bone-veined chitin membrane (fins/wings with pale bone outer edge!)
        t = base_tile(obs_d, bruise, grain=5.0)
        veins = np.exp(-((np.sin(u * math.tau * 6) / 0.20) ** 2))[..., None]
        edge_bone = np.clip((v - 0.76) / 0.24, 0, 1)[..., None]
        t = t * (1 - 0.55 * veins) + bone[None, None, :] * (0.55 * veins)
        t = t * (1 - 0.72 * edge_bone) + bone_l[None, None, :] * (0.72 * edge_bone)
        put(T_RADIATOR, t)

        # (3,1) Warped carapace with creeping bone crust & dim crimson crack
        t = base_tile(obs_d, obs_l, grain=5.5)
        n = _fbm(ts, ts, rng, octaves=(4, 12, 28), weights=(0.4, 0.35, 0.25))
        seam_v = np.exp(-(((v - 0.5 + (n - 0.5) * 0.24) / 0.042) ** 2))[..., None]
        bmask = np.clip((n - 0.54) * 4.0, 0, 1)[..., None]
        t = t * (1 - 0.65 * bmask) + bone[None, None, :] * (0.65 * bmask)
        t = t * (1 - 0.80 * seam_v) + crim[None, None, :] * (0.80 * seam_v)
        put(T_BAND, t)

        # (0,2) Gnarled pale-bone brow hood over eye clusters
        t = base_tile(obs, bone_d, grain=5.0)
        ridge = np.exp(-(((v - 0.35) / 0.18) ** 2))[..., None]
        t = t * (1 - 0.65 * ridge) + bone_l[None, None, :] * (0.65 * ridge)
        put(T_BLIND, t)

        # (1,2) Twisted crimson-black sinew / muscle tendrils growing along hull
        t = base_tile(_hex("#1e1018"), _hex("#692230"), grain=5.0)
        strand = 0.5 + 0.5 * np.sin(u * math.tau * 12 + _fbm(ts, ts, rng, (4, 10), (0.6, 0.4)) * 3.5)
        t *= (0.62 + 0.52 * strand[..., None])
        put(T_COIL, t)

        # (2,2) Emissive: Hunter crimson engine throat
        rad = np.sqrt((u - 0.5) ** 2 + (v - 0.5) ** 2) * 2.0
        k = np.clip(1.0 - rad, 0, 1)[..., None]
        t = _hex("#681420") * (1 - k) + _hex("#e03c3c") * k
        t += _hex("#ff9a88") * (np.clip(1.0 - rad * 1.4, 0, 1)[..., None] ** 1.8) * 0.50
        put(T_GLOW_ENG, t)

        # (3,2) Emissive: Hunter Titan narrow caged crimson reactor slit
        n = _fbm(ts, ts, rng, octaves=(6, 16, 32), weights=(0.45, 0.35, 0.20))
        t = _hex("#6e1020") * (1 - n[..., None]) + _hex("#eb4444") * n[..., None]
        hot = np.clip(n * 1.35 - 0.38, 0, 1)[..., None]
        t = t * (1 - 0.48 * hot) + _hex("#ffb5a6") * (0.48 * hot)
        put(T_GLOW_CORE, t)

        # (0,3) Emissive: Uneven crimson predator eyes
        rad = np.sqrt((u - 0.5) ** 2 + (v - 0.5) ** 2) * 2.0
        k = np.clip(1.0 - rad * 0.85, 0, 1)[..., None]
        t = _hex("#801622") * (1 - k) + _hex("#f24646") * k
        t += _hex("#ffc0b0") * (np.clip(1.0 - rad * 1.65, 0, 1)[..., None] ** 2) * 0.45
        put(T_GLOW_EYE, t)

        # (1,3) Ossified bone creeping over torn dark steel
        t = base_tile(obs_d, obs, grain=5.0)
        n = _fbm(ts, ts, rng, octaves=(4, 12, 24), weights=(0.45, 0.35, 0.20))
        bmask = np.clip((n - 0.42) * 4.5, 0, 1)[..., None]
        t = t * (1 - bmask) + bone_l[None, None, :] * bmask
        put(T_PATCH, t)

        # (2,3) Emissive: DIM crimson rim-fissure glow (subtle smouldering outline against black space!)
        n = _fbm(ts, ts, rng, octaves=(6, 16), weights=(0.55, 0.45))
        t = _hex("#4d1019") * (1 - n[..., None]) + _hex("#b8343c") * n[..., None]
        put(T_GLOW_RIM, t)

        # (3,3) High-contrast pale bone rim-crest (outer edges of Hunter hulls for 60px black-space read!)
        t = base_tile(bone, bone_l, grain=4.5)
        n = _fbm(ts, ts, rng, octaves=(6, 18), weights=(0.5, 0.5))
        crack = np.exp(-(((n - 0.5) / 0.032) ** 2))
        t *= (1.0 - 0.32 * crack[..., None])
        put(T_SCORCH, t)

    img = Image.fromarray(np.uint8(np.clip(atlas, 0, 255)))
    img = img.quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    return buf.getvalue()


# ==============================================================================
# Clean 3D Solid Mesh Builder (Zero cubes — all tapered/chamfered/sculpted!)
# ==============================================================================

def _vnorm(v):
    l = np.linalg.norm(v)
    return v / l if l > 1e-9 else np.array([0.0, 1.0, 0.0])


class ShipBuilder:
    def __init__(self, side: str):
        self.side = side
        self.tris = {0: [], 1: []}

    def _uv_clamp(self, tile, u, v):
        c, r = tile
        pad = 0.014
        span = 0.25 - 2 * pad
        return (c * 0.25 + pad + max(0.0, min(1.0, u)) * span,
                r * 0.25 + pad + max(0.0, min(1.0, v)) * span)

    def add_tri(self, p0, p1, p2, n0, n1, n2, uv0, uv1, uv2, mat=0):
        p0 = np.asarray(p0, dtype=np.float64)
        p1 = np.asarray(p1, dtype=np.float64)
        p2 = np.asarray(p2, dtype=np.float64)
        if np.linalg.norm(np.cross(p1 - p0, p2 - p0)) < 1e-11:
            return
        self.tris[mat].append((p0, p1, p2, n0, n1, n2, uv0, uv1, uv2))

    def loft(self, rings, tile, mat=0, cap_start=True, cap_end=True, smooth=False, uv_v_span=1.0):
        R = [np.asarray(r, dtype=np.float64) for r in rings]
        n_rings = len(R)
        n_seg = len(R[0])
        assert n_rings >= 2

        c0 = R[0].mean(axis=0)
        c1 = R[-1].mean(axis=0)
        mid_r = 0.5 * (R[0][0] + R[1][0])
        mid_c = 0.5 * (R[0].mean(axis=0) + R[1].mean(axis=0))
        test_n = np.cross(R[0][1] - R[0][0], R[1][0] - R[0][0])
        flip = np.dot(test_n, mid_r - mid_c) < 0

        if smooth:
            v_norms = []
            for ri in range(n_rings):
                rn = []
                for k in range(n_seg):
                    t_u = R[ri][(k + 1) % n_seg] - R[ri][(k - 1) % n_seg]
                    if ri == 0:
                        t_v = R[1][k] - R[0][k]
                    elif ri == n_rings - 1:
                        t_v = R[ri][k] - R[ri - 1][k]
                    else:
                        t_v = R[ri + 1][k] - R[ri - 1][k]
                    nv = np.cross(t_u, t_v)
                    if flip:
                        nv = -nv
                    rn.append(_vnorm(nv))
                v_norms.append(rn)

        for ri in range(n_rings - 1):
            v0 = (ri / (n_rings - 1)) * uv_v_span
            v1 = ((ri + 1) / (n_rings - 1)) * uv_v_span
            for k in range(n_seg):
                k2 = (k + 1) % n_seg
                u0 = k / n_seg
                u1 = (k + 1) / n_seg
                p00, p01 = R[ri][k], R[ri][k2]
                p10, p11 = R[ri + 1][k], R[ri + 1][k2]
                if flip:
                    p00, p01, p11, p10 = p01, p00, p10, p11
                    u0, u1 = u1, u0
                t00 = self._uv_clamp(tile, u0, v0)
                t01 = self._uv_clamp(tile, u1, v0)
                t11 = self._uv_clamp(tile, u1, v1)
                t10 = self._uv_clamp(tile, u0, v1)
                if smooth:
                    if flip:
                        n00, n01, n11, n10 = v_norms[ri][k2], v_norms[ri][k], v_norms[ri + 1][k], v_norms[ri + 1][k2]
                    else:
                        n00, n01, n11, n10 = v_norms[ri][k], v_norms[ri][k2], v_norms[ri + 1][k2], v_norms[ri + 1][k]
                    self.add_tri(p00, p01, p11, n00, n01, n11, t00, t01, t11, mat)
                    self.add_tri(p00, p11, p10, n00, n11, n10, t00, t11, t10, mat)
                else:
                    n = _vnorm(np.cross(p01 - p00, p11 - p00))
                    self.add_tri(p00, p01, p11, n, n, n, t00, t01, t11, mat)
                    self.add_tri(p00, p11, p10, n, n, n, t00, t11, t10, mat)

        def cap(ring, is_end):
            ctr = ring.mean(axis=0)
            axis_d = c1 - c0
            if not is_end:
                axis_d = -axis_d
            n_test = np.cross(ring[1] - ctr, ring[0] - ctr)
            rev = np.dot(n_test, axis_d) < 0
            tc = self._uv_clamp(tile, 0.5, 0.5)
            for k in range(n_seg):
                k2 = (k + 1) % n_seg
                a = 2 * math.pi * k / n_seg
                a2 = 2 * math.pi * k2 / n_seg
                ta = self._uv_clamp(tile, 0.5 + 0.45 * math.cos(a), 0.5 + 0.45 * math.sin(a))
                tb = self._uv_clamp(tile, 0.5 + 0.45 * math.cos(a2), 0.5 + 0.45 * math.sin(a2))
                pa, pb = (ring[k], ring[k2]) if rev else (ring[k2], ring[k])
                if not rev:
                    ta, tb = tb, ta
                nf = _vnorm(np.cross(pa - ctr, pb - ctr))
                self.add_tri(ctr, pa, pb, nf, nf, nf, tc, ta, tb, mat)

        if cap_start:
            cap(R[0], False)
        if cap_end:
            cap(R[-1], True)

    def chamfer_ring(self, cx, cy, z, w, h, q=None, warp=None):
        a, b = w * 0.5, h * 0.5
        c = min(a * 0.36, b * 0.36) if q is None else min(q, a * 0.85, b * 0.85)
        pts = [
            (a, -b + c), (a, b - c), (a - c, b), (-a + c, b),
            (-a, b - c), (-a, -b + c), (-a + c, -b), (a - c, -b),
        ]
        out = []
        for idx, (px, py) in enumerate(pts):
            dx, dy = 0.0, 0.0
            if warp is not None:
                dx, dy = warp(idx, px, py, z)
            out.append((cx + px + dx, cy + py + dy, z))
        return out

    def trunk(self, cx, cy, stations, tile, mat=0, cap_start=True, cap_end=True, smooth=False, warp=None):
        rings = [self.chamfer_ring(cx, cy, z, w, h, q, warp=warp) for z, w, h, q in stations]
        self.loft(rings, tile, mat=mat, cap_start=cap_start, cap_end=cap_end, smooth=smooth)

    def lathe(self, cx, cy, stations, N, tile, mat=0, cap_start=True, cap_end=True, smooth=True, phase=0.0, warp=None):
        rings = []
        for st in stations:
            if len(st) == 2:
                z, rx, ry = st[0], st[1], st[1]
            else:
                z, rx, ry = st
            ring = []
            for k in range(N):
                ang = math.tau * k / N + phase
                r_mul = 1.0 if warp is None else warp(ang, z)
                ring.append((cx + rx * r_mul * math.cos(ang), cy + ry * r_mul * math.sin(ang), z))
            rings.append(ring)
        self.loft(rings, tile, mat=mat, cap_start=cap_start, cap_end=cap_end, smooth=smooth)

    def rod(self, a, b, r0, r1, tile, N=6, mat=0, cap=True, smooth=True):
        a = np.asarray(a, dtype=np.float64)
        b = np.asarray(b, dtype=np.float64)
        d = b - a
        l = np.linalg.norm(d)
        if l < 1e-7:
            return
        v = d / l
        ref = np.array([0.0, 1.0, 0.0]) if abs(v[1]) < 0.9 else np.array([1.0, 0.0, 0.0])
        u = _vnorm(np.cross(v, ref))
        w = np.cross(v, u)
        rings = []
        for p, r in ((a, r0), (b, r1)):
            rings.append([p + r * (u * math.cos(math.tau * k / N) + w * math.sin(math.tau * k / N)) for k in range(N)])
        self.loft(rings, tile, mat=mat, cap_start=cap, cap_end=cap, smooth=smooth)

    def tube_path(self, pts, radii, tile, N=5, mat=0, cap=True, smooth=True):
        """Loft a smooth curving organic bone rib or sinew tendril along arbitrary 3D points."""
        P = [np.asarray(p, dtype=np.float64) for p in pts]
        if isinstance(radii, (int, float)):
            radii = [float(radii)] * len(P)
        rings = []
        for i, (p, r) in enumerate(zip(P, radii)):
            if i == 0:
                t = _vnorm(P[1] - P[0])
            elif i == len(P) - 1:
                t = _vnorm(P[-1] - P[-2])
            else:
                t = _vnorm(P[i + 1] - P[i - 1])
            ref = np.array([0.0, 1.0, 0.0]) if abs(t[1]) < 0.9 else np.array([1.0, 0.0, 0.0])
            u = _vnorm(np.cross(t, ref))
            w = np.cross(t, u)
            rings.append([p + r * (u * math.cos(math.tau * k / N) + w * math.sin(math.tau * k / N)) for k in range(N)])
        self.loft(rings, tile, mat=mat, cap_start=cap, cap_end=cap, smooth=smooth)

    def torus(self, cz, major_r, rx, rz, seg_u, seg_v, tile, mat=0, smooth=False, phase_v=0.0, arc=None, warp=None):
        """Sculpted ring (or partial arc) centred at (0, 0, cz) in XY plane."""
        a0, a1 = (0.0, math.tau) if arc is None else arc
        closed = (arc is None)
        rings = []
        steps = seg_u + 1
        for i in range(steps):
            frac = (i % seg_u) / seg_u if closed else i / seg_u
            a = a0 + (a1 - a0) * frac
            ca, sa = math.cos(a), math.sin(a)
            rm = 1.0 if warp is None else warp(a)
            ring = []
            for j in range(seg_v):
                b = math.tau * j / seg_v + phase_v
                rr = major_r * rm + rx * math.cos(b)
                zz = cz + rz * math.sin(b)
                ring.append((rr * ca, rr * sa, zz))
            rings.append(ring)
        self.loft(rings, tile, mat=mat, cap_start=not closed, cap_end=not closed, smooth=smooth)

    def sphere(self, cx, cy, cz, rx, ry, rz, seg_u, seg_v, tile, mat=0, smooth=True):
        rings = []
        for i in range(seg_v + 1):
            phi = -math.pi * 0.5 + math.pi * i / seg_v
            cp = max(0.002, math.cos(phi))
            sp = math.sin(phi)
            ring = [
                (cx + rx * cp * math.cos(math.tau * k / seg_u),
                 cy + ry * cp * math.sin(math.tau * k / seg_u),
                 cz + rz * sp)
                for k in range(seg_u)
            ]
            rings.append(ring)
        self.loft(rings, tile, mat=mat, cap_start=False, cap_end=False, smooth=smooth)

    def swept_fin(self, root_fore, root_aft, tip_fore, tip_aft, thick_root, thick_tip, normal_dir, tile, mat=0):
        rf = np.asarray(root_fore, dtype=np.float64)
        ra = np.asarray(root_aft, dtype=np.float64)
        tf = np.asarray(tip_fore, dtype=np.float64)
        ta = np.asarray(tip_aft, dtype=np.float64)
        nd = _vnorm(np.asarray(normal_dir, dtype=np.float64))

        def section(p_f, p_a, th):
            c1 = p_f * 0.72 + p_a * 0.28
            c2 = p_f * 0.28 + p_a * 0.72
            return [p_f, c1 + nd * (th * 0.5), c2 + nd * (th * 0.42), p_a, c2 - nd * (th * 0.42), c1 - nd * (th * 0.5)]

        self.loft([section(rf, ra, thick_root), section(tf, ta, thick_tip)], tile, mat=mat, cap_start=True, cap_end=True, smooth=False)

    def recessed_nozzle(self, cx, cy, z_front, z_back, r_front, r_back, N=10):
        z_mid = z_front * 0.35 + z_back * 0.65
        z_in = z_front * 0.55 + z_back * 0.45
        self.lathe(cx, cy, [(z_back, r_back * 0.90), (z_back, r_back), (z_mid, r_front * 0.92), (z_front, r_front)],
                   N, T_NOZZLE, mat=0, cap_start=False, cap_end=True, smooth=True)
        self.lathe(cx, cy, [(z_in, r_back * 0.58), (z_back, r_back * 0.88)],
                   N, T_STEEL, mat=0, cap_start=False, cap_end=False, smooth=True)
        self.lathe(cx, cy, [(z_in - 0.004, r_back * 0.56), (z_in + 0.008, r_back * 0.48)],
                   N, T_GLOW_ENG, mat=1, cap_start=True, cap_end=False, smooth=True)

    def turret(self, cx, cy, z, sc=1.0, twin=True):
        self.rod((cx, cy - 0.015 * sc, z), (cx, cy + 0.03 * sc, z), 0.085 * sc, 0.075 * sc, T_STEEL, N=8, smooth=False)
        self.trunk(
            cx, cy + 0.055 * sc,
            [
                (z - 0.095 * sc, 0.13 * sc, 0.068 * sc, 0.025 * sc),
                (z - 0.04 * sc,  0.14 * sc, 0.078 * sc, 0.028 * sc),
                (z + 0.065 * sc, 0.11 * sc, 0.062 * sc, 0.024 * sc),
                (z + 0.095 * sc, 0.08 * sc, 0.044 * sc, 0.016 * sc),
            ],
            T_TRIM if self.side == "armada" else T_PATCH,
            mat=0, smooth=False,
        )
        xs = (-0.032 * sc, 0.032 * sc) if twin else (0.0,)
        for ox in xs:
            by = cy + 0.062 * sc
            self.rod((cx + ox, by, z + 0.06 * sc), (cx + ox, by, z + 0.27 * sc), 0.016 * sc, 0.011 * sc, T_NOZZLE, N=6, smooth=True)
            self.rod((cx + ox, by, z + 0.24 * sc), (cx + ox, by, z + 0.28 * sc), 0.017 * sc, 0.014 * sc,
                     T_ACCENT if self.side == "armada" else T_SCORCH, N=6, smooth=False)

    # ---------- Hunter parasitic-takeover builders ----------

    def rooted_horn(self, base, out_dir, sweep_dir, length, base_r, segs=5, sides=5, tile=T_ACCENT):
        """Gnarled curved horn with a thick flaring root collar pushing out of torn metal."""
        p0 = np.asarray(base, dtype=np.float64)
        od = _vnorm(np.asarray(out_dir, dtype=np.float64))
        sd = _vnorm(np.asarray(sweep_dir, dtype=np.float64))
        # Pull root slightly inward into hull so it feels embedded, flare root wide, then sweep sharply!
        p_in = p0 - od * (base_r * 0.65)
        p1 = p0 + od * (length * 0.42) + sd * (length * 0.26)
        p2 = p0 + od * (length * 0.44) + sd * (length * 0.88)
        rings = []
        for i in range(segs + 1):
            t = i / segs
            if i == 0:
                pos = p_in
                tan = _vnorm(p1 - p_in)
                r = base_r * 1.48  # Thick gnarled root flare!
            else:
                pos = (1 - t) ** 2 * p0 + 2 * (1 - t) * t * p1 + t ** 2 * p2
                tan = _vnorm(2 * (1 - t) * (p1 - p0) + 2 * t * (p2 - p1))
                r = max(0.002, base_r * (1.12 if i == 1 else ((1.0 - t) ** 1.15)))
            ref = np.array([0.0, 1.0, 0.0]) if abs(tan[1]) < 0.9 else np.array([1.0, 0.0, 0.0])
            u = _vnorm(np.cross(tan, ref))
            w = np.cross(tan, u)
            ring = [
                pos + (u * math.cos(math.tau * k / sides) * 1.18 + w * math.sin(math.tau * k / sides) * 0.78) * r
                for k in range(sides)
            ]
            rings.append(ring)
        self.loft(rings, tile, mat=0, cap_start=True, cap_end=True, smooth=True)

    def torn_breach(self, center, out_dir, sweep_dir, main_len, main_r, companions=1, petals=3):
        """A ruptured wound where a cluster of sweeping horns bursts out through torn metal!
        Builds: dim crimson inner split + swollen sinew/root collar + peeled metal flaps +
        one dominant sweeping horn + smaller companion thorns swept in the SAME direction.
        """
        c = np.asarray(center, dtype=np.float64)
        od = _vnorm(np.asarray(out_dir, dtype=np.float64))
        sd = _vnorm(np.asarray(sweep_dir, dtype=np.float64))
        side_v = _vnorm(np.cross(od, sd))
        if np.linalg.norm(side_v) < 0.1:
            side_v = _vnorm(np.cross(od, np.array([0.0, 1.0, 0.0])))
        tang_v = _vnorm(np.cross(side_v, od))

        # 1. Dim crimson glowing fissure bed inside the ruptured hull split
        self.rod(c - tang_v * (main_r * 1.7), c + tang_v * (main_r * 1.7),
                 main_r * 0.42, main_r * 0.36, T_GLOW_RIM, N=5, mat=1)

        # 2. Swollen organic sinew collar around the thick root
        self.rod(c - od * (main_r * 0.4), c + od * (main_r * 0.55),
                 main_r * 1.55, main_r * 1.10, T_COIL, N=6, mat=0)

        # 3. Peeled-back jagged torn metal armour flaps flanking the eruption
        for k in range(petals):
            a = math.tau * k / petals + 0.35
            fdir = _vnorm(side_v * math.cos(a) + tang_v * math.sin(a))
            fnorm = _vnorm(np.cross(od, fdir))
            p_base = c + fdir * (main_r * 0.8) - od * (main_r * 0.2)
            p_tip = c + fdir * (main_r * 2.15) + od * (main_r * 1.35)
            self.swept_fin(
                p_base + fnorm * (main_r * 0.55), p_base - fnorm * (main_r * 0.55),
                p_tip + fnorm * (main_r * 0.18), p_tip - fnorm * (main_r * 0.18),
                main_r * 0.28, main_r * 0.10, fdir, T_STEEL,
            )

        # 4. Dominant giant sweeping bone horn
        self.rooted_horn(c, od, sd, main_len, main_r, segs=5, sides=5, tile=T_ACCENT)

        # 5. Tightly clustered companion thorns swept in the EXACT same direction
        offsets = [
            (tang_v * (main_r * 1.35) + side_v * (main_r * 0.55), 0.64, 0.62, 0.14),
            (-tang_v * (main_r * 1.25) - side_v * (main_r * 0.65), 0.52, 0.54, -0.16),
            (side_v * (main_r * 1.35) - tang_v * (main_r * 0.45), 0.44, 0.48, 0.22),
        ]
        for j in range(min(companions, len(offsets))):
            off, l_mul, r_mul, tilt = offsets[j]
            od2 = _vnorm(od + side_v * tilt)
            self.rooted_horn(c + off, od2, sd, main_len * l_mul, main_r * r_mul, segs=4, sides=5, tile=T_ACCENT)

    def bone_rib(self, z, rx, ry, a_start, a_end, thickness, cx=0.0, cy=0.0, segs=6, z_skew=0.0, tile=T_SCORCH):
        """Pale bone rib curving over warped hull plating (adds parasitic horror + black-space edge read!)."""
        pts = []
        rads = []
        for i in range(segs + 1):
            t = i / segs
            a = a_start + (a_end - a_start) * t
            lift = 1.0 + 0.08 * math.sin(t * math.pi)
            pts.append((cx + rx * lift * math.cos(a), cy + ry * lift * math.sin(a), z + z_skew * (t - 0.5)))
            rads.append(thickness * (0.55 + 0.55 * math.sin(t * math.pi)))
        self.tube_path(pts, rads, tile, N=5, mat=0, cap=True, smooth=True)

    def uneven_eyes(self, eyes, brow_center=None, brow_size=None):
        """Cluster of uneven-sized glowing crimson eyes tucked under a warped pale-bone brow."""
        if brow_center is not None and brow_size is not None:
            bx, by, bz = brow_center
            bw, bh, bd = brow_size
            self.trunk(
                bx, by,
                [
                    (bz - bd * 0.6, bw * 1.15, bh * 0.9, bh * 0.3),
                    (bz + bd * 0.15, bw * 1.05, bh * 0.85, bh * 0.28),
                    (bz + bd * 0.65, bw * 0.65, bh * 0.5, bh * 0.18),
                ],
                T_BLIND, mat=0,
            )
        for ex, ey, ez, rx, ry, rz in eyes:
            self.sphere(ex, ey, ez, rx, ry, rz, 7, 5, T_GLOW_EYE, mat=1, smooth=True)

    def tri_count(self):
        return len(self.tris[0]) + len(self.tris[1])


# ==============================================================================
# Five Distinct Ship Classes (Armada + Hunter)
# ==============================================================================

def build_corvette(side: str) -> ShipBuilder:
    """Class 1: CORVETTE — Slimmer needle dart with three sharply swept arrow-fletching fins, twin cannons, 1 engine."""
    b = ShipBuilder(side)
    arm = (side == "armada")

    # 1. Razor-slim needle fuselage (z = -0.44 to +0.50, total length 0.94, max radius only 0.076 -> >6:1 needle!)
    warp = None if arm else (lambda ang, z: 1.0 + 0.09 * math.sin(ang * 2 + z * 5.0))
    b.lathe(
        0, 0,
        [
            (-0.44, 0.056, 0.052),
            (-0.32, 0.074, 0.066),
            (-0.12, 0.078, 0.068),
            ( 0.08, 0.072, 0.062),
            ( 0.24, 0.052, 0.044),
            ( 0.37, 0.028, 0.024),
            ( 0.50, 0.007, 0.006),
        ],
        10, T_PRIMARY, mat=0, smooth=False, phase=math.pi / 10, warp=warp,
    )

    # Stepped weathered armour sleeves & worn ochre nose band (zero windows!)
    b.lathe(0, 0, [(-0.22, 0.084, 0.074), (-0.06, 0.084, 0.074)], 10, T_PATCH if arm else T_RIBBED, mat=0, smooth=False, phase=math.pi / 10)
    b.lathe(0, 0, [(0.21, 0.060, 0.052), (0.31, 0.042, 0.036)], 10, T_ACCENT if arm else T_TRIM, mat=0, smooth=False, phase=math.pi / 10)
    # Aft soot-scorched engine shroud
    b.lathe(0, 0, [(-0.42, 0.068, 0.064), (-0.30, 0.080, 0.072)], 10, T_SCORCH if arm else T_STEEL, mat=0, smooth=False, phase=math.pi / 10)

    # Slim unmanned dorsal sensor spine & ventral keel
    b.trunk(
        0, 0.068,
        [
            (-0.30, 0.042, 0.024, 0.009),
            (-0.08, 0.050, 0.030, 0.011),
            ( 0.14, 0.038, 0.022, 0.008),
            ( 0.26, 0.020, 0.014, 0.005),
        ],
        T_BLIND if arm else T_STEEL, mat=0,
    )

    # 2. THREE RAZOR-SWEPT ARROW-FLETCHING FINS (swept sharply aft past the nozzle!)
    fin_angles = [math.radians(90), math.radians(-16), math.radians(196)]
    for idx, ang in enumerate(fin_angles):
        ca, sa = math.cos(ang), math.sin(ang)
        nx, ny = -sa, ca
        span = 0.30 if idx > 0 else 0.26
        r_root = 0.060
        b.swept_fin(
            (ca * r_root, sa * r_root, -0.02), (ca * r_root, sa * r_root, -0.37),
            (ca * span,   sa * span,   -0.33), (ca * span,   sa * span,   -0.48),
            0.024, 0.008, (nx, ny, 0.0), T_TRIM if arm else T_RADIATOR,
        )
        # Leading-edge wear strip (ochre on Armada, pale high-contrast bone rim on Hunter!)
        b.rod(
            (ca * r_root, sa * r_root, -0.02), (ca * span, sa * span, -0.33),
            0.011, 0.008, T_ACCENT if arm else T_SCORCH, N=5,
        )

    # 3. Twin sleek cheek-mounted autocannons hugging the needle body
    for sx in (-1, 1):
        b.trunk(
            sx * 0.066, -0.010,
            [
                (-0.08, 0.032, 0.030, 0.009),
                ( 0.14, 0.028, 0.026, 0.008),
                ( 0.22, 0.020, 0.018, 0.006),
            ],
            T_STEEL, mat=0,
        )
        b.rod((sx * 0.066, -0.009, 0.20), (sx * 0.066, -0.009, 0.44), 0.009, 0.0065, T_NOZZLE, N=6)
        b.rod((sx * 0.066, -0.009, 0.40), (sx * 0.066, -0.009, 0.445), 0.010, 0.0085, T_ACCENT if arm else T_SCORCH, N=6)
        b.rod((sx * 0.060, 0.036, -0.04), (sx * 0.058, 0.032, -0.38), 0.008, 0.008, T_COIL, N=5)

    # 4. Single recessed stern engine bell (ahead of hp_engine z=-0.52)
    b.recessed_nozzle(0, 0, -0.38, -0.49, 0.068, 0.078, N=10)

    # 5. Hunter (~20% taken over): ONE asymmetric dorsal-starboard rupture with clustered swept horns,
    # creeping bone spine + sinew, uneven crimson eyes, pale bone nose edge & dim crimson rim slit
    if not arm:
        # Uneven crimson predator eyes near bow (one larger starboard slit + tiny port eye)
        b.uneven_eyes(
            [
                ( 0.018, 0.058, 0.23, 0.026, 0.016, 0.034),
                (-0.022, 0.052, 0.27, 0.014, 0.011, 0.019),
            ],
            brow_center=(0.0, 0.066, 0.23), brow_size=(0.082, 0.032, 0.09),
        )
        # Pale bone spine ridge along dorsal needle edge (reads sharply against black space!)
        b.tube_path(
            [(0.0, 0.042, 0.36), (0.01, 0.082, 0.14), (-0.005, 0.088, -0.08), (0.0, 0.082, -0.30)],
            [0.009, 0.015, 0.017, 0.012], T_SCORCH, N=5,
        )
        # 2 asymmetric pale bone ribs gripping the needle midsection + sinew tendril
        b.bone_rib( 0.04, 0.086, 0.074, math.radians(-30), math.radians(140), 0.013, z_skew=0.04)
        b.bone_rib(-0.14, 0.088, 0.076, math.radians(15),  math.radians(200), 0.014, z_skew=-0.04)
        b.tube_path([(0.06, 0.04, 0.20), (0.075, 0.01, 0.02), (0.07, -0.03, -0.22)], [0.009, 0.013, 0.010], T_COIL, N=4)
        # Subtle dim crimson flank fissure seam (reads on black space!)
        b.rod((-0.076, 0.012, -0.24), (-0.054, 0.010, 0.20), 0.007, 0.005, T_GLOW_RIM, N=4, mat=1)
        # ONE dramatic asymmetric ruptured breach on starboard-dorsal shoulder -> 1 large swept horn + 1 companion
        b.torn_breach((0.052, 0.054, 0.03), (0.62, 0.78, -0.08), (0.18, 0.22, -1.0), main_len=0.29, main_r=0.026, companions=1, petals=3)

    return b


def build_destroyer(side: str) -> ShipBuilder:
    """Class 2: DESTROYER — Two clearly parallel prongs ~50% of ship length with wide open gap, compact aft body, tall dorsal fin."""
    b = ShipBuilder(side)
    arm = (side == "armada")

    # Total length: z = -0.66 to +0.72 = 1.38.
    # Rear compact body: z = -0.66 to +0.02 (0.68 = 49% of length).
    # Two parallel forward prongs: z = +0.02 to +0.72 (0.70 = 51% of length)!
    warp = None if arm else (lambda idx, px, py, z: (0.014 * math.sin(z * 6 + idx), 0.010 * math.cos(z * 5 - idx)))

    # 1. Compact heavy aft engineering body (z = -0.66 to +0.04)
    b.trunk(
        0, 0,
        [
            (-0.66, 0.26, 0.21, 0.060),
            (-0.52, 0.36, 0.26, 0.075),
            (-0.20, 0.40, 0.28, 0.080),
            ( 0.00, 0.44, 0.26, 0.072),
            ( 0.06, 0.36, 0.19, 0.052),
        ],
        T_PRIMARY, mat=0, warp=warp,
    )
    # Heavy transverse yoke collar anchoring the parallel prongs
    b.trunk(0, 0, [(-0.14, 0.46, 0.29, 0.078), (0.03, 0.47, 0.27, 0.072)], T_BAND if arm else T_RIBBED, mat=0, warp=warp)
    # Aft scorched & patched bulkhead collar
    b.trunk(0, 0, [(-0.54, 0.38, 0.27, 0.075), (-0.38, 0.40, 0.28, 0.078)], T_PATCH if arm else T_STEEL, mat=0)
    # Ventral capacitor keel
    b.swept_fin((0, -0.13, -0.02), (0, -0.12, -0.56), (0, -0.25, -0.16), (0, -0.24, -0.50), 0.056, 0.020, (1, 0, 0), T_STEEL)

    # 2. TWO CLEARLY PARALLEL FORWARD PRONGS (HALF THE SHIP'S LENGTH, WIDE OPEN GAP!)
    # Prongs centred at x = +/- 0.185, width = 0.082 -> inner gap = 0.288 (super clear open slot!)
    for sx in (-1, 1):
        px = sx * 0.185
        # Keep prongs strictly parallel in X along their entire length z = -0.04..+0.72!
        pwarp = None
        if not arm and sx > 0:
            # Starboard prong partially warped & split on Hunter while staying parallel!
            pwarp = lambda idx, x0, y0, z: (0.008 * math.sin(z * 9 + idx), 0.010 * math.cos(z * 8 + idx))
        b.trunk(
            px, 0,
            [
                (-0.06, 0.092, 0.125, 0.026),
                ( 0.04, 0.084, 0.116, 0.024),
                ( 0.36, 0.082, 0.106, 0.022),
                ( 0.66, 0.080, 0.096, 0.020),
                ( 0.72, 0.056, 0.068, 0.016),
            ],
            T_PRIMARY, mat=0, warp=pwarp,
        )
        # Parallel weathered armour sleeves & worn ochre emitter collars
        b.trunk(px, 0, [(0.16, 0.094, 0.124, 0.026), (0.28, 0.094, 0.124, 0.026)], T_TRIM, mat=0)
        b.trunk(px, 0, [(0.54, 0.090, 0.110, 0.024), (0.65, 0.088, 0.106, 0.022)], T_ACCENT if arm else T_BAND, mat=0)
        # Inward-facing magnetic pulse accelerator coils lining the open gap
        for kz in (0.14, 0.30, 0.46, 0.60):
            b.rod((px - sx * 0.044, 0.0, kz - 0.032), (px - sx * 0.044, 0.0, kz + 0.032), 0.020, 0.020, T_COIL, N=6)
        for gz in (0.22, 0.38, 0.53):
            b.rod((px - sx * 0.046, 0.0, gz - 0.032), (px - sx * 0.046, 0.0, gz + 0.032),
                  0.010, 0.010, T_GLOW_EYE if arm else T_GLOW_RIM, N=4, mat=1)
        # Heavy outer rail conduit (pale bone rim edge on Hunter so parallel prongs pop against black space!)
        b.rod((px + sx * 0.046, 0.026, -0.34), (px + sx * 0.044, 0.020, 0.66),
              0.012, 0.010, T_STEEL if arm else T_SCORCH, N=5)

    # Pulse laser emitter throat nestled cleanly at the base of the open gap (z = 0.04..0.16)
    b.lathe(0, 0, [(0.02, 0.082), (0.11, 0.070), (0.15, 0.050)], 10, T_NOZZLE, mat=0, smooth=True)
    b.sphere(0, 0, 0.13, 0.044, 0.044, 0.028, 10, 6, T_GLOW_EYE, mat=1, smooth=True)

    # 3. TALL SWEPT DORSAL FIN ON THE AFT BODY
    b.swept_fin(
        (0, 0.13, -0.06), (0, 0.12, -0.56),
        (0, 0.49, -0.30), (0, 0.46, -0.60),
        0.068, 0.018, (1, 0, 0), T_TRIM if arm else T_RADIATOR,
    )
    b.rod((0, 0.14, -0.06), (0, 0.48, -0.30), 0.028, 0.015, T_STEEL if arm else T_SCORCH, N=6)
    b.swept_fin(
        (0, 0.39, -0.23), (0, 0.37, -0.57),
        (0, 0.50, -0.30), (0, 0.47, -0.61),
        0.032, 0.012, (1, 0, 0), T_ACCENT if arm else T_SCORCH,
    )
    if arm:
        b.rod((0, 0.47, -0.46), (0, 0.47, -0.64), 0.011, 0.006, T_STEEL, N=5)

    # Compact aft stabilizer stubs
    for sx in (-1, 1):
        b.swept_fin(
            (sx * 0.17, -0.02, -0.26), (sx * 0.15, -0.02, -0.58),
            (sx * 0.32, -0.05, -0.44), (sx * 0.30, -0.05, -0.62),
            0.040, 0.014, (0, 1, 0), T_RADIATOR,
        )
        if not arm:
            b.rod((sx * 0.17, -0.02, -0.26), (sx * 0.32, -0.05, -0.44), 0.013, 0.010, T_SCORCH, N=5)

    # 4. Stern engine cluster (ahead of hp_engine z=-0.75)
    b.recessed_nozzle(0, 0, -0.58, -0.71, 0.120, 0.136, N=12)
    for sx in (-1, 1):
        b.rod((sx * 0.145, 0.0, -0.54), (sx * 0.145, 0.0, -0.66), 0.038, 0.044, T_NOZZLE, N=8)

    # 5. Hunter (~35% taken over): split starboard yoke & dorsal shoulder with 2 asymmetric clustered breaches,
    # pale bone ribs crawling onto the aft hull & fin, sinew cables bridging into the starboard prong, 3 uneven eyes
    if not arm:
        b.uneven_eyes(
            [
                ( 0.034, 0.135, 0.03, 0.042, 0.026, 0.046),
                (-0.048, 0.125, 0.05, 0.026, 0.018, 0.030),
                ( 0.088, 0.112, 0.07, 0.018, 0.014, 0.022),
            ],
            brow_center=(0.01, 0.150, 0.02), brow_size=(0.24, 0.055, 0.14),
        )
        # Curved pale bone ribs gripping aft carapace & dorsal crest
        for rz, a0, a1 in [(-0.08, -25, 165), (-0.26, -15, 195), (-0.44, 10, 175)]:
            b.bone_rib(rz, 0.235, 0.165, math.radians(a0), math.radians(a1), 0.022, z_skew=0.06)
        # Organic sinew strands creeping from yoke breach out onto the starboard prong
        b.tube_path(
            [(0.18, 0.09, -0.22), (0.22, 0.08, 0.04), (0.23, 0.05, 0.34), (0.21, 0.03, 0.58)],
            [0.018, 0.022, 0.018, 0.012], T_COIL, N=5,
        )
        # Dim crimson seam along port aft flank for black-space silhouette clarity
        b.rod((-0.215, 0.02, -0.48), (-0.225, 0.03, 0.02), 0.012, 0.010, T_GLOW_RIM, N=4, mat=1)

        # Asymmetric clustered eruptions swept fiercely rearward along ONE direction (-Z, +Y/out)!
        b.torn_breach((0.18, 0.10, -0.05), (0.68, 0.72, -0.10), (0.22, 0.24, -1.0), main_len=0.46, main_r=0.042, companions=2, petals=3)
        b.torn_breach((-0.17, -0.06, -0.24), (-0.85, -0.35, -0.15), (-0.25, -0.10, -1.0), main_len=0.34, main_r=0.032, companions=1, petals=3)
        # Single dramatic curved bone spur bursting out of the top of the dorsal fin
        b.rooted_horn((0.0, 0.42, -0.32), (0.08, 0.78, -0.45), (0.04, 0.18, -1.0), 0.34, 0.030, segs=4, sides=5)

    return b


def build_cruiser(side: str) -> ShipBuilder:
    """Class 3: CRUISER — APPROVED SHAPE kept: rounded capsule, huge midship torus ring + 4 spokes, 2 flat rear radiator wings."""
    b = ShipBuilder(side)
    arm = (side == "armada")

    # 1. Rounded industrial pressure-capsule central hull (z = -0.70 to +0.72, length 1.42)
    warp = None if arm else (lambda ang, z: 1.0 + 0.07 * math.sin(ang * 3 + z * 4.5))
    c_seg = 14 if arm else 12
    b.lathe(
        0, 0,
        [
            (-0.68, 0.125), (-0.56, 0.158), (-0.34, 0.165), (-0.14, 0.152),
            ( 0.02, 0.172), ( 0.18, 0.156), ( 0.44, 0.158), ( 0.58, 0.132),
            ( 0.67, 0.082), ( 0.71, 0.024),
        ],
        c_seg, T_PRIMARY, mat=0, smooth=True, warp=warp,
    )
    b.lathe(0, 0, [(0.24, 0.170), (0.42, 0.170)], c_seg, T_BAND if arm else T_RIBBED, mat=0, smooth=False)
    b.lathe(0, 0, [(-0.48, 0.174), (-0.32, 0.174)], c_seg, T_PATCH, mat=0, smooth=False)
    b.lathe(0, 0, [(0.54, 0.145), (0.64, 0.104)], c_seg, T_BLIND, mat=0, smooth=False)

    for sy in (-1, 1):
        b.trunk(
            0, sy * 0.162,
            [(-0.56, 0.068, 0.036, 0.012), (0.02, 0.082, 0.042, 0.014), (0.50, 0.060, 0.032, 0.011)],
            T_STEEL if arm else T_SCORCH, mat=0,
        )
    b.lathe(0, 0, [(0.67, 0.068), (0.72, 0.052), (0.74, 0.032)], 8, T_STEEL, mat=0, smooth=False)

    # 2. MASSIVE SIGNATURE TORUS RING (z = +0.02, R = 0.47)
    ring_z = 0.02
    ring_r = 0.47
    rwarp = None if arm else (lambda a: 1.0 + 0.045 * math.sin(a * 3 + 0.6))
    r_u, r_v = (20, 8) if arm else (16, 6)
    b.torus(ring_z, ring_r, 0.068, 0.082, r_u, r_v, T_TRIM if arm else T_PRIMARY, mat=0, smooth=False, phase_v=math.pi / r_v, warp=rwarp)
    b.torus(ring_z, ring_r - 0.062, 0.022, 0.036, r_u, 4, T_STEEL, mat=0, smooth=False)
    # On Hunter: pale bone outer crest + dim crimson inner seam around the ring so the signature ring pops on black space!
    if not arm:
        b.torus(ring_z, ring_r + 0.066, 0.016, 0.020, 16, 4, T_SCORCH, mat=0, smooth=False, warp=rwarp)
        b.torus(ring_z + 0.04, ring_r - 0.052, 0.011, 0.011, 16, 4, T_GLOW_RIM, mat=1, smooth=False)

    # Eight missile salvo launch pods mounted around the torus ring
    pod_n = 6 if arm else 5
    for k in range(8):
        a = k * math.pi / 4
        ca, sa = math.cos(a), math.sin(a)
        pr = ring_r + 0.048
        b.rod((ca * pr, sa * pr, ring_z - 0.065), (ca * pr, sa * pr, ring_z + 0.095),
              0.036, 0.032, T_ACCENT if arm else T_TRIM, N=pod_n, smooth=False)
        b.rod((ca * pr, sa * pr, ring_z + 0.092), (ca * pr, sa * pr, ring_z + 0.104),
              0.018, 0.016, T_GLOW_EYE if arm else T_GLOW_RIM, N=4, mat=1)

    # 3. Four heavy diagonal structural spokes
    for k in range(4):
        a = k * math.pi / 2 + math.pi / 4
        ca, sa = math.cos(a), math.sin(a)
        b.rod((ca * 0.14, sa * 0.14, ring_z), (ca * (ring_r - 0.04), sa * (ring_r - 0.04), ring_z),
              0.036, 0.030, T_STEEL if arm else T_TRIM, N=5, smooth=False)
        b.rod((ca * 0.14, sa * 0.14, ring_z - 0.14), (ca * (ring_r - 0.05), sa * (ring_r - 0.05), ring_z - 0.02),
              0.018, 0.016, T_COIL, N=4, smooth=False)

    # 4. TWO WIDE FLAT RADIATOR WINGS AT THE BACK
    for sx in (-1, 1):
        b.swept_fin(
            (sx * 0.14, 0.02, -0.22), (sx * 0.13, 0.02, -0.64),
            (sx * 0.50, 0.10, -0.34), (sx * 0.48, 0.10, -0.68),
            0.036, 0.016, (0, 1, 0), T_RADIATOR,
        )
        b.rod((sx * 0.14, 0.02, -0.22), (sx * 0.50, 0.10, -0.34), 0.018, 0.014, T_TRIM if arm else T_SCORCH, N=5)
        b.rod((sx * 0.50, 0.10, -0.34), (sx * 0.48, 0.10, -0.68), 0.018, 0.018, T_ACCENT if arm else T_SCORCH, N=5)

    for sy in (-1, 1):
        b.swept_fin(
            (0, sy * 0.14, -0.28), (0, sy * 0.13, -0.64),
            (0, sy * 0.30, -0.44), (0, sy * 0.28, -0.68),
            0.030, 0.012, (1, 0, 0), T_STEEL if arm else T_RADIATOR,
        )

    # 5. Heavy stern drive nozzle (ahead of hp_engine z=-0.81)
    b.recessed_nozzle(0, 0, -0.64, -0.77, 0.135, 0.155, N=10)

    # 6. Hunter (~50% taken over): parasitic bone ribs & sinew overtaking half the capsule & ring,
    # TWO asymmetric sweeping clusters of huge horns (NOT 8 even radial spikes!), uneven bow eyes!
    if not arm:
        b.uneven_eyes(
            [
                (-0.028, 0.132, 0.45, 0.048, 0.030, 0.052),
                ( 0.056, 0.118, 0.48, 0.028, 0.020, 0.032),
                (-0.078, 0.095, 0.51, 0.018, 0.015, 0.022),
            ],
            brow_center=(0.0, 0.150, 0.43), brow_size=(0.22, 0.055, 0.14),
        )
        # Pale bone rib cage clasping the forward & mid capsule
        for rz, a0, a1 in [(0.34, -30, 190), (0.18, -10, 210), (-0.24, 140, 350)]:
            b.bone_rib(rz, 0.188, 0.185, math.radians(a0), math.radians(a1), 0.022, segs=5, z_skew=0.06)
        # Thick sinew cables spiralling from capsule across spokes onto the ring
        b.tube_path(
            [(0.12, 0.12, 0.36), (0.16, 0.15, 0.10), (0.34, 0.33, 0.03), (0.48, 0.12, -0.02)],
            [0.018, 0.024, 0.022, 0.018], T_COIL, N=4,
        )
        b.tube_path(
            [(-0.14, -0.09, 0.24), (-0.18, -0.14, 0.04), (-0.38, -0.28, 0.01), (-0.48, -0.08, -0.05)],
            [0.016, 0.022, 0.020, 0.016], T_COIL, N=4,
        )
        # TWO dramatic asymmetric breaches on the ring -> huge swept horns curving backward in ONE direction!
        a1 = math.radians(38)
        b.torn_breach((math.cos(a1) * (ring_r + 0.02), math.sin(a1) * (ring_r + 0.02), ring_z),
                      (math.cos(a1), math.sin(a1), 0.05), (0.28, 0.22, -1.0), main_len=0.56, main_r=0.046, companions=1, petals=3)
        a2 = math.radians(212)
        b.torn_breach((math.cos(a2) * (ring_r + 0.02), math.sin(a2) * (ring_r + 0.02), ring_z),
                      (math.cos(a2), math.sin(a2), 0.05), (-0.28, -0.18, -1.0), main_len=0.48, main_r=0.040, companions=1, petals=2)
        # One dorsal breach right behind the bow eyes sweeping back over the ring
        b.torn_breach((0.08, 0.15, 0.28), (0.35, 0.92, -0.05), (0.12, 0.22, -1.0), main_len=0.38, main_r=0.034, companions=1, petals=2)

    return b


def build_battleship(side: str) -> ShipBuilder:
    """Class 4: BATTLESHIP — APPROVED SHAPE kept: wide crosswise hammerhead, heavy spine, 3 superfiring turrets, side sponsons, 3 engines."""
    b = ShipBuilder(side)
    arm = (side == "armada")

    # 1. Heavy armoured central warship spine (z = -0.84 to +0.58)
    warp = None if arm else (lambda idx, px, py, z: (0.018 * math.sin(z * 5 + idx), 0.014 * math.cos(z * 4 - idx)))
    b.trunk(
        0, 0,
        [
            (-0.84, 0.44, 0.38, 0.09), (-0.68, 0.54, 0.46, 0.11),
            (-0.18, 0.56, 0.48, 0.11), ( 0.32, 0.52, 0.45, 0.10),
            ( 0.56, 0.48, 0.38, 0.09),
        ],
        T_PRIMARY, mat=0, warp=warp,
    )
    for za, zb, tile in [(-0.48, -0.34, T_PATCH if arm else T_RIBBED), (0.14, 0.28, T_BAND if arm else T_PATCH)]:
        b.trunk(0, 0, [(za, 0.59, 0.50, 0.11), (zb, 0.59, 0.50, 0.11)], tile, mat=0)
    # Aft soot-scorched engine compartment framing
    b.trunk(0, 0, [(-0.82, 0.48, 0.41, 0.095), (-0.64, 0.56, 0.47, 0.11)], T_SCORCH if arm else T_STEEL, mat=0)
    b.trunk(0, -0.25, [(-0.74, 0.22, 0.10, 0.03), (-0.10, 0.26, 0.12, 0.035), (0.48, 0.20, 0.09, 0.03)], T_STEEL, mat=0)

    # 2. WIDE CROSSWISE HAMMERHEAD BOW (x = -0.68 to +0.68, z = +0.44 to +0.88)
    def hammer_ring(x, z_f, z_b, h, q):
        zc = 0.5 * (z_f + z_b)
        dz = 0.5 * (z_f - z_b)
        hy = h * 0.5
        c = min(q, dz * 0.7, hy * 0.7)
        if not arm and x > 0.15:
            # Subtle asymmetric parasitic swelling on starboard hammerhead wing
            hy *= 1.07
            dz *= 1.05
        return [
            (x, -hy + c, zc + dz), (x, hy - c, zc + dz), (x, hy, zc + dz - c),
            (x, hy, zc - dz + c), (x, hy - c, zc - dz), (x, -hy + c, zc - dz),
            (x, -hy, zc - dz + c), (x, -hy, zc + dz - c),
        ]

    h_stations = [
        (-0.68, 0.72, 0.52, 0.18, 0.05), (-0.56, 0.84, 0.48, 0.30, 0.07),
        (-0.24, 0.88, 0.44, 0.36, 0.08), ( 0.24, 0.88, 0.44, 0.36, 0.08),
        ( 0.56, 0.84, 0.48, 0.30, 0.07), ( 0.68, 0.72, 0.52, 0.18, 0.05),
    ]
    b.loft([hammer_ring(*st) for st in h_stations], T_PRIMARY, mat=0)

    # Sculpted hammerhead dorsal brow armour & blast-deflector ribs (ZERO windows!)
    b.trunk(0, 0.195, [(0.48, 0.42, 0.085, 0.028), (0.64, 0.46, 0.095, 0.032), (0.80, 0.34, 0.068, 0.024)],
            T_TRIM if arm else T_PATCH, mat=0)
    for sx in (-1, 1):
        b.loft([hammer_ring(sx * 0.26, 0.90, 0.64, 0.32, 0.07), hammer_ring(sx * 0.54, 0.86, 0.60, 0.27, 0.06)],
               T_ACCENT if arm else T_TRIM, mat=0)
        b.trunk(sx * 0.42, 0.165, [(0.52, 0.16, 0.065, 0.022), (0.76, 0.13, 0.052, 0.018)], T_STEEL if arm else T_SCORCH, mat=0)
        b.lathe(sx * 0.58, 0.0, [(0.48, 0.085), (0.76, 0.072), (0.82, 0.042)], 8, T_BLIND, mat=0, smooth=False)
        b.rod((sx * 0.46, 0.0, 0.52), (sx * 0.26, 0.0, 0.22), 0.055, 0.065, T_STEEL, N=6)

    # 3. THREE SUPERFIRING DORSAL GUN TURRETS IN A ROW
    b.trunk(0, 0.24, [(-0.22, 0.28, 0.11, 0.035), (0.16, 0.26, 0.10, 0.032)], T_STEEL if arm else T_PRIMARY, mat=0)
    for tz, ty, sc in [(0.34, 0.245, 1.08), (-0.02, 0.305, 1.22), (-0.38, 0.255, 1.08)]:
        b.turret(0, ty, tz, sc=sc, twin=True)

    b.trunk(0, 0.25, [(-0.74, 0.22, 0.14, 0.04), (-0.58, 0.24, 0.17, 0.045), (-0.50, 0.18, 0.13, 0.035)], T_BLIND, mat=0)

    # 4. HEAVY SIDE SPONSONS
    for sx in (-1, 1):
        b.trunk(
            sx * 0.39, -0.04,
            [(-0.62, 0.17, 0.18, 0.045), (-0.46, 0.22, 0.22, 0.055), (0.12, 0.22, 0.22, 0.055), (0.26, 0.15, 0.16, 0.040)],
            T_PATCH if arm else T_RIBBED, mat=0,
        )
        for bz in (-0.28, -0.02):
            b.rod((sx * 0.46, -0.04, bz), (sx * 0.56, -0.04, bz + 0.05), 0.022, 0.016, T_NOZZLE, N=6)
        b.swept_fin(
            (sx * 0.44, 0.06, -0.18), (sx * 0.42, 0.06, -0.58),
            (sx * 0.56, 0.14, -0.34), (sx * 0.54, 0.14, -0.62),
            0.032, 0.012, (0, 1, 0), T_RADIATOR,
        )
        if not arm:
            # Pale bone outer rim edge on sponson & wing so silhouette pops cleanly against black space!
            b.rod((sx * 0.50, -0.04, -0.52), (sx * 0.50, -0.04, 0.18), 0.020, 0.018, T_SCORCH, N=5)

    # 5. THREE BIG ENGINES AT STERN (ahead of hp_engine z=-1.01)
    for ex, ey in [(0.0, 0.11), (-0.19, -0.11), (0.19, -0.11)]:
        b.recessed_nozzle(ex, ey, -0.78, -0.96, 0.125, 0.148, N=10)

    # 6. Hunter (~70% taken over!): fractured prow brow with 4 uneven crimson eyes, massive pale-bone rib cage
    # clamping spine & sponsons, sinew bundles, pale bone rim along hammerhead brow, and 3 dramatic asymmetric
    # sweeping horn clusters bursting out through torn metal roots!
    if not arm:
        # 4 uneven crimson predator eyes scattered across the split hammerhead brow
        b.uneven_eyes(
            [
                ( 0.34, 0.08, 0.87, 0.068, 0.036, 0.048),
                ( 0.18, 0.12, 0.89, 0.034, 0.024, 0.032),
                (-0.28, 0.06, 0.87, 0.052, 0.030, 0.042),
                (-0.44, 0.09, 0.84, 0.026, 0.018, 0.026),
            ],
            brow_center=(0.04, 0.15, 0.83), brow_size=(0.95, 0.065, 0.16),
        )
        # Pale bone crest hugging the front/top edge of the hammerhead (reads brightly against black space!)
        b.tube_path(
            [(-0.64, 0.10, 0.72), (-0.42, 0.16, 0.85), (0.0, 0.22, 0.84), (0.44, 0.17, 0.86), (0.65, 0.11, 0.74)],
            [0.022, 0.030, 0.032, 0.032, 0.024], T_SCORCH, N=5,
        )
        # Heavy curved pale bone ribs gripping the spine & sponsons + thick dark sinew tendrils
        for rz, a0, a1 in [(0.38, -20, 175), (0.08, -35, 200), (-0.24, -15, 190), (-0.54, 15, 175)]:
            b.bone_rib(rz, 0.32, 0.27, math.radians(a0), math.radians(a1), 0.028, z_skew=0.09)
        for sx in (-1, 1):
            b.tube_path(
                [(sx * 0.48, 0.06, 0.64), (sx * 0.34, 0.12, 0.26), (sx * 0.44, 0.09, -0.14), (sx * 0.36, 0.05, -0.62)],
                [0.026, 0.030, 0.028, 0.022], T_COIL, N=5,
            )
            # Dim crimson glowing rift seams tucked along the split flanks
            for vz in (-0.42, -0.14, 0.14, 0.42):
                b.rod((sx * 0.295, 0.14, vz - 0.055), (sx * 0.290, 0.13, vz + 0.055), 0.015, 0.014, T_GLOW_RIM, N=4, mat=1)

        # THREE asymmetric giant sweeping horn clusters pushing through torn metal (all swept fiercely rearward!)
        # 1. Massive starboard hammerhead shoulder breach (dominant mega-horn + 2 tight companions)
        b.torn_breach((0.58, 0.07, 0.68), (0.82, 0.42, 0.08), (0.30, 0.18, -1.0), main_len=0.72, main_r=0.058, companions=2, petals=4)
        # 2. Port midship sponson rupture (large swept horn + 2 companions)
        b.torn_breach((-0.44, 0.08, -0.06), (-0.82, 0.50, -0.08), (-0.28, 0.22, -1.0), main_len=0.62, main_r=0.052, companions=2, petals=3)
        # 3. Starboard aft hull breach (sweeping back beside the engines)
        b.torn_breach((0.40, 0.10, -0.36), (0.76, 0.56, -0.12), (0.24, 0.22, -1.0), main_len=0.52, main_r=0.044, companions=1, petals=3)

    return b


def build_titan(side: str) -> ShipBuilder:
    """Class 5: TITAN — REBUILT AS A TRUE CATHEDRAL SPIRE!
    Much slimmer & longer in proportion, tapering in stepped architectural tiers to a tall bow crown
    of spikes, 3 thin rings of DIFFERENT sizes so the spire shows clearly through them, gothic
    buttresses & deep ribs, a NARROW caged glowing reactor slit (not a round ball), 4 stern engines.
    Reads cleanly as ONE LONG SPIRE at 60 px!
    """
    b = ShipBuilder(side)
    arm = (side == "armada")

    # 1. SLIM, LONG, STEPPED CATHEDRAL SPIRE BODY (z = -1.24 to +1.20, length ~2.55 with bow crown!)
    # Much slimmer radii (0.24 base -> 0.035 needle-tip) so it reads unmistakably as a tall spire!
    warp = None if arm else (lambda ang, z: 1.0 + 0.075 * math.sin(ang * 3 + z * 3.5))

    # Aft Spire Tier (z = -1.22 to -0.26) — stepped gothic drum tiers
    b.lathe(
        0, 0,
        [
            (-1.22, 0.19), (-1.12, 0.24), (-0.96, 0.245), (-0.94, 0.215),
            (-0.74, 0.22), (-0.72, 0.250), (-0.56, 0.245), (-0.54, 0.205),
            (-0.34, 0.215), (-0.26, 0.195),
        ],
        16, T_PRIMARY, mat=0, smooth=False, warp=warp,
    )
    # Stepped architectural bands on aft spire
    b.lathe(0, 0, [(-1.02, 0.260), (-0.92, 0.260)], 16, T_SCORCH if arm else T_STEEL, mat=0, smooth=False)
    b.lathe(0, 0, [(-0.70, 0.262), (-0.58, 0.258)], 16, T_BAND if arm else T_RIBBED, mat=0, smooth=False)
    b.lathe(0, 0, [(-0.32, 0.232), (-0.24, 0.215)], 16, T_TRIM, mat=0, smooth=False)

    # Forward Tapering Cathedral Spire (z = +0.16 to +1.18) — graceful stepped pinnacle taper!
    b.lathe(
        0, 0,
        [
            (0.16, 0.195), (0.24, 0.215), (0.36, 0.198), (0.38, 0.170),
            (0.54, 0.162), (0.56, 0.138), (0.74, 0.128), (0.76, 0.105),
            (0.92, 0.092), (0.94, 0.072), (1.08, 0.062), (1.18, 0.044),
        ],
        16, T_PRIMARY, mat=0, smooth=False, warp=warp,
    )
    # Stepped gothic cathedral tier collars & worn ochre bands along the spire
    b.lathe(0, 0, [(0.17, 0.228), (0.26, 0.228)], 16, T_TRIM, mat=0, smooth=False)
    b.lathe(0, 0, [(0.42, 0.184), (0.52, 0.176)], 16, T_PATCH if arm else T_PATCH, mat=0, smooth=False)
    b.lathe(0, 0, [(0.68, 0.144), (0.76, 0.134)], 16, T_ACCENT if arm else T_RIBBED, mat=0, smooth=False)
    b.lathe(0, 0, [(0.92, 0.104), (1.00, 0.094)], 16, T_TRIM, mat=0, smooth=False)

    # Narrow glowing spinal beam muzzle bore at the spire apex (z = +1.18)
    b.lathe(0, 0, [(1.14, 0.046), (1.20, 0.036)], 10, T_NOZZLE, mat=0, cap_start=False, cap_end=False, smooth=True)
    b.sphere(0, 0, 1.18, 0.026, 0.026, 0.024, 8, 5, T_GLOW_CORE, mat=1, smooth=True)

    # 2. NARROW CAGED GLOWING REACTOR SLIT IN THE MIDDLE (z = -0.26 to +0.16) — NOT a round ball!
    # Slim vertical/axial luminous furnace spindle (radius 0.088) tightly enclosed by 8 deep gothic cage ribs!
    b.lathe(
        0, 0,
        [(-0.24, 0.068), (-0.16, 0.090), (-0.05, 0.095), (0.06, 0.090), (0.14, 0.068)],
        12, T_GLOW_CORE, mat=1, smooth=True,
    )
    # Dark horizontal containment bands breaking the glowing core into narrow glowing furnace slits
    for cz in (-0.16, -0.05, 0.06):
        b.torus(cz, 0.110, 0.018, 0.016, 12, 6, T_STEEL, mat=0, smooth=False)

    # Eight deep gothic cage-ribs & flying buttresses spanning the core AND running up the entire spire!
    for k in range(8):
        a = k * math.pi / 4
        ca, sa = math.cos(a), math.sin(a)
        # Tight cathedral cage bar across the narrow core slit (leaves crisp narrow vertical light slits!)
        b.rod((ca * 0.195, sa * 0.195, -0.32), (ca * 0.215, sa * 0.215, -0.05), 0.022, 0.024, T_STEEL if arm else T_TRIM, N=5)
        b.rod((ca * 0.215, sa * 0.215, -0.05), (ca * 0.195, sa * 0.195,  0.22), 0.024, 0.020, T_STEEL if arm else T_TRIM, N=5)

    # Six tall gothic flying buttresses & deep longitudinal spire ribs (give monumental kilometer-scale detail!)
    for k in range(6):
        a = k * math.pi / 3
        ca, sa = math.cos(a), math.sin(a)
        nx, ny = -sa, ca
        # Aft tiered cathedral buttress fin hugging the hull
        b.swept_fin(
            (ca * 0.21, sa * 0.21, -0.30), (ca * 0.20, sa * 0.20, -1.16),
            (ca * 0.30, sa * 0.30, -0.48), (ca * 0.29, sa * 0.29, -1.10),
            0.024, 0.010, (nx, ny, 0.0), T_STEEL if arm else T_SCORCH,
        )
        # Forward tapering gothic rib-buttress climbing from z=+0.20 all the way up to z=+1.04!
        b.rod((ca * 0.22, sa * 0.22, 0.20), (ca * 0.14, sa * 0.14, 0.68), 0.018, 0.014, T_TRIM if arm else T_SCORCH, N=5)
        b.rod((ca * 0.14, sa * 0.14, 0.68), (ca * 0.068, sa * 0.068, 1.06), 0.014, 0.008, T_COIL if arm else T_TRIM, N=5)
        # Tiny surface detail: protruding gallery nodes along the mid-spire for huge scale read!
        b.rod((ca * 0.19, sa * 0.19, 0.34), (ca * 0.25, sa * 0.25, 0.38), 0.012, 0.008, T_STEEL, N=4)
        b.rod((ca * 0.13, sa * 0.13, 0.72), (ca * 0.18, sa * 0.18, 0.76), 0.009, 0.006, T_STEEL, N=4)

    # 3. THREE SLIM CONCENTRIC RINGS OF CLEARLY DIFFERENT SIZES (thin so the spire shows clearly through!)
    # Distinct progressive sizes: Aft=0.40, Mid=0.50, Fore=0.29!
    rings_spec = [
        ( 0.48, 0.29, 0.018, 0.024, 18, 0.17),  # Fore small slender halo
        (-0.05, 0.50, 0.024, 0.032, 22, 0.21),  # Midship grand thin cathedral ring
        (-0.62, 0.40, 0.021, 0.028, 20, 0.24),  # Aft medium stabilizer ring
    ]
    for ridx, (rz, maj_r, rx, r_z, seg_u, inner_r) in enumerate(rings_spec):
        rw = None if arm else (lambda a, ri=ridx: 1.0 + 0.04 * math.sin(a * 3 + ri))
        b.torus(rz, maj_r, rx, r_z, seg_u, 6, T_TRIM if arm else T_PRIMARY, mat=0, smooth=False, phase_v=math.pi / 6, warp=rw)
        if not arm:
            # Pale bone outer rim & dim crimson inner seam on Hunter rings so they read cleanly on black space!
            b.torus(rz, maj_r + rx * 0.95, 0.009, 0.011, seg_u, 4, T_SCORCH, mat=0, smooth=False, warp=rw)
            if ridx == 1:
                b.torus(rz, maj_r - rx * 0.95, 0.008, 0.008, seg_u, 4, T_GLOW_RIM, mat=1, smooth=False)
        else:
            # Subtle ochre/steel collar nodes around Armada ring
            if ridx == 1:
                b.torus(rz, maj_r + rx * 0.9, 0.009, 0.014, seg_u, 4, T_ACCENT, mat=0, smooth=False)
        # 6 slender gothic radial arches anchoring each thin ring cleanly to the spire
        for k in range(6):
            a = k * math.pi / 3 + (math.pi / 6 if ridx == 1 else 0.0)
            ca, sa = math.cos(a), math.sin(a)
            b.rod((ca * inner_r, sa * inner_r, rz), (ca * (maj_r - rx * 0.5), sa * (maj_r - rx * 0.5), rz),
                  0.015, 0.012, T_STEEL if arm else T_TRIM, N=5)

    # 4. TALL TAPERING CROWN OF 6 SPIKES AT THE BOW (z = +0.86 to +1.34, tight cathedral silhouette!)
    for k in range(6):
        a = k * math.pi / 3 + math.pi / 6
        ca, sa = math.cos(a), math.sin(a)
        nx, ny = -sa, ca
        if arm:
            # Tall, sleek gothic cathedral spire-lances converging tightly toward the needle bow!
            b.swept_fin(
                (ca * 0.075, sa * 0.075, 1.00), (ca * 0.125, sa * 0.125, 0.72),
                (ca * 0.095, sa * 0.095, 1.34), (ca * 0.145, sa * 0.145, 0.96),
                0.022, 0.006, (nx, ny, 0.0), T_TRIM,
            )
            b.rod((ca * 0.080, sa * 0.080, 0.96), (ca * 0.092, sa * 0.092, 1.32), 0.009, 0.005, T_ACCENT, N=5)
        else:
            # Hunter: 6 tall gnarled curved ossified bow-crown lances kept sleekly forward along the spire!
            extra = 0.06 if (k % 2 == 0) else -0.02
            b.rooted_horn(
                (ca * 0.085, sa * 0.085, 0.88),
                (ca * 0.22, sa * 0.22, 0.96),
                (ca * 0.04, sa * 0.04, 1.00),
                0.38 + extra, 0.024, segs=4, sides=5, tile=T_ACCENT,
            )

    # 5. FOUR MASSIVE INDUSTRIAL STERN ENGINES (compact quad cluster hugging the slim aft spire, ahead of hp_engine z=-1.39)
    for k in range(4):
        a = k * math.pi / 2 + math.pi / 4
        ex, ey = math.cos(a) * 0.165, math.sin(a) * 0.165
        b.recessed_nozzle(ex, ey, -1.14, -1.32, 0.088, 0.106, N=10)

    # 6. Hunter (~88% taken over!): spire split & clasped by creeping pale-bone rib arches & dark sinew,
    # 5 uneven crimson eyes near the forward spire tiers, dim crimson fissures, and ONLY 3 asymmetric
    # dramatic swept horn clusters curving tightly rearward along the spire so the 60px outline reads
    # unmistakably as ONE LONG CATHEDRAL SPIRE (NOT a dark radial tangle!)
    if not arm:
        # 5 uneven crimson predator eyes clustered irregularly on the forward spire brow
        b.uneven_eyes(
            [
                ( 0.015,  0.145, 0.62, 0.036, 0.026, 0.044),
                (-0.072,  0.128, 0.66, 0.024, 0.018, 0.028),
                ( 0.084,  0.112, 0.68, 0.018, 0.014, 0.022),
                (-0.032,  0.122, 0.74, 0.016, 0.012, 0.019),
                ( 0.042, -0.140, 0.58, 0.026, 0.020, 0.032),
            ],
            brow_center=(0.0, 0.160, 0.61), brow_size=(0.20, 0.048, 0.16),
        )
        # Pale-bone spiral rib cage & sinew wrapping the split cathedral tiers
        for rz, rr, a0, a1 in [
            ( 0.80, 0.118, -30, 175),
            ( 0.34, 0.215,  10, 220),
            (-0.38, 0.245, -40, 185),
            (-0.82, 0.258, 120, 340),
        ]:
            b.bone_rib(rz, rr, rr, math.radians(a0), math.radians(a1), 0.022, z_skew=0.10)

        # Two long sinew tendrils spiralling up the entire spire from stern to bow crown
        for phase_s in (0.4, 3.5):
            s_pts, s_r = [], []
            for i in range(9):
                t = i / 8
                z = -1.05 + t * 2.02
                r = 0.255 * (1.0 - t * 0.64)
                ang = phase_s + t * 2.6
                s_pts.append((r * math.cos(ang), r * math.sin(ang), z))
                s_r.append(0.022 * (1.0 - t * 0.45))
            b.tube_path(s_pts, s_r, T_COIL, N=5)

        # Dim crimson glowing split seams running along the spire (high-contrast against black space!)
        for k in range(3):
            a = k * math.tau / 3 + 0.5
            ca, sa = math.cos(a), math.sin(a)
            b.rod((ca * 0.22, sa * 0.22, 0.22), (ca * 0.095, sa * 0.095, 0.96), 0.011, 0.007, T_GLOW_RIM, N=4, mat=1)

        # THREE asymmetric dramatic swept clusters bursting from torn breaches — ALL swept tightly
        # backward along -Z so the spire stays unmistakably long and cathedral-like at 60px!
        # 1. Dominant colossal breach bursting from upper-starboard midship ring & spire
        b.torn_breach((0.36, 0.34, -0.05), (0.62, 0.58, -0.15), (0.16, 0.15, -1.0), main_len=0.78, main_r=0.052, companions=2, petals=4)
        # 2. Opposite lower-port breach on aft ring sweeping sleekly back past the engines
        b.torn_breach((-0.30, -0.26, -0.60), (-0.65, -0.55, -0.18), (-0.18, -0.14, -1.0), main_len=0.66, main_r=0.044, companions=2, petals=3)
        # 3. High dorsal forward breach erupting just behind the fore ring and sweeping cleanly along the spine
        b.torn_breach((-0.14, 0.22, 0.44), (-0.38, 0.78, -0.12), (-0.08, 0.16, -1.0), main_len=0.52, main_r=0.036, companions=1, petals=3)

    return b


BUILDERS = {
    "corvette": build_corvette,
    "destroyer": build_destroyer,
    "cruiser": build_cruiser,
    "battleship": build_battleship,
    "titan": build_titan,
}


# ==============================================================================
# Analytical 3D Ambient Occlusion + Scorch / Rim Readability Shading
# ==============================================================================

def compute_vertex_ao(pos: np.ndarray, nrm: np.ndarray, all_tris_pos: np.ndarray,
                      max_dist: float, side: str, hull_len: float) -> np.ndarray:
    """Compute smooth 3D crevice ambient occlusion + subtle weathering & edge-read shading."""
    p0 = all_tris_pos[:, 0]
    p1 = all_tris_pos[:, 1]
    p2 = all_tris_pos[:, 2]
    centroids = (p0 + p1 + p2) / 3.0
    cross = np.cross(p1 - p0, p2 - p0)
    dbl_area = np.linalg.norm(cross, axis=1)
    areas = 0.5 * dbl_area
    fnrm = cross / np.maximum(dbl_area[:, None], 1e-12)

    N = len(pos)
    occ = np.zeros(N, dtype=np.float32)
    chunk = 256
    inv_pi = 1.0 / math.pi
    max_d2 = max_dist * max_dist

    for start in range(0, N, chunk):
        end = min(N, start + chunk)
        P = pos[start:end, None, :]
        Nn = nrm[start:end, None, :]
        V = centroids[None, :, :] - P
        d2 = np.sum(V * V, axis=2)
        valid = (d2 > 1e-6) & (d2 < max_d2)
        d = np.sqrt(np.maximum(d2, 1e-8))
        inv_d = 1.0 / d
        cos_i = np.sum(Nn * V, axis=2) * inv_d
        cos_j = np.abs(np.sum(fnrm[None, :, :] * V, axis=2)) * inv_d
        w = np.where(valid & (cos_i > 0.08),
                     (areas[None, :] * inv_pi / (d2 + areas[None, :] * inv_pi))
                     * cos_i * np.maximum(0.25, cos_j) * (1.0 - d / max_dist),
                     0.0)
        occ[start:end] = np.sum(w, axis=1)

    ao = 1.0 - 0.56 * (1.0 - np.exp(-occ * 2.3))
    dorsal = np.clip(nrm[:, 1], -1.0, 1.0)
    shade = np.clip(ao * (0.94 + 0.10 * dorsal), 0.38, 1.04)

    if side == "armada":
        # Subtle aft exhaust soot/scorch gradient toward the stern (-Z)
        z_norm = pos[:, 2] / max(0.2, hull_len * 0.5)
        aft_scorch = np.clip((-z_norm - 0.55) / 0.55, 0.0, 1.0)
        shade *= (1.0 - 0.16 * aft_scorch)

    col = np.empty((N, 3), dtype=np.float32)
    if side == "armada":
        col[:, 0] = np.clip(shade * (1.01 + 0.02 * dorsal), 0.36, 1.0)
        col[:, 1] = np.clip(shade * (1.00 + 0.01 * dorsal), 0.36, 1.0)
        col[:, 2] = np.clip(shade * (0.98 - 0.02 * dorsal), 0.36, 1.0)
    else:
        # Subtle warm pale-bone crest lift on exposed Hunter ridges so outlines separate from black space!
        exposed = np.clip((ao - 0.72) / 0.28, 0.0, 1.0)
        col[:, 0] = np.clip(shade * (1.02 + 0.08 * exposed), 0.38, 1.0)
        col[:, 1] = np.clip(shade * (1.00 + 0.06 * exposed), 0.38, 1.0)
        col[:, 2] = np.clip(shade * (0.98 + 0.04 * exposed), 0.38, 1.0)
    return col


# ==============================================================================
# glTF 2.0 Binary (.glb) Exporter (Indexed UINT16 + Compact Normalized AO)
# ==============================================================================

def export_glb(hull_name: str, side: str, builder: ShipBuilder, spec: dict, tex_png: bytes, out_path: Path):
    data = bytearray()
    buffer_views = []
    accessors = []

    def add_view(raw: bytes, target=None):
        while len(data) % 4:
            data.append(0)
        bv = {"buffer": 0, "byteOffset": len(data), "byteLength": len(raw)}
        if target is not None:
            bv["target"] = target
        data.extend(raw)
        buffer_views.append(bv)
        return len(buffer_views) - 1

    def add_acc(arr: np.ndarray, atype: str, comp_type=5126, target=34962, normalized=False):
        val = np.ascontiguousarray(arr)
        if comp_type == 5126:
            assert np.isfinite(val).all(), f"Non-finite values in {hull_name}-{side}"
        bv_idx = add_view(val.tobytes(), target=target)
        acc = {
            "bufferView": bv_idx,
            "componentType": comp_type,
            "count": int(len(val)),
            "type": atype,
        }
        if normalized:
            acc["normalized"] = True
        if atype in ("VEC3", "VEC2", "SCALAR") and comp_type in (5126, 5123, 5125):
            acc["min"] = val.min(axis=0).tolist() if val.ndim > 1 else [int(val.min()) if comp_type != 5126 else float(val.min())]
            acc["max"] = val.max(axis=0).tolist() if val.ndim > 1 else [int(val.max()) if comp_type != 5126 else float(val.max())]
        accessors.append(acc)
        return len(accessors) - 1

    img_bv = add_view(tex_png)
    images = [{"bufferView": img_bv, "mimeType": "image/png", "name": f"{hull_name}_{side}_atlas"}]
    samplers = [{"magFilter": 9729, "minFilter": 9987, "wrapS": 33071, "wrapT": 33071}]
    textures = [{"sampler": 0, "source": 0}]

    materials = [
        {
            "name": f"{hull_name}_{side}_hull",
            "pbrMetallicRoughness": {
                "baseColorFactor": [1.0, 1.0, 1.0, 1.0],
                "baseColorTexture": {"index": 0},
                "metallicFactor": 0.26 if side == "armada" else 0.24,
                "roughnessFactor": 0.76 if side == "armada" else 0.62,
            },
        },
        {
            "name": f"{hull_name}_{side}_glow",
            "pbrMetallicRoughness": {
                "baseColorFactor": [1.0, 1.0, 1.0, 1.0],
                "baseColorTexture": {"index": 0},
                "metallicFactor": 0.0,
                "roughnessFactor": 0.45,
            },
            "emissiveTexture": {"index": 0},
            "emissiveFactor": [1.0, 1.0, 1.0],
        },
    ]

    all_t = builder.tris[0] + builder.tris[1]
    all_tris_pos = np.array([[t[0], t[1], t[2]] for t in all_t], dtype=np.float64)

    primitives = []
    for mat_idx in (0, 1):
        tlist = builder.tris[mat_idx]
        if not tlist:
            continue
        vert_map = {}
        u_pos, u_nrm, u_uv, indices = [], [], [], []
        for p0, p1, p2, n0, n1, n2, uv0, uv1, uv2 in tlist:
            for p, n, t in ((p0, n0, uv0), (p1, n1, uv1), (p2, n2, uv2)):
                key = (
                    round(float(p[0]), 5), round(float(p[1]), 5), round(float(p[2]), 5),
                    round(float(n[0]), 4), round(float(n[1]), 4), round(float(n[2]), 4),
                    round(float(t[0]), 5), round(float(t[1]), 5),
                )
                idx_v = vert_map.get(key)
                if idx_v is None:
                    idx_v = len(u_pos)
                    vert_map[key] = idx_v
                    u_pos.append(p)
                    u_nrm.append(n)
                    u_uv.append(t)
                indices.append(idx_v)

        pos = np.asarray(u_pos, dtype=np.float32)
        nrm = np.asarray(u_nrm, dtype=np.float32)
        uv = np.asarray(u_uv, dtype=np.float32)
        idx_arr = np.asarray(indices, dtype=np.uint16 if len(u_pos) < 65536 else np.uint32)
        idx_comp = 5123 if idx_arr.dtype == np.uint16 else 5125

        attrs = {
            "POSITION": add_acc(pos, "VEC3"),
            "NORMAL": add_acc(nrm, "VEC3"),
            "TEXCOORD_0": add_acc(uv, "VEC2"),
        }
        if mat_idx == 0:
            ao_col = compute_vertex_ao(
                pos.astype(np.float64), nrm.astype(np.float64), all_tris_pos,
                spec["length"] * 0.45, side, spec["length"],
            )
            ao_rgba = np.empty((len(pos), 4), dtype=np.uint8)
            ao_rgba[:, :3] = np.uint8(np.clip(np.round(ao_col * 255.0), 0, 255))
            ao_rgba[:, 3] = 255
            attrs["COLOR_0"] = add_acc(ao_rgba, "VEC4", comp_type=5121, normalized=True)

        primitives.append({
            "attributes": attrs,
            "indices": add_acc(idx_arr, "SCALAR", comp_type=idx_comp, target=34963),
            "material": mat_idx,
            "mode": 4,
        })

    hp_names = list(spec["hp"].keys())
    nodes = [
        {
            "name": f"{hull_name}-{side}",
            "mesh": 0,
            "children": list(range(1, 1 + len(hp_names))),
        }
    ]
    for hname in hp_names:
        nodes.append({
            "name": hname,
            "translation": [round(float(v), 4) for v in spec["hp"][hname]],
        })

    gl = {
        "asset": {"version": "2.0", "generator": "ORBIT Auto-Chess Hull Builder v2"},
        "scene": 0,
        "scenes": [{"name": f"{hull_name}-{side}", "nodes": [0]}],
        "nodes": nodes,
        "meshes": [{"name": f"{hull_name}-{side}_mesh", "primitives": primitives}],
        "materials": materials,
        "textures": textures,
        "samplers": samplers,
        "images": images,
        "accessors": accessors,
        "bufferViews": buffer_views,
        "buffers": [{"byteLength": len(data)}],
    }

    while len(data) % 4:
        data.append(0)
    gl["buffers"][0]["byteLength"] = len(data)

    meta = json.dumps(gl, separators=(",", ":")).encode("utf-8")
    while len(meta) % 4:
        meta += b" "

    total_len = 12 + 8 + len(meta) + 8 + len(data)
    glb = (
        struct.pack("<4sII", b"glTF", 2, total_len)
        + struct.pack("<II", len(meta), 0x4E4F534A)
        + meta
        + struct.pack("<II", len(data), 0x004E4942)
        + bytes(data)
    )
    out_path.write_bytes(glb)

    pmin = all_tris_pos.reshape(-1, 3).min(axis=0)
    pmax = all_tris_pos.reshape(-1, 3).max(axis=0)
    dims = pmax - pmin
    return {
        "tris": builder.tri_count(),
        "bytes": len(glb),
        "dims": dims,
        "z_range": (float(pmin[2]), float(pmax[2])),
        "hps": hp_names,
    }


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    seed_base = 2126
    ok = True
    manifest = {}
    print(f"{'Model':22s} {'Tris':>6s}/{'Max':<5s} {'Size':>8s} {'Length Z':>10s} {'Width X':>8s} {'Height Y':>8s}  Status")
    print("-" * 82)
    for idx, hull in enumerate(["corvette", "destroyer", "cruiser", "battleship", "titan"]):
        spec = HULL_SPECS[hull]
        # The hunter side is retired: build_hunter.py makes those hulls now.
        for sidx, side in enumerate(["armada"]):
            builder = BUILDERS[hull](side)
            tex = make_atlas(side, spec["tex_size"], seed_base + idx * 31 + sidx * 7)
            out_path = OUT_DIR / f"{hull}-{side}.glb"
            info = export_glb(hull, side, builder, spec, tex, out_path)
            status = "OK"
            if info["tris"] >= spec["max_tris"]:
                status = f"FAIL_TRIS({info['tris']}>={spec['max_tris']})"
                ok = False
            if info["bytes"] >= 1_500_000:
                status = f"FAIL_SIZE({info['bytes']})"
                ok = False
            manifest[f"{hull}-{side}"] = {
                "tris": info["tris"],
                "max_tris": spec["max_tris"],
                "bytes": info["bytes"],
                "tex": spec["tex_size"],
                "hps": info["hps"],
            }
            print(
                f"{hull + '-' + side:22s} {info['tris']:6d}/{spec['max_tris']:<5d} "
                f"{info['bytes'] / 1024:6.1f}KB {info['dims'][2]:10.3f} "
                f"{info['dims'][0]:8.3f} {info['dims'][1]:8.3f}  {status}"
            )
    if not ok:
        raise SystemExit(1)
    # Write lightweight stats JSON for compose_sheet.py so the reference sheet displays exact live numbers
    Path("/tmp/orbit_hull_manifest.json").write_text(json.dumps(manifest, indent=2))
    print("\nAll 5 armada hull GLB models built and verified within budgets.")


if __name__ == "__main__":
    main()
