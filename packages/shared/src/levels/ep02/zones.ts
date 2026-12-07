import { FLOOR, ZoneBuilder } from '../builder';
import { SOLO_SWITCH, playersSwitch } from '../../constants';
import type { ZoneDef } from '../../types';

/*
 * Épisode 2 — Bella Ciao. Braquage de l'imprimerie nationale, six zones.
 *
 * Nouveautés par rapport à l'épisode 1 (systèmes de packages/shared/src/systems/heist.ts) :
 *  - discrétion : caméras qui balaient, gardes (lampe torche devant eux), drones (faisceau vers le bas),
 *    chiens (flair à 150 px, même caché ; seuls les conduits les trompent) ;
 *  - jauge d'alerte 0 → 100 : à 100, alarme, toute l'équipe revient au dernier drapeau (checkpoint) ;
 *  - cachettes (accroupi S/↓ immobile derrière un bureau ou une palette), conduits d'aération ;
 *  - lasers (clignotants, coupés par une dalle, un terminal ou des panneaux) ;
 *  - piratage (séquence de flèches), panneaux à activer en même temps, transport du butin (ralentit).
 *
 * Effectif : les panneaux `minPlayers` et les dépôts `need[n-1]` s'adaptent au nombre de joueurs ;
 * en solo la fenêtre des panneaux est triplée. Chaque zone reste terminable seul.
 *
 * Repères : saut ≈ 148 px de haut, ≈ 225 px de long ; joueur 34 × 80 ; sol à y = 880.
 */

/* ------------------------------ Zone 1 : L'arrivée ------------------------------ */
function arrival(): ZoneDef {
  const b = new ZoneBuilder({
    id: 'ep02-z1', episode: 2, index: 0, name: "L'arrivée", subtitle: 'Zone 1 · Le parking',
    width: 4800, background: 'ep02:backgrounds:02-01-entree', cold: false, ambience: 'dust',
    objective: "Montez sur le quai avec la caisse, passez la caméra et le garde, puis piratez la porte de service.",
  });
  b.spawnAt(140)
    .ground(0, 4800, FLOOR, 'concrete')
    // quai de chargement trop haut pour un saut : la caisse sert de marche (comme dans l'épisode 1)
    .block(450, 690, 220, 190, 'metal')
    // mur de la banque, porte de service pilotée par le terminal
    .block(3100, 0, 100, 680, 'metal')
    .add(
      { kind: 'crate', id: 'cr1', x: 290, y: FLOOR },
      { kind: 'camera', id: 'c1', x: 1250, y: 520, dir: -1, angle: 40, sweep: 22, period: 300, range: 560 },
      { kind: 'hide', id: 'hd1', x: 1640, y: FLOOR, w: 150 },
      { kind: 'enemy', id: 'g1', type: 'guard', x: 2300, y: FLOOR, minX: 1600, maxX: 2550 },
      { kind: 'checkpoint', id: 'cp1', x: 2700, y: FLOOR },
      { kind: 'terminal', id: 't1', x: 2960, y: FLOOR, length: 3 },
      { kind: 'gate', id: 'd1', x: 3100, y: 680, w: 100, h: 200, open: { on: 't1' }, skin: 'door' },
      { kind: 'vent', id: 'v1', x: 2820, y: FLOOR, to: 'v2' },
      { kind: 'vent', id: 'v2', x: 3420, y: FLOOR, to: 'v1' },
    )
    .hint('h0', 0, 450, 'Quai trop haut ! E : porter la caisse, E devant le quai pour la poser, puis montez dessus.')
    .hint('h1', 700, 450, "Être dans le cône de la caméra (il rougit) fait monter l'alerte : passez quand elle regarde ailleurs.")
    .hint('h2', 1500, 400, 'Accroupi (S / ↓) et immobile derrière les palettes : invisible. Laissez passer le garde…')
    .hint('h3', 1950, 600, '… ou sautez-lui sur la tête par derrière : sa lampe n\'éclaire que devant lui.')
    .hint('h4', 2650, 420, 'E au terminal : piratez en tapant les flèches affichées. Une erreur fait monter l\'alerte.')
    .hint('h5', 3250, 500, 'Les conduits (E) relient deux pièces sans être vu. Rejoignez la porte !')
    .decor(
      { key: 'ep02:terrain:cash-pallet', x: 1715, y: FLOOR, w: 170 },
      { key: 'ep02:props:crate', x: 3900, y: FLOOR, w: 110 },
      { key: 'ep02:terrain:cash-pallet', x: 4150, y: FLOOR, w: 150, alpha: 0.95 },
    )
    .exit(4520, FLOOR);
  return b.build();
}

