"""Fits the full-size paintings to the shapes and sizes the game loads.

    python3 fit_paintings.py <folder with the originals>

Expects title.png (9:16), entity.png (1:1, on black) and room, gate, hush and
eye.png (16:9).
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

ART = Path(__file__).resolve().parent.parent / "art"
src = Path(sys.argv[1])


def title(w=1080, h=2340):
    """Tall phones show more picture than was painted, so the dark carries on down."""
    im = Image.open(src / "title.png").convert("RGB")
    ph = round(w * im.height / im.width)
    im = im.resize((w, ph), Image.LANCZOS)
    out = Image.new("RGB", (w, h))
    out.paste(im)
    out.paste(im.crop((0, 2 * ph - h, w, ph)).transpose(Image.FLIP_TOP_BOTTOM), (0, ph))
    a = np.asarray(out, np.float32)
    y = np.linspace(0, 1, h)[:, None, None]
    keep = 1 - 0.55 * np.clip((y - 0.70) / 0.30, 0, 1)
    Image.fromarray((a * keep).astype(np.uint8)).save(ART / "ui/title-painted.jpg", quality=80, optimize=True, progressive=True)


def entity(n=768):
    """Left half: the painting. Right half: its solid shape, which hides the stars behind it."""
    im = Image.open(src / "entity.png").convert("RGB").resize((n, n), Image.LANCZOS)
    a = np.asarray(im, np.float32)
    lum = a.max(2)
    im = Image.fromarray((a * np.clip((lum - 5) / 9, 0, 1)[..., None]).astype(np.uint8))
    m = Image.fromarray(((lum > 14) * 255).astype(np.uint8))
    m = m.filter(ImageFilter.MaxFilter(15)).filter(ImageFilter.MinFilter(15)).filter(ImageFilter.GaussianBlur(4))
    out = Image.new("RGB", (n * 2, n))
    out.paste(im, (0, 0))
    out.paste(Image.merge("RGB", (m, m, m)), (n, 0))
    out.save(ART / "env/entity.jpg", quality=84, optimize=True)


def scenes(w=1100):
    for k in ("room", "gate", "hush", "eye"):
        im = Image.open(src / f"{k}.png").convert("RGB")
        im.resize((w, round(w * im.height / im.width)), Image.LANCZOS).save(ART / f"ui/scenes/{k}.jpg", quality=78, optimize=True, progressive=True)


title(); entity(); scenes()
