#!/usr/bin/env python3
"""Generate seamless 3D-spherical environment textures for Orbit Stage 1:
  - prototypes/auto-chess/art/env/enceladus-color.jpg  (1536x768)
  - prototypes/auto-chess/art/env/enceladus-bump.jpg   (1536x768)
  - prototypes/auto-chess/art/env/enceladus-rough.jpg  (1024x512)
  - prototypes/auto-chess/art/env/saturn-color.jpg     (1024x512)
  - prototypes/auto-chess/art/env/saturn-ring.png      (1024x16 RGBA)
  - prototypes/auto-chess/art/env/nebula-sky.jpg       (1024x512)

Every equirectangular map is evaluated strictly on 3D unit-sphere coordinates
(nx, ny, nz), guaranteeing mathematically zero UV seam and zero pole pinching.
"""

import time
from pathlib import Path
import numpy as np
from PIL import Image

REPO = Path("/Users/willt/Documents/orbit-gemini")
OUT_DIR = REPO / "prototypes/auto-chess/art/env"
OUT_DIR.mkdir(parents=True, exist_ok=True)


# ---------- Fast vectorized 3D gradient noise ----------
def make_perm(seed=42):
    rng = np.random.default_rng(seed)
    p = np.arange(256, dtype=np.int32)
    rng.shuffle(p)
    return np.concatenate([p, p])


_GRADS = np.array([
    [1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0],
    [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1],
    [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1],
    [1, 1, 0], [-1, 1, 0], [0, -1, 1], [0, -1, -1],
], dtype=np.float32)


def perlin3(x, y, z, perm):
    """Vectorized 3D Perlin gradient noise in approx [-1, 1]."""
    xi = np.floor(x).astype(np.int32)
    yi = np.floor(y).astype(np.int32)
    zi = np.floor(z).astype(np.int32)
    xf = (x - xi).astype(np.float32)
    yf = (y - yi).astype(np.float32)
    zf = (z - zi).astype(np.float32)
    xi &= 255
    yi &= 255
    zi &= 255

    u = xf * xf * xf * (xf * (xf * 6.0 - 15.0) + 10.0)
    v = yf * yf * yf * (yf * (yf * 6.0 - 15.0) + 10.0)
    w = zf * zf * zf * (zf * (zf * 6.0 - 15.0) + 10.0)

    def grad_dot(ix, iy, iz, dx, dy, dz):
        h = perm[perm[perm[ix] + iy] + iz] & 15
        g = _GRADS[h]
        return g[..., 0] * dx + g[..., 1] * dy + g[..., 2] * dz

    x1 = (xi + 1) & 255
    y1 = (yi + 1) & 255
    z1 = (zi + 1) & 255

    n000 = grad_dot(xi, yi, zi, xf, yf, zf)
    n100 = grad_dot(x1, yi, zi, xf - 1.0, yf, zf)
    n010 = grad_dot(xi, y1, zi, xf, yf - 1.0, zf)
    n110 = grad_dot(x1, y1, zi, xf - 1.0, yf - 1.0, zf)
    n001 = grad_dot(xi, yi, z1, xf, yf, zf - 1.0)
    n101 = grad_dot(x1, yi, z1, xf - 1.0, yf, zf - 1.0)
    n011 = grad_dot(xi, y1, z1, xf, yf - 1.0, zf - 1.0)
    n111 = grad_dot(x1, y1, z1, xf - 1.0, yf - 1.0, zf - 1.0)

    nx00 = n000 + u * (n100 - n000)
    nx10 = n010 + u * (n110 - n010)
    nx01 = n001 + u * (n101 - n001)
    nx11 = n011 + u * (n111 - n011)
    nxy0 = nx00 + v * (nx10 - nx00)
    nxy1 = nx01 + v * (nx11 - nx01)
    return nxy0 + w * (nxy1 - nxy0)


def fbm3(x, y, z, perm, octaves=5, lacunarity=2.05, gain=0.5):
    val = np.zeros_like(x, dtype=np.float32)
    amp = 0.5
    freq = 1.0
    norm = 0.0
    for _ in range(octaves):
        val += amp * perlin3(x * freq, y * freq, z * freq, perm)
        norm += amp
        freq *= lacunarity
        amp *= gain
    return val / norm


