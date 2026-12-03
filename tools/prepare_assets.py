"""Prépare les assets du jeu à partir de art/source.

- Nettoie les halos (alpha < 12 -> 0).
- Découpe les planches d'animation (personnages, ennemis) par colonnes vides,
  sépare les cadres fusionnés aux creux de densité, et réaligne chaque cadre
  sur un canevas commun avec les pieds en bas-centre (ancrage pieds commun).
- Copie fonds / terrain / objets.
- Écrit apps/web/public/assets/manifest.json + une planche de contrôle.

Usage : python3 -I tools/prepare_assets.py <repo_root>
"""
import json, os, sys, shutil
from PIL import Image, ImageDraw

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
SRC = os.path.join(ROOT, 'art/source')
OUT = os.path.join(ROOT, 'apps/web/public/assets')
ALPHA_MIN = 12
FOOT_PAD = 2

def clean(im):
    im = im.convert('RGBA')
    r, g, b, a = im.split()
    a = a.point(lambda v: 0 if v < ALPHA_MIN else v)
    return Image.merge('RGBA', (r, g, b, a))

def col_counts(a, thr=60):
    w, h = a.size; px = a.load()
    return [sum(1 for y in range(h) if px[x, y] > thr) for x in range(w)]

def segments(counts, min_count=3, gap=2):
    out = []; s = None; g = 0; e = 0
    for x, c in enumerate(counts):
        if c >= min_count:
            if s is None: s = x
            g = 0; e = x
        elif s is not None:
            g += 1
            if g > gap: out.append([s, e]); s = None
    if s is not None: out.append([s, e])
    return [sg for sg in out if sg[1] - sg[0] > 12]

def split_wide(segs, counts, typical):
    res = []
    for s, e in segs:
        w = e - s + 1
        k = max(1, round(w / typical))
        if k == 1 or w < typical * 1.45:
            res.append([s, e]); continue
        cuts = [s]
        for i in range(1, k):
            ideal = s + w * i // k
            lo, hi = ideal - typical // 3, ideal + typical // 3
            best = min(range(lo, hi), key=lambda x: (counts[x], abs(x - ideal)))
            cuts.append(best)
        cuts.append(e + 1)
        for i in range(k):
            res.append([cuts[i], cuts[i + 1] - 1])
    return res

