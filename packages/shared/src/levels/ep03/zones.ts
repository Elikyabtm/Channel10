import { FLOOR, ZONE_H, ZoneBuilder } from '../builder';
import type { ZoneDef } from '../../types';
import { CHAIN_CUT } from '../../systems/chain';

/*
 * Épisode 3 — The Escape. Évasion d'une prison de haute sécurité, six zones.
 *
 * Zones 1 à 3 : l'équipe est enchaînée (chaîne de forçats, systems/chain.ts) ; en solo, le joueur traîne un boulet.
 *  - chaîne tendue : on ne peut plus s'éloigner ; celui qui tire traîne l'autre ;
 *  - un équipier au sol retient celui qui tombe : il pend, se balance, grimpe (Haut) ou saute depuis la chaîne ;
 *  - celui qui est en haut hisse l'autre en reculant ;
 *  - fosses « profondes » (zone mortelle tout en bas) pour qu'un équipier pendu ne meure pas.
 * Fin de la zone 3 : la pince coupe-boulons coupe la chaîne. Zones 4 à 6 : évasion libre.
 *
 * Images provisoires (en attendant celles de l'épisode 3) : décors de l'épisode 2.
 * Repères : saut ≈ 148 px de haut, ≈ 225 px de long ; chaîne 180 px ; joueur 34 × 80 ; sol à y = 880.
 */

/** Fosse dont la zone mortelle est tout en bas : un équipier retenu par la chaîne y pend sans mourir. */
const DEEP = ZONE_H - 10;

/* ------------------------------ Zone 1 : Le transfert ------------------------------ */
function transfer(): ZoneDef {
  const b = new ZoneBuilder({
    id: 'ep03-z1', episode: 3, index: 0, name: 'Le transfert', subtitle: 'Zone 1 · Enchaînés',
    width: 4200, background: 'ep02:backgrounds:02-01-entree', cold: false, ambience: 'dust',
    objective: 'Vous êtes enchaînés ! Avancez ensemble jusqu\'à la porte du bâtiment.',
    respawnMode: 'teammate', chain: {},
  });
  b.spawnAt(160)
    .ground(0, 1100, FLOOR, 'concrete')
    // 1. premier fossé : un saut normal ; si l'un rate, l'autre le retient
    .pit(1100, 160, DEEP)
    .ground(1260, 940, FLOOR, 'concrete')
    // 2. mur trop haut : l'échelle pour l'un, la chaîne pour hisser l'autre
    .block(2200, 580, 420, 300, 'metal')
    .ground(2620, 380, FLOOR, 'concrete')
    // 3. fossé large coupé par un pilier : deux sauts à faire ensemble
    .pit(3000, 380, DEEP)
    .block(3150, FLOOR, 80, ZONE_H - FLOOR, 'metal')
    .ground(3380, 820, FLOOR, 'concrete')
    // 4. porte tenue par une dalle : la caisse (ou le boulet) la garde ouverte
    .block(3820, 0, 60, 690, 'metal')
    .add(
      { kind: 'ladder', id: 'ld1', x: 2160, y: 580, h: 300 },
      { kind: 'crate', id: 'cr1', x: 3480, y: FLOOR },
      { kind: 'plate', id: 'pl1', x: 3700, y: FLOOR },
      { kind: 'gate', id: 'g1', x: 3820, y: 690, w: 60, h: 190, open: { on: 'pl1' }, skin: 'door' },
    )
    .hint('h1', 0, 900, 'Vous êtes enchaînés : la chaîne tendue vous retient. Avancez ensemble !')
    .soloHint('h1', 'Un boulet est enchaîné à votre cheville : il se traîne, et se porte (E) pour sauter.')
    .hint('h2', 900, 500, 'Si l\'un tombe, l\'autre le retient : pendu, Haut pour grimper la chaîne, Saut pour bondir.')
    .hint('h3', 1900, 500, 'Mur trop haut : l\'un monte à l\'échelle, puis recule pour hisser les autres.')
    .soloHint('h3', 'Posez le boulet, montez à l\'échelle et avancez : la chaîne hisse le boulet. Reprenez-le pour redescendre.')
    .hint('h4', 2900, 500, 'Sautez ensemble de pilier en pilier : si l\'un rate, les autres le retiennent.')
    .soloHint('h4', 'Pour sauter, portez le boulet (E) : traîné derrière vous, il vous retient au-dessus du vide.')
    .hint('h5', 3450, 400, 'La porte reste ouverte tant que la dalle est enfoncée : posez-y la caisse.')
    .soloHint('h5', 'Posez le boulet, portez la caisse sur la dalle, puis reprenez le boulet.')
    .exit(4000, FLOOR);
  return b.build();
}


