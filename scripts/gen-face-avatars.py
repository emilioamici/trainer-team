"""Avatar quadrati centrati sul viso → public/brand/mascot-<nome>-face.webp (per le miniature tonde/quadrate: scheda atleta, intestazione).
Il viso è la zona color pelle più grande nella metà alta del mezzobusto (non i pugni). Uso: python3 scripts/gen-face-avatars.py (Pillow, numpy, scipy)."""
import pathlib
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

root = pathlib.Path(__file__).resolve().parent.parent / 'public/brand'
NAMES = ['corsa', 'corsa-f', 'palestra', 'palestra-f', 'hyrox', 'hyrox-f', 'spartan', 'spartan-f', 'atleta', 'atleta-f', 'coach']
for n in NAMES:
    im = Image.open(root / f'mascot-{n}-bust.webp').convert('RGBA')
    a = np.array(im).astype(int)
    r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    skin = (al > 200) & (r > 190) & (r - b > 35) & (r - g > 10) & (g > 110)
    skin[int(im.height * 0.62):] = False
    lab, k = ndi.label(skin)
    sizes = ndi.sum(skin, lab, range(1, k + 1))
    face = lab == (int(np.argmax(sizes)) + 1)
    ys, xs = np.where(face)
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    cx, cy, fw = (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0
    side = round(fw * 1.6)
    left, top = round(cx - side / 2), round(cy - side * 0.52)
    canvas = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    canvas.paste(im, (-left, -top))
    canvas.resize((256, 256), Image.LANCZOS).save(root / f'mascot-{n}-face.webp', quality=92, method=6)
    print(n, (round(cx), round(cy), fw), side)
