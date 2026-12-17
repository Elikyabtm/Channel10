import { FLOOR, ZONE_H, ZoneBuilder } from '../builder';
import type { ZoneDef } from '../../types';
import { CHAIN_CUT } from '../../systems/chain';

/*
 * Épisode 3 — The Escape. Évasion d'une prison de haute sécurité, six zones.
 *
 * Zones 1, 2 et début de la 3 : l'équipe est enchaînée (systems/chain.ts) ; en solo, le joueur traîne un boulet.
 *  - chaîne tendue : on ne peut plus s'éloigner ; celui qui tire traîne l'autre ; un sauteur entraîne les autres ;
 *  - un équipier au sol retient celui qui tombe ; celui qui est en haut d'un mur hisse les autres ;
 *  - barreaux arrachés à deux (l'un agrippé à l'anneau, l'autre tire, F maintenu) ;
 *  - fosses « profondes » (zone mortelle tout en bas) pour qu'un équipier pendu ne meure pas.
 * Zone 3 : la pince coupe-boulons coupe la chaîne au milieu de la chapelle. Ensuite, évasion libre :
 * crochets (se balancer), monte-charge à contrepoids, terre à creuser et plafonds à étayer, uniforme
 * et badges, montée des eaux (systems/escape.ts). Aucun gardien à éviter, ni caméra, ni terminal :
 * l'épisode ne reprend pas les mécaniques de Bella Ciao.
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
    width: 4400, background: 'ep02:backgrounds:02-01-entree', cold: false, ambience: 'dust',
    objective: 'Vous êtes enchaînés ! Avancez ensemble et arrachez les barreaux du quai.',
    respawnMode: 'teammate', chain: {},
  });
  b.spawnAt(160)
    .ground(0, 1100, FLOOR, 'concrete')
    // 1. premier fossé : un saut ensemble ; si l'un rate, l'autre le retient
    .pit(1100, 160, DEEP)
    .ground(1260, 940, FLOOR, 'concrete')
    // 2. mur trop haut : l'échelle pour l'un, la chaîne hisse les autres
    .block(2200, 580, 420, 300, 'metal')
    .ground(2620, 380, FLOOR, 'concrete')
    // 3. fossé large coupé par un pilier
    .pit(3000, 380, DEEP)
    .block(3150, FLOOR, 80, ZONE_H - FLOOR, 'metal')
    .ground(3380, 1020, FLOOR, 'concrete')
    .add(
      { kind: 'ladder', id: 'ld1', x: 2160, y: 580, h: 300 },
      // 4. barreaux du quai : l'un s'agrippe à l'anneau, l'autre tire la chaîne (F maintenu tous les deux)
      { kind: 'bars', id: 'br1', x: 3900, y: FLOOR, h: FLOOR },
    )
    .hint('h1', 0, 900, 'Vous êtes enchaînés : la chaîne tendue vous retient. Avancez ensemble !')
    .soloHint('h1', 'Un boulet est enchaîné à votre cheville : il se traîne, et se porte (E) pour sauter.')
    .hint('h2', 900, 500, 'Sautez ensemble ! Si l\'un tombe, l\'autre le retient : pendu, Haut pour grimper, Saut pour bondir.')
    .hint('h3', 1900, 500, 'Mur trop haut : l\'un monte à l\'échelle et avance, la chaîne hisse les autres.')
    .soloHint('h3', 'Posez le boulet, montez à l\'échelle et avancez : la chaîne hisse le boulet. Reprenez-le pour redescendre.')
    .hint('h4', 2900, 500, 'Sautez de pilier en pilier, ensemble.')
    .soloHint('h4', 'Portez le boulet (E) pour sauter.')
    .hint('h5', 3450, 450, 'Barreaux ! L\'un se colle à l\'anneau et maintient F, l\'autre recule jusqu\'à tendre la chaîne et maintient F.')
    .soloHint('h5', 'Barreaux ! Posez le boulet contre l\'anneau (E), reculez jusqu\'à tendre la chaîne et maintenez F.')
    .exit(4100, FLOOR);
  return b.build();
}

/* ------------------------------ Zone 2 : Le puits ------------------------------ */
function well(): ZoneDef {
  const b = new ZoneBuilder({
    id: 'ep03-z2', episode: 3, index: 1, name: 'Le puits', subtitle: 'Zone 2 · Enchaînés',
    width: 4400, background: 'ep02:backgrounds:02-04-imprimerie', cold: false, ambience: 'dust',
    objective: 'Faites monter le pont du puits avec un contrepoids, puis arrachez les barreaux de la blanchisserie.',
    respawnMode: 'teammate', chain: {},
  });
  b.spawnAt(320)
    // contrepoids : le plateau contre le mur du fond descend sous le poids, le pont (dans le puits) monte
    .pit(0, 150, DEEP)
    .ground(150, 1150, FLOOR, 'concrete')
    .pit(1300, 260, DEEP)
    .ground(1560, 2840, FLOOR, 'concrete')
    .block(-40, 0, 40, ZONE_H, 'concrete')
    .add(
      { kind: 'crate', id: 'cr1', x: 760, y: FLOOR },
      { kind: 'lift', id: 'lf1', ax: 0, bx: 1300, w: 150, top: FLOOR, bottom: FLOOR + 170 },
      { kind: 'ladder', id: 'ld1', x: 110, y: FLOOR, h: 170 },
      { kind: 'checkpoint', id: 'cp1', x: 1800, y: FLOOR },
      { kind: 'bars', id: 'br1', x: 2700, y: FLOOR, h: FLOOR },
      { kind: 'checkpoint', id: 'cp2', x: 2900, y: FLOOR },
      { kind: 'bars', id: 'br2', x: 3700, y: FLOOR, h: FLOOR },
    )
    .hint('h1', 150, 600, 'Le plateau du fond descend sous le poids, et le pont du puits monte. Posez-y la caisse pour qu\'il reste en bas.')
    .hint('h2', 1000, 500, 'Le pont supporte deux personnes, pas plus : au-delà, il s\'enfonce.')
    .hint('h3', 2300, 500, 'Barreaux : l\'un à l\'anneau, l\'autre tend la chaîne, F maintenu tous les deux.')
    .soloHint('h3', 'Barreaux : le boulet contre l\'anneau, la chaîne tendue, F maintenu.')
    .decor(
      { key: 'ep02:props:crate', x: 2100, y: FLOOR, w: 90 },
      { key: 'ep02:props:crate', x: 3300, y: FLOOR, w: 80 },
    )
    .exit(4100, FLOOR);
  return b.build();
}