/* ------------------------------ Zone 2 : La blanchisserie ------------------------------ */
function laundry(): ZoneDef {
  const b = new ZoneBuilder({
    id: 'ep03-z2', episode: 3, index: 1, name: 'La blanchisserie', subtitle: 'Zone 2 · Enchaînés',
    width: 4400, background: 'ep02:backgrounds:02-04-imprimerie', cold: false, ambience: 'dust',
    objective: 'Traversez la blanchisserie sans vous faire voir : tapis roulants, gardien, fosse et grille à levier.',
    respawnMode: 'teammate', chain: {},
  });
  b.spawnAt(160)
    .ground(0, 2700, FLOOR, 'concrete')
    // 1. tapis roulant qui ramène en arrière
    .floorBelt(480, 560, -110)
    // 3. fosse de linge sale : une passerelle qui roule au milieu
    .pit(2700, 400, DEEP)
    .belt(2820, 820, 180, 70)
    .ground(3100, 1300, FLOOR, 'concrete')
    .block(3700, 0, 70, 680, 'metal')
    .add(
      // 2. gardien : cachés ensemble derrière les chariots, puis assommé par derrière
      { kind: 'hide', id: 'hd1', x: 1600, y: FLOOR, w: 200 },
      { kind: 'enemy', id: 'g1', type: 'guard', x: 2300, y: FLOOR, minX: 1850, maxX: 2600 },
      { kind: 'checkpoint', id: 'cp1', x: 2560, y: FLOOR },
      // 4. grille à levier qui retombe : tout le monde doit passer à temps
      { kind: 'lever', id: 'lv1', x: 3480, y: FLOOR, hold: 300 },
      { kind: 'gate', id: 'gl', x: 3700, y: 680, w: 70, h: 200, open: { on: 'lv1' }, skin: 'portcullis' },
    )
    .hint('h1', 300, 700, 'Tapis roulant ! Courez ensemble contre le courant.')
    .hint('h2', 1300, 700, 'Un gardien : accroupis (S / ↓) derrière les chariots, tous ensemble. Puis sautez-lui sur la tête par derrière.')
    .soloHint('h2', 'Un gardien : accroupi (S / ↓) derrière les chariots. Puis sautez-lui sur la tête par derrière.')
    .hint('h3', 2600, 500, 'La passerelle roule : sautez dessus ensemble, puis de l\'autre côté. La chaîne retient celui qui rate.')
    .soloHint('h3', 'Portez le boulet (E) pour sauter sur la passerelle qui roule.')
    .hint('h4', 3300, 400, 'Le levier ne tient la grille que 5 s : restez groupés, puis passez tous ensemble.')
    .soloHint('h4', 'Le levier tient la grille 10 s : reprenez le boulet et passez.')
    .decor(
      { key: 'ep02:props:crate', x: 1640, y: FLOOR, w: 90 },
      { key: 'ep02:props:crate', x: 1730, y: FLOOR, w: 80 },
    )
    .exit(4100, FLOOR);
  return b.build();
}

