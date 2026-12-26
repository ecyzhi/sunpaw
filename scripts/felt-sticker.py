"""Turns a ComfyUI render into a felt sticker sprite for the game.

Cuts the subject out of its plain background (rembg, isnet-general-use model),
drops stray specks, centres it on a 384x384 canvas and adds the cream sticker
border that the other sprites have. Usage, from the repo root:

    pip install rembg onnxruntime pillow numpy
    python3 scripts/felt-sticker.py <folder of PNGs> <enemy-id>=<file.png> ...

Writes src/games/sunpaw/art/sprites/<enemy-id>.webp and its fight mask in
art/masks/; then run fighter-masks.py for the index. The renders for the second
batch of enemies came from Z-Image Turbo in ComfyUI; the prompt and workflow are
embedded in each PNG (kept on the art/enemy-candidates branch).
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
from rembg import remove, new_session

SRC = Path(sys.argv[1])
OUT = Path('src/games/sunpaw/art/sprites')
MASKS = Path('src/games/sunpaw/art/masks')
picks = dict(a.split('=') for a in sys.argv[2:])
sess = new_session('isnet-general-use')
FILL = {'puddle-frog'}
S = 768  # work at 2x, then halve to 384
BORDER = 32
for vid, f in picks.items():
    img = Image.open(SRC / f).convert('RGB')
    cut = remove(img, session=sess, post_process_mask=True)
    a = cut.getchannel('A').point(lambda v: 255 if v > 110 else 0)
    # Drop specks: keep only pieces bigger than 0.5% of the image.
    from PIL import ImageDraw
    arr = np.asarray(a).copy()
    lab = np.zeros(arr.shape, np.int32); n = 0
    sizes = {}
    work = Image.fromarray(arr)
    ys, xs = np.nonzero(arr)
    seen = np.zeros(arr.shape, bool)
    import collections
    for y0, x0 in zip(ys[::97], xs[::97]):
        if seen[y0, x0]: continue
        q = collections.deque([(y0, x0)]); seen[y0, x0] = True; comp = []
        while q:
            y, x = q.popleft(); comp.append((y, x))
            for dy, dx in ((1,0),(-1,0),(0,1),(0,-1)):
                yy, xx = y+dy, x+dx
                if 0 <= yy < arr.shape[0] and 0 <= xx < arr.shape[1] and arr[yy, xx] and not seen[yy, xx]:
                    seen[yy, xx] = True; q.append((yy, xx))
        if len(comp) < arr.size * 0.005:
            cy, cx = zip(*comp); arr[cy, cx] = 0
    arr[~seen] = 0
    if vid in FILL:
        # Fill enclosed holes (e.g. a pale belly the cutout missed).
        inv = Image.fromarray(np.pad(np.where(arr > 0, 0, 255), 1, constant_values=255).astype(np.uint8)).copy()
        ImageDraw.floodfill(inv, (0, 0), 128)
        arr[np.asarray(inv)[1:-1, 1:-1] == 255] = 255
    a = Image.fromarray(arr)
    cut = Image.open(SRC / f).convert('RGB')
    cut.putalpha(a)
    box = a.getbbox()
    cut = cut.crop(box)
    w, h = cut.size
    k = (S - 2 * 16 * 2 - 2 * BORDER) / max(w, h)
    cut = cut.resize((round(w * k), round(h * k)), Image.LANCZOS)
    canvas = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    ox, oy = (S - cut.width) // 2, (S - cut.height) // 2
    canvas.paste(cut, (ox, oy), cut)
    alpha = np.asarray(canvas.getchannel('A'), dtype=np.float32) / 255
    # Round sticker border: blur the shape and threshold low.
    blur = np.asarray(Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(BORDER * 0.55)), dtype=np.float32) / 255
    sticker = np.clip((blur - 0.04) * 12, 0, 1)
    sticker = np.maximum(sticker, alpha)
    edge = np.clip((blur - 0.04) * 12, 0, 1) - np.clip((blur - 0.07) * 12, 0, 1)
    cream = np.array([248, 240, 218], np.float32)
    rim = np.array([222, 214, 192], np.float32)
    base = cream[None, None] * (1 - edge[..., None]) + rim[None, None] * edge[..., None]
    rgb = np.asarray(canvas.convert('RGB'), dtype=np.float32)
    out = rgb * alpha[..., None] + base * (1 - alpha[..., None])
    res = Image.fromarray(np.dstack([out, sticker * 255]).astype(np.uint8), 'RGBA').resize((384, 384), Image.LANCZOS)
    if vid == 'sneaky-pup':
        # Smudge out the letter the model stamps on the coin.
        rgba = np.asarray(res).copy()
        g = (rgba[..., 0] > 150) & (rgba[..., 1] > 110) & (rgba[..., 2] < 90)
        cy, cx, rad = 253, 194, 36  # the coin in sneaky-pup_2.png, at 384px
        yy, xx = np.mgrid[:384, :384]; d = np.sqrt((yy - cy) ** 2 + (xx - cx) ** 2)
        inner = d < rad * 0.74
        # Fill the face with a soft gold gradient taken from the coin itself.
        gold = np.median(rgba[g & (d < rad)][:, :3], axis=0)
        shade = (1.22 - 0.3 * ((yy - cy + rad * 0.3) / rad))[..., None]
        fill = np.clip(gold[None, None] * shade, 0, 255)
        sm = np.dstack([fill, np.zeros((384, 384))]).astype(np.uint8)
        sm[..., :3] = np.asarray(Image.fromarray(sm[..., :3]).filter(ImageFilter.GaussianBlur(2)))
        w = np.clip((rad * 0.74 - d) / 3, 0, 1)[..., None]
        rgba[..., :3] = (rgba[..., :3] * (1 - w) + sm[..., :3] * w).astype(np.uint8)
        res = Image.fromarray(rgba)
    res.save(OUT / f'{vid}.webp', 'WEBP', quality=85, method=6)
    # The cutout is also the best fight mask: it keeps cream and white felt that
    # fighter-masks.py can't tell from the border. List the id in its CUTOUT to keep it.
    tight = canvas.getchannel('A').filter(ImageFilter.MinFilter(5)).filter(ImageFilter.GaussianBlur(1.8)).resize((384, 384), Image.LANCZOS)
    m = Image.new('RGBA', tight.size, (255, 255, 255, 0))
    m.putalpha(tight)
    m.save(MASKS / f'{vid}.webp', lossless=True, quality=100, method=6)
    print(vid, f)
