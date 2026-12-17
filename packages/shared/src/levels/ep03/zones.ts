import { FLOOR, ZONE_H, ZoneBuilder } from '../builder';
import type { ZoneDef } from '../../types';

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
 * Repères : saut ≈ 148 px de haut, ≈ 225 px de long ; chaîne 170 px ; joueur 34 × 80 ; sol à y = 880.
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
    .pit(1100, 200, DEEP)
    .ground(1300, 900, FLOOR, 'concrete')
    // 2. mur trop haut : l'échelle pour l'un, la chaîne pour hisser l'autre
    .block(2200, 580, 420, 300, 'metal')
    .ground(2620, 380, FLOOR, 'concrete')
    // 3. fossé large en contrebas : on descend en rappel sur la corniche, puis on saute
    .pit(3000, 380, DEEP)
    .block(3110, 990, 120, 90, 'metal')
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
    .soloHint('h1', 'Un boulet est enchaîné à votre cheville : il se traîne, ou se porte (E).')
    .hint('h2', 900, 500, 'Si l\'un tombe, l\'autre le retient : pendu, Haut pour grimper la chaîne, Saut pour bondir.')
    .hint('h3', 1900, 500, 'Mur trop haut : l\'un monte à l\'échelle, puis recule pour hisser les autres.')
    .soloHint('h3', 'Montez à l\'échelle, puis reculez : le boulet suivra au bout de la chaîne.')
    .hint('h4', 2900, 500, 'Fossé trop large : descendez au bout de la chaîne (Bas) jusqu\'à la corniche, puis sautez.')
    .soloHint('h4', 'Posez le boulet au bord (E), descendez au bout de la chaîne (Bas) jusqu\'à la corniche, puis sautez.')
    .hint('h5', 3450, 400, 'La porte reste ouverte tant que la dalle est enfoncée : posez-y la caisse.')
    .exit(4000, FLOOR);
  return b.build();
}

export const EP03_ZONES: ZoneDef[] = [transfer()];