def ridged_mf3(x, y, z, perm, octaves=5, lacunarity=2.12, gain=0.55):
    """Musgrave-style ridged multifractal 3D noise: sharp tectonic ridges & jagged creases,
    NOT smooth marble contour loops."""
    val = np.zeros_like(x, dtype=np.float32)
    amp = 0.5
    freq = 1.0
    weight = np.ones_like(x, dtype=np.float32)
    norm = 0.0
    for _ in range(octaves):
        sig = 1.0 - np.abs(perlin3(x * freq, y * freq, z * freq, perm))
        sig = np.clip(sig, 0.0, 1.0) ** 2.0
        sig *= weight
        weight = np.clip(sig * 1.85, 0.12, 1.0)
        val += sig * amp
        norm += amp
        freq *= lacunarity
        amp *= gain
    return val / norm


def sphere_grid(w, h):
    """Unit sphere normals matching Three.js SphereGeometry equirectangular UVs."""
    u = (np.arange(w, dtype=np.float32) + 0.5) / w
    v = (np.arange(h, dtype=np.float32) + 0.5) / h
    phi = u * (2.0 * np.pi)
    theta = v * np.pi
    sin_t = np.sin(theta)[:, None]
    cos_t = np.cos(theta)[:, None]
    cos_p = np.cos(phi)[None, :]
    sin_p = np.sin(phi)[None, :]
    nx = -cos_p * sin_t
    ny = np.broadcast_to(cos_t, (h, w)).copy()
    nz = sin_p * sin_t
    return nx, ny, nz


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0 + 1e-8), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