/* ------------------------------ Zone 2 : Le grand hall ------------------------------ */
function hall(): ZoneDef {
  const b = new ZoneBuilder({
    id: 'ep02-z2', episode: 2, index: 1, name: 'Le grand hall', subtitle: 'Zone 2 · Rondes et balcons',
    width: 5200, background: 'ep02:backgrounds:02-02-hall', cold: false, ambience: 'none',
    objective: 'Passez par le balcon (échelle), coupez la sécurité de la grille ensemble, puis calez la porte avec la caisse.',
  });
  b.spawnAt(140)
    .ground(0, 5200, FLOOR, 'marble')
    .plat(1290, 560, 1720, 'catwalk')
    .block(3900, 0, 100, 680, 'metal')
    .block(4650, 0, 100, 680, 'metal')
    .add(
      { kind: 'checkpoint', id: 'cp1', x: 1100, y: FLOOR },
      { kind: 'ladder', id: 'ld1', x: 1250, y: 560, h: 320 },
      { kind: 'enemy', id: 'g1', type: 'guard', x: 2300, y: FLOOR, minX: 1450, maxX: 2600 },
      { kind: 'enemy', id: 'dg1', type: 'dog', x: 2100, y: FLOOR, minX: 1750, maxX: 2500 },
      { kind: 'hide', id: 'hd1', x: 2380, y: 560, w: 140 },
      { kind: 'checkpoint', id: 'cp2', x: 3250, y: FLOOR },
      // panneaux de la grille : 2 en duo/solo, un 3e et un 4e s'ajoutent avec l'effectif
      { kind: 'panel', id: 'pa', x: 2950, y: 560, group: 'pg1', window: 150 },
      { kind: 'panel', id: 'pb', x: 3520, y: FLOOR, group: 'pg1', window: 150 },
      { kind: 'panel', id: 'pc', x: 3720, y: FLOOR, group: 'pg1', window: 150, minPlayers: 3 },
      { kind: 'panel', id: 'pd', x: 3380, y: FLOOR, group: 'pg1', window: 150, minPlayers: 4 },
      { kind: 'gate', id: 'g1d', x: 3900, y: 680, w: 100, h: 200, open: { on: 'pg1' }, skin: 'portcullis' },
      // vitrine de sortie : une dalle sous une caisse la garde ouverte pour toute l'équipe
      { kind: 'crate', id: 'cr1', x: 4120, y: FLOOR },
      { kind: 'plate', id: 'pl1', x: 4400, y: FLOOR, w: 90 },
      { kind: 'gate', id: 'g2d', x: 4650, y: 680, w: 100, h: 200, open: { on: 'pl1' }, skin: 'door' },
    )
    .hint('h1', 0, 900, 'Un garde et un chien patrouillent dans le hall. Le chien vous flaire même caché : passez par le balcon (échelle).')
    .hint('h2', 2700, 500, 'Panneaux de sécurité : activez-les tous en même temps (E) pour lever la grille.', 0, 1080)
    .soloHint('h2', 'Panneaux de sécurité : E sur le premier, puis foncez au second avant qu\'il ne se rallume.')
    .hint('h3', 4050, 550, 'La porte s\'ouvre tant que la dalle est enfoncée : posez la caisse dessus (E).')
    .decor(
      { key: 'ep02:terrain:desk', x: 2450, y: 560, w: 170 },
      { key: 'ep02:terrain:gold-pile', x: 600, y: FLOOR, w: 150, alpha: 0.9 },
    )
    .exit(4950, FLOOR);
  return b.build();
}

