import { describe, expect, it } from 'vitest';
import { BTN as B, type World } from '../src/index';
import { makeWorld } from './helpers';
import { Pilot, at, cx, feet, type Ctrl } from './pilot';

/*
 * Parcours complets de l'épisode 1 joués avec de vraies entrées (aucune téléportation, aucune
 * modification de l'état). p0 et p1 résolvent les énigmes ; les joueurs 3 et 4 suivent l'équipe.
 * Prouve qu'un groupe de 2, 3 ou 4 joueurs peut finir chaque zone, puis l'épisode, sans blocage.
 */

type WalkOpts = Parameters<Pilot['walk']>[1];
const others = (pl: Pilot, ...ex: string[]) => pl.ids.filter((i) => !ex.includes(i));

/** Tout le monde rejoint sa position (leader en `x`, les autres derrière, espacés de `gap`). */
function regroup(pl: Pilot, label: string, x: number, opts: WalkOpts & { gap?: number; slots?: Record<string, number> } = {}, max = 2400) {
  const gap = opts.gap ?? -40;
  const target = (id: string) => opts.slots?.[id] ?? x + pl.ids.indexOf(id) * gap;
  const ctrls = Object.fromEntries(pl.ids.map((id) => [id, pl.walk(target(id), opts)]));
  pl.until(label, ctrls, () => pl.ids.every((id) => at(pl.p(id), target(id), 14) && pl.p(id).onGround), max);
}

/** Un joueur va en `x` puis appuie sur E (ou une autre touche). */
function goAndPress(pl: Pilot, id: string, x: number, key: number = B.interact, opts: WalkOpts = {}) {
  pl.until(`${id} vers ${x}`, { [id]: pl.walk(x, { tol: 3, ...opts }) }, () => at(pl.p(id), x, 5) && pl.p(id).onGround);
  pl.tap(id, key);
}

/** Tous à la sortie : attendre le changement de zone (ou la victoire). */
function finishZone(pl: Pilot, exitX: number, opts: WalkOpts = {}) {
  const z = pl.w.zoneIndex;
  const ctrls = Object.fromEntries(pl.ids.map((id, i) => [id, pl.walk(exitX + 30 + i * 25, opts)]));
  pl.until('sortie', ctrls, () => pl.w.zoneIndex > z || pl.w.completed, 3000);
  if (!pl.w.completed) pl.wait(90); // transition
}

/** Courte échelle : `porter` en place en `x`, `rider` monte puis est propulsé ; le rider va ensuite en `dest`. */
function boost(pl: Pilot, porter: string, rider: string, x: number, destX: number, destFeet: number) {
  pl.until('porteur en place', { [porter]: pl.walk(x, { noJump: true, tol: 2 }) }, () => at(pl.p(porter), x, 3) && pl.p(porter).onGround);
  pl.until('monter sur la tête', { [rider]: pl.mount(porter) }, () => pl.p(rider).groundRef === 'p:' + porter, 600);
  pl.tap(porter, B.help);
  pl.until('après la courte échelle', { [rider]: pl.walk(destX) }, () => feet(pl.p(rider)) <= destFeet + 1 && at(pl.p(rider), destX, 10) && pl.p(rider).onGround, 600);
}

function climbAll(pl: Pilot, ids: string[], ladderX: number, top: number, then: number) {
  for (const id of ids) {
    pl.until(`${id} grimpe`, { [id]: pl.climb(ladderX, top) }, () => feet(pl.p(id)) <= top + 1, 900);
    pl.until(`${id} en haut`, { [id]: pl.walk(then) }, () => at(pl.p(id), then, 14) && pl.p(id).onGround, 600);
  }
}

/* ------------------------------------------------------------------ zones */
function forest(pl: Pilot) {
  regroup(pl, 'vers la caisse', 2880);
  goAndPress(pl, 'p0', 2930);
  expect(pl.p('p0').carrying).toBe('crate:cr1');
  goAndPress(pl, 'p0', 3150, B.interact | B.right); // la caisse posée contre le bloc de 190 px sert de marche
  expect(pl.p('p0').carrying).toBeNull();
  regroup(pl, 'franchir le bloc', 3700);
  regroup(pl, 'attendre au pied du mur', 3780, { noJump: true });
  boost(pl, 'p0', 'p1', 3872, 4110, 580);
  pl.tap('p1', B.interact);
  expect(pl.w.switches.has('lv1')).toBe(true);
  climbAll(pl, others(pl, 'p1'), 3858, 580, 4000);
  finishZone(pl, 5180);
}

