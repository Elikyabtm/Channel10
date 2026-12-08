"""Prépare les assets du jeu à partir de art/source.

- Nettoie les halos (alpha < 12 -> 0).
- Découpe les planches d'animation (personnages, ennemis) par colonnes vides,
  sépare les cadres fusionnés aux creux de densité, et réaligne chaque cadre
  sur un canevas commun avec les pieds en bas-centre (ancrage pieds commun).
- Copie fonds / terrain / objets.
- Écrit apps/web/public/assets/manifest.json + une planche de contrôle.

Usage : python3 -I tools/prepare_assets.py <repo_root>
"""
import colorsys, json, os, sys, shutil
from collections import deque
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

# ---------------------------------------------------------------------------
# Épisode 2 (Bella Ciao) et suivants : poses individuelles, skins des héros
# ---------------------------------------------------------------------------

def components(im, thr=40):
    """Composantes connexes (8-voisinage) du masque alpha, avec leurs pixels."""
    a = im.getchannel('A'); w, h = a.size; px = a.load()
    seen = bytearray(w * h); out = []
    for y0 in range(h):
        for x0 in range(w):
            if seen[y0 * w + x0] or px[x0, y0] <= thr: continue
            q = deque([(x0, y0)]); seen[y0 * w + x0] = 1; pts = []; bb = [x0, y0, x0, y0]
            while q:
                x, y = q.popleft(); pts.append((x, y))
                if x < bb[0]: bb[0] = x
                if y < bb[1]: bb[1] = y
                if x > bb[2]: bb[2] = x
                if y > bb[3]: bb[3] = y
                for dx in (-1, 0, 1):
                    for dy in (-1, 0, 1):
                        nx, ny = x + dx, y + dy
                        if 0 <= nx < w and 0 <= ny < h and not seen[ny * w + nx] and px[nx, ny] > thr:
                            seen[ny * w + nx] = 1; q.append((nx, ny))
            out.append({'area': len(pts), 'bb': [bb[0], bb[1], bb[2] + 1, bb[3] + 1], 'pts': pts})
    return out

def strip_fragments(im, report, name):
    """Efface les morceaux d'images voisines collés aux bords (restes de découpe d'une planche).
    Garde le sujet principal et ses détails (étoiles, lueur, aboiement) s'ils ne touchent pas le bord.
    Les pixels semi-transparents autour d'un fragment (halo) partent avec lui."""
    comps = components(im)
    if not comps: return im
    main_c = max(comps, key=lambda c: c['area'])
    W, H = im.size; m = 3
    im = im.copy(); px = im.load()
    for c in comps:
        if c is main_c: continue
        x0, y0, x1, y1 = c['bb']
        touches = x0 <= m or y0 <= m or x1 >= W - m or y1 >= H - m
        tiny = c['area'] < 0.004 * main_c['area']
        if not (touches or tiny): continue
        for x, y in c['pts']:
            for dx in (-2, -1, 0, 1, 2):
                for dy in (-2, -1, 0, 1, 2):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < W and 0 <= ny < H and px[nx, ny][3] <= 40: px[nx, ny] = (0, 0, 0, 0)
            px[x, y] = (0, 0, 0, 0)
        if not tiny: report.append(f'{name} : fragment retiré {c["bb"]} ({c["area"]} px)')
    return im

def trim(im):
    bb = im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
    return im.crop(bb) if bb else im

def save_static(src, dst, key, manifest, report):
    im = trim(strip_fragments(clean(Image.open(src)), report, key))
    im.save(dst, optimize=True)
    manifest['images'][key] = {'path': os.path.relpath(dst, OUT), 'w': im.width, 'h': im.height}
    return im

# Ennemis à poses fixes : (fichier source, animation moteur). Une seule pose par animation :
# la marche est animée par le moteur (balancement), pas par des cadres.
POSES = {
    # marche du garde et course du chien : deux poses alternées (pas en avant / appui), sans balancement
    'guard': [('guard-idle', 'idle'), ('guard-walk', 'walk'), ('guard-idle', 'walk'), ('guard-attack', 'attack'), ('guard-hit', 'hit'), ('guard-knocked-out', 'die')],
    'dog':   [('dog-idle', 'idle'), ('dog-run', 'walk'), ('dog-idle', 'walk'), ('dog-bark', 'attack'), ('dog-knocked-out', 'die')],
    'drone': [('drone-idle', 'idle'), ('drone-idle', 'walk'), ('drone-alert', 'attack'), ('drone-alert', 'die')],
}
# hauteur à l'écran (px) de la pose de repos : le garde a la taille d'un héros (86 px, même dessin 160 px × 0,54)
POSE_HEIGHT = {'guard': 86, 'dog': 54, 'drone': 46}