def slice_band(sheet, y0, y1, typical):
    band = sheet.crop((0, y0, sheet.width, y1))
    counts = col_counts(band.getchannel('A'))
    segs = split_wide(segments(counts), counts, typical)
    frames = []
    for s, e in segs:
        fr = band.crop((s, 0, e + 1, band.height))
        bb = fr.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox()
        if not bb: continue
        frames.append(fr.crop(bb))
    # retire les fragments détachés (bouts d'effets) : aire < 22 % de la médiane
    areas = sorted(f.width * f.height for f in frames)
    med = areas[len(areas) // 2] if areas else 0
    return [f for f in frames if f.width * f.height >= 0.22 * med]

def anchor_center_x(fr):
    """Centre horizontal = centroïde alpha de la moitié basse (pieds/jambes)."""
    a = fr.getchannel('A'); w, h = a.size; px = a.load()
    tot = 0; acc = 0
    for y in range(h // 2, h):
        for x in range(w):
            if px[x, y] > 60: tot += 1; acc += x
    return acc / tot if tot else w / 2

def normalize(frames, cw, ch):
    out = []
    for fr in frames:
        cx = anchor_center_x(fr)
        canvas = Image.new('RGBA', (cw, ch), (0, 0, 0, 0))
        x = int(round(cw / 2 - cx)); y = ch - FOOT_PAD - fr.height
        canvas.alpha_composite(fr, (max(-fr.width, x), max(0, y)) if y >= 0 else (x, 0))
        out.append(canvas)
    return out

def save_anim(key, groups, frames, cw, ch, manifest, dest):
    os.makedirs(dest, exist_ok=True)
    total = sum(n for _, n in groups)
    ok = total == len(frames)
    entry = {'frameWidth': cw, 'frameHeight': ch, 'footY': ch - FOOT_PAD,
             'validated': ok, 'detected': len(frames), 'expected': total, 'anims': {}}
    norm = normalize(frames, cw, ch)
    i = 0
    for name, n in groups:
        keys = []
        for j in range(n):
            if i >= len(norm): break
            fn = f'{name}-{j:02d}.png'
            norm[i].save(os.path.join(dest, fn)); keys.append(fn); i += 1
        entry['anims'][name] = keys
    for bad in EXCLUDE.get(key, []):
        name = bad.split('-')[0]
        if bad in entry['anims'].get(name, []):
            entry['anims'][name].remove(bad); os.remove(os.path.join(dest, bad))
    manifest[key] = entry
    return norm

# cadres identifiés comme fragments lors de la validation visuelle
EXCLUDE = {'ice-wolf': ['attack-02.png']}

CHAR_GROUPS = [
    [('walk', 4), ('run', 5), ('jump', 5), ('fall', 4)],
    [('lever', 3), ('carry', 4), ('down', 4), ('cheer', 5)],
]
# Ennemis : rangée 1 = repos(4) + marche(8) + repos2(4) ; rangée 2 = attaque/touché/mort
ENEMY_GROUPS = {
    'ice-wolf':    [[('idle', 4), ('walk', 8), ('idle2', 4)], [('attack', 5), ('hit', 3), ('die', 7)]],
    'ice-warrior': [[('idle', 4), ('walk', 8), ('idle2', 4)], [('attack', 6), ('hit', 3), ('die', 5)]],
    'ice-king':    [[('idle', 4), ('walk', 8), ('idle2', 4)], [('attack', 6), ('hit', 3), ('die', 5)]],
    'skeleton':    [[('idle', 4), ('walk', 8), ('idle2', 4)], [('attack', 5), ('hit', 4), ('die', 5)]],
}

def main():
    if os.path.exists(OUT): shutil.rmtree(OUT)
    os.makedirs(OUT)
    manifest = {'characters': {}, 'enemies': {}, 'images': {}}
    contact = []

    for c in ['aya', 'nail', 'lea', 'tom']:
        sheet = clean(Image.open(f'{SRC}/characters/{c}/animation-source.png'))
        frames = []
        for r in range(2):
            frames += slice_band(sheet, r * 128, r * 128 + 128, 62)
        groups = CHAR_GROUPS[0] + CHAR_GROUPS[1]
        norm = save_anim(c, groups, frames, 112, 128, manifest['characters'],
                         f'{OUT}/characters/{c}')
        p = clean(Image.open(f'{SRC}/characters/{c}/portrait.png'))
        p.thumbnail((360, 480)); p.save(f'{OUT}/characters/{c}/portrait.png')
        contact.append((c, norm, groups))

    for e, gl in ENEMY_GROUPS.items():
        sheet = clean(Image.open(f'{SRC}/levels/01-winter/enemies/{e}-source.png'))
        frames = []
        for r in range(2):
            frames += slice_band(sheet, r * 128, r * 128 + 128, 92)
        groups = gl[0] + gl[1]
        norm = save_anim(e, groups, frames, 176, 128, manifest['enemies'],
                         f'{OUT}/enemies/{e}')
        contact.append((e, norm, groups))

    for sub in ['backgrounds', 'terrain', 'props']:
        d = f'{SRC}/levels/01-winter/{sub}'
        os.makedirs(f'{OUT}/ep01/{sub}', exist_ok=True)
        for fn in sorted(os.listdir(d)):
            im = Image.open(os.path.join(d, fn))
            key = f'ep01/{sub}/{fn}'
            if sub == 'backgrounds':
                im = im.convert('RGB')
                im.save(f'{OUT}/{key[:-4]}.jpg', quality=86)
                key = key[:-4] + '.jpg'
            else:
                im = clean(im)
                bb = im.getchannel('A').getbbox()
                if bb: im = im.crop(bb)
                im.save(f'{OUT}/{key}', optimize=True)
            manifest['images'][key[:-4].replace('/', ':')] = {'path': key, 'w': im.width, 'h': im.height}

    with open(f'{OUT}/manifest.json', 'w') as f:
        json.dump(manifest, f, indent=1)

    # planche de contrôle (hors public)
    rows = []
    for name, norm, groups in contact:
        w = sum(n.width + 4 for n in norm)
        row = Image.new('RGBA', (max(w, 10), 150), (60, 50, 80, 255))
        d = ImageDraw.Draw(row); x = 0; i = 0
        for gname, n in groups:
            d.text((x + 2, 130), gname, fill=(255, 255, 0, 255))
            for _ in range(n):
                if i < len(norm):
                    row.alpha_composite(norm[i], (x, 0))
                    d.line([(x, norm[i].height - FOOT_PAD), (x + norm[i].width, norm[i].height - FOOT_PAD)], fill=(255, 0, 0, 255))
                    x += norm[i].width + 4; i += 1
            d.line([(x - 2, 0), (x - 2, 150)], fill=(0, 255, 255, 255))
        d.text((2, 2), name, fill=(255, 255, 255, 255))
        rows.append(row)
    W = max(r.width for r in rows); sheet = Image.new('RGBA', (W, 150 * len(rows)), (30, 20, 40, 255))
    for i, r in enumerate(rows): sheet.alpha_composite(r, (0, 150 * i))
    os.makedirs(f'{ROOT}/art/checks', exist_ok=True)
    sheet.save(f'{ROOT}/art/checks/animations-contact.png')
    for k, v in {**manifest['characters'], **manifest['enemies']}.items():
        print(k, 'détectés', v['detected'], 'attendus', v['expected'], 'OK' if v['validated'] else 'ÉCART')

main()
