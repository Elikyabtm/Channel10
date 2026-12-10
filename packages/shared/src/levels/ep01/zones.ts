import { FLOOR, ZoneBuilder } from '../builder';
import { SOLO_SWITCH } from '../../constants';
import type { ZoneDef } from '../../types';

/*
 * Épisode 1 — Winter is Coming. Six zones data-driven.
 * Repères de conception (voir constants.ts) :
 *  - saut simple ≈ 148 px, distance ≈ 225 px en course
 *  - debout sur la tête d'un coéquipier + saut ≈ 228 px
 *  - sur une caisse + saut ≈ 212 px
 *  - courte échelle (F) ≈ 357 px
 * Chaque obstacle coopératif a une solution à 2 joueurs ; 3-4 joueurs ont plus d'options.
 */

/* ------------------------------ Zone 1 : Forêt ------------------------------ */
function forest(): ZoneDef {
  const b = new ZoneBuilder({
    id: 'ep01-z1', episode: 1, index: 0, name: 'La Forêt', subtitle: 'Zone 1 · Premiers pas',
    width: 5400, background: 'ep01:backgrounds:01-forest', cold: false,
    objective: 'Traversez la forêt et rejoignez la porte ensemble.',
  });
  b.spawnAt(140)
    .ground(0, 1100)
    .block(620, 800, 200, 80, 'stone')
    .pit(1100, 170)
    .ground(1270, 930)
    .pit(2200, 560)
    .plat(2330, 790, 150, 'rock')
    .plat(2560, 740, 150, 'rock')
    .ground(2760, 1040)
    .block(3250, 690, 300, 190, 'stone')
    .ground(3800, 1600)
    .block(3900, 580, 320, 300, 'stone')
    .add(
      { kind: 'crate', id: 'cr1', x: 2950, y: FLOOR },
      { kind: 'checkpoint', id: 'cp1', x: 3680, y: FLOOR },
      { kind: 'lever', id: 'lv1', x: 4120, y: 580 },
      { kind: 'ladder', id: 'ld1', x: 3858, y: 580, h: 300, active: { any: [{ on: 'lv1' }, { on: SOLO_SWITCH }] }, skin: 'rope' }, // solo : échelle déjà déroulée
      { kind: 'enemy', id: 'sk1', type: 'skeleton', x: 4800, y: FLOOR, minX: 4450, maxX: 5050 },
    )
    .hint('h1', 0, 600, 'Q / D ou ← / → pour bouger · Espace pour sauter')
    .hint('h2', 2760, 480, 'E : porter / poser la caisse — ou montez sur la tête d\'un coéquipier')
    .hint('h3', 3700, 200, 'Mur trop haut ! Un joueur se place dessous, l\'autre monte sur sa tête, puis F : courte échelle')
    .hint('h4', 3900, 320, 'E : actionner le levier pour dérouler l\'échelle', 0, 600)
    .hint('h5', 4300, 500, 'Sautez sur les squelettes pour les vaincre')
    .soloHint('h2', 'E : porter / poser la caisse, puis servez-vous-en comme marche')
    .soloHint('h3', 'Mur trop haut ! En solo, l\'échelle de corde est déjà déroulée')
    .soloHint('h4', 'Grimpez à l\'échelle : Z / W / ↑')
    .decor(
      { key: 'ep01:props:barrel-snow', x: 470, y: FLOOR, w: 70 },
      { key: 'ep01:props:crate-snow', x: 1500, y: FLOOR, w: 80 },
      { key: 'ep01:terrain:log', x: 1900, y: FLOOR, w: 180 },
      { key: 'ep01:props:torch-on', x: 3420, y: 690, w: 60 },
      { key: 'ep01:props:barrel', x: 5000, y: FLOOR, w: 70 },
    )
    .exit(5180, FLOOR);
  return b.build();
}