# ---------- 1. ENCELADUS (matching ice-shadow.png & enceladus-formation.png) ----------
def build_enceladus(w=1536, h=768):
    t0 = time.time()
    print(f"Generating Enceladus ({w}x{h})...", flush=True)
    nx, ny, nz = sphere_grid(w, h)
    p1 = make_perm(101)
    p2 = make_perm(202)
    p3 = make_perm(303)

    # 3D domain warp (completely seamless & isotropic everywhere, including both poles)
    wx = fbm3(nx * 2.0 + 3.1, ny * 2.0 - 1.7, nz * 2.0 + 0.5, p1, octaves=4)
    wy = fbm3(nx * 2.0 - 2.3, ny * 2.0 + 4.2, nz * 2.0 - 1.1, p2, octaves=4)
    wz = fbm3(nx * 2.0 + 1.4, ny * 2.0 + 0.8, nz * 2.0 + 5.3, p3, octaves=4)

    fwx = fbm3(nx * 8.2 + 1.1, ny * 8.2, nz * 8.2 - 2.2, p2, octaves=3)
    fwy = fbm3(nx * 8.2 - 3.3, ny * 8.2 + 2.4, nz * 8.2, p3, octaves=3)
    fwz = fbm3(nx * 8.2, ny * 8.2 - 4.1, nz * 8.2 + 1.9, p1, octaves=3)

    px = nx + 0.14 * wx + 0.024 * fwx
    py = ny + 0.14 * wy + 0.024 * fwy
    pz = nz + 0.14 * wz + 0.024 * fwz

    # --- A. Crinkled glacial crust: sharp tectonic pressure ridges & fine buckled sheets ---
    macro_mottle = fbm3(nx * 2.4, ny * 2.4, nz * 2.4, p1, octaves=5)
    # Two overlapping ridged multifractal scales give crisp geological ridge networks (NO marble loops!)
    crust_ridges = ridged_mf3(px * 4.4, py * 4.4, pz * 4.4, p2, octaves=5)
    fine_ridges = ridged_mf3(px * 12.5 + 4.2, py * 12.5 - 1.8, pz * 12.5 + 2.3, p3, octaves=4)
    # Sharp directional stress-striation ridges (parallel glacial compression folds like ice-shadow.png)
    # Project onto tilted tectonic basis so folds sweep diagonally across the crust
    tx = 0.72 * px + 0.56 * py - 0.41 * pz
    ty = -0.52 * px + 0.81 * py + 0.27 * pz
    tz = 0.46 * px + 0.15 * py + 0.87 * pz
    sheared_folds = ridged_mf3(tx * 16.0, ty * 5.2, tz * 9.0, p1, octaves=4)
    micro_frost = fbm3(nx * 30.0, ny * 30.0, nz * 30.0, p3, octaves=3)

    # --- B. Long sweeping sub-parallel blue-teal fractures (signature look of ice-shadow.png!) ---
    # Cohesive bold diagonal fissures with jagged widening/pinching chasms & overhanging pale ice scarps.
    faults = [
        # Family 1 (front / colony hemisphere +Z/+X): bold sweeping diagonal crevasses like ice-shadow.png
        ([0.76,  0.46, -0.46],  0.00, 0.056, 1.00, -1.0, 0.94, 3.0),
        ([0.78,  0.44, -0.44],  0.22, 0.048, 0.96, -1.0, 0.88, 3.4),
        ([0.74,  0.48, -0.47], -0.22, 0.050, 0.95, -1.0, 0.86, 3.2),
        ([0.80,  0.40, -0.44],  0.44, 0.038, 0.88, -1.0, 0.78, 3.8),
        ([0.71,  0.50, -0.49], -0.44, 0.040, 0.90, -1.0, 0.80, 3.6),
        # Family 2 (Saturn-facing & far hemisphere -X/-Z): sweeping diagonal parallel crevasses
        ([-0.68, 0.45, -0.58],  0.04, 0.054, 0.98, -1.0, 0.92, 3.1),
        ([-0.71, 0.42, -0.56],  0.26, 0.046, 0.94, -1.0, 0.85, 3.5),
        ([-0.65, 0.48, -0.59], -0.24, 0.048, 0.95, -1.0, 0.84, 3.3),
        ([-0.73, 0.38, -0.57],  0.47, 0.036, 0.85, -1.0, 0.74, 3.9),
        # Acute secondary splits peeling off the main fissures
        ([0.52,  0.54, -0.66],  0.10, 0.028, 0.80, -0.95, 0.84, 4.4),
        ([-0.40, 0.52, -0.75], -0.14, 0.028, 0.78, -0.95, 0.82, 4.6),
        ([0.92,  0.34, -0.20], -0.10, 0.030, 0.82, -0.98, 0.78, 4.2),
        # South-pole tiger-stripe cryo-vent fissures (converging near y = -1)
        ([0.96,  0.14,  0.24],  0.00, 0.036, 1.00, -1.0, -0.25, 4.8),
        ([0.28,  0.16,  0.95],  0.02, 0.034, 0.96, -1.0, -0.30, 5.0),
        ([-0.72, 0.14,  0.68], -0.02, 0.032, 0.94, -1.0, -0.32, 5.1),
    ]

    crack_trench = np.zeros((h, w), dtype=np.float32)
    crack_deep = np.zeros((h, w), dtype=np.float32)
    crack_scarp = np.zeros((h, w), dtype=np.float32)
    # Track which side of fracture has an overhanging ice-plate scarp for crisp stepped relief
    plate_step = np.zeros((h, w), dtype=np.float32)

    for idx, (nrm, off, base_w, strength, lmin, lmax, tfreq) in enumerate(faults):
        v = np.array(nrm, dtype=np.float32)
        v /= np.linalg.norm(v)
        bend = 0.065 * perlin3(px * tfreq + idx * 1.9, py * tfreq - idx * 1.1, pz * tfreq + idx * 1.3, p3)
        sd = px * v[0] + py * v[1] + pz * v[2] - off + bend
        d = np.abs(sd)

        # Organic pinching & widening along the rift (gives torn glacier-crack taper!)
        w_mod = 0.32 + 1.05 * np.clip(0.48 + 0.68 * perlin3(nx * 2.4 + idx * 3.1, ny * 2.4, nz * 2.4 - idx * 2.3, p1), 0.0, 1.0)
        # Segment breaks so rifts start/stop cleanly rather than circling endlessly
        seg = smoothstep(-0.24, 0.20, perlin3(nx * 1.65 - idx * 2.3, ny * 1.65 + idx * 1.7, nz * 1.65, p2))
        env_n = 1.0 - smoothstep(lmax - 0.22, lmax + 0.06, ny + 0.10 * wx)
        env_s = smoothstep(lmin - 0.12, lmin + 0.12, ny) if lmin > -0.99 else 1.0
        south_boost = 1.0 + 0.30 * smoothstep(-0.50, -0.92, ny)

        eff_w = base_w * w_mod * (0.68 + 0.32 * south_boost)
        amp = strength * env_n * env_s * (0.18 + 0.82 * seg)

        # Crisp chasm floor with bright blue-teal ice
        trench = (1.0 - smoothstep(eff_w * 0.22, eff_w * 0.98, d)) * amp
        # Narrow deep shadow crevice at very center
        deep = (1.0 - smoothstep(eff_w * 0.04, eff_w * 0.36, d)) * amp
        # Sharp raised glacial cliff / ice-slab lip right along both edges of the chasm
        lip_d = np.abs(d - eff_w * 1.06)
        scarp = np.exp(-((lip_d / (eff_w * 0.52 + 1e-5)) ** 2)) * amp
        # Asymmetric tectonic plate offset across the rift
        plate_step += np.tanh(sd / (eff_w * 1.4 + 1e-5)) * amp * 0.032

        crack_trench = np.maximum(crack_trench, trench)
        crack_deep = np.maximum(crack_deep, deep)
        crack_scarp = np.maximum(crack_scarp, scarp)

    # Sharp secondary dry ice-cracks branching out from ridges (tight, dark, tectonic — NOT loopy!)
    dry_crack_noise = ridged_mf3(tx * 10.0 + 2.1, ty * 6.5 - 1.4, tz * 10.0 + 0.9, p2, octaves=4)
    dry_cracks = smoothstep(0.66, 0.92, dry_crack_noise) * (1.0 - crack_trench)

    # --- C. Soft worn craters (sculpted cleanly into bump & subtle dusty albedo, ZERO drawn outlines!) ---
    crater_h = np.zeros((h, w), dtype=np.float32)
    crater_floor = np.zeros((h, w), dtype=np.float32)
    crater_rim = np.zeros((h, w), dtype=np.float32)
    cr_rng = np.random.default_rng(77)

    # ~72 weathered craters across older plains (matching ice-shadow.png soft worn craters)
    for i in range(72):
        cy = cr_rng.uniform(-0.55, 0.92)
        cphi = cr_rng.uniform(0.0, 2.0 * np.pi)
        sr = np.sqrt(max(0.0, 1.0 - cy * cy))
        cx, cz = sr * np.cos(cphi), sr * np.sin(cphi)
        rad = float(0.022 + (cr_rng.random() ** 2.1) * 0.068)
        depth = float(0.60 + cr_rng.random() * 0.45)

        dp = np.clip(nx * cx + ny * cy + nz * cz, -1.0, 1.0)
        ang = np.sqrt(np.maximum(0.0, 2.0 * (1.0 - dp)))
        mask = ang < rad * 1.50
        if not np.any(mask):
            continue
        r = ang[mask] / rad
        erosion = 0.72 + 0.28 * crust_ridges[mask]
        bowl = -depth * (1.0 - smoothstep(0.0, 0.85, r)) * (1.0 - 0.16 * r * r)
        rim = depth * 0.56 * np.exp(-((r - 0.93) / 0.17) ** 2) * erosion
        dh = bowl + rim
        fresh_cut = 1.0 - 0.88 * crack_trench[mask]
        crater_h[mask] += dh * fresh_cut
        crater_floor[mask] = np.maximum(crater_floor[mask], (1.0 - smoothstep(0.20, 0.84, r)) * depth * 0.55 * fresh_cut)
        crater_rim[mask] = np.maximum(crater_rim[mask], np.exp(-((r - 0.93) / 0.16) ** 2) * depth * 0.65 * fresh_cut)

    # --- D. Compose High-Relief Height & Exact Tangent-Space Normal Map ---
    height = (
        0.54
        + 0.08 * macro_mottle
        + plate_step * 1.45
        + 0.24 * (crust_ridges - 0.42)
        + 0.18 * (sheared_folds - 0.40)
        + 0.13 * (fine_ridges - 0.40)
        + 0.045 * micro_frost
        + 0.36 * crater_h
        + 0.36 * crack_scarp
        - 0.50 * crack_trench
        - 0.18 * crack_deep
        - 0.22 * dry_cracks
    )
    height_unclipped = height.copy()
    height = np.clip(height, 0.0, 1.0)

    # Compute seamless spherical tangent-space normal map directly from float32 heightfield!
    # Wrapping central difference in U (longitude), clamped in V (latitude), weighted by 1/sin(theta)
    # near poles (clamped smoothly to avoid pole blowup) so relief stays crisp & isotropic everywhere!
    v_grid = (np.arange(h, dtype=np.float32) + 0.5) / h
    sin_theta = np.maximum(0.18, np.sin(v_grid * np.pi))[:, None]
    dh_du = (np.roll(height_unclipped, -1, axis=1) - np.roll(height_unclipped, 1, axis=1)) * 0.5
    dh_dv = np.zeros_like(height_unclipped)
    dh_dv[1:-1, :] = (height_unclipped[2:, :] - height_unclipped[:-2, :]) * 0.5
    # Scale slopes for crisp glacier scarp & crater normal relief (OpenGL tangent space: +X right, +Y up/north)
    strength = 13.5
    gx = -(dh_du / sin_theta) * strength
    gy =  (dh_dv) * strength * 1.0
    gz = np.ones_like(gx)
    inv_l = 1.0 / np.sqrt(gx * gx + gy * gy + gz * gz)
    nmap = np.stack([
        np.clip((gx * inv_l * 0.5 + 0.5) * 255.0, 0, 255),
        np.clip((gy * inv_l * 0.5 + 0.5) * 255.0, 0, 255),
        np.clip((gz * inv_l * 0.5 + 0.5) * 255.0, 0, 255),
    ], axis=-1).astype(np.uint8)

    # --- E. Compose Albedo / Colour Map (warm aged cream ice + vivid blue-teal chasms) ---
    cream_sun  = np.array([228, 217, 195], dtype=np.float32)  # sunlit aged parchment cream
    cream_mid  = np.array([196, 186, 166], dtype=np.float32)  # weathered frosty plains
    slate_old  = np.array([142, 145, 143], dtype=np.float32)  # dusty shadowed ice basins
    frost_edge = np.array([235, 227, 209], dtype=np.float32)  # sharp frost scarp crest (no pure white!)
    teal_wall  = np.array([98,  154, 162], dtype=np.float32)  # luminous frosty blue-teal fracture wall
    teal_mid   = np.array([54,  112, 124], dtype=np.float32)  # signature Enceladus blue-teal ice
    teal_deep  = np.array([22,  52,  64],  dtype=np.float32)  # deep crevasse interior shadow

    m_var = np.clip(0.50 + 0.65 * macro_mottle + 0.32 * plate_step * 8.0, 0.0, 1.0)[..., None]
    col = cream_mid * (1.0 - m_var) + cream_sun * m_var

    # Subtle dusty cool basins & worn crater floors
    basin = np.clip(smoothstep(-0.30, 0.45, -macro_mottle) * 0.38 + crater_floor * 0.34, 0.0, 0.62)[..., None]
    col = col * (1.0 - basin) + slate_old * basin

    # Tectonic ridge relief tinting (subtle shadow in valleys, warm frost along crests)
    r_crest = np.clip((crust_ridges - 0.50) * 1.1 + (sheared_folds - 0.52) * 0.9, 0.0, 1.0)[..., None]
    r_trough = np.clip((0.36 - crust_ridges) * 1.2 + dry_cracks * 0.72, 0.0, 0.65)[..., None]
    col = col * (1.0 - r_crest * 0.30) + frost_edge * (r_crest * 0.30)
    col = col * (1.0 - r_trough * 0.34) + np.array([86, 98, 104], dtype=np.float32) * (r_trough * 0.34)

    # Subtle crater rim highlight (light touch — bump map does the real 3D lighting!)
    crim = np.clip(crater_rim * 0.25, 0.0, 0.22)[..., None]
    col = col * (1.0 - crim) + frost_edge * crim

    # Raised bright frost scarps bordering every major blue-teal chasm
    scarp_k = np.clip(crack_scarp * 0.80, 0.0, 0.82)[..., None]
    col = col * (1.0 - scarp_k) + frost_edge * scarp_k

    # Layered blue-teal ice fractures (frosty cyan-teal shelf -> rich blue-teal -> dark inner fissure)
    trench_k = np.clip(crack_trench * 0.96, 0.0, 0.96)[..., None]
    wall_k = np.clip((crack_trench - crack_deep) * 1.25, 0.0, 1.0)[..., None]
    teal_fill = teal_mid * (1.0 - wall_k * 0.58) + teal_wall * (wall_k * 0.58)
    col = col * (1.0 - trench_k) + teal_fill * trench_k

    deep_k = np.clip(crack_deep * 0.82, 0.0, 0.86)[..., None]
    col = col * (1.0 - deep_k) + teal_deep * deep_k

    # Subtle icy blue-ivory cryo-frost halo right around the south-pole vent cluster
    sp_tint = smoothstep(-0.68, -0.96, ny)[..., None]
    col = col * (1.0 - sp_tint * 0.22) + np.array([156, 182, 188], dtype=np.float32) * (sp_tint * 0.22)

    # Subtle crystalline grain
    col += micro_frost[..., None] * 8.0
    col = np.clip(col, 10, 236).astype(np.uint8)

    # --- F. Roughness Map ---
    # Frosted icy plains matte (~0.88), raised scarps (~0.74), frozen blue-teal fractures smoother (~0.38)
    rough = (
        0.89
        + 0.04 * macro_mottle
        - 0.14 * crack_scarp
        - 0.46 * crack_trench
        - 0.12 * dry_cracks
        - 0.05 * sheared_folds
    )
    rough = np.clip(rough, 0.34, 0.96)

    Image.fromarray(col).save(OUT_DIR / "enceladus-color.jpg", quality=88, optimize=True)
    Image.fromarray((height * 255.0).astype(np.uint8)).save(OUT_DIR / "enceladus-bump.jpg", quality=86, optimize=True)
    Image.fromarray(nmap).save(OUT_DIR / "enceladus-normal.jpg", quality=88, optimize=True)
    Image.fromarray((rough * 255.0).astype(np.uint8)).resize((1024, 512), Image.Resampling.BILINEAR).save(
        OUT_DIR / "enceladus-rough.jpg", quality=84, optimize=True
    )
    print(f"  Enceladus done in {time.time() - t0:.1f}s", flush=True)