def prepare_pose_enemy(name, level_dir, manifest, report, contact):
    src = f'{SRC}/levels/{level_dir}/enemies'
    poses = [(trim(strip_fragments(clean(Image.open(f'{src}/{f}.png')), report, f)), anim) for f, anim in POSES[name]]
    base = poses[0][0]
    s = POSE_HEIGHT[name] / base.height
    scaled = [(im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS), anim) for im, anim in poses]
    cw = max(im.width for im, _ in scaled) + 8; ch = max(im.height for im, _ in scaled) + FOOT_PAD + 4
    dest = f'{OUT}/enemies/{name}'; os.makedirs(dest, exist_ok=True)
    entry = {'frameWidth': cw, 'frameHeight': ch, 'footY': ch - FOOT_PAD, 'validated': True, 'detected': len(scaled), 'expected': len(scaled), 'anims': {}}
    norm = normalize([im for im, _ in scaled], cw, ch)
    for (im, anim), n in zip(scaled, norm):
        files = entry['anims'].setdefault(anim, [])
        fn = f'{anim}-{len(files):02d}.png'; n.save(os.path.join(dest, fn)); files.append(fn)
    manifest['enemies'][name] = entry
    contact.append((name, norm, [(a, 1) for _, a in scaled]))

# Skins de héros par épisode : <c>/epNN/<anim>/NN.png (256×256, pieds y=220).
SKIN_SCALE = 0.54          # ramène les héros ep02 à la taille des héros de l'épisode 1 (~85 px)
SKIN_SRC_FOOT = 220

