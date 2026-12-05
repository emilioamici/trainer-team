"""Ritaglia le 8 mascotte degli sport da design/sport-mascots.jpg → public/brand/mascot-<sport>[-f][-bust].webp (sfondo trasparente).
Intera alta 720 px; mezzobusto = il 46% in alto, largo 520 px. Uso: python3 scripts/cut-sport-mascots.py (serve Pillow, numpy, scipy)."""
import pathlib, sys
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from mascot_edges import alpha_rgba

root = pathlib.Path(__file__).resolve().parent.parent
rgb = np.array(Image.open(root / 'design/sport-mascots.jpg').convert('RGB'))
mn, ch = rgb.min(2).astype(int), rgb.max(2).astype(int) - rgb.min(2).astype(int)
cand = (mn > 190) & (ch < 40)  # bianco e ombra grigia
lab, n = ndi.label(cand)
border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
# Buchi chiusi che sono sfondo vero (tra braccio e busto, tra le gambe…): gli altri (fascia, occhi, denti, pettorale, suole) restano bianchi.
# Individuati per posizione (centro x,y), non per numero.
GAPS = [(714, 141), (920, 219), (438, 585), (195, 588), (846, 602), (474, 678)]
holes = set()
for (x, y) in GAPS:
    i = lab[y, x]
    assert i and i not in border and cand[y, x], f'buco di sfondo non trovato in {(x, y)}'
    holes.add(i)
bg = np.isin(lab, list(border | holes))
fg_lab, fn = ndi.label(~bg, structure=np.ones((3, 3)))
areas = ndi.sum(np.ones_like(fg_lab), fg_lab, range(1, fn + 1))
objs = ndi.find_objects(fg_lab)
big = [i + 1 for i in range(fn) if areas[i] > 15000]
assert len(big) == 8, len(big)
def key(i):
    o = objs[i - 1]; return (0 if o[0].start < 380 else 1, o[1].start)
big.sort(key=key)
NAMES = ['corsa', 'corsa-f', 'palestra', 'palestra-f', 'hyrox', 'hyrox-f', 'spartan', 'spartan-f']
groups = {nm: [i] for nm, i in zip(NAMES, big)}
# pezzi piccoli staccati (borraccia, schizzi…): alla mascotte più vicina entro 25 px; le lettere sotto le figure no
dist_to = {nm: ndi.distance_transform_edt(~np.isin(fg_lab, ids)) for nm, ids in groups.items()}
for i in range(1, fn + 1):
    if i in big or areas[i - 1] < 20: continue
    o = objs[i - 1]
    if o[0].start >= 365 and o[0].stop - o[0].start < 40 and ((o[0].start < 400) or (o[0].start >= 730)): continue  # etichette
    m = fg_lab == i
    nm = min(NAMES, key=lambda k: dist_to[k][m].min())
    if dist_to[nm][m].min() <= 25: groups[nm].append(i)

def save(img, name, size):
    img.resize(size, Image.LANCZOS).save(root / f'public/brand/mascot-{name}.webp', quality=92, method=6)
rgba_all = alpha_rgba(rgb, bg)
for nm, ids in groups.items():
    m = np.isin(fg_lab, ids)
    ys, xs = np.where(m)
    y0, y1, x0, x1 = max(ys.min() - 2, 0), ys.max() + 3, max(xs.min() - 2, 0), xs.max() + 3
    a = rgba_all.copy(); a[~m, 3] = 0
    crop = Image.fromarray(a[y0:y1, x0:x1], 'RGBA')
    s = 720 / crop.height
    full = crop.resize((round(crop.width * s), 720), Image.LANCZOS)
    full.save(root / f'public/brand/mascot-{nm}.webp', quality=92, method=6)
    bust = crop.crop((0, 0, crop.width, round(crop.height * 0.46)))
    save(bust, f'{nm}-bust', (520, round(bust.height * 520 / bust.width)))
    print(nm, full.size)