/* ------------------------------ Zone 2 : Village ----------------------------- */
function village(): ZoneDef {
  const b = new ZoneBuilder({
    id: 'ep01-z2', episode: 1, index: 1, name: 'Le Village', subtitle: 'Zone 2 · Le froid',
    width: 5800, background: 'ep01:backgrounds:02-village', cold: true,
    objective: 'Restez près de la torche et allumez les trois braseros pour ouvrir la porte.',
  });
  b.spawnAt(140)
    .ground(0, 1300)
    .plat(600, 740, 220, 'wood')
    .plat(900, 650, 200, 'wood')
    .pit(1300, 180)
    .ground(1480, 1120)
    .block(2000, 800, 150, 80, 'log')
    .pit(2600, 160)
    .ground(2760, 1140)
    .plat(3400, 770, 180, 'wood')
    .plat(3650, 670, 180, 'wood')
    .block(3900, 620, 400, 260, 'stone')
    .ground(3900, 1900)
    .block(4970, 300, 100, 320, 'stone')
    .add(
      { kind: 'brazier', id: 'br0', x: 260, y: FLOOR, lit: true },
      { kind: 'torch', id: 't1', x: 430, y: FLOOR },
      { kind: 'brazier', id: 'br1', x: 1720, y: FLOOR },
      { kind: 'enemy', id: 'w1', type: 'ice-wolf', x: 2400, y: FLOOR, minX: 2180, maxX: 2560 },
      { kind: 'checkpoint', id: 'cp1', x: 2900, y: FLOOR },
      { kind: 'brazier', id: 'br2', x: 3150, y: FLOOR },
      { kind: 'brazier', id: 'br3', x: 4560, y: FLOOR },
      { kind: 'gate', id: 'g1', x: 4995, y: 620, w: 50, h: 260, open: { all: [{ on: 'br1' }, { on: 'br2' }, { on: 'br3' }] }, skin: 'portcullis' },
    )
    .hint('h1', 0, 700, 'Il fait froid ! E : prendre la torche. Restez près d\'elle pour vous réchauffer.')
    .hint('h2', 1500, 400, 'Avec la torche, E près d\'un brasero pour l\'allumer')
    .hint('h3', 4600, 400, 'Les trois braseros doivent brûler pour lever la herse')
    .decor(
      { key: 'ep01:props:barrel-snow', x: 760, y: FLOOR, w: 70 },
      { key: 'ep01:props:barrel-dark', x: 1150, y: FLOOR, w: 66 },
      { key: 'ep01:props:crate-snow', x: 2300, y: FLOOR, w: 80 },
      { key: 'ep01:props:barrel', x: 3300, y: FLOOR, w: 70 },
      { key: 'ep01:props:torch-off', x: 4100, y: 620, w: 56 },
    )
    .exit(5500, FLOOR);
  return b.build();
}

