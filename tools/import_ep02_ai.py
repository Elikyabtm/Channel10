"""Import du lot d'images de l'épisode 2 (planches générées, découpées à la main) dans art/source.

Usage : python3 tools/import_ep02_ai.py <dossier extrait du ZIP>

Nettoyages appliqués (restes de découpe constatés à l'import de décembre 2026) :
- héros : seule la silhouette principale est gardée (étiquettes « cheer (5) », traits et voile gris voisins effacés) ;
- objets et ennemis : fragments listés dans FRAGMENTS effacés (bout de queue voisine, arcs de la plaque voisine…),
  les effets voulus (zzz, aboiement, éclats d'alerte) sont conservés ;
- laser-on : le rayon dessiné est retiré (le jeu dessine le sien), l'image est recadrée à la largeur de laser-off.
Puis lancer `npm run assets`.
"""
import os, sys, shutil
from PIL import Image, ImageFilter

ROOT = os.path.join(os.path.dirname(__file__), '..')
DST = os.path.join(ROOT, 'art', 'source')
THR = 20

def comps(im):
    a = im.getchannel('A'); w, h = a.size; px = a.load(); seen = bytearray(w * h); out = []
    for y0 in range(h):
        for x0 in range(w):
            if seen[y0 * w + x0] or px[x0, y0] <= THR: continue
            st = [(x0, y0)]; seen[y0 * w + x0] = 1; pts = []
            while st:
                x, y = st.pop(); pts.append((x, y))
                for dx in (-1, 0, 1):
                    for dy in (-1, 0, 1):
                        nx, ny = x + dx, y + dy
                        if 0 <= nx < w and 0 <= ny < h and not seen[ny * w + nx] and px[nx, ny] > THR:
                            seen[ny * w + nx] = 1; st.append((nx, ny))
            out.append({'pts': pts, 'bb': (min(p[0] for p in pts), min(p[1] for p in pts))})
    return sorted(out, key=lambda c: -len(c['pts']))

def keep(im, kept):
    """Garde les composantes `kept` et leur halo (3 px), efface tout le reste."""
    m = Image.new('L', im.size, 0); mp = m.load()
    for c in kept:
        for x, y in c['pts']: mp[x, y] = 255
    m = m.filter(ImageFilter.MaxFilter(7))
    out = im.copy(); out.putalpha(Image.composite(im.getchannel('A'), Image.new('L', im.size, 0), m))
    return out

# fichier -> coins haut-gauche (x, y) des composantes parasites à effacer
FRAGMENTS = {
    'levels/02-heist/enemies/dog-bark.png': [(198, 162)],
    'levels/02-heist/enemies/guard-knocked-out.png': [(22, 60)],
    'levels/02-heist/props/pressure-down.png': [(142, 0)],
    'levels/02-heist/props/pressure-up.png': [(183, 0)],
}

def main(src):
    n = 0
    for dp, _, fs in os.walk(src):
        for f in sorted(fs):
            if not f.endswith('.png'): continue
            p = os.path.join(dp, f); rel = os.path.relpath(p, src).replace(os.sep, '/')
            im = Image.open(p).convert('RGBA')
            if rel.startswith('characters/') and f != 'portrait.png':
                im = keep(im, comps(im)[:1])
            elif rel in FRAGMENTS:
                cs = comps(im); bad = set(FRAGMENTS[rel])
                found = {c['bb'] for c in cs} & bad
                if found != bad: raise SystemExit(f'{rel} : fragments introuvables {bad - found}')
                im = keep(im, [c for c in cs if c['bb'] not in bad])
            if rel.endswith('props/laser-on.png'):
                off = Image.open(os.path.join(src, 'levels/02-heist/props/laser-off.png'))
                im = im.crop((0, 0, off.width, im.height))
            out = os.path.join(DST, rel); os.makedirs(os.path.dirname(out), exist_ok=True)
            im.save(out, optimize=True); n += 1
    print(f'{n} images importées dans art/source')

if __name__ == '__main__':
    if len(sys.argv) != 2: raise SystemExit(__doc__)
    src = sys.argv[1]
    for c in ['aya', 'nail', 'lea', 'tom']:
        if os.path.isdir(os.path.join(src, 'characters', c, 'ep02')):
            shutil.rmtree(os.path.join(DST, 'characters', c, 'ep02'), ignore_errors=True)
    main(src)