/* ------------------------------ Zone 3 : La chapelle ------------------------------ */
function chapel(): ZoneDef {
  const b = new ZoneBuilder({
    id: 'ep03-z3', episode: 3, index: 2, name: 'La chapelle', subtitle: 'Zone 3 · La pince',
    width: 5200, background: 'ep02:backgrounds:02-02-hall', cold: false, dark: true, ambience: 'dust',
    objective: 'Trouvez la pince et coupez la chaîne, puis traversez la nef en vous balançant aux crochets.',
    respawnMode: 'teammate', chain: {},
  });
  b.spawnAt(160)
    .ground(0, 1900, FLOOR, 'stone')
    // la nef effondrée : trois crochets au-dessus du vide, deux piliers pour reprendre son souffle
    .pit(1900, 1200, FLOOR + 90)
    .block(2200, 800, 150, ZONE_H - 800, 'stone')
    .block(2640, 800, 160, ZONE_H - 800, 'stone')
    .ground(3100, 2100, FLOOR, 'stone')
    .add(
      { kind: 'bars', id: 'br1', x: 900, y: FLOOR, h: FLOOR },
      { kind: 'checkpoint', id: 'cp1', x: 1100, y: FLOOR },
      { kind: 'cutter', id: 'cut', x: 1450, y: FLOOR },
      { kind: 'gate', id: 'g1', x: 1650, y: 680, w: 60, h: 200, open: { on: CHAIN_CUT }, skin: 'door' },
      { kind: 'checkpoint', id: 'cp2', x: 1800, y: FLOOR },
      { kind: 'hook', id: 'k1', x: 2070, y: 600 },
      { kind: 'hook', id: 'k2', x: 2510, y: 520 },
      { kind: 'hook', id: 'k3', x: 2970, y: 520 },
    )
    .block(1650, 0, 60, 680, 'stone')
    .hint('h1', 400, 500, 'Encore des barreaux : l\'un à l\'anneau, l\'autre tend la chaîne, F maintenu.')
    .soloHint('h1', 'Le boulet contre l\'anneau, la chaîne tendue, F maintenu.')
    .hint('h2', 1200, 400, 'La pince coupe-boulons ! E pour couper la chaîne : vous serez libres.')
    .hint('h3', 1750, 600, 'Sautez et E en l\'air pour attraper le crochet. Gauche / Droite pour vous balancer, Saut pour lâcher.')
    .exit(4800, FLOOR);
  return b.build();
}

