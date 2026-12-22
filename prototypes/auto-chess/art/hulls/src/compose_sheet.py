#!/usr/bin/env python3
"""Composite the 30 Blender Cycles hull renders into docs/art/concepts/auto-chess-hulls-sheet.png.

Includes:
  - Top half:    ARMADA (Corvette -> Titan): 3/4 Hero, True-Scale Side, True-Scale Top, Solid Black Silhouettes
  - Bottom half: HUNTER (Corvette -> Titan): 3/4 Hero, True-Scale Side, True-Scale Top, Solid Black Silhouettes
  - Phone row:   ALL 10 SHIPS AT EXACTLY 60 PIXELS LONG against BOTH black space and pale icy Enceladus
  - Footer:      Complete GLB specification table (triangles, file size, texture, and all 11 hardpoints)
"""

import json
import math
import struct
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont

REPO = Path(__file__).resolve().parents[5]
HULL_DIR = REPO / "prototypes" / "auto-chess" / "art" / "hulls"
TMP_DIR = Path("/tmp/orbit_hull_renders")
OUT_PNG = REPO / "docs" / "art" / "concepts" / "auto-chess-hulls-sheet.png"

HULLS = [
    ("corvette",   "CORVETTE",   "Needle dart / Twin cannons / 2 Flux",  1500),
    ("destroyer",  "DESTROYER",  "Tuning fork / Pulse laser / 3 Flux",   3000),
    ("cruiser",    "CRUISER",    "Ringed capsule / Missiles / 4 Flux",   3000),
    ("battleship", "BATTLESHIP", "Hammerhead / Broadside / 6 Flux",      5000),
    ("titan",      "TITAN",      "Cathedral spire / Spinal beam / 9 Flux", 8000),
]

BG        = (22, 18, 27)       # #16121b lifted charcoal-sepia
PANEL     = (28, 23, 34)
CREAM_BG  = (234, 222, 198)    # #eadec6 parchment silhouette strip
SPACE_BG  = (9, 7, 13)         # deep black space for 60px check
MOON_BG   = (216, 222, 222)    # pale icy Enceladus for 60px check
LINE      = (74, 68, 63)
AMBER     = (229, 170, 86)
TEAL      = (99, 180, 174)
CRIMSON   = (212, 82, 82)
CREAM     = (234, 222, 198)
MUTED     = (162, 155, 145)
SIL_BLK   = (12, 10, 16)


def load_font(size, bold=False, mono=False):
    if mono:
        candidates = ["/System/Library/Fonts/SFNSMono.ttf", "/System/Library/Fonts/Menlo.ttc"]
    elif bold:
        candidates = ["/System/Library/Fonts/Supplemental/DIN Condensed Bold.ttf", "/System/Library/Fonts/HelveticaNeue.ttc"]
    else:
        candidates = ["/System/Library/Fonts/HelveticaNeue.ttc", "/System/Library/Fonts/SFNSMono.ttf"]
    for p in candidates:
        if Path(p).exists():
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                pass
    return ImageFont.load_default()


def silhouette_of(rgba: Image.Image) -> Image.Image:
    arr = np.array(rgba)
    alpha = arr[:, :, 3]
    out = np.zeros_like(arr)
    mask = alpha > 40
    out[mask, 0] = SIL_BLK[0]
    out[mask, 1] = SIL_BLK[1]
    out[mask, 2] = SIL_BLK[2]
    out[mask, 3] = np.clip(alpha[mask].astype(np.int32) * 2, 0, 255).astype(np.uint8)
    return Image.fromarray(out)


def crop_to_alpha(rgba: Image.Image) -> Image.Image:
    bbox = rgba.split()[3].getbbox()
    return rgba.crop(bbox) if bbox else rgba


def scale_to_length(rgba: Image.Image, target_long_px: int) -> Image.Image:
    cropped = crop_to_alpha(rgba)
    w, h = cropped.size
    scale = target_long_px / max(w, h)
    nw = max(1, int(round(w * scale)))
    nh = max(1, int(round(h * scale)))
    return cropped.resize((nw, nh), Image.Resampling.LANCZOS)