/* ---------------------------- Zone 3 : Forteresse ---------------------------- */
function fortress(): ZoneDef {
  const b = new ZoneBuilder({
    id: 'ep01-z3', episode: 1, index: 2, name: 'La Forteresse', subtitle: 'Zone 3 · Leviers et pont-levis',
    width: 6400, background: 'ep01:backgrounds:03-fortress', cold: false,
    objective: 'Abaissez le pont-levis, tenez les plaques et ouvrez la grande herse.',
  });
  b.spawnAt(140)
    .ground(0, 1250)
    .block(650, 580, 300, 300, 'stone')
    .pit(1250, 420, FLOOR + 40)
    .ground(1670, 4730)
    .block(3150, 300, 140, 320, 'stone')
    .plat(3990, 600, 900, 'wood')
    .block(5150, 200, 140, 400, 'stone')
    .add(
      { kind: 'lever', id: 'lvb', x: 860, y: 580 },
      // le levier déroule aussi une échelle : le dernier joueur (le porteur) peut rejoindre le rempart
      { kind: 'ladder', id: 'ld0', x: 606, y: 580, h: 300, active: { any: [{ on: 'lvb' }, { on: SOLO_SWITCH }] }, skin: 'rope' },
      { kind: 'drawbridge', id: 'db1', x: 1250, y: FLOOR, w: 420, open: { on: 'lvb' } },
      { kind: 'checkpoint', id: 'cp1', x: 1850, y: FLOOR },
      { kind: 'crate', id: 'cr1', x: 2050, y: FLOOR },
      { kind: 'plate', id: 'pa', x: 2300, y: FLOOR, w: 90 },
      { kind: 'plate', id: 'pb', x: 2800, y: FLOOR, w: 90 },
      { kind: 'gate', id: 'g1', x: 3195, y: 620, w: 50, h: 260, open: { any: [{ all: [{ on: 'pa' }, { on: 'pb' }] }, { on: 'lv1' }, { all: [{ on: SOLO_SWITCH }, { any: [{ on: 'pa' }, { on: 'pb' }] }] }] }, skin: 'portcullis' }, // solo : une plaque suffit
      { kind: 'lever', id: 'lv1', x: 3420, y: FLOOR },
      { kind: 'checkpoint', id: 'cp2', x: 3620, y: FLOOR },
      { kind: 'ladder', id: 'ld1', x: 3946, y: 600, h: 280, skin: 'wood' },
      { kind: 'lever', id: 'lvn', x: 4750, y: 600 },
      { kind: 'lever', id: 'lvs', x: 4450, y: FLOOR },
      { kind: 'enemy', id: 'iw1', type: 'ice-warrior', x: 4300, y: FLOOR, minX: 4080, maxX: 4950 },
      { kind: 'gate', id: 'g2', x: 5195, y: 600, w: 50, h: 280, open: { all: [{ on: 'lvn' }, { on: 'lvs' }] }, skin: 'portcullis' },
    )
    .hint('h1', 300, 400, 'Le levier du pont-levis est sur le rempart : courte échelle (F) ! Il déroule aussi une échelle.')
    .hint('h2', 2000, 1000, 'Deux plaques doivent être pressées en même temps. Une caisse compte comme un joueur.')
    .hint('h3', 3300, 300, 'Ce levier garde la herse ouverte pour les autres')
    .hint('h4', 4000, 1100, 'Deux leviers (en haut et en bas) ouvrent la grande herse')
    .soloHint('h1', 'Le levier du pont-levis est sur le rempart : grimpez à l\'échelle')
    .soloHint('h2', 'En solo, une seule plaque suffit : posez la caisse dessus (E)')
    .decor(
      { key: 'ep01:props:torch-on', x: 720, y: 640, w: 56 },
      { key: 'ep01:props:barrel-dark', x: 1900, y: FLOOR, w: 66 },
      { key: 'ep01:props:torch-on', x: 3220, y: 460, w: 56 },
      { key: 'ep01:props:crate-reinforced', x: 3800, y: FLOOR, w: 80 },
      { key: 'ep01:props:torch-on', x: 5220, y: 380, w: 56 },
    )
    .exit(6100, FLOOR);
  return b.build();
}

/* ---------------------------- Zone 4 : Souterrains --------------------------- */
function dungeon(): ZoneDef {
  const b = new ZoneBuilder({
    id: 'ep01-z4', episode: 1, index: 3, name: 'Les Souterrains', subtitle: 'Zone 4 · Pièges et patrouilles',
    width: 6400, background: 'ep01:backgrounds:04-dungeon', cold: false, dark: true,
    objective: 'Évitez les pièges, gardez la grille ouverte et sortez des souterrains.',
  });
  b.spawnAt(140)
    .ground(0, 6400)
    .block(0, 0, 6400, 200, 'stone')
    .block(1400, 200, 400, 360, 'stone')
    .block(2950, 200, 140, 380, 'stone')
    .plat(3540, 560, 860, 'stone')
    .block(4560, 200, 120, 420, 'stone')
    .add(
      { kind: 'spikes', id: 'sp1', x: 600, y: FLOOR - 34, w: 180, period: 120, activeTicks: 60 },
      { kind: 'spikes', id: 'sp2', x: 1000, y: FLOOR - 34, w: 180, period: 120, activeTicks: 60, offset: 60 },
      { kind: 'enemy', id: 'sk1', type: 'skeleton', x: 1600, y: FLOOR, minX: 1300, maxX: 1900 },
      { kind: 'spikes', id: 'sp3', x: 2050, y: FLOOR - 34, w: 150 },
      { kind: 'crate', id: 'cr1', x: 2300, y: FLOOR },
      { kind: 'plate', id: 'p1', x: 2650, y: FLOOR, w: 90 },
      { kind: 'gate', id: 'g1', x: 2995, y: 580, w: 50, h: 300, open: { on: 'p1' }, skin: 'portcullis' },
      { kind: 'checkpoint', id: 'cp1', x: 3250, y: FLOOR },
      { kind: 'ladder', id: 'ld1', x: 3496, y: 560, h: 320, skin: 'wood' },
      { kind: 'spikes', id: 'sp4', x: 3700, y: FLOOR - 34, w: 260, period: 150, activeTicks: 90 },
      { kind: 'spikes', id: 'sp5', x: 4100, y: FLOOR - 34, w: 260, period: 150, activeTicks: 90, offset: 75 },
      { kind: 'enemy', id: 'sk2', type: 'skeleton', x: 4000, y: 560, minX: 3600, maxX: 4350 },
      { kind: 'checkpoint', id: 'cp2', x: 4800, y: FLOOR },
      { kind: 'enemy', id: 'iw1', type: 'ice-warrior', x: 5200, y: FLOOR, minX: 4950, maxX: 5500 },
      { kind: 'spikes', id: 'sp6', x: 5650, y: FLOOR - 34, w: 200, period: 120, activeTicks: 50 }, // 70 ticks sans pics pour 200 px
    )
    .hint('h1', 400, 600, 'Les pics sortent en rythme : observez puis passez')
    .hint('h2', 2200, 600, 'Une caisse sur la plaque garde la grille ouverte')
    .hint('h3', 3300, 300, 'Le chemin du haut évite les pièges du bas')
    .decor(
      { key: 'ep01:props:torch-on', x: 300, y: 560, w: 56 },
      { key: 'ep01:props:torch-bright', x: 1200, y: 560, w: 60 },
      { key: 'ep01:props:barrel-dark', x: 2450, y: FLOOR, w: 66 },
      { key: 'ep01:props:torch-on', x: 3300, y: 560, w: 56 },
      { key: 'ep01:props:torch-smoke', x: 4700, y: 560, w: 56 },
      { key: 'ep01:props:torch-on', x: 5900, y: 560, w: 56 },
    )
    .exit(6150, FLOOR);
  return b.build();
}