/* ------------------------------ Zone 3 : La cour ------------------------------ */
function yard(): ZoneDef {
  const b = new ZoneBuilder({
    id: 'ep03-z3', episode: 3, index: 2, name: 'La cour', subtitle: 'Zone 3 · Enchaînés',
    width: 5200, background: 'ep02:backgrounds:02-02-hall', cold: false, ambience: 'dust',
    objective: 'Passez le projecteur et le gardien, franchissez le grillage, puis trouvez de quoi couper la chaîne.',
    respawnMode: 'teammate', chain: {},
  });
  b.spawnAt(140)
    .ground(0, 5200, FLOOR, 'concrete')
    // grillage de la cour : 300 px, une échelle pour un, la chaîne hisse les autres
    .block(3100, 580, 360, 300, 'metal')
    // atelier : porte qui ne s'ouvre qu'une fois la chaîne coupée
    .block(4600, 0, 70, 680, 'metal')
    .add(
      // projecteur (balaie la cour) et gardien
      { kind: 'camera', id: 'c1', x: 1250, y: 520, dir: -1, angle: 40, sweep: 22, period: 300, range: 560 },
      { kind: 'hide', id: 'hd1', x: 1600, y: FLOOR, w: 200 },
      { kind: 'enemy', id: 'g1', type: 'guard', x: 2300, y: FLOOR, minX: 1850, maxX: 2600 },
      { kind: 'checkpoint', id: 'cp1', x: 2800, y: FLOOR },
      { kind: 'ladder', id: 'ld1', x: 3060, y: 580, h: 300 },
      // panneaux de l'atelier : tous en même temps (un par joueur)
      { kind: 'panel', id: 'pa', x: 3600, y: FLOOR, group: 'pg1', window: 150 },
      { kind: 'panel', id: 'pb', x: 3720, y: FLOOR, group: 'pg1', window: 150, minPlayers: 2 },
      { kind: 'panel', id: 'pc', x: 3840, y: FLOOR, group: 'pg1', window: 150, minPlayers: 3 },
      { kind: 'panel', id: 'pd', x: 3960, y: FLOOR, group: 'pg1', window: 150, minPlayers: 4 },
      { kind: 'gate', id: 'g2', x: 4150, y: 680, w: 70, h: 200, open: { on: 'pg1' }, skin: 'door' },
      { kind: 'checkpoint', id: 'cp2', x: 4280, y: FLOOR },
      // la pince coupe-boulons
      { kind: 'cutter', id: 'cut', x: 4420, y: FLOOR },
      { kind: 'gate', id: 'g3', x: 4600, y: 680, w: 70, h: 200, open: { on: CHAIN_CUT }, skin: 'door' },
    )
    .block(4150, 0, 70, 680, 'metal')
    .hint('h1', 600, 600, 'Le projecteur balaie la cour : passez quand il regarde ailleurs.')
    .hint('h2', 1300, 600, 'Cachez-vous tous derrière le muret (S / ↓), puis assommez le gardien par derrière.')
    .hint('h3', 2900, 300, 'Grillage : l\'un monte à l\'échelle et avance, la chaîne hisse les autres.')
    .soloHint('h3', 'Posez le boulet, montez à l\'échelle et avancez : la chaîne hisse le boulet. Reprenez-le pour redescendre.')
    .hint('h4', 3450, 600, 'Un panneau par joueur : activez-les tous en même temps (E).')
    .soloHint('h4', 'Activez le panneau (E) pour ouvrir l\'atelier.')
    .hint('h5', 4250, 350, 'La pince coupe-boulons ! E pour couper la chaîne : vous serez libres.')
    .decor({ key: 'ep02:terrain:desk', x: 1700, y: FLOOR, w: 180 })
    .exit(4850, FLOOR);
  return b.build();
}

/* ------------------------------ Zone 4 : Les égouts ------------------------------ */
function sewers(): ZoneDef {
  const b = new ZoneBuilder({
    id: 'ep03-z4', episode: 3, index: 3, name: 'Les égouts', subtitle: 'Zone 4 · Libres',
    width: 4800, background: 'ep02:backgrounds:02-06-tunnel', cold: false, dark: true, ambience: 'dust',
    objective: 'Libres ! Remontez le courant, passez par les conduits et ouvrez la grille de sortie.',
    respawnMode: 'teammate',
  });
  b.spawnAt(140)
    .ground(0, 1100, FLOOR, 'concrete')
    .floorBelt(380, 600, -130)
    // égout ouvert : une passerelle au milieu
    .pit(1100, 420, FLOOR + 90)
    .plat(1240, 820, 140, 'catwalk')
    .ground(1520, 3280, FLOOR, 'concrete')
    // mur scellé : on passe par le conduit
    .block(2100, 0, 80, 880, 'metal')
    // grille de sortie
    .block(3900, 0, 70, 680, 'metal')
    .add(
      { kind: 'vent', id: 'v1', x: 2000, y: FLOOR, to: 'v2' },
      { kind: 'vent', id: 'v2', x: 2290, y: FLOOR, to: 'v1' },
      { kind: 'checkpoint', id: 'cp1', x: 2420, y: FLOOR },
      // vanne cyclique
      { kind: 'clock', id: 'ck1', period: 300, activeTicks: 180 },
      { kind: 'gate', id: 'gc', x: 2900, y: 680, w: 70, h: 200, open: { on: 'ck1' }, skin: 'portcullis' },
      { kind: 'crate', id: 'cr1', x: 3200, y: FLOOR },
      { kind: 'plate', id: 'pl1', x: 3600, y: FLOOR, w: 90 },
      { kind: 'gate', id: 'g2', x: 3900, y: 680, w: 70, h: 200, open: { on: 'pl1' }, skin: 'portcullis' },
    )
    .block(2900, 0, 70, 680, 'metal')
    .hint('h1', 200, 700, 'Libres ! Le courant vous ramène en arrière : courez.')
    .hint('h2', 1800, 400, 'Mur scellé : passez chacun par le conduit (E).')
    .hint('h3', 2600, 300, 'La vanne s\'ouvre et se referme en boucle : guettez le bon moment.')
    .hint('h4', 3100, 600, 'La grille tient tant que la dalle est enfoncée : la caisse dessus.')
    .exit(4400, FLOOR);
  return b.build();
}

