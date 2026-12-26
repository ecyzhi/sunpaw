"""Makes the masks that take the cream sticker border off a sprite in a fight.

The fight draws the characters standing in the sewer, so there they lose the
border they have everywhere else. Shipping a second copy of every sprite would
double their download, so this writes only a small mask per sprite (white, with
the character's shape in the alpha channel) and `index.json`, which says where
each character's feet and head are (fractions of the picture's height), so all
of them stand on the same ground line. Run it again after adding or changing a
sprite, from the repo root:

    pip install pillow numpy scipy
    python3 scripts/fighter-masks.py

Reads src/games/sunpaw/art/sprites/, writes src/games/sunpaw/art/masks/.
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd

SRC = Path('src/games/sunpaw/art/sprites')
OUT = Path('src/games/sunpaw/art/masks')
# Border can be closed in between limbs, out of reach from the outside. These
# characters have no cream of their own, so all of it goes...
NO_CREAM = {'cave-bats', 'crow-bandit'}
# ...and these lose only perfectly flat cream (felt always has some texture).
POCKETS = {'mire-troll'}
# Their masks come straight from felt-sticker.py's cutout, because they have cream or
# white felt at the edge. Kept as they are; only their place in the index is measured.
CUTOUT = {
    'witch', 'sewer-wraith', 'porcupine-king', 'pangolin-king', 'acorn-squirrel', 'alley-cat',
    'alley-pigeon', 'archer-fish', 'chameleon', 'cheeky-gull', 'fiddler-crab', 'glow-beetle',
    'grey-heron', 'hammer-shark', 'hermit-crab', 'hornet-guards', 'hornet-queen', 'jelly-twins',
    'jungle-boa', 'loud-parrot', 'masked-panther', 'monitor-lizard', 'monkey-chief', 'moray-eel',
    'mosquito-trio', 'moss-golem', 'mudjaw', 'mudskipper', 'night-owl', 'nipper-crab', 'old-kraken',
    'pirate-pelican', 'puffer-fish', 'rat-captain', 'rat-drummer', 'rat-scout', 'river-otter',
    'sly-fox', 'snap-flower', 'snatchy-monkey', 'stone-idol', 'stray-kitten', 'sword-fish',
    'wild-boar',
}


def drop_specks(fg, n):
    """Drop loose bits smaller than n pixels."""
    lab, count = nd.label(fg)
    size = nd.sum(fg, lab, range(1, count + 1))
    return np.isin(lab, [i + 1 for i, s in enumerate(size) if s > n])


def mask(path):
    im = Image.open(path).convert('RGBA')
    px = np.asarray(im).astype(float)
    alpha, rgb = px[..., 3], px[..., :3]
    outside = alpha < 128
    dist = nd.distance_transform_edt(~np.pad(outside, 1, constant_values=True))[1:-1, 1:-1]
    # The border is one flat colour of an even width: measure both on this sprite.
    cream = np.median(rgb[(dist > 3) & (dist < 8)], 0)
    off = np.abs(rgb - cream).max(-1)
    share = [np.mean(off[(dist >= d) & (dist < d + 1)] < 14) for d in range(2, 30)]
    width = 2 + next((i for i, s in enumerate(share) if s < 0.6), 16)
    grey = rgb.mean(-1)
    mean = nd.uniform_filter(grey, 5)
    rough = np.sqrt(np.clip(nd.uniform_filter(grey * grey, 5) - mean * mean, 0, None))

    flat = (off < 11) & (rough < 2.6)
    border = (dist < width - 2) | (dist < width + 2.5) & (off < 30) | nd.binary_dilation(flat, iterations=2) & (off < 30)
    lab, _ = nd.label(border | outside)
    edge = np.unique(lab[dist < 1])
    fg = ~(np.isin(lab, edge[edge > 0]) | outside)
    fg = drop_specks(nd.binary_opening(fg), 90)
    if path.stem in NO_CREAM:
        fg &= ~nd.binary_dilation(nd.binary_opening(off < 46), iterations=2)
    elif path.stem in POCKETS:
        strict = nd.binary_opening((off < 12) & (rough < 2.2))
        fg &= ~(nd.binary_dilation(strict, iterations=3) & (off < 60))
    # Peel the pale fringe left along the edge, a few pixels at most.
    for _ in range(4):
        rim = fg & ~nd.binary_erosion(fg)
        fg &= ~(rim & (off < 48) & (dist < width + 7))
    fg = drop_specks(nd.binary_erosion(nd.binary_opening(fg), iterations=2), 90)

    n = im.width
    soft = Image.fromarray((fg * 255).astype('uint8')).resize((n * 2, n * 2), Image.BICUBIC)
    return soft.filter(ImageFilter.GaussianBlur(1.8)).resize((n, n), Image.LANCZOS)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    index = {}
    for path in sorted(SRC.glob('*.webp')):
        kept = path.stem in CUTOUT
        m = Image.open(OUT / path.name).convert('RGBA').getchannel('A') if kept else mask(path)
        box = m.point(lambda v: 255 if v > 128 else 0).getbbox()
        index[path.stem] = {'head': round(box[1] / m.height, 3), 'feet': round(box[3] / m.height, 3)}
        if kept:
            continue
        out = Image.new('RGBA', m.size, (255, 255, 255, 0))
        out.putalpha(m)
        out.save(OUT / path.name, lossless=True, quality=100, method=6)
    (OUT / 'index.json').write_text(json.dumps(index, indent=2) + '\n', encoding='utf-8', newline='\n')
    print(len(index), 'masks,', sum(f.stat().st_size for f in OUT.glob('*.webp')) // 1024, 'KB')


if __name__ == '__main__':
    main()
