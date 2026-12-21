"""Make Sunpaw's app icons and favicon from Beru's sprite.

Writes into public/:
  icon-192.png, icon-512.png   rounded tile, for the manifest ("any")
  icon-maskable-512.png        full-bleed tile with Beru inside the safe circle
  apple-touch-icon.png         180px full-bleed tile (iOS rounds it itself)
  favicon-32.png, favicon.png  small tab icons (32 and 64)

Run from the repo root:  python3 scripts/make-icons.py
Needs Pillow.
"""
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SPRITE = ROOT / "src/games/sunpaw/art/sprites/beru.webp"
OUT = ROOT / "public"

SIZE = 1024  # draw large, scale down at the end
SKY_IN = (255, 225, 77)  # logo yellow (--accent-fill)
SKY_OUT = (247, 150, 44)  # warm orange edge
RAYS = (255, 240, 160)


def sun_tile(size: int) -> Image.Image:
    """Square tile: a warm radial glow with soft sun rays."""
    tile = Image.new("RGB", (size, size), SKY_OUT)
    # Radial gradient from the centre.
    grad = Image.radial_gradient("L").resize((size, size))  # 0 centre .. 255 edge
    inner = Image.new("RGB", (size, size), SKY_IN)
    tile = Image.composite(tile, inner, grad.point(lambda v: min(255, int(v * 1.25))))
    # Rays: alternating wedges, very faint, blurred.
    rays = Image.new("L", (size, size), 0)
    d = ImageDraw.Draw(rays)
    c = size / 2
    for i in range(16):
        if i % 2:
            continue
        a0 = i * 360 / 16
        d.pieslice([c - size, c - size, c + size, c + size], a0, a0 + 360 / 16, fill=70)
    rays = rays.filter(ImageFilter.GaussianBlur(size / 60))
    tile = Image.composite(Image.new("RGB", (size, size), RAYS), tile, rays)
    return tile


def bear(height: int, head_only: bool = False) -> Image.Image:
    im = Image.open(SPRITE).convert("RGBA")
    im = im.crop(im.getbbox())
    if head_only:
        # The head and the top of the belly, with a feathered bottom edge.
        im = im.crop((0, 0, im.width, round(im.height * 0.6)))
        fade = Image.linear_gradient("L").resize(im.size).point(lambda v: 255 if v < 200 else (255 - v) * 4)
        im.putalpha(ImageChops.multiply(im.getchannel("A"), fade))
    w = round(im.width * height / im.height)
    return im.resize((w, height), Image.LANCZOS)


def with_shadow(tile: Image.Image, sprite: Image.Image, cx: float, cy: float) -> Image.Image:
    size = tile.width
    x = round(cx - sprite.width / 2)
    y = round(cy - sprite.height / 2)
    alpha = Image.new("L", tile.size, 0)
    alpha.paste(sprite.getchannel("A"), (x, y + round(size * 0.015)))
    shadow = alpha.point(lambda v: v * 0.35).filter(ImageFilter.GaussianBlur(size / 80))
    tile = Image.composite(Image.new("RGB", tile.size, (120, 60, 10)), tile, shadow)
    tile = tile.convert("RGBA")
    tile.alpha_composite(sprite, (x, y))
    return tile


def rounded(im: Image.Image, radius_frac: float) -> Image.Image:
    mask = Image.new("L", im.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, im.width - 1, im.height - 1], round(im.width * radius_frac), fill=255)
    out = im.copy()
    out.putalpha(ImageChops.multiply(out.getchannel("A"), mask))
    return out


def main() -> None:
    # "any" icon: rounded tile, Beru fills most of it.
    tile = with_shadow(sun_tile(SIZE), bear(round(SIZE * 0.86)), SIZE / 2, SIZE * 0.51)
    anyicon = rounded(tile, 0.22)
    for px in (192, 512):
        anyicon.resize((px, px), Image.LANCZOS).save(OUT / f"icon-{px}.png")

    # Maskable and Apple: full bleed, Beru kept inside the 80% safe circle.
    full = with_shadow(sun_tile(SIZE), bear(round(SIZE * 0.66)), SIZE / 2, SIZE * 0.51)
    full.convert("RGB").resize((512, 512), Image.LANCZOS).save(OUT / "icon-maskable-512.png")
    full.convert("RGB").resize((180, 180), Image.LANCZOS).save(OUT / "apple-touch-icon.png")

    # Favicons: at tab size only the face reads, so crop to the head.
    head = bear(round(SIZE * 0.78), head_only=True)
    fav = rounded(with_shadow(sun_tile(SIZE), head, SIZE / 2, SIZE - head.height / 2 + SIZE * 0.02), 0.2)
    fav.resize((64, 64), Image.LANCZOS).save(OUT / "favicon.png")
    fav.resize((32, 32), Image.LANCZOS).save(OUT / "favicon-32.png")


if __name__ == "__main__":
    main()