function village(pl: Pilot) {
  const stairs = { jumpAt: [3440] };
  goAndPress(pl, 'p0', 430);
  expect(pl.p('p0').carrying).toBe('torch:t1');
  const lit = (id: string, x: number) => {
    regroup(pl, `vers ${id}`, x, stairs);
    pl.tap('p0', B.interact);
    expect(pl.w.switches.has(id), id).toBe(true);
  };
  lit('br1', 1690);
  lit('br2', 3120);
  lit('br3', 4530);
  pl.until('herse levée', {}, () => pl.w.gates.g1 >= 100, 120);
  finishZone(pl, 5500);
}

function fortress(pl: Pilot) {
  regroup(pl, 'au pied du rempart', 520, { noJump: true });
  boost(pl, 'p0', 'p1', 628, 860, 580);
  pl.tap('p1', B.interact);
  expect(pl.w.switches.has('lvb')).toBe(true);
  climbAll(pl, others(pl, 'p1'), 606, 580, 700);
  pl.until('pont-levis baissé', {}, () => pl.w.gates.db1 >= 100, 120);
  regroup(pl, 'après le pont', 1960, { slots: { p0: 1960, p1: 2500, p2: 2550, p3: 2600 } });
  goAndPress(pl, 'p0', 2030);
  expect(pl.p('p0').carrying).toBe('crate:cr1');
  goAndPress(pl, 'p0', 2270, B.interact | B.right); // caisse sur la plaque A
  pl.until('p1 sur la plaque B', { p1: pl.walk(2845, { tol: 3 }) }, () => pl.w.switches.has('pa') && pl.w.switches.has('pb'));
  pl.until('herse ouverte', {}, () => pl.w.gates.g1 >= 100, 120);
  goAndPress(pl, 'p0', 3420); // levier qui garde la herse ouverte
  expect(pl.w.switches.has('lv1')).toBe(true);
  regroup(pl, 'checkpoint 2', 3700, { slots: { p0: 3700, p1: 3660, p2: 3620, p3: 3580 } });
  climbAll(pl, ['p1'], 3946, 600, 4300);
  goAndPress(pl, 'p1', 4750);
  goAndPress(pl, 'p0', 4450);
  expect(pl.w.switches.has('lvn') && pl.w.switches.has('lvs')).toBe(true);
  pl.until('grande herse', {}, () => pl.w.gates.g2 >= 100, 120);
  finishZone(pl, 6100);
}

function dungeon(pl: Pilot) {
  regroup(pl, 'vers la caisse', 2270, { slots: { p0: 2270, p1: 2450, p2: 2500, p3: 2550 } });
  pl.tap('p0', B.interact);
  expect(pl.p('p0').carrying).toBe('crate:cr1');
  goAndPress(pl, 'p0', 2640, B.interact | B.right); // caisse sur la plaque
  pl.until('grille ouverte', {}, () => pl.w.gates.g1 >= 100, 120);
  regroup(pl, 'checkpoint', 3300);
  climbAll(pl, pl.ids, 3496, 560, 3600);
  regroup(pl, 'chemin du haut', 4360, { gap: -50 });
  finishZone(pl, 6150);
}

function lake(pl: Pilot) {
  goAndPress(pl, 'p0', 520);
  expect(pl.p('p0').carrying).toBe('torch:t1');
  // îlots : 1640-1900, 2860-3160, 4120-4420, puis la rive à 5700. Un joueur à la fois sur la glace.
  const islands: [number, string][] = [[1760, 'br1'], [3020, 'br2'], [4280, 'br3']];
  for (const [x, br] of islands) {
    for (const [k, id] of pl.ids.entries()) {
      const tx = x + 60 - k * 30;
      pl.until(`${id} traverse vers ${x}`, { [id]: pl.walk(tx) }, () => at(pl.p(id), tx, 14) && pl.p(id).onGround, 900);
      if (id === 'p0') {
        if (!pl.w.switches.has(br)) pl.tap('p0', B.interact);
        // un loup garde l'îlot : le premier arrivé lui saute dessus avant que les autres traversent
        const wolf = pl.w.enemies.find((e) => e.alive && e.type === 'ice-wolf' && Math.abs(e.x + e.w / 2 - x) < 200);
        if (wolf) pl.until(`p0 chasse ${wolf.id}`, { p0: pl.stomp(wolf.id) }, () => !wolf.alive, 900);
      }
    }
  }
  // le premier arrivé s'occupe du loup de la rive (saut sur la tête), puis les autres traversent
  pl.until('p0 sur la rive', { p0: pl.walk(5740) }, () => at(pl.p('p0'), 5740, 14) && pl.p('p0').onGround, 900);
  pl.until('p0 chasse le loup', { p0: pl.stomp('w2') }, () => !pl.w.enemies.find((e) => e.id === 'w2')!.alive, 900);
  for (const id of pl.ids) pl.until(`${id} vers la rive`, { [id]: pl.walk(5800) }, () => at(pl.p(id), 5800, 14) && pl.p(id).onGround, 900);
  // le fragment de télécommande ouvre la herse de sortie (même torche en main)
  expect(pl.w.gates.gf).toBe(0);
  goAndPress(pl, 'p0', 5980);
  expect(pl.w.switches.has('frag')).toBe(true);
  pl.until('herse levée', {}, () => pl.w.gates.gf >= 100, 120);
  finishZone(pl, 6250);
}

