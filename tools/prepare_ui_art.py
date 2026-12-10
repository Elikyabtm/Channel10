"""Images de présentation : art/source/ui -> apps/web/public/assets/ui.
Bannière / vignette / affiche : JPEG redimensionné. Titre : PNG détouré (fond uni ou faux damier relié au bord)."""
from collections import deque
from pathlib import Path
from PIL import Image, ImageFilter
import numpy as np

SRC = Path('art/source/ui'); OUT = Path('apps/web/public/assets/ui')
WIDTH = {'banniere': 1920, 'vignette': 1280, 'affiche': 800, 'titre': 1000}

def cut_background(im: Image.Image) -> Image.Image:
    a = np.asarray(im.convert('RGB')).astype(int)
    h, w, _ = a.shape
    mx, mn = a.max(2), a.min(2)
    # fond : clair et peu saturé (blanc, ou cases grises/blanches du faux damier)
    bg = (mn > 185) & (mx - mn < 22)
    seen = np.zeros((h, w), bool); q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if bg[y, x] and not seen[y, x]: seen[y, x] = True; q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if bg[y, x] and not seen[y, x]: seen[y, x] = True; q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and bg[ny, nx] and not seen[ny, nx]:
                seen[ny, nx] = True; q.append((ny, nx))
    alpha = Image.fromarray(np.where(seen, 0, 255).astype('uint8'))
    alpha = alpha.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.2))
    out = im.convert('RGBA'); out.putalpha(alpha)
    return out.crop(out.getbbox())

for f in sorted(SRC.glob('ep*.jpg')):
    kind = f.stem.split('-')[1]
    im = Image.open(f)
    if kind == 'titre': im = cut_background(im)
    if im.width > WIDTH[kind]: im = im.resize((WIDTH[kind], round(im.height * WIDTH[kind] / im.width)), Image.LANCZOS)
    if kind == 'titre': im.save(OUT / f'{f.stem}.webp', quality=88, method=6)
    else: im.convert('RGB').save(OUT / f'{f.stem}.jpg', quality=84, optimize=True, progressive=True)
    print(f.stem, im.size)
