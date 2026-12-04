"""Ritaglia il coach con la felpa da design/coach-mascots.jpg → public/brand/mascot-coach-felpa[-bust].webp (sfondo trasparente).
Uso: python3 scripts/cut-coach-mascot.py  (serve Pillow)"""
from collections import deque
from PIL import Image, ImageFilter

SRC, OUT = 'design/coach-mascots.jpg', 'public/brand/mascot-coach-felpa'
im = Image.open(SRC).convert('RGB').crop((630, 10, 890, 565))  # la figura di destra
W, H = im.size
px = im.load()
bg = [[False] * W for _ in range(H)]
def is_bg(x, y):  # bianco o grigio chiaro (sfondo e ombra a terra), mai i contorni scuri
    r, g, b = px[x, y]
    return min(r, g, b) > 170 and max(r, g, b) - min(r, g, b) < 40
q = deque()
for x in range(W):
    for y in (0, H - 1):
        if is_bg(x, y): bg[y][x] = True; q.append((x, y))
for y in range(H):
    for x in (0, W - 1):
        if is_bg(x, y) and not bg[y][x]: bg[y][x] = True; q.append((x, y))
while q:
    x, y = q.popleft()
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        nx, ny = x + dx, y + dy
        if 0 <= nx < W and 0 <= ny < H and not bg[ny][nx] and is_bg(nx, ny):
            bg[ny][nx] = True; q.append((nx, ny))
rgba = im.convert('RGBA')
alpha = Image.new('L', (W, H), 255)
ap = alpha.load()
for y in range(H):
    for x in range(W):
        if bg[y][x]: ap[x, y] = 0
alpha = alpha.filter(ImageFilter.GaussianBlur(0.8))
rgba.putalpha(alpha)
box = rgba.getbbox()
full = rgba.crop(box)
def save(img, name, h):
    s = h / img.height
    img.resize((round(img.width * s), h), Image.LANCZOS).save(f'{OUT}{name}.webp', quality=92, method=6)
save(full, '', 1000)
bust = full.crop((0, 0, full.width, round(full.height * 0.56)))
save(bust, '-bust', 605)
print(full.size, bust.size)