/* ------------------------------ Zone 4 : Le tunnel ------------------------------ */
function tunnel(): ZoneDef {
  const b = new ZoneBuilder({
    id: 'ep03-z4', episode: 3, index: 3, name: 'Le tunnel', subtitle: 'Zone 4 · Libres',
    width: 4600, background: 'ep02:backgrounds:02-06-tunnel', cold: false, dark: true, ambience: 'dust',
    objective: 'Creusez la terre (E maintenu) et étayez les plafonds fissurés avant de passer dessous.',
    respawnMode: 'teammate',
  });
  b.spawnAt(140)
    .ground(0, 4600, FLOOR, 'dirt')
    // plafond du tunnel : 180 px de haut
    .block(0, 0, 4600, 700, 'dirt')
    .add(
      { kind: 'dirt', id: 'd1', x: 700, y: 700, w: 64, h: 180 },
      { kind: 'crate', id: 'beam1', x: 1000, y: FLOOR },
      { kind: 'crack', id: 'k1', x: 1300, w: 340, y: 700 },
      { kind: 'checkpoint', id: 'cp1', x: 1800, y: FLOOR },
      { kind: 'dirt', id: 'd2', x: 2000, y: 700, w: 64, h: 180 },
      { kind: 'crate', id: 'beam2', x: 2250, y: FLOOR },
      { kind: 'crack', id: 'k2', x: 2550, w: 340, y: 700 },
      { kind: 'dirt', id: 'd3', x: 3100, y: 700, w: 64, h: 180 },
      { kind: 'checkpoint', id: 'cp2', x: 3300, y: FLOOR },
      { kind: 'dirt', id: 'd4', x: 3600, y: 700, w: 64, h: 180 },
    )
    .hint('h1', 300, 400, 'De la terre ! Collez-vous à elle et maintenez E pour creuser.')
    .hint('h2', 850, 500, 'Plafond fissuré : il s\'effondre sur qui passe dessous. Portez l\'étai (E) et posez-le sous la fissure.')
    .hint('h3', 3200, 400, 'Encore un peu : la sortie est derrière cette terre.')
    .exit(4200, FLOOR);
  return b.build();
}