def prepare_skin(c, ep, manifest, contact):
    src = f'{SRC}/characters/{c}/{ep}'
    if not os.path.isdir(src): return
    dest = f'{OUT}/characters/{c}/{ep}'; os.makedirs(dest, exist_ok=True)
    cw = ch = round(256 * SKIN_SCALE)
    entry = {'frameWidth': cw, 'frameHeight': ch, 'footY': round(SKIN_SRC_FOOT * SKIN_SCALE), 'validated': True, 'anims': {}}
    allf = []; groups = []
    for anim in sorted(os.listdir(src)):
        d = os.path.join(src, anim)
        if not os.path.isdir(d): continue
        files = sorted(f for f in os.listdir(d) if f.endswith('.png'))
        keys = []
        for i, f in enumerate(files):
            im = clean(Image.open(os.path.join(d, f)))
            if im.size != (256, 256): raise SystemExit(f'{c}/{ep}/{anim}/{f} : taille {im.size}, 256×256 attendu')
            im = im.resize((cw, ch), Image.LANCZOS)
            fn = f'{anim}-{i:02d}.png'; im.save(os.path.join(dest, fn), optimize=True); keys.append(fn); allf.append(im)
        entry['anims'][anim] = keys; groups.append((anim, len(keys)))
    entry['detected'] = entry['expected'] = len(allf)
    # portrait en pied sur fond transparent, comme ceux de l'épisode 1 (même toile 360 × 480, pieds en bas) :
    # tiré de la pose d'attente ; le portrait fourni (buste sur carreau blanc) n'est plus utilisé
    stand = trim(clean(Image.open(f'{src}/idle/00.png')))
    h = 470; stand = stand.resize((round(stand.width * h / stand.height), h), Image.LANCZOS)
    p = Image.new('RGBA', (360, 480), (0, 0, 0, 0)); p.alpha_composite(stand, ((360 - stand.width) // 2, 480 - h))
    p.save(f'{dest}/portrait.png', optimize=True)
    manifest.setdefault('skins', {}).setdefault(ep, {})[c] = entry
    contact.append((f'{c}-{ep}', allf, groups))

def prepare_level(level_dir, ep, manifest, report):
    for sub in ['backgrounds', 'terrain', 'props']:
        d = f'{SRC}/levels/{level_dir}/{sub}'
        if not os.path.isdir(d): continue
        os.makedirs(f'{OUT}/{ep}/{sub}', exist_ok=True)
        for fn in sorted(os.listdir(d)):
            if not fn.endswith('.png'): continue
            key = f'{ep}:{sub}:{fn[:-4]}'
            if sub == 'backgrounds':
                im = Image.open(os.path.join(d, fn)).convert('RGB')
                im.save(f'{OUT}/{ep}/{sub}/{fn[:-4]}.jpg', quality=86)
                manifest['images'][key] = {'path': f'{ep}/{sub}/{fn[:-4]}.jpg', 'w': im.width, 'h': im.height}
            else:
                save_static(os.path.join(d, fn), f'{OUT}/{ep}/{sub}/{fn}', key, manifest, report)

# Drapeau de checkpoint de l'épisode 2 : celui de l'épisode 1 (même silhouette, même effet doré
# à l'activation) passé dans la direction artistique du casse : mât en acier, drapeau rouge, sans neige.
def heist_flag(im):
    im=im.convert('RGBA'); px=im.load(); w,h=im.size
    # zone du drapeau : boîte des pixels rouges
    xs=[];ys=[]
    for y in range(h):
        for x in range(w):
            r,g,b,a=px[x,y]
            if a>200 and r>140 and g<80 and b<80: xs.append(x); ys.append(y)
    fx0,fx1,fy0,fy1=(min(xs),max(xs),min(ys),max(ys)) if xs else (-1,-1,-1,-1)
    for y in range(h):
        for x in range(w):
            r,g,b,a=px[x,y]
            if a<20: continue
            hh,l,s=colorsys.rgb_to_hls(r/255,g/255,b/255)
            inflag = fx0<=x<=fx1 and fy0<=y<=fy1
            snow = l>0.68 and (s<0.45 or 0.5<hh<0.7)
            if snow and not inflag:
                if y>h*0.72: px[x,y]=(0,0,0,0)            # congères du socle : retirées
                else: v=int(48+(l-0.68)*110); px[x,y]=(v,v+4,v+12,a)  # embouts métal
                continue
            if inflag:
                if (hh<0.035 or hh>0.95) and s>0.3 and l<0.6:
                    nr,ng,nb=colorsys.hls_to_rgb(0.99,min(0.55,l*1.05),min(1,s*1.25)); px[x,y]=(int(nr*255),int(ng*255),int(nb*255),a)
                continue
            if 0.035<hh<0.125 and 0.22<s<0.75 and 0.12<l<0.55:   # bois -> acier
                v=int(30+l*140); px[x,y]=(v,v+3,v+10,a)
    bb=im.getchannel('A').point(lambda v:255 if v>8 else 0).getbbox()
    return im.crop(bb)

def derive_heist_flag(manifest):
    """Drapeau de checkpoint et levier de l'épisode 2, tirés de ceux de l'épisode 1 (sans neige).
    Un dessin fourni dans art/source/levels/02-heist/props/ (flag-off.png, lever-on.png…) est prioritaire :
    prepare_level l'a déjà copié sous la même clé, on ne l'écrase pas."""
    os.makedirs(f'{OUT}/ep02/props', exist_ok=True)
    for src, dst in [('checkpoint-off', 'flag-off'), ('checkpoint-on', 'flag-on'), ('lever-off', 'lever-off'), ('lever-on', 'lever-on')]:
        if os.path.exists(f'{SRC}/levels/02-heist/props/{dst}.png'): continue
        im = heist_flag(Image.open(f'{OUT}/ep01/props/{src}.png'))
        im.save(f'{OUT}/ep02/props/{dst}.png', optimize=True)
        manifest['images'][f'ep02:props:{dst}'] = {'path': f'ep02/props/{dst}.png', 'w': im.width, 'h': im.height}

def prepare_episodes(manifest, contact):
    report = []
    prepare_level('02-heist', 'ep02', manifest, report)
    for name in POSES: prepare_pose_enemy(name, '02-heist', manifest, report, contact)
    for c in ['aya', 'nail', 'lea', 'tom']: prepare_skin(c, 'ep02', manifest, contact)
    derive_heist_flag(manifest)
    for r in report: print(r)

def main():
    if os.path.exists(OUT): shutil.rmtree(OUT)
    os.makedirs(OUT)
    manifest = {'characters': {}, 'enemies': {}, 'images': {}, 'skins': {}}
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

    prepare_episodes(manifest, contact)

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
