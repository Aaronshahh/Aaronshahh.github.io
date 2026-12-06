"""Extract the six hand-drawn solids from assets-src/shapes-source.png as
individual transparent sprites in public/shapes/<name>.png.

Every shape is a navigation object and gets a colored-pencil body: the
shape's silhouette is filled with its section color, graphite strokes kept
on top.

Run:  /tmp/sketchenv/bin/python -I scripts/extract_shapes.py
"""

import os

import numpy as np
from PIL import Image, ImageFilter

SRC = "assets-src/shapes-source.png"
OUT_DIR = "public/shapes"

WHITE_POINT = 232.0
BLACK_POINT = 25.0
INK = (30, 36, 32)

TINTS: dict[str, tuple[int, int, int] | None] = {
    "cube": (224, 180, 94),       # amber -> experience
    "sphere": (214, 192, 143),    # sand -> about
    "cone": (212, 169, 188),      # rose -> food for thought
    "cylinder": (173, 194, 155),  # sage -> education
    "pyramid": (192, 141, 110),   # cocoa -> projects
    "octahedron": (167, 185, 206),  # blueberry -> publications
}

# Base sprites (frame 0): crop boxes in shapes-source.png (1536x1792)
CROPS: dict[str, tuple[int, int, int, int]] = {
    "cube": (206, 211, 454, 454),
    "sphere": (676, 106, 924, 334),
    "cone": (1076, 336, 1284, 584),
    "cylinder": (176, 656, 394, 904),
    "octahedron": (1206, 786, 1464, 1054),
    "pyramid": (76, 1086, 324, 1314),
}

# Rotation frames r1..r3 (45° about X, then Y, then Z): crop boxes in
# shapes-rotations.png (2000x1381)
ROT_SRC = "assets-src/shapes-rotations.png"
ROT_CROPS: dict[str, list[tuple[int, int, int, int]]] = {
    "cube": [(38, 96, 304, 354), (386, 91, 619, 358), (726, 106, 936, 349)],
    "sphere": [(1046, 106, 1284, 340), (1386, 111, 1614, 341), (1716, 106, 1944, 340)],
    "cone": [(36, 586, 234, 834), (364, 586, 584, 824), (706, 586, 904, 834)],
    "cylinder": [(1036, 576, 1276, 824), (1376, 566, 1618, 819), (1716, 566, 1927, 819)],
    "octahedron": [(61, 1016, 264, 1294), (396, 1026, 599, 1294), (696, 1026, 954, 1284)],
    "pyramid": [(1026, 1026, 1254, 1294), (1366, 1046, 1594, 1276), (1732, 1036, 1944, 1274)],
}


def silhouette(darkness: np.ndarray) -> np.ndarray:
    """Filled shape mask. The solids are all convex, so the convex hull of
    the stroke pixels is gap-proof against the hand-drawn outline."""
    from PIL import ImageDraw

    ys, xs = np.nonzero(darkness > 18)
    h, w = darkness.shape
    if len(xs) < 3:
        return np.zeros((h, w), dtype=bool)
    pts = np.unique(np.stack([xs, ys], axis=1), axis=0)

    # Andrew's monotone chain.
    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

    lower: list[tuple[int, int]] = []
    for p in map(tuple, pts):
        while len(lower) >= 2 and cross(lower[-2], lower[-1], p) <= 0:
            lower.pop()
        lower.append(p)
    upper: list[tuple[int, int]] = []
    for p in map(tuple, pts[::-1]):
        while len(upper) >= 2 and cross(upper[-2], upper[-1], p) <= 0:
            upper.pop()
        upper.append(p)
    hull = lower[:-1] + upper[:-1]

    mask = Image.new("L", (w, h), 0)
    ImageDraw.Draw(mask).polygon([(int(x), int(y)) for x, y in hull], fill=255)
    return np.asarray(mask) > 0


def sprite(
    src: Image.Image,
    box: tuple[int, int, int, int],
    tint: tuple[int, int, int] | None,
) -> Image.Image:
    arr = np.asarray(src.crop(box), dtype=np.float32)
    darkness = np.clip(WHITE_POINT - arr, 0, 255 - BLACK_POINT)
    stroke_a = np.clip(darkness / (WHITE_POINT - BLACK_POINT) * 255.0, 0, 255)
    h, w = arr.shape
    rgba = np.zeros((h, w, 4), dtype=np.uint8)

    if tint is None:
        rgba[..., 0], rgba[..., 1], rgba[..., 2] = INK
        rgba[..., 3] = stroke_a.astype(np.uint8)
    else:
        sil = silhouette(darkness).astype(np.float32) * 255.0
        sil = np.asarray(
            Image.fromarray(sil.astype(np.uint8), "L").filter(
                ImageFilter.GaussianBlur(1.2)
            ),
            dtype=np.float32,
        )
        fill_a = sil * 0.94
        # strokes stay dark over the colored body
        k = np.clip(stroke_a / 255.0 * 0.92, 0, 1)[..., None]
        tint_arr = np.asarray(tint, dtype=np.float32)
        ink_arr = np.asarray(INK, dtype=np.float32)
        rgb = tint_arr * (1 - k) + ink_arr * k
        rgba[..., :3] = rgb.astype(np.uint8)
        rgba[..., 3] = np.maximum(fill_a, stroke_a).astype(np.uint8)

    return Image.fromarray(rgba, mode="RGBA")


def main() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    base = Image.open(SRC).convert("L")
    rot = Image.open(ROT_SRC).convert("L")
    for name, box in CROPS.items():
        tint = TINTS[name]
        out = os.path.join(OUT_DIR, f"{name}.png")
        sprite(base, box, tint).save(out)
        print("wrote", out, "tinted" if tint else "graphite")
        for f, rbox in enumerate(ROT_CROPS[name], start=1):
            out = os.path.join(OUT_DIR, f"{name}-r{f}.png")
            sprite(rot, rbox, tint).save(out)
            print("wrote", out)


if __name__ == "__main__":
    main()