/* ------------------------------ Zone 5 : Le vestiaire ------------------------------ */
function lockerRoom(): ZoneDef {
  const b = new ZoneBuilder({
    id: 'ep03-z5', episode: 3, index: 4, name: 'Le vestiaire', subtitle: 'Zone 5 · Le fragment',
    width: 4400, background: 'ep02:backgrounds:02-05-coffre', cold: false, ambience: 'dust',
    objective: 'Un seul uniforme de gardien : celui qui le porte passe devant le gardien et ouvre la passerelle aux autres avec son badge.',
    respawnMode: 'teammate',
  });
  b.spawnAt(140)
    .ground(0, 4400, FLOOR, 'marble')
    // passerelle de service au-dessus du couloir (hors de vue du gardien)
    .plat(860, 560, 1840, 'catwalk')
    .block(3500, 0, 70, 680, 'metal')
    .add(
      { kind: 'uniform', id: 'u1', x: 520, y: FLOOR },
      { kind: 'ladder', id: 'ld1', x: 880, y: 560, h: 320 },
      { kind: 'gate', id: 'gs', x: 1000, y: 360, w: 40, h: 200, open: { on: 'rd1' }, skin: 'door' },
      { kind: 'enemy', id: 'w1', type: 'warden', x: 1600, y: FLOOR, minX: 1250, maxX: 2100 },
      { kind: 'reader', id: 'rd1', x: 2500, y: FLOOR },
      { kind: 'ladder', id: 'ld2', x: 2700, y: 560, h: 320 },
      { kind: 'checkpoint', id: 'cp1', x: 2900, y: FLOOR },
      { kind: 'relic', id: 'frag', x: 3200, y: FLOOR },
      { kind: 'gate', id: 'gf', x: 3500, y: 680, w: 70, h: 200, open: { on: 'frag' }, skin: 'door' },
    )
    .hint('h1', 300, 500, 'Un uniforme de gardien (E) : un seul d\'entre vous pourra le porter.')
    .hint('h2', 800, 400, 'Sans uniforme, le gardien vous renvoie au départ. En uniforme, passez devant lui et badgez (E) au lecteur.')
    .hint('h3', 700, 300, 'Le badge ouvre la porte de la passerelle : les autres passent par en haut.', 0, 560)
    .hint('h4', 3000, 400, 'Le troisième fragment de télécommande ! E pour le prendre.')
    .exit(4100, FLOOR);
  return b.build();
}

/* ------------------------------ Zone 6 : Les égouts ------------------------------ */
function sewers(): ZoneDef {
  const b = new ZoneBuilder({
    id: 'ep03-z6', episode: 3, index: 5, name: 'Les égouts', subtitle: 'Zone 6 · L\'eau monte',
    width: 4600, background: 'ep02:backgrounds:02-06-tunnel', cold: false, dark: true, ambience: 'dust',
    objective: 'L\'eau monte ! Grimpez jusqu\'à la bouche d\'égout avant d\'être submergés.',
    respawnMode: 'teammate',
    water: { startY: ZONE_H + 20, speed: 20, triggerX: 400, minY: 440 },
  });
  b.spawnAt(140)
    .ground(0, 700, FLOOR, 'concrete')
    .block(700, 800, 300, ZONE_H - 800, 'concrete')
    .block(1000, 720, 300, ZONE_H - 720, 'concrete')
    // premier grand trou : un crochet
    .pit(1300, 300)
    .block(1600, 720, 300, ZONE_H - 720, 'concrete')
    .block(1900, 640, 300, ZONE_H - 640, 'concrete')
    .block(2200, 560, 300, ZONE_H - 560, 'concrete')
    // deuxième grand trou : un crochet
    .pit(2500, 300)
    .block(2800, 560, 300, ZONE_H - 560, 'concrete')
    .block(3100, 480, 300, ZONE_H - 480, 'concrete')
    .block(3400, 400, 1200, ZONE_H - 400, 'concrete')
    .add(
      { kind: 'hook', id: 'k1', x: 1470, y: 440 },
      { kind: 'hook', id: 'k2', x: 2670, y: 280 },
    )
    .hint('h1', 0, 700, 'L\'eau monte ! Grimpez, vite.')
    .hint('h2', 1100, 500, 'Sautez et E en l\'air pour attraper le crochet, balancez-vous, Saut pour lâcher.')
    .exit(4200, 400, 'portal', 220, 220);
  return b.build();
}

export const EP03_ZONES: ZoneDef[] = [transfer(), well(), chapel(), tunnel(), lockerRoom(), sewers()];