/* ------------------------------ Zone 3 : La salle des lasers ------------------------------ */
function lasers(): ZoneDef {
  const b = new ZoneBuilder({
    id: 'ep02-z3', episode: 2, index: 2, name: 'La salle des lasers', subtitle: 'Zone 3 · Rayons et drones',
    width: 5000, background: 'ep02:backgrounds:02-03-lasers', cold: false, dark: true, ambience: 'none',
    objective: 'Franchissez les lasers, échappez au drone, puis grimpez au levier qui coupe la dernière grille.',
  });
  b.spawnAt(140)
    .ground(0, 5000, FLOOR, 'metal')
    // salle des machines : mur de 300 px (courte échelle, comme dans l'épisode 1)
    .block(3900, 580, 320, 300, 'metal')
    .add(
      // section A : lasers clignotants
      { kind: 'laser', id: 'la1', x: 700, y: 520, w: 14, h: 360, period: 150, activeTicks: 80, offset: 0 },
      { kind: 'laser', id: 'la2', x: 1000, y: 520, w: 14, h: 360, period: 150, activeTicks: 80, offset: 50 },
      { kind: 'laser', id: 'la3', x: 1300, y: 520, w: 14, h: 360, period: 150, activeTicks: 80, offset: 100 },
      { kind: 'checkpoint', id: 'cp1', x: 1600, y: FLOOR },
      // section B : un rideau coupé tant qu'une dalle est enfoncée (caisse ou coéquipier)
      { kind: 'crate', id: 'cr1', x: 1760, y: FLOOR },
      { kind: 'plate', id: 'pl1', x: 1950, y: FLOOR, w: 90 },
      { kind: 'laser', id: 'lb', x: 2200, y: 240, w: 16, h: 640, off: { any: [{ on: 'pl1' }, { on: 'pl2' }] } },
      { kind: 'plate', id: 'pl2', x: 2400, y: FLOOR, w: 90 },
      { kind: 'checkpoint', id: 'cp2', x: 2620, y: FLOOR },
      // section C : drone et cachettes
      { kind: 'enemy', id: 'dr1', type: 'drone', x: 3400, y: 440, minX: 2850, maxX: 3550 },
      { kind: 'hide', id: 'hd1', x: 2960, y: FLOOR, w: 140 },
      { kind: 'hide', id: 'hd2', x: 3360, y: FLOOR, w: 140 },
      // section D : le levier en haut du mur coupe la grille laser et déroule une échelle pour les autres
      { kind: 'checkpoint', id: 'cp3', x: 3700, y: FLOOR },
      { kind: 'lever', id: 'lv1', x: 4120, y: 580 },
      { kind: 'ladder', id: 'ld1', x: 3858, y: 580, h: 300, active: { any: [{ on: 'lv1' }, { on: SOLO_SWITCH }] } }, // solo : échelle déjà là
      { kind: 'laser', id: 'lz1', x: 4300, y: 120, w: 18, h: 760, off: { on: 'lv1' } },
      { kind: 'laser', id: 'lz2', x: 4350, y: 120, w: 18, h: 760, off: { on: 'lv1' } },
    )
    .hint('h1', 0, 650, 'Les lasers brûlent et déclenchent l\'alerte. Attendez qu\'ils s\'éteignent pour passer.')
    .hint('h2', 1650, 650, 'Ce rideau laser se coupe tant que la dalle est enfoncée : une caisse, ou un coéquipier qui attend.')
    .hint('h3', 2700, 1000, 'Le drone éclaire le sol sous lui : cachez-vous derrière un bureau (S / ↓) quand il passe.')
    .hint('h4', 3650, 550, "Mur trop haut ! L'un se place dessous, l'autre monte sur sa tête, puis F : courte échelle. Le levier en haut coupe la grille.")
    .soloHint('h4', "En solo, l'échelle est déjà là : grimpez (Z / W / ↑) et actionnez le levier (E) pour couper la grille.")
    .decor(
      { key: 'ep02:terrain:desk', x: 3030, y: FLOOR, w: 170 },
      { key: 'ep02:terrain:desk', x: 3430, y: FLOOR, w: 170 },
    )
    .exit(4600, FLOOR);
  return b.build();
}