/* ------------------------------ Zone 5 : Lac -------------------------------- */
function lake(): ZoneDef {
  const b = new ZoneBuilder({
    id: 'ep01-z5', episode: 1, index: 4, name: 'Le Lac Gelé', subtitle: 'Zone 5 · Glace fragile',
    width: 6400, background: 'ep01:backgrounds:05-lake', cold: true,
    objective: 'Traversez le lac (la glace craque sous le poids) et récupérez le fragment de télécommande.',
  });
  b.spawnAt(120)
    .ground(0, 700)
    .pit(700, 5000, FLOOR + 30)
    .block(1640, 840, 260, 300, 'rock')
    .block(2860, 840, 300, 300, 'rock')
    .block(4120, 840, 300, 300, 'rock')
    .ground(5700, 700)
    // cloison de glace au-dessus de la herse qui garde la sortie
    .block(6060, 0, 80, 620, 'stone');
  const ice: [number, number, number][] = [
    [760, 860, 200], [1060, 860, 180], [1340, 860, 200],
    [2000, 860, 180], [2280, 840, 160], [2540, 860, 200],
    [3260, 860, 200], [3560, 800, 180], [3840, 860, 180],
    [4520, 860, 180], [4800, 820, 180], [5080, 860, 200], [5380, 860, 220],
  ];
  ice.forEach(([x, y, w], i) => b.add({ kind: 'fragileIce', id: 'fi' + (i + 1), x, y, w }));
  b.add(
    { kind: 'brazier', id: 'br0', x: 300, y: FLOOR, lit: true },
    { kind: 'torch', id: 't1', x: 520, y: FLOOR },
    { kind: 'checkpoint', id: 'cp1', x: 1700, y: 840 },
    { kind: 'brazier', id: 'br1', x: 1820, y: 840 },
    { kind: 'enemy', id: 'w1', type: 'ice-wolf', x: 3000, y: 840, minX: 2890, maxX: 3130 },
    { kind: 'brazier', id: 'br2', x: 3100, y: 840 },
    { kind: 'checkpoint', id: 'cp2', x: 4180, y: 840 },
    { kind: 'brazier', id: 'br3', x: 4360, y: 840 },
    { kind: 'enemy', id: 'w2', type: 'ice-wolf', x: 5950, y: FLOOR, minX: 5780, maxX: 6020 },
    // le premier fragment de télécommande, pris dans la glace : le prendre ouvre la herse… et réveille le Roi de glace
    { kind: 'relic', id: 'frag', x: 5980, y: FLOOR },
    { kind: 'gate', id: 'gf', x: 6075, y: 620, w: 50, h: 260, open: { on: 'frag' }, skin: 'portcullis' },
  )
    .hint('h1', 0, 700, 'La glace se brise si on y reste. Plus vous êtes nombreux dessus, plus vite elle cède !')
    .hint('h2', 1640, 260, 'Allumez les braseros des îlots pour vous réchauffer', 0, 860)
    .hint('h3', 5750, 300, 'Un fragment de télécommande ! Prenez-le (E) pour ouvrir la herse.')
    .decor(
      { key: 'ep01:props:barrel-snow', x: 600, y: FLOOR, w: 66 },
      { key: 'ep01:terrain:spike', x: 1950, y: FLOOR + 40, w: 40 },
      { key: 'ep01:props:crate-snow', x: 5800, y: FLOOR, w: 80 },
    )
    .exit(6250, FLOOR);
  return b.build();
}