# ---------- 2. SATURN & RINGS (matching saturn-gate.png) ----------
def build_saturn(w=1024, h=512):
    t0 = time.time()
    print(f"Generating Saturn ({w}x{h}) and rings...", flush=True)
    nx, ny, nz = sphere_grid(w, h)
    p1 = make_perm(404)
    p2 = make_perm(505)
    p3 = make_perm(606)

    # Rich painterly 3D turbulent atmospheric bands (zero pinch, zero UV seam!)
    turb1 = fbm3(nx * 2.2, ny * 6.0, nz * 2.2, p1, octaves=5)
    turb2 = fbm3(nx * 4.8 + turb1 * 1.6, ny * 13.0 + turb1 * 0.8, nz * 4.8 - turb1 * 1.4, p2, octaves=4)
    fine_swirl = fbm3(nx * 9.5 + turb2 * 0.9, ny * 22.0, nz * 9.5 - turb2 * 0.9, p3, octaves=3)

    # Smooth oval anticyclonic storms (using singularity-free smoothstep fade at core!)
    eddies = [
        (np.array([-0.82,  0.14, -0.55]), 0.24, 0.11,  1.0),
        (np.array([ 0.70, -0.18,  0.69]), 0.20, 0.09, -1.0),
        (np.array([ 0.20,  0.24, -0.95]), 0.22, 0.10,  1.0),
    ]
    swirl_y = np.zeros_like(ny)
    vortex_ring = np.zeros_like(ny)
    for center, rx, ry, spin in eddies:
        c = center / np.linalg.norm(center)
        up = np.array([0.0, 1.0, 0.0], dtype=np.float32)
        e1 = np.cross(up, c); e1 /= np.linalg.norm(e1)
        e2 = np.cross(c, e1)
        # Elliptical tangent coordinates on front hemisphere of vortex
        front = smoothstep(0.35, 0.70, nx * c[0] + ny * c[1] + nz * c[2])
        tx = (nx * e1[0] + ny * e1[1] + nz * e1[2]) / rx
        ty = (nx * e2[0] + ny * e2[1] + nz * e2[2]) / ry
        er = np.sqrt(tx * tx + ty * ty)
        # Smooth Gaussian envelope that vanishes cleanly at er -> 0 and er > 2.2 (ZERO central pinch!)
        env = front * np.exp(-er * er * 0.85)
        core_smooth = smoothstep(0.0, 0.45, er)
        swirl_y += env * (0.065 * np.sin(ty * 2.4 + tx * 1.2 * spin) * core_smooth - 0.045 * np.exp(-er * er * 1.6))
        vortex_ring += env * np.exp(-((er - 0.65) / 0.42) ** 2) * (0.5 + 0.5 * turb2)

    lat_w = ny + 0.095 * turb1 + 0.038 * turb2 + 0.015 * fine_swirl + swirl_y

    # Multi-frequency warm ochre / burnt sienna / cream belts matching saturn-gate.png
    b1 = np.sin(lat_w * 14.8 + 0.35)
    b2 = np.sin(lat_w * 29.5 - 1.05)
    b3 = np.cos(lat_w * 6.8 + 0.55)
    band = np.clip(0.50 + 0.27 * b1 + 0.14 * b2 + 0.18 * b3 + 0.18 * turb2 + 0.09 * fine_swirl, 0.0, 1.0)

    stops = np.array([0.0, 0.20, 0.44, 0.68, 0.88, 1.0], dtype=np.float32)
    palette = np.array([
        [92,  48,  28],   # deep russet-umber belt
        [148, 84,  44],   # burnt sienna belt
        [188, 128, 72],   # rich warm ochre
        [218, 174, 116],  # warm golden amber
        [232, 206, 160],  # sunlit parchment cream
        [238, 222, 186],  # luminous cloud deck
    ], dtype=np.float32)

    col = np.zeros((h, w, 3), dtype=np.float32)
    for ch in range(3):
        col[..., ch] = np.interp(band, stops, palette[:, ch])

    # Painterly bright cream wisps along vortex edges and turbulent cloud shears
    plume = np.clip(vortex_ring * 0.42 + np.maximum(0.0, fine_swirl) * 0.24, 0.0, 0.48)[..., None]
    col = col * (1.0 - plume) + np.array([234, 204, 152], dtype=np.float32) * plume

    # Smoky taupe-bronze polar hoods
    polar = smoothstep(0.64, 0.96, np.abs(ny + 0.05 * turb1))[..., None]
    col = col * (1.0 - polar * 0.60) + np.array([78, 62, 52], dtype=np.float32) * (polar * 0.60)

    col = np.clip(col, 12, 238).astype(np.uint8)
    Image.fromarray(col).save(OUT_DIR / "saturn-color.jpg", quality=88, optimize=True)

    # --- Saturn Rings (1024 x 32 RGBA, power-of-2 for silky mipmapping & zero aliasing!) ---
    rw, rh = 1024, 32
    u = np.linspace(0.0, 1.0, rw, dtype=np.float32)
    rng = np.random.default_rng(19)

    fine = (
        0.50
        + 0.24 * np.sin(u * 175.0)
        + 0.16 * np.sin(u * 410.0 + 1.2)
        + 0.11 * np.sin(u * 860.0 + 2.5)
        + 0.08 * np.cos(u * 1490.0)
    )
    fine = np.clip(fine, 0.05, 1.0)
    # Sharpen ringlet striations for painterly crispness
    fine_sharp = fine ** 1.25
    grain = np.interp(np.linspace(0, 255, rw), np.arange(256), rng.uniform(0.72, 1.18, 256))

    alpha = np.zeros(rw, dtype=np.float32)
    # C-ring (inner faint smoky halo)
    c_mask = smoothstep(0.0, 0.05, u) * (1.0 - smoothstep(0.16, 0.185, u))
    alpha += c_mask * (0.14 + 0.18 * fine_sharp)
    # B-ring (dense dramatic ochre & cream bands)
    b_mask = smoothstep(0.165, 0.19, u) * (1.0 - smoothstep(0.548, 0.562, u))
    alpha += b_mask * (0.45 + 0.48 * fine_sharp * (0.65 + 0.35 * np.sin((u - 0.18) / 0.38 * np.pi)))
    # Cassini Division (crisp dark gap)
    cas_mask = smoothstep(0.558, 0.570, u) * (1.0 - smoothstep(0.618, 0.630, u))
    alpha += cas_mask * 0.035
    # A-ring (dusty warm amber-taupe ringlets + Encke gap)
    a_mask = smoothstep(0.622, 0.638, u) * (1.0 - smoothstep(0.912, 0.932, u))
    encke = 1.0 - 0.92 * (smoothstep(0.830, 0.836, u) * (1.0 - smoothstep(0.848, 0.855, u)))
    alpha += a_mask * (0.36 + 0.40 * fine_sharp) * encke
    # F-ring outer hairline
    alpha += np.exp(-((u - 0.968) / 0.005) ** 2) * 0.48

    alpha = np.clip(alpha * grain, 0.0, 0.95)

    r_col = np.zeros((rw, 3), dtype=np.float32)
    warmth = np.clip(0.28 + 0.68 * fine_sharp + 0.22 * b_mask - 0.28 * c_mask, 0.0, 1.0)
    dark_bronze  = np.array([104, 76,  52],  dtype=np.float32)
    mid_ochre    = np.array([180, 140, 96],  dtype=np.float32)
    bright_cream = np.array([232, 208, 168], dtype=np.float32)
    for i in range(rw):
        w0 = warmth[i]
        if w0 < 0.5:
            t = w0 * 2.0
            r_col[i] = dark_bronze * (1.0 - t) + mid_ochre * t
        else:
            t = (w0 - 0.5) * 2.0
            r_col[i] = mid_ochre * (1.0 - t) + bright_cream * t

    rgba = np.zeros((rh, rw, 4), dtype=np.uint8)
    rgba[..., :3] = np.clip(r_col[None, :, :], 0, 236).astype(np.uint8)
    rgba[..., 3] = (alpha[None, :] * 255.0).astype(np.uint8)
    Image.fromarray(rgba).save(OUT_DIR / "saturn-ring.png", optimize=True)
    print(f"  Saturn & rings done in {time.time() - t0:.1f}s", flush=True)