/* ------------------------------ Zone 4 : L'imprimerie ------------------------------ */
function printing(): ZoneDef {
  const b = new ZoneBuilder({
    id: 'ep02-z4', episode: 2, index: 3, name: "L'imprimerie", subtitle: 'Zone 4 · Le butin',
    width: 5600, background: 'ep02:backgrounds:02-04-imprimerie', cold: false, ambience: 'dust',
    objective: 'Rapportez assez de butin au chariot de sortie (1 sac de plus par joueur). Le butin ralentit !',
  });
  b.spawnAt(140)
    .ground(0, 5600, FLOOR, 'concrete')
    .plat(1300, 700, 300, 'catwalk')
    .block(2500, 790, 260, 90, 'pallet')
    .plat(3600, 690, 300, 'catwalk')
    .block(5000, 0, 100, 680, 'metal')
    .add(
      { kind: 'loot', id: 'l1', x: 900, y: FLOOR, type: 'bag' },
      { kind: 'loot', id: 'l2', x: 1450, y: 700, type: 'bag' },
      { kind: 'checkpoint', id: 'cp1', x: 1150, y: FLOOR },
      { kind: 'vent', id: 'v1', x: 1660, y: FLOOR, to: 'v2' },
      { kind: 'enemy', id: 'g1', type: 'guard', x: 2100, y: FLOOR, minX: 1800, maxX: 2420 },
      { kind: 'loot', id: 'l3', x: 2000, y: FLOOR, type: 'cash' },
      { kind: 'vent', id: 'v2', x: 2860, y: FLOOR, to: 'v1' },
      { kind: 'loot', id: 'l4', x: 2630, y: 790, type: 'bag' },
      { kind: 'laser', id: 'la1', x: 2980, y: 560, w: 14, h: 320, period: 170, activeTicks: 90 },
      { kind: 'checkpoint', id: 'cp2', x: 3150, y: FLOOR },
      { kind: 'loot', id: 'l5', x: 3350, y: FLOOR, type: 'gold' },
      { kind: 'loot', id: 'l6', x: 3750, y: 690, type: 'bag' },
      // étagère haute (passerelle à 190 px) : la caisse sert de marche pour le sac du haut
      { kind: 'crate', id: 'cr1', x: 3960, y: FLOOR },
      { kind: 'loot', id: 'l7', x: 4300, y: FLOOR, type: 'cash' },
      { kind: 'deposit', id: 'dep1', x: 4650, y: FLOOR, w: 240, need: [2, 3, 4, 5] },
      { kind: 'gate', id: 'gx', x: 5000, y: 680, w: 100, h: 200, open: { on: 'dep1' }, skin: 'portcullis' },
    )
    .hint('h1', 0, 800, 'E : ramasser le butin. Sac et lingot ralentissent et alourdissent les sauts.')
    .hint('h2', 1550, 300, 'Impossible de se glisser dans un conduit chargé… mais sans butin, il contourne le garde.')
    .hint('h4', 3300, 600, 'Un sac sur l\'étagère : posez la caisse contre elle (E) pour vous en servir de marche.')
    .hint('h3', 4500, 450, 'Déposez le butin sur le chariot : la grille s\'ouvre quand le compte est bon.')
    .decor(
      { key: 'ep02:terrain:cash-pallet', x: 600, y: FLOOR, w: 180 },
      { key: 'ep02:terrain:cash-pallet', x: 4055, y: FLOOR, w: 170 },
    )
    .exit(5300, FLOOR);
  return b.build();
}

