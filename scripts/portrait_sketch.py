"""Prepare the homepage portrait from the artist's pencil sketch.

Converts assets-src/portrait-drawing-base.png (1024x1536, includes mic and
podium) into a transparent-ink PNG: the paper becomes fully transparent and
the graphite becomes alpha, so the drawing sits directly on the page's
tactile paper background with no visible rectangle. Hard-cropped edges fade
out. A few whisper-faint strokes continue the drawing's own construction
traces into the margins — nothing straight-ruled, nothing labeled.

Run with the venv python:
  /tmp/sketchenv/bin/python -I scripts/portrait_sketch.py [--grid]
"""

import math
import random
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SRC = "assets-src/portrait-drawing-base.png"
OUT = "assets-src/portrait-sketch.png"
OUT_GRID = "assets-src/portrait-sketch-grid.png"

# ---- tunables -------------------------------------------------------------
WHITE_POINT = 232.0  # paper tone -> fully transparent above this
BLACK_POINT = 25.0
INK = 42  # stroke color (dark graphite)

CANVAS = (1200, 1640)
DRAW_POS = (88, 40)  # 1024x1536 drawing pasted here
EDGE_FADE = 70  # left/right/bottom crop edges dissolve over this many px

RNG_SEED = 11
# ---------------------------------------------------------------------------


def prepared_drawing() -> Image.Image:
    """Drawing as RGBA: constant graphite color, luminance mapped to alpha."""
    gray = Image.open(SRC).convert("L")
    arr = np.asarray(gray, dtype=np.float32)
    # Darkness -> alpha. Paper (bright) -> 0, deep graphite -> opaque.
    a = (WHITE_POINT - arr) / (WHITE_POINT - BLACK_POINT) * 255.0
    a = np.clip(a, 0, 255)

    h, w = a.shape
    f = float(EDGE_FADE)
    x = np.arange(w, dtype=np.float32)
    y = np.arange(h, dtype=np.float32)
    wx = np.clip(np.minimum(x / f, (w - 1 - x) / f), 0, 1)[None, :]
    wy = np.clip((h - 1 - y) / f, 0, 1)[:, None]
    a *= wx * wy

    rgba = np.zeros((h, w, 4), dtype=np.uint8)
    rgba[..., 0] = rgba[..., 1] = rgba[..., 2] = INK
    rgba[..., 3] = a.astype(np.uint8)
    return Image.fromarray(rgba, mode="RGBA")


# ---- pencil-stroke machinery ----------------------------------------------


def _resample(pts: list[tuple[float, float]], step: float = 4.0) -> np.ndarray:
    p = np.asarray(pts, dtype=np.float32)
    seg = np.diff(p, axis=0)
    seglen = np.hypot(seg[:, 0], seg[:, 1])
    t = np.concatenate([[0.0], np.cumsum(seglen)])
    total = float(t[-1])
    if total < 1e-6:
        return p
    n = max(int(total / step), 2)
    s = np.linspace(0, total, n)
    x = np.interp(s, t, p[:, 0])
    y = np.interp(s, t, p[:, 1])
    return np.stack([x, y], axis=1)


def stroke(
    layer: ImageDraw.ImageDraw,
    pts: list[tuple[float, float]],
    rng: random.Random,
    gray: int = 150,
    width: int = 2,
    jitter: float = 2.0,
    taper: float = 0.25,
    alpha: int = 110,
) -> None:
    """One pencil stroke: resampled path + perpendicular wobble + tapered ends."""
    path = _resample(pts)
    n = len(path)
    if n < 2:
        return
    f1, f2 = rng.uniform(0.8, 1.6), rng.uniform(2.2, 3.8)
    p1, p2 = rng.uniform(0, 2 * math.pi), rng.uniform(0, 2 * math.pi)
    ts = np.linspace(0, 1, n)
    off = jitter * np.sin(2 * math.pi * f1 * ts + p1) + (jitter * 0.4) * np.sin(
        2 * math.pi * f2 * ts + p2
    )
    d = np.gradient(path, axis=0)
    norm = np.hypot(d[:, 0], d[:, 1])
    norm[norm < 1e-6] = 1.0
    perp = np.stack([-d[:, 1] / norm, d[:, 0] / norm], axis=1)
    wob = path + perp * off[:, None]

    for i in range(n - 1):
        t = ts[i]
        fade = min(1.0, t / taper, (1 - t) / taper) if taper > 0 else 1.0
        a = int(alpha * max(0.0, fade))
        if a <= 2:
            continue
        layer.line(
            [tuple(wob[i]), tuple(wob[i + 1])],
            fill=(gray, gray, gray, a),
            width=width,
        )


def margin_strokes(layer: ImageDraw.ImageDraw, rng: random.Random) -> None:
    """Continue the drawing's own guide traces a little way into the margins."""
    # The eye-line trace fades near the glasses' temple — carry it onward.
    stroke(layer, [(1005, 553), (1130, 548)], rng, gray=155, width=2, jitter=1.0, alpha=100)
    # A loose arc past the curls, upper left.
    cx, cy, r = 568, 520, 430
    pts = [
        (cx + r * math.cos(a), cy + r * math.sin(a))
        for a in np.linspace(math.radians(215), math.radians(282), 30)
    ]
    stroke(layer, pts, rng, gray=160, width=2, jitter=2.4, alpha=95)
    # A stray short guide off the chin, lower left.
    stroke(layer, [(52, 884), (284, 872)], rng, gray=160, width=2, jitter=1.4, alpha=85)


# ---- main ------------------------------------------------------------------


def main() -> None:
    draw_grid = "--grid" in sys.argv
    rng = random.Random(RNG_SEED)

    canvas = Image.new("RGBA", CANVAS, (0, 0, 0, 0))
    canvas.paste(prepared_drawing(), DRAW_POS)

    if draw_grid:
        flat = Image.new("RGB", CANVAS, (255, 255, 255))
        flat.paste(canvas, (0, 0), canvas)
        d = ImageDraw.Draw(flat)
        for x in range(0, CANVAS[0], 100):
            d.line([(x, 0), (x, CANVAS[1])], fill=(255, 0, 0), width=1)
            d.text((x + 3, 3), str(x), fill=(255, 0, 0))
        for y in range(0, CANVAS[1], 100):
            d.line([(0, y), (CANVAS[0], y)], fill=(255, 0, 0), width=1)
            d.text((3, y + 3), str(y), fill=(255, 0, 0))
        flat.save(OUT_GRID)
        print("wrote", OUT_GRID)
        return

    overlay = Image.new("RGBA", CANVAS, (0, 0, 0, 0))
    margin_strokes(ImageDraw.Draw(overlay), rng)
    overlay = overlay.filter(ImageFilter.GaussianBlur(0.6))
    canvas = Image.alpha_composite(canvas, overlay)

    canvas.save(OUT)
    print("wrote", OUT)


if __name__ == "__main__":
    main()