# ---------- 3. DUSTY SEPIA & VIOLET NEBULA SKY SPHERE ----------
def build_nebula(w=1024, h=512):
    t0 = time.time()
    print(f"Generating dusty sepia/violet nebula sky ({w}x{h})...", flush=True)
    nx, ny, nz = sphere_grid(w, h)
    p1 = make_perm(707)
    p2 = make_perm(808)
    p3 = make_perm(909)

    band_axis = np.array([0.28, 0.86, -0.42], dtype=np.float32)
    band_axis /= np.linalg.norm(band_axis)
    band_d = np.abs(nx * band_axis[0] + ny * band_axis[1] + nz * band_axis[2])
    galactic_env = np.exp(-((band_d / 0.54) ** 2))

    wx = fbm3(nx * 1.6 + 1.2, ny * 1.6, nz * 1.6 - 0.8, p1, octaves=4)
    wy = fbm3(nx * 1.6 - 2.1, ny * 1.6 + 1.9, nz * 1.6, p2, octaves=4)
    wz = fbm3(nx * 1.6, ny * 1.6 - 1.4, nz * 1.6 + 2.5, p3, octaves=4)

    n_sepia = fbm3((nx + 0.45 * wx) * 2.2, (ny + 0.45 * wy) * 2.2, (nz + 0.45 * wz) * 2.2, p1, octaves=5)
    n_violet = fbm3((nx - 0.38 * wy) * 2.5 + 3.0, (ny + 0.38 * wz) * 2.5, (nz + 0.38 * wx) * 2.5 - 2.0, p2, octaves=5)
    n_teal = fbm3((nx + 0.35 * wz) * 3.1 - 1.5, (ny - 0.35 * wx) * 3.1 + 2.2, (nz + 0.35 * wy) * 3.1, p3, octaves=4)
    filament = ridged_mf3((nx + 0.35 * wx) * 2.6, (ny + 0.35 * wy) * 2.6, (nz + 0.35 * wz) * 2.6, p3, octaves=4)

    # Lifted charcoal-sepia void base
    base = np.array([13.0, 12.0, 14.0], dtype=np.float32)

    sepia_w = np.clip((n_sepia + 0.16) * 1.28, 0.0, 1.0) * (0.48 + 0.52 * galactic_env)
    violet_w = np.clip((n_violet + 0.07) * 1.38, 0.0, 1.0) * (0.38 + 0.62 * galactic_env)
    teal_w = np.clip((n_teal - 0.06) * 1.45, 0.0, 1.0) * galactic_env * 0.45
    fil_w = np.clip((filament - 0.46) * 1.5, 0.0, 1.0) * galactic_env

    col = np.broadcast_to(base, (h, w, 3)).copy()
    col += (sepia_w[..., None] ** 1.32) * np.array([38.0, 23.0, 16.0], dtype=np.float32)
    col += (violet_w[..., None] ** 1.45) * np.array([32.0, 16.0, 36.0], dtype=np.float32)
    col += (teal_w[..., None] ** 1.55) * np.array([12.0, 24.0, 26.0], dtype=np.float32)
    col += (fil_w[..., None] * (0.5 * sepia_w + 0.5 * violet_w)[..., None]) * np.array([26.0, 17.0, 22.0], dtype=np.float32)

    dust_lane = smoothstep(0.08, 0.42, -n_sepia * 0.6 - n_violet * 0.4) * galactic_env
    col *= (1.0 - 0.38 * dust_lane[..., None])

    col = np.clip(col, 8, 96).astype(np.uint8)
    Image.fromarray(col).save(OUT_DIR / "nebula-sky.jpg", quality=86, optimize=True)
    print(f"  Nebula sky done in {time.time() - t0:.1f}s", flush=True)


if __name__ == "__main__":
    build_enceladus()
    build_saturn()
    build_nebula()
    print("\nGenerated files:")
    for p in sorted(OUT_DIR.iterdir()):
        print(f"  {p.name:24s} {p.stat().st_size / 1024:6.1f} KiB")