/* ------------------------------ Zone 5 : Le coffre ------------------------------ */
function vault(): ZoneDef {
  const b = new ZoneBuilder({
    id: 'ep02-z5', episode: 2, index: 4, name: 'Le coffre', subtitle: 'Zone 5 · Le casse',
    width: 5200, background: 'ep02:backgrounds:02-05-coffre', cold: false, ambience: 'none',
    alertDecay: 0,
    objective: "L'alerte ne redescend plus. Ouvrez le coffre (deux terminaux), bloquez la porte au levier, coupez les lasers et sortez l'or.",
  });
  b.spawnAt(140)
    .ground(0, 5200, FLOOR, 'marble')
    .plat(2550, 750, 300, 'catwalk')
    .block(3000, 0, 120, 640, 'metal')
    .block(4700, 0, 100, 680, 'metal')
    .add(
      { kind: 'checkpoint', id: 'cp1', x: 500, y: FLOOR },
      { kind: 'enemy', id: 'g1', type: 'guard', x: 1500, y: FLOOR, minX: 950, maxX: 1650 },
      { kind: 'hide', id: 'hd1', x: 1000, y: FLOOR, w: 150 },
      // drapeau juste avant les terminaux : une alarme ne renvoie plus au tout début du coffre
      // (hors de portée de la lampe du garde)
      { kind: 'checkpoint', id: 'cp1b', x: 1940, y: FLOOR },
      // la porte du coffre ne s'ouvre que si les deux terminaux sont ouverts en même temps (15 s chacun)
      { kind: 'terminal', id: 't1', x: 2150, y: FLOOR, length: 5, hold: 900 },
      { kind: 'terminal', id: 't2', x: 2700, y: 750, length: 5, hold: 900 },
      { kind: 'gate', id: 'vd', x: 3000, y: 640, w: 120, h: 240, open: { all: [{ on: 't1' }, { on: 't2' }] }, skin: 'door' },
      // une fois ouverte, la porte reste ouverte (verrou mécanique)
      { kind: 'lever', id: 'lk', x: 3200, y: FLOOR },
      { kind: 'checkpoint', id: 'cp2', x: 3300, y: FLOOR },
      // lasers du coffre : panneaux synchronisés (dedans et dehors)
      { kind: 'panel', id: 'pa', x: 3400, y: FLOOR, group: 'pg1', window: 120 },
      { kind: 'panel', id: 'pb', x: 2450, y: FLOOR, group: 'pg1', window: 120 },
      { kind: 'panel', id: 'pc', x: 2300, y: FLOOR, group: 'pg1', window: 120, minPlayers: 3 },
      { kind: 'panel', id: 'pd', x: 1850, y: FLOOR, group: 'pg1', window: 120, minPlayers: 4 },
      { kind: 'laser', id: 'lv1', x: 3560, y: 200, w: 16, h: 680, off: { on: 'pg1' } },
      { kind: 'laser', id: 'lv2', x: 3620, y: 200, w: 16, h: 680, off: { on: 'pg1' } },
      { kind: 'loot', id: 'o1', x: 3800, y: FLOOR, type: 'gold' },
      { kind: 'loot', id: 'o2', x: 3900, y: FLOOR, type: 'gold' },
      { kind: 'loot', id: 'o3', x: 4000, y: FLOOR, type: 'gold' },
      { kind: 'loot', id: 'o4', x: 4100, y: FLOOR, type: 'gold' },
      { kind: 'loot', id: 'o5', x: 4200, y: FLOOR, type: 'gold' },
      { kind: 'deposit', id: 'lift', x: 4400, y: FLOOR, w: 220, need: [1, 2, 3, 4] },
      { kind: 'gate', id: 'gx', x: 4700, y: 680, w: 100, h: 200, open: { on: 'lift' }, skin: 'portcullis' },
      { kind: 'enemy', id: 'g2', type: 'guard', x: 4250, y: FLOOR, minX: 3750, maxX: 4380 },
    )
    .hint('h1', 0, 800, "Ici l'alerte ne redescend jamais : chaque erreur compte.")
    .soloHint('h1', "Ici l'alerte redescend très lentement : évitez la lampe du garde.")
    .hint('h2', 1950, 900, 'Les deux terminaux restent ouverts 15 s : piratez-les ensemble pour ouvrir le coffre.', 0, 1080)
    .soloHint('h2', 'Piratez un terminal puis l\'autre : en solo, chacun reste ouvert 30 s. Ensuite, le verrou (E) bloque la porte.')
    .hint('h3', 3150, 400, 'Verrou : E pour bloquer la porte ouverte. Puis tous les panneaux en même temps pour couper les lasers.')
    .soloHint('h3', 'Levier (E) : la porte reste ouverte même quand les terminaux se referment. Puis activez le panneau dehors et celui d\'ici.')
    .hint('h4', 3700, 700, "Lingots très lourds ! Un par joueur jusqu'au monte-charge. Le garde ne vous laissera pas faire…")
    .decor(
      { key: 'ep02:terrain:desk', x: 1075, y: FLOOR, w: 180 },
      { key: 'ep02:terrain:gold-pile', x: 4000, y: FLOOR, w: 260, depth: 'back', alpha: 0.6 },
      { key: 'ep02:terrain:gold-pile', x: 3820, y: FLOOR, w: 160, alpha: 0.9 },
    )
    .exit(4950, FLOOR);
  const z = b.build();
  // la porte du coffre reste ouverte une fois le verrou mis
  const door = z.entities.find((e) => e.id === 'vd');
  if (door?.kind === 'gate') door.open = { any: [{ on: 'lk' }, { all: [{ on: 't1' }, { on: 't2' }] }] };
  return z;
}