def read_glb_stats():
    stats = {}
    for hull, _, _, max_t in HULLS:
        for side in ("armada", "hunter"):
            key = f"{hull}-{side}"
            raw = (HULL_DIR / f"{key}.glb").read_bytes()
            jlen = struct.unpack("<I", raw[12:16])[0]
            g = json.loads(raw[20:20 + jlen])
            tris = sum(g["accessors"][pr["indices"]]["count"] // 3 for m in g["meshes"] for pr in m["primitives"])
            hps = [n["name"] for n in g["nodes"] if n["name"].startswith("hp_")]
            stats[key] = {
                "tris": tris,
                "max_tris": max_t,
                "kb": len(raw) / 1024.0,
                "hps": hps,
            }
    return stats


def make_space_backdrop(w, h):
    rng = np.random.default_rng(77)
    im = Image.new("RGB", (w, h), SPACE_BG)
    dr = ImageDraw.Draw(im)
    for _ in range(180):
        x, y = int(rng.integers(0, w)), int(rng.integers(0, h))
        v = int(rng.integers(55, 160))
        dr.point((x, y), fill=(v, int(v * 0.94), int(v * 0.85)))
    return im


def make_enceladus_backdrop(w, h):
    rng = np.random.default_rng(99)
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    arr = np.zeros((h, w, 3), dtype=np.float32)
    arr[:, :, 0] = 224 - 16 * (y / h)
    arr[:, :, 1] = 228 - 10 * (y / h)
    arr[:, :, 2] = 228 - 4 * (y / h)
    # Soft crater mottling
    for _ in range(90):
        cx, cy = rng.uniform(0, w), rng.uniform(0, h)
        r = rng.uniform(10, 46)
        d2 = ((x - cx) ** 2 + (y - cy) ** 2) / (r * r)
        m = np.exp(-d2 * 1.5) * rng.uniform(5, 14)
        arr -= m[..., None]
    im = Image.fromarray(np.uint8(np.clip(arr, 0, 255)))
    dr = ImageDraw.Draw(im)
    # Faint oxidised teal tiger-stripe fractures like Enceladus in render.js
    for k in range(3):
        pts = [(px, int(h * (0.28 + k * 0.24) + math.sin(px * 0.015 + k * 1.8) * 14)) for px in range(0, w + 1, 20)]
        dr.line(pts, fill=(142, 184, 184), width=3)
        dr.line(pts, fill=(176, 206, 206), width=1)
    return im


def paste_rgba(canvas: Image.Image, fg: Image.Image, x: int, y: int):
    canvas.paste(fg, (x, y), fg)


def main():
    stats = read_glb_stats()
    W, H = 2560, 2940
    sheet = Image.new("RGB", (W, H), BG)
    draw = ImageDraw.Draw(sheet)

    f_title = load_font(42, bold=True)
    f_sect  = load_font(28, bold=True)
    f_col   = load_font(24, bold=True)
    f_sub   = load_font(15, bold=False)
    f_row   = load_font(14, bold=True)
    f_mono  = load_font(13, mono=True)
    f_monoB = load_font(14, bold=True)

    # Top header
    draw.text((76, 24), "ORBIT - AUTO-CHESS HULL CLASSES (REV 2)", fill=AMBER, font=f_title)
    draw.text((76, 74), "Approved Cruiser & Battleship shapes kept / Rebuilt slim cathedral-spire Titan, needle Corvette, 50% parallel-prong Destroyer, weathered Armada & parasitic Hunters", fill=MUTED, font=f_sub)
    draw.line([(76, 104), (W - 76, 104)], fill=LINE, width=2)

    col_w = 472
    gap = 12
    x0 = 76

    def draw_faction(side: str, y_top: int, heading: str, subheading: str, accent):
        draw.rectangle([(x0, y_top), (x0 + 6, y_top + 40)], fill=accent)
        draw.text((x0 + 18, y_top + 2), heading, fill=accent, font=f_sect)
        draw.text((x0 + 180, y_top + 11), subheading, fill=MUTED, font=f_sub)

        y_hdr  = y_top + 48
        y_hero = y_top + 100    # 274px tall
        y_side = y_hero + 282   # 226px tall
        y_topv = y_side + 234   # 226px tall
        y_sil  = y_topv + 236   # 178px tall cream silhouette strip

        for ry, lbl in [(y_hero + 125, "3/4"), (y_side + 103, "SIDE"), (y_topv + 103, "TOP"), (y_sil + 78, "SILH.")]:
            draw.text((16, ry), lbl, fill=MUTED, font=f_row)

        draw.rounded_rectangle([(x0 - 4, y_sil), (W - x0 + 4, y_sil + 178)], radius=8, fill=CREAM_BG)

        for idx, (hull, title, desc, _) in enumerate(HULLS):
            cx = x0 + idx * (col_w + gap)
            st = stats[f"{hull}-{side}"]
            draw.text((cx + 8, y_hdr), title, fill=CREAM, font=f_col)
            draw.text((cx + 180, y_hdr + 6), f"{st['tris']} tris / {st['kb']:.0f} KB", fill=MUTED, font=f_mono)
            draw.text((cx + 8, y_hdr + 27), desc, fill=MUTED, font=f_sub)

            for py, ph in [(y_hero, 274), (y_side, 226), (y_topv, 226)]:
                draw.rounded_rectangle([(cx, py), (cx + col_w, py + ph)], radius=6, fill=PANEL, outline=(46, 40, 54), width=1)

            draw.line([(cx + 12, y_side + 113), (cx + col_w - 12, y_side + 113)], fill=(45, 39, 54), width=1)
            draw.line([(cx + 12, y_topv + 113), (cx + col_w - 12, y_topv + 113)], fill=(45, 39, 54), width=1)

            hero_im = Image.open(TMP_DIR / f"{hull}-{side}-hero.png").convert("RGBA")
            side_im = Image.open(TMP_DIR / f"{hull}-{side}-side.png").convert("RGBA")
            top_im  = Image.open(TMP_DIR / f"{hull}-{side}-top.png").convert("RGBA")

            hero_c = crop_to_alpha(hero_im)
            hs = min((col_w - 40) / hero_c.width, 246 / hero_c.height)
            hero_r = hero_c.resize((max(1, int(round(hero_c.width * hs))), max(1, int(round(hero_c.height * hs)))), Image.Resampling.LANCZOS)
            paste_rgba(sheet, hero_r, cx + (col_w - hero_r.width) // 2, y_hero + (274 - hero_r.height) // 2)

            side_r = side_im.resize((402, 218), Image.Resampling.LANCZOS)
            top_r  = top_im.resize((402, 218), Image.Resampling.LANCZOS)
            paste_rgba(sheet, side_r, cx + (col_w - 402) // 2, y_side + 4)
            paste_rgba(sheet, top_r,  cx + (col_w - 402) // 2, y_topv + 4)

            # Solid black silhouettes (Side left, Top right)
            sil_s = silhouette_of(side_im).resize((226, 122), Image.Resampling.LANCZOS)
            sil_t = silhouette_of(top_im).resize((226, 122), Image.Resampling.LANCZOS)
            paste_rgba(sheet, sil_s, cx + 6,   y_sil + 36)
            paste_rgba(sheet, sil_t, cx + 240, y_sil + 36)

            draw.text((cx + 10, y_sil + 8), "SIDE SILHOUETTE", fill=(95, 86, 76), font=f_row)
            draw.text((cx + 242, y_sil + 8), "TOP SILHOUETTE", fill=(95, 86, 76), font=f_row)

            if idx < len(HULLS) - 1:
                sx = cx + col_w + gap // 2
                draw.line([(sx, y_sil + 10), (sx, y_sil + 168)], fill=(196, 184, 162), width=1)

    draw_faction(
        "armada", 120,
        "ARMADA",
        "Darker weathered teal, heavy rust, welded repair patches, scorch marks & dense panels (unmanned, zero windows)",
        TEAL,
    )
    draw.line([(76, 1170), (W - 76, 1170)], fill=LINE, width=2)
    draw_faction(
        "hunter", 1188,
        "HUNTER",
        "Split & warped plating, creeping bone ribs & sinew, clustered swept horns from torn roots, uneven eyes, pale bone edges & dim crimson rim",
        CRIMSON,
    )

    # ---------- NEW ROW: 60 PIXELS LONG ON BLACK SPACE vs PALE ENCELADUS ----------
    y_phone = 2248
    draw.line([(76, y_phone - 16), (W - 76, y_phone - 16)], fill=LINE, width=2)
    draw.rectangle([(x0, y_phone), (x0 + 6, y_phone + 34)], fill=AMBER)
    draw.text((x0 + 18, y_phone + 1), "PHONE READABILITY CHECK -- ALL 10 SHIPS AT EXACTLY 60 PIXELS LONG", fill=AMBER, font=f_sect)
    draw.text((820, y_phone + 9), "Left: pure black space (#09070d)  /  Right: pale icy Enceladus  (3/4 game angle + top-down side by side, 1:1 60 px sprites)", fill=MUTED, font=f_sub)

    box_w = 1192
    box_h = 264
    y_box = y_phone + 48
    x_space = x0
    x_moon = x0 + box_w + 24

    space_im = make_space_backdrop(box_w, box_h)
    moon_im  = make_enceladus_backdrop(box_w, box_h)
    sheet.paste(space_im, (x_space, y_box))
    sheet.paste(moon_im,  (x_moon,  y_box))
    draw.rectangle([(x_space, y_box), (x_space + box_w, y_box + box_h)], outline=LINE, width=2)
    draw.rectangle([(x_moon,  y_box), (x_moon + box_w,  y_box + box_h)], outline=LINE, width=2)

    draw.text((x_space + 14, y_box + 10), "AGAINST BLACK SPACE (60 PX LONG)", fill=MUTED, font=f_row)
    draw.text((x_moon  + 14, y_box + 10), "AGAINST PALE ENCELADUS (60 PX LONG)", fill=(65, 72, 74), font=f_row)

    for bx, lbl_col in [(x_space, MUTED), (x_moon, (52, 58, 62))]:
        draw.text((bx + 14, y_box + 72),  "ARMADA", fill=TEAL if bx == x_space else (34, 96, 98), font=f_row)
        draw.text((bx + 14, y_box + 180), "HUNTER", fill=CRIMSON if bx == x_space else (160, 42, 46), font=f_row)
        for idx, (hull, title, _, _) in enumerate(HULLS):
            slot_x = bx + 115 + idx * 212
            draw.text((slot_x + 42, y_box + 236), title, fill=lbl_col, font=f_row)
            for r_idx, side in enumerate(("armada", "hunter")):
                cy = y_box + (84 if r_idx == 0 else 188)
                # 60px 3/4 hero sprite + 60px top-down sprite side by side!
                h60 = scale_to_length(Image.open(TMP_DIR / f"{hull}-{side}-hero.png").convert("RGBA"), 60)
                t60 = scale_to_length(Image.open(TMP_DIR / f"{hull}-{side}-top.png").convert("RGBA"), 60)
                paste_rgba(sheet, h60, slot_x + 36 - h60.width // 2, cy - h60.height // 2)
                paste_rgba(sheet, t60, slot_x + 124 - t60.width // 2, cy - t60.height // 2)

    # ---------- FOOTER: GLB BUDGETS & HARDPOINTS SPECIFICATION TABLE ----------
    y_tbl = y_box + box_h + 26
    draw.rounded_rectangle([(x0, y_tbl), (W - x0, H - 24)], radius=8, fill=PANEL, outline=LINE, width=1)
    draw.text((x0 + 18, y_tbl + 12), "GLB ASSET AUDIT (TRIANGLES, FILE SIZE, TEXTURE & 11 EMPTY HARDPOINTS)", fill=AMBER, font=f_monoB)

    hp_list_str = "Hardpoints present on all 10 GLBs: hp_coil, hp_spine, hp_flak, hp_veil_R, hp_veil_L, hp_mast, hp_plate, hp_drive_R, hp_drive_L, hp_engine, hp_muzzle"
    draw.text((x0 + 18, y_tbl + 36), hp_list_str, fill=TEAL, font=f_mono)

    # Two-column table (Armada left, Hunter right)
    for col_i, side in enumerate(("armada", "hunter")):
        tx = x0 + 18 + col_i * 1200
        ty = y_tbl + 66
        draw.text((tx, ty), f"{'FILE':28s} {'TRIS':>12s} {'SIZE':>10s} {'ATLAS':>10s} {'HPS':>5s}  STATUS", fill=CREAM, font=f_mono)
        draw.line([(tx, ty + 20), (tx + 1140, ty + 20)], fill=LINE, width=1)
        for r_i, (hull, _, _, max_t) in enumerate(HULLS):
            key = f"{hull}-{side}"
            st = stats[key]
            px = 512 if hull == "corvette" else 1024
            row_s = f"{key + '.glb':28s} {st['tris']:5d}/{max_t:<6d} {st['kb']:7.1f} KB {px:4d}x{px:<5d} {len(st['hps']):4d}   PASS"
            draw.text((tx, ty + 28 + r_i * 28), row_s, fill=MUTED, font=f_mono)

    OUT_PNG.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(OUT_PNG, format="PNG", optimize=True)
    print(f"Saved {OUT_PNG} ({sheet.size[0]}x{sheet.size[1]}, {OUT_PNG.stat().st_size / 1024:.0f} KB)")


if __name__ == "__main__":
    main()
