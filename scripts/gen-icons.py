#!/usr/bin/env python3
"""Genera le icone di Training Plan: mezzobusto della mascotte coach (con la felpa) su grigio antracite con la scritta «Training Plan» sotto.
Per le favicon (troppo piccole per leggere la scritta) solo il mezzobusto. Uso: python3 scripts/gen-icons.py (serve Pillow).
Ingredienti: public/brand/mascot-coach-bust.webp e scripts/icon-wordmark.png (scritta «Training Plan» bianca già disegnata, Inter Display Bold: nessun font richiesto)."""
from PIL import Image, ImageChops, ImageDraw, ImageOps
import base64, io, pathlib

root = pathlib.Path(__file__).resolve().parent.parent
BG = (43, 46, 53)  # antracite #2B2E35
bust_src = Image.open(root / 'public/brand/mascot-coach-bust.webp').convert('RGBA')
word_src = Image.open(root / 'scripts/icon-wordmark.png').convert('RGBA')

def fit(img, width=None, height=None):
    if width is not None: height = round(img.height * width / img.width)
    else: width = round(img.width * height / img.height)
    return img.resize((max(1, width), max(1, height)), Image.LANCZOS)

def fade_bottom(img, start=0.72):
    """Sfuma il taglio in basso del mezzobusto (come nell'app), così si fonde con lo sfondo."""
    w, h = img.size; y0 = int(h * start)
    ramp = Image.new('L', (w, h), 255)
    ramp.paste(ImageOps.invert(Image.linear_gradient('L')).resize((w, h - y0), Image.BILINEAR), (0, y0))
    img = img.copy(); img.putalpha(ImageChops.multiply(img.getchannel('A'), ramp)); return img

def background(size, mode):
    S = 4; n = size * S
    im = Image.new('RGBA', (n, n), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    if mode == 'squircle': d.rounded_rectangle([0, 0, n - 1, n - 1], radius=int(n * 0.22), fill=BG + (255,))
    else: d.rectangle([0, 0, n, n], fill=BG + (255,))
    return im.resize((size, size), Image.LANCZOS)

def draw(size, mode, bust_h, text_w=None, gap=0.0):
    """bust_h e text_w sono frazioni del lato; senza text_w c'è solo il mezzobusto (favicon)."""
    im = background(size, mode)
    bust = fade_bottom(fit(bust_src, height=round(size * bust_h)))
    word = fit(word_src, width=round(size * text_w)) if text_w else None
    total = bust.height + (round(size * gap) + word.height if word else 0)
    top = (size - total) // 2
    im.alpha_composite(bust, ((size - bust.width) // 2, top))
    if word: im.alpha_composite(word, ((size - word.width) // 2, top + bust.height + round(size * gap)))
    return im

targets = [
    ('public/icons/favicon-32.png', 32, 'squircle', 0.86, None),
    ('public/icons/favicon-64.png', 64, 'squircle', 0.86, None),
    ('public/icons/apple-touch-icon.png', 180, 'full', 0.55, 0.62),   # iOS arrotonda da solo
    ('public/icons/icon-192.png', 192, 'squircle', 0.55, 0.62),
    ('public/icons/icon-512.png', 512, 'squircle', 0.55, 0.62),
    ('public/icons/icon-maskable-512.png', 512, 'full', 0.42, 0.46),  # dentro la zona sicura della maschera
    ('public/brand/logo-mark.png', 512, 'squircle', 0.55, 0.62),
]
for rel, size, mode, bh, tw in targets:
    p = root / rel; p.parent.mkdir(parents=True, exist_ok=True)
    draw(size, mode, bh, tw).save(p, optimize=True)
    print('Generato', rel)

# favicon SVG: lo stesso mezzobusto incorporato (PNG 96 px) in un SVG
buf = io.BytesIO(); draw(96, 'squircle', 0.86).quantize(256).save(buf, 'PNG', optimize=True)
b64 = base64.b64encode(buf.getvalue()).decode()
(root / 'public/icons/favicon.svg').write_text(
    f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 32 32">\n  <image width="32" height="32" xlink:href="data:image/png;base64,{b64}"/>\n</svg>\n')
print('Generato public/icons/favicon.svg')