/* ------------------------------ Zone 6 : Le Mur ------------------------------ */
function wall(): ZoneDef {
  const b = new ZoneBuilder({
    id: 'ep01-z6', episode: 1, index: 5, name: 'Le Mur', subtitle: 'Zone 6 · La poursuite',
    width: 7200, background: 'ep01:backgrounds:06-wall', cold: false,
    objective: 'Le Roi de glace arrive ! Fuyez jusqu\'au portail, tous ensemble.',
    respawnMode: 'teammate',
    chase: { triggerX: 700, startX: -150, speed: 210, maxX: 7000 },
  });
  b.spawnAt(140)
    .ground(0, 1400)
    .block(1000, 780, 200, 100, 'stone')
    .block(1200, 680, 200, 200, 'stone')
    .pit(1400, 200)
    .ground(1600, 2200)
    .block(2300, 560, 500, 320, 'stone')
    .pit(3800, 600)
    .ground(4400, 1200)
    .block(5450, 440, 400, 440, 'stone')
    .ground(5600, 1600)
    .add(
      { kind: 'enemy', id: 'king', type: 'ice-king', x: 0, y: FLOOR, minX: 0, maxX: 0 },
      { kind: 'ladder', id: 'ld1', x: 2256, y: 560, h: 320, skin: 'rope' },
      // glace qui cède en une demi-seconde : il faut enchaîner les sauts sans s'arrêter
      { kind: 'fragileIce', id: 'fi1', x: 3820, y: 860, w: 150, limit: 30 },
      { kind: 'fragileIce', id: 'fi2', x: 4040, y: 830, w: 130, limit: 30 },
      { kind: 'fragileIce', id: 'fi3', x: 4250, y: 860, w: 130, limit: 30 },
      // l'escalier vers le rempart est lui aussi en glace fragile
      { kind: 'fragileIce', id: 'fi4', x: 4780, y: 760, w: 170, limit: 30 },
      { kind: 'fragileIce', id: 'fi5', x: 5010, y: 650, w: 170, limit: 30 },
      { kind: 'fragileIce', id: 'fi6', x: 5230, y: 540, w: 170, limit: 30 },
      { kind: 'enemy', id: 'sk2', type: 'skeleton', x: 1900, y: FLOOR, minX: 1650, maxX: 2200 },
      { kind: 'enemy', id: 'sk1', type: 'skeleton', x: 3300, y: FLOOR, minX: 2900, maxX: 3700 },
      { kind: 'enemy', id: 'w1', type: 'ice-wolf', x: 6200, y: FLOOR, minX: 5950, maxX: 6450 },
      { kind: 'enemy', id: 'w2', type: 'ice-wolf', x: 4600, y: FLOOR, minX: 4450, maxX: 5400 },
    )
    .hint('h3', 3600, 800, 'La glace cède vite : sautez sans vous arrêter !')
    .hint('h1', 0, 800, 'Courez ! Le front de glace avance. Un joueur tombé réapparaît près d\'un coéquipier.')
    .hint('h2', 6300, 900, 'Le portail ne s\'ouvre que si toute l\'équipe est dedans')
    .soloHint('h1', 'Courez ! Le front de glace avance. S\'il vous rattrape, la zone recommence.')
    .soloHint('h2', 'Entrez dans le portail !')
    .decor(
      { key: 'ep01:props:torch-on', x: 2400, y: 640, w: 56 },
      { key: 'ep01:props:barrel-snow', x: 1800, y: FLOOR, w: 66 },
      { key: 'ep01:props:torch-bright', x: 5600, y: 520, w: 60 },
    )
    .exit(6650, FLOOR, 'portal', 240, 260);
  return b.build();
}

export const EP01_ZONES: ZoneDef[] = [forest(), village(), fortress(), dungeon(), lake(), wall()];