function wall(pl: Pilot) {
  const opts = { jumpAt: [4730, 4915, 5140, 5365] };
  // course : chacun file vers le portail ; un joueur rattrapé réapparaît près d'un coéquipier
  const climbThenRun = (id: string): Ctrl => {
    const toLadder = pl.walk(2276, { noJump: false, tol: 4 });
    const run = pl.walk(6700 + pl.ids.indexOf(id) * 25, opts);
    return (p, t) => {
      if (cx(p) < 2240) return toLadder(p, t);
      if (cx(p) < 2330 && feet(p) > 561) return Math.abs(cx(p) - 2276) > 6 && !p.climbing ? toLadder(p, t) : B.up;
      return run(p, t);
    };
  };
  pl.until('fuite jusqu\'au portail', Object.fromEntries(pl.ids.map((id) => [id, climbThenRun(id)])), () => pl.w.completed, 4000);
}

/* ------------------------------------------------------- variantes solo */
function forestSolo(pl: Pilot) {
  regroup(pl, 'vers la caisse', 2930);
  pl.tap('p0', B.interact);
  expect(pl.p('p0').carrying).toBe('crate:cr1');
  goAndPress(pl, 'p0', 3150, B.interact | B.right);
  regroup(pl, 'franchir le bloc', 3700);
  // en solo, l'échelle de corde est déjà déroulée : pas de courte échelle
  climbAll(pl, ['p0'], 3858, 580, 4000);
  finishZone(pl, 5180);
}

function fortressSolo(pl: Pilot) {
  climbAll(pl, ['p0'], 606, 580, 860);
  pl.tap('p0', B.interact);
  expect(pl.w.switches.has('lvb')).toBe(true);
  pl.until('pont-levis baissé', {}, () => pl.w.gates.db1 >= 100, 120);
  regroup(pl, 'après le pont', 2030);
  pl.tap('p0', B.interact);
  expect(pl.p('p0').carrying).toBe('crate:cr1');
  goAndPress(pl, 'p0', 2270, B.interact | B.right); // en solo, une plaque suffit
  pl.until('herse ouverte', {}, () => pl.w.gates.g1 >= 100, 120);
  // sauter par-dessus la caisse (la pousser la ferait quitter la plaque) et passer la herse
  pl.until('passer la herse', { p0: pl.walk(3500) }, () => at(pl.p('p0'), 3500, 14) && pl.p('p0').onGround, 900);
  climbAll(pl, ['p0'], 3946, 600, 4300);
  goAndPress(pl, 'p0', 4750);
  pl.until('redescendre', { p0: pl.walk(5000) }, () => at(pl.p('p0'), 5000, 14) && pl.p('p0').onGround, 900);
  goAndPress(pl, 'p0', 4450);
  pl.until('grande herse', {}, () => pl.w.gates.g2 >= 100, 120);
  finishZone(pl, 6100);
}

const ZONES = [forest, village, fortress, dungeon, lake, wall];
const SOLO_ZONES = [forestSolo, village, fortressSolo, dungeon, lake, wall];

function play(n: number, from = 0, to = 5): World {
  const solo = n === 1;
  const { w } = makeWorld(n, from, undefined, { solo });
  const pl = new Pilot(w);
  for (let z = from; z <= to; z++) {
    expect(w.zoneIndex).toBe(z);
    (solo ? SOLO_ZONES : ZONES)[z]!(pl);
  }
  return w;
}

describe('parcours complet de l\'épisode 1 (entrées réelles)', () => {
  for (const n of [1, 2, 3, 4]) {
    it(`${n === 1 ? 'solo' : `${n} joueurs`} : les six zones jusqu'à la victoire`, () => {
      const w = play(n);
      expect(w.completed).toBe(true);
      expect(w.phase).toBe('victory');
    });
  }
});

export { play };
