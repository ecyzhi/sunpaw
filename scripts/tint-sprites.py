"""Makes the recoloured felt sprites for variant enemies from existing ones.

Each variant borrows an older enemy's art and changes the colours inside the
cream sticker border, which stays as it is. Run from the repo root after
changing a recipe:

    python3 scripts/tint-sprites.py

Needs Pillow and numpy. Writes src/games/sunpaw/art/sprites/<variant>.webp.
"""

from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

DIR = Path("src/games/sunpaw/art/sprites")

# variant id: (source id, recipe). Recipe keys:
#   hue: degrees to turn the colour wheel; sat: saturation factor; val: brightness factor
#   paint: (hue, sat) to colour the pale and grey parts (white fur, grey felt)
RECIPES = {
    "puddle-frog": ("bog-wight", {"hue": 110, "sat": 1.15}),
    "toad-queen": ("bog-wight", {"hue": 195, "sat": 1.0}),
    "sunset-moth": ("lantern-moth", {"paint": (22, 0.7)}),
    "sneaky-pup": ("ash-hound", {"sat": 0.2, "val": 0.95}),
    "prickly-hog": ("rust-sentinel", {"hue": 175, "sat": 0.8}),
    "mossy-skunk": ("spore-witch", {"paint": (95, 0.35)}),
    "night-bats": ("cave-bats", {"hue": 95, "sat": 1.8}),
    "old-tortoise": ("mire-troll", {"sat": 0.45, "val": 0.9, "hue": -25}),
    "crow-bandit": ("mirror-wraith", {"hue": 150, "sat": 1.2}),
    "honey-badger": ("barrow-ogre", {"paint": (38, 0.55)}),
}


def recolour(src: Image.Image, r: dict) -> Image.Image:
    rgba = src.convert("RGBA")
    alpha = rgba.getchannel("A")
    # Inside the sticker border: shrink the shape by ~12 px, then soften the edge.
    inner = alpha.point(lambda a: 255 if a > 128 else 0).filter(ImageFilter.MinFilter(25)).filter(ImageFilter.GaussianBlur(3))
    m = np.asarray(inner, dtype=np.float32) / 255
    hsv = np.asarray(rgba.convert("RGB").convert("HSV"), dtype=np.float32)
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    if "paint" not in r:
        # Leave the cream sticker fill alone where it shows between limbs and
        # wings: cream pixels joined to the outside of the sticker.
        cream = Image.fromarray(np.where((v > 170) & (s < 90), 255, 0).astype(np.uint8))
        out = alpha.point(lambda a: 255 if a < 128 else 0)
        for _ in range(400):
            grown = np.minimum(np.asarray(out.filter(ImageFilter.MaxFilter(3))), np.maximum(np.asarray(cream), np.asarray(out)))
            if np.array_equal(grown, np.asarray(out)):
                break
            out = Image.fromarray(grown)
        keep = np.asarray(out.filter(ImageFilter.GaussianBlur(1.5)), dtype=np.float32) / 255
        m = m * (1 - keep)
    m = m[..., None]
    if "paint" in r:
        ph, ps = r["paint"]
        pale = np.clip(1 - s / 60, 0, 1)  # only greys and whites
        h = np.where(pale > 0, ph * 255 / 360, h)
        s = s + pale * ps * 255
    h = (h + r.get("hue", 0) * 255 / 360) % 256
    s = np.clip(s * r.get("sat", 1), 0, 255)
    v = np.clip(v * r.get("val", 1), 0, 255)
    out = Image.fromarray(np.stack([h, s, v], -1).astype(np.uint8), "HSV").convert("RGB")
    base = np.asarray(rgba.convert("RGB"), dtype=np.float32)
    mixed = base * (1 - m) + np.asarray(out, dtype=np.float32) * m
    res = Image.fromarray(mixed.astype(np.uint8), "RGB")
    res.putalpha(alpha)
    return res


for variant, (source, recipe) in RECIPES.items():
    img = recolour(Image.open(DIR / f"{source}.webp"), recipe)
    img.save(DIR / f"{variant}.webp", "WEBP", quality=82, method=6)
    print(variant)