/* ------------------------------ Zone 5 : Le mirador ------------------------------ */
function tower(): ZoneDef {
  const b = new ZoneBuilder({
    id: 'ep03-z5', episode: 3, index: 4, name: 'Le mirador', subtitle: 'Zone 5 · Le fragment',
    width: 4400, background: 'ep02:backgrounds:02-03-lasers', cold: false, ambience: 'dust',
    objective: 'Coupez le projecteur, passez le gardien et montez au mirador : le troisième fragment de télécommande y est caché.',
    respawnMode: 'teammate',
  });
  b.spawnAt(140)
    .ground(0, 4400, FLOOR, 'concrete')
    // le mirador : plateforme haute, on y monte par l'échelle
    .plat(3040, 580, 520, 'catwalk')
    .block(3800, 0, 70, 680, 'metal')
    .add(
      { kind: 'terminal', id: 't1', x: 800, y: FLOOR, length: 4 },
      { kind: 'camera', id: 'c1', x: 1250, y: 520, dir: -1, angle: 40, sweep: 22, period: 300, range: 560, off: { on: 't1' } },
      { kind: 'hide', id: 'hd1', x: 1600, y: FLOOR, w: 200 },
      { kind: 'enemy', id: 'g1', type: 'guard', x: 2300, y: FLOOR, minX: 1850, maxX: 2600 },
      { kind: 'checkpoint', id: 'cp1', x: 2800, y: FLOOR },
      { kind: 'ladder', id: 'ld1', x: 3000, y: 580, h: 300 },
      // le fragment : le prendre déclenche l'alarme (sans retour au checkpoint) et ouvre la sortie
      { kind: 'relic', id: 'frag', x: 3420, y: 580 },
      { kind: 'gate', id: 'gf', x: 3800, y: 680, w: 70, h: 200, open: { on: 'frag' }, skin: 'door' },
    )
    .hint('h1', 500, 500, 'Piratez le terminal (E puis les flèches) : il coupe le projecteur du mirador.')
    .hint('h2', 1300, 700, 'Cachés derrière le muret (S / ↓), laissez passer le gardien, puis assommez-le par derrière.')
    .hint('h3', 2900, 400, 'Montez au mirador par l\'échelle.')
    .hint('h4', 3300, 300, 'Le troisième fragment de télécommande ! Le prendre (E) déclenchera l\'alarme.', 0, 700)
    .decor({ key: 'ep02:terrain:desk', x: 1700, y: FLOOR, w: 180 })
    .exit(4100, FLOOR);
  return b.build();
}

/* ------------------------------ Zone 6 : La fuite ------------------------------ */
function escape(): ZoneDef {
  const b = new ZoneBuilder({
    id: 'ep03-z6', episode: 3, index: 5, name: 'La fuite', subtitle: 'Zone 6 · Le mur d\'enceinte',
    width: 5400, background: 'ep02:backgrounds:02-01-entree', cold: false, dark: true, ambience: 'dust',
    alarm: true, chaseSkin: 'police', respawnMode: 'teammate',
    chase: { triggerX: 500, startX: -250, speed: 200, maxX: 5600 },
    objective: 'L\'alarme sonne ! Fuyez jusqu\'au trou dans le mur d\'enceinte avant que les gardiens ne vous rattrapent.',
  });
  b.spawnAt(140)
    .ground(0, 1400, FLOOR, 'concrete')
    .pit(1400, 160)
    .ground(1560, 1040, FLOOR, 'concrete')
    .block(2000, 760, 200, 120, 'metal')
    .pit(2600, 180)
    .ground(2780, 2620, FLOOR, 'concrete')
    .block(4300, 0, 70, 680, 'metal')
    .add(
      { kind: 'lever', id: 'lv1', x: 4150, y: FLOOR },
      { kind: 'gate', id: 'gl', x: 4300, y: 680, w: 70, h: 200, open: { on: 'lv1' }, skin: 'portcullis' },
    )
    .hint('h1', 0, 900, 'Les gardiens arrivent ! Courez !')
    .hint('h2', 3800, 400, 'Le levier (E) lève la dernière grille.')
    .exit(4900, FLOOR, 'portal', 220, 220);
  return b.build();
}

export const EP03_ZONES: ZoneDef[] = [transfer(), laundry(), yard(), sewers(), tower(), escape()];