/* ------------------------------ Zone 6 : La fuite ------------------------------ */
function tunnel(): ZoneDef {
  const b = new ZoneBuilder({
    id: 'ep02-z6', episode: 2, index: 5, name: 'La fuite', subtitle: 'Zone 6 · Le tunnel',
    width: 6400, background: 'ep02:backgrounds:02-06-tunnel', cold: false, dark: true, ambience: 'dust',
    alarm: true, chaseSkin: 'police',
    respawnMode: 'teammate',
    chase: { triggerX: 500, startX: -250, speed: 205, maxX: 6600 },
    objective: "L'alarme sonne ! Fuyez par le tunnel jusqu'au portail avant que la police ne vous rattrape.",
  });
  b.spawnAt(140)
    .ground(0, 1500, FLOOR, 'dirt')
    .pit(1500, 200)
    .plat(1560, 780, 90, 'catwalk')
    .ground(1700, 1400, FLOOR, 'dirt')
    .block(2450, 760, 160, 120, 'pallet')
    .ground(3100, 3300, FLOOR, 'dirt')
    .block(4300, 0, 100, 680, 'metal')
    .plat(3950, 750, 150, 'catwalk')
    .add(
      { kind: 'enemy', id: 'pol', type: 'police', x: 0, y: FLOOR, minX: 0, maxX: 0 },
      { kind: 'enemy', id: 'dg1', type: 'dog', x: 2100, y: FLOOR, minX: 1900, maxX: 2400 },
      { kind: 'laser', id: 'la1', x: 3300, y: 560, w: 14, h: 320, period: 140, activeTicks: 60 },
      { kind: 'laser', id: 'la2', x: 3500, y: 560, w: 14, h: 320, period: 140, activeTicks: 60, offset: 70 },
      { kind: 'lever', id: 'lv1', x: 4150, y: FLOOR },
      { kind: 'gate', id: 'gt', x: 4300, y: 680, w: 100, h: 200, open: { on: 'lv1' }, skin: 'portcullis' },
      { kind: 'enemy', id: 'dg2', type: 'dog', x: 5200, y: FLOOR, minX: 4900, maxX: 5500 },
    )
    .hint('h1', 0, 1500, 'ALARME ! La police arrive : courez ! Sautez par-dessus les chiens.')
    .hint('h2', 3700, 600, 'Le levier (E) lève la grille : vite !', 0, 1080)
    .decor(
      { key: 'ep02:props:crate', x: 900, y: FLOOR, w: 110 },
      { key: 'ep02:terrain:cash-pallet', x: 2800, y: FLOOR, w: 150 },
    )
    .exit(6050, FLOOR, 'portal', 240, 260);
  return b.build();
}

export const EP02_ZONES: ZoneDef[] = [arrival(), hall(), lasers(), printing(), vault(), tunnel()];

/** Variante : lisibilité des interrupteurs virtuels utilisés par l'épisode (documentation). */
export const EP02_SWITCHES = { solo: SOLO_SWITCH, duo: playersSwitch(2), trio: playersSwitch(3), quatuor: playersSwitch(4) };
