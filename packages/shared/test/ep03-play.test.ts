import { describe, expect, it } from 'vitest';
import { BTN as B, CHAIN_CUT, PLAYER_MAX_HP, entitiesOf, getEpisode, type HookSystem, type World } from '../src/index';
import { makeWorld } from './helpers';
import { Pilot, at, cx, feet } from './pilot';

const EP3 = () => getEpisode(3)!;

function regroup(pl: Pilot, label: string, x: number, opts: Parameters<Pilot['walk']>[1] & { gap?: number } = {}, max = 2400) {
  const gap = opts.gap ?? -40;
  const target = (id: string) => x + pl.ids.indexOf(id) * gap;
  const hang = () => (pl.w.system('chain') as unknown as { hanging: Set<string> } | undefined)?.hanging;
  // pendu au bout de la chaîne : Haut pour remonter le long de la chaîne
  const ctrls = Object.fromEntries(pl.ids.map((id) => { const c = pl.walk(target(id), opts); return [id, (p: Parameters<typeof c>[0], t: number) => (hang()?.has(id) ? B.up : c(p, t))]; }));
  pl.until(label, ctrls, () => pl.ids.every((id) => at(pl.p(id), target(id), 16) && pl.p(id).onGround), max);
}
function finishZone(pl: Pilot, exitX: number) {
  const z = pl.w.zoneIndex;
  const ctrls = Object.fromEntries(pl.ids.map((id, i) => [id, pl.walk(exitX + 30 + i * 25)]));
  pl.until('sortie', ctrls, () => pl.w.zoneIndex > z || pl.w.completed, 3000);
  if (!pl.w.completed) pl.wait(90);
}

function goTo(pl: Pilot, id: string, x: number, max = 900) {
  pl.until(`${id} vers ${x}`, { [id]: pl.walk(x, { tol: 3, noJump: true }) }, () => at(pl.p(id), x, 5) && pl.p(id).onGround, max);
}
const ent = <K extends string>(w: World, kind: K, id: string) => entitiesOf(w.zone, kind as never).find((e: { id: string }) => e.id === id) as never as { x: number; y: number; [k: string]: unknown };

const ball = (w: World) => w.crates.find((c) => c.id === 'ball');

/** Solo : prendre le boulet (E) pour pouvoir sauter. */
function pickBall(pl: Pilot) {
  const b = ball(pl.w)!;
  pl.until('vers le boulet', { p0: pl.walk(b.x + 32 + (cx(pl.p('p0')) > b.x + 32 ? 50 : -50), { noJump: true, tol: 4 }) }, () => Math.abs(cx(pl.p('p0')) - (b.x + 32)) < 60 && pl.p('p0').onGround, 600);
  pl.tap('p0', B.interact);
  expect(pl.p('p0').carrying).toBe('crate:ball');
}
function dropBall(pl: Pilot) { pl.tap('p0', B.interact); expect(pl.p('p0').carrying).toBeNull(); }


/**
 * Barreaux : enchaînés, p0 se colle à l'anneau (F), p1 recule jusqu'à tendre la chaîne (F), les autres reculent aussi.
 * Solo : le boulet est posé contre l'anneau, le joueur recule chaîne tendue, F maintenu.
 */
function tearBars(pl: Pilot, barId: string) {
  const w = pl.w;
  const bx = ent(w, 'bars', barId).x;
  if (w.solo) {
    if (pl.p('p0').carrying !== 'crate:ball') pickBall(pl);
    goTo(pl, 'p0', bx - 118);
    pl.tap('p0', B.right); dropBall(pl);
    expect(Math.abs(ball(w)!.x + 32 - bx)).toBeLessThan(75);
    pl.until(`tirer ${barId}`, { p0: pl.walk(bx - 400, { noJump: true, extra: B.help }) }, () => w.switches.has(barId), 600);
    pickBall(pl);
  } else {
    regroup(pl, `devant ${barId}`, bx - 36, { noJump: true, gap: -40 });
    const ctrls: Record<string, ReturnType<Pilot['walk']>> = { p0: () => B.help, p1: pl.walk(bx - 400, { noJump: true, extra: B.help }) };
    pl.until(`arracher ${barId}`, ctrls, () => w.switches.has(barId), 600);
  }
  pl.wait(5);
}

/** Traverser un vide avec un crochet : élan, saut au bord, E en l'air, balancement vers l'avant, Saut pour lâcher. */
function swing(pl: Pilot, id: string, edgeX: number, hookId: string, landX: number, landFeet: number) {
  const w = pl.w, hs = w.system<HookSystem>('hooks')!;
  goTo(pl, id, edgeX - 130);
  let phase: 'run' | 'air' | 'hang' | 'fly' = 'run', hold = 0, t0 = 0;
  pl.until(`${id} crochet ${hookId}`, {
    [id]: (p, t) => {
      let bits = B.right;
      if (phase === 'run' && cx(p) >= edgeX - 10 && p.onGround) { phase = 'air'; hold = 16; }
      if (hold > 0) { hold--; bits |= B.jump; }
      if (phase === 'air') { if (hs.hung.get(id)?.id === hookId) { phase = 'hang'; t0 = t; hold = 0; bits &= ~B.jump; } else if (!p.onGround && t % 2) bits |= B.interact; }
      if (phase === 'hang') { if (t - t0 === 40) bits |= B.jump; if (t - t0 > 40 && !hs.hung.has(id)) phase = 'fly'; }
      if (phase === 'fly' && !p.onGround) bits = B.right;
      return bits;
    },
  }, () => phase === 'fly' && pl.p(id).onGround, 900);
  expect(pl.p(id).status, `${id} vivant après ${hookId}`).toBe('alive');
  expect(feet(pl.p(id)), `${id} posé après ${hookId}`).toBeLessThanOrEqual(landFeet + 1);
  goTo(pl, id, landX);
}

/** Creuser (E maintenu) le bloc de terre devant soi. */
function dig(pl: Pilot, id: string, dirtId: string) {
  const d = ent(pl.w, 'dirt', dirtId);
  goTo(pl, id, d.x - 19);
  pl.tap(id, B.right);
  pl.until(`creuser ${dirtId}`, { [id]: () => B.interact }, () => pl.w.switches.has(dirtId), 200);
  pl.wait(2);
}

function transfer(pl: Pilot) {
  const solo = pl.w.solo;
  if (solo) pickBall(pl);
  regroup(pl, 'premier fossé franchi', 1500);
  expect(pl.w.stats.deaths).toBe(0);
  // mur de 300 px : échelle, puis la chaîne hisse ceux d'en bas (ou le boulet)
  regroup(pl, 'au pied de l\'échelle', 2120, { noJump: true });
  if (solo) { pl.tap('p0', B.left); dropBall(pl); } // posé derrière soi, pas devant l'échelle
  for (const id of pl.ids) {
    pl.until(`${id} grimpe`, { [id]: pl.climb(2160, 580) }, () => feet(pl.p(id)) <= 581, 900);
    pl.until(`${id} en haut`, { [id]: pl.walk(2300) }, () => pl.p(id).onGround && feet(pl.p(id)) <= 581, 600);
  }
  regroup(pl, 'sur le mur', 2560, { noJump: true });
  if (solo) expect(ball(pl.w)!.y + 64).toBeLessThanOrEqual(581);
  // fossé coupé par un pilier
  if (solo) pickBall(pl); // pour descendre du mur : sinon le boulet resté en haut retient le joueur pendu
  regroup(pl, 'au bord du fossé', 2975, { gap: -55, noJump: true });
  regroup(pl, 'après le pilier', solo ? 3420 : 3760, { gap: -60 });
  expect(pl.w.stats.deaths, 'morts au pilier').toBe(0);
  tearBars(pl, 'br1');
  finishZone(pl, 4100);
}

function well(pl: Pilot) {
  const w = pl.w, solo = w.solo;
  const cr = w.crates.find((c) => c.id === 'cr1')!;
  // solo : le boulet d'abord derrière la caisse, sinon on le pousserait dans le puits du contrepoids
  if (solo) { pickBall(pl); pl.until('par-dessus la caisse', { p0: pl.walk(1000, { tol: 4 }) }, () => at(pl.p('p0'), 1000, 5) && pl.p('p0').onGround, 900); dropBall(pl); }
  // la caisse sur le plateau : le pont du puits remonte
  const side = cx(pl.p('p0')) > cr.x + 32 ? 1 : -1, cxTarget = cr.x + 32 + side * 54;
  pl.until('vers la caisse', { p0: pl.walk(cxTarget, { noJump: true, tol: 4 }) }, () => at(pl.p('p0'), cxTarget, 5) && pl.p('p0').onGround, 600);
  pl.tap('p0', side > 0 ? B.left : B.right); pl.tap('p0', B.interact);
  expect(pl.p('p0').carrying).toBe('crate:cr1');
  goTo(pl, 'p0', 170);
  pl.tap('p0', B.interact | B.left);
  expect(pl.p('p0').carrying).toBeNull();
  pl.until('pont levé', {}, () => (w.system('lift') as unknown as { ya: Record<string, number> }).ya.lf1 >= 880 + 169, 300);
  if (solo) { goTo(pl, 'p0', 420); pickBall(pl); }
  regroup(pl, 'après le puits', 1800, { gap: -60 }, 2400);
  expect(w.stats.deaths, 'morts au puits').toBe(0);
  tearBars(pl, 'br1');
  regroup(pl, 'checkpoint 2', 3000, { gap: -50 });
  tearBars(pl, 'br2');
  finishZone(pl, 4100);
}

function chapel(pl: Pilot) {
  const w = pl.w;
  tearBars(pl, 'br1');
  regroup(pl, 'vers la pince', 1450, { noJump: true, gap: -40 });
  pl.tap('p0', B.interact);
  expect(w.switches.has(CHAIN_CUT)).toBe(true);
  expect(ball(w)).toBeUndefined();
  pl.until('porte ouverte', {}, () => (w.gates.g1 ?? 0) >= 100, 200);
  regroup(pl, 'au bord de la nef', 1820, { noJump: true, gap: -40 });
  for (const id of pl.ids) {
    swing(pl, id, 1900, 'k1', 2275, 800);
    swing(pl, id, 2350, 'k2', 2720, 800);
    swing(pl, id, 2800, 'k3', 3300 - pl.ids.indexOf(id) * 40, 880);
  }
  expect(w.stats.deaths, 'morts dans la nef').toBe(0);
  finishZone(pl, 4800);
}

function tunnel(pl: Pilot) {
  const w = pl.w;
  dig(pl, 'p0', 'd1');
  for (const [beam, crack, dirtId, cp] of [['beam1', 'k1', 'd2', 1800], ['beam2', 'k2', 'd3', 3000]] as const) {
    const b = w.crates.find((c) => c.id === beam)!;
    pl.until(`vers ${beam}`, { p0: pl.walk(b.x - 20, { tol: 4 }) }, () => at(pl.p('p0'), b.x - 20, 5) && pl.p('p0').onGround, 900);
    pl.tap('p0', B.right); pl.tap('p0', B.interact);
    expect(pl.p('p0').carrying).toBe('crate:' + beam);
    const k = ent(w, 'crack', crack);
    goTo(pl, 'p0', k.x + (k.w as number) / 2 - 50);
    pl.tap('p0', B.interact | B.right);
    expect(pl.p('p0').carrying).toBeNull();
    regroup(pl, `après ${crack}`, cp, { gap: -40 });
    expect(w.stats.deaths, `éboulement ${crack}`).toBe(0);
    for (const id of pl.ids) expect(pl.p(id).hp, `${id} blessé sous ${crack}`).toBe(PLAYER_MAX_HP);
    dig(pl, 'p0', dirtId);
  }
  dig(pl, 'p0', 'd4');
  finishZone(pl, 4200);
}

function lockerRoom(pl: Pilot) {
  const w = pl.w;
  goTo(pl, 'p0', 520);
  pl.tap('p0', B.interact);
  expect((w.system('disguise') as unknown as { worn: Map<string, string> }).worn.get('p0')).toBe('u1');
  // les autres attendent au pied de l'échelle, hors de vue
  for (const id of pl.ids.slice(1)) goTo(pl, id, 760 - pl.ids.indexOf(id) * 40);
  goTo(pl, 'p0', 2500, 1800);
  pl.tap('p0', B.interact);
  expect(w.switches.has('rd1')).toBe(true);
  for (const id of pl.ids.slice(1)) {
    pl.until(`${id} monte`, { [id]: pl.climb(880, 560) }, () => feet(pl.p(id)) <= 561, 900);
    pl.until(`${id} passerelle`, { [id]: pl.walk(2640, { noJump: true }) }, () => at(pl.p(id), 2640, 8), 1200);
    pl.until(`${id} descend`, { [id]: pl.walk(2900 - pl.ids.indexOf(id) * 40) }, () => pl.p(id).onGround && feet(pl.p(id)) >= 879 && cx(pl.p(id)) > 2750, 600);
  }
  expect(w.stats.wipes, 'repéré par le gardien').toBe(0);
  regroup(pl, 'vers le fragment', 3200, { noJump: true, gap: -40 });
  pl.tap('p0', B.interact);
  expect(w.switches.has('frag')).toBe(true);
  finishZone(pl, 4100);
}

function sewers(pl: Pilot) {
  const w = pl.w;
  regroup(pl, 'avant le premier trou', 1250, { gap: -40 });
  for (const id of pl.ids) swing(pl, id, 1300, 'k1', 1800 - pl.ids.indexOf(id) * 40, 720);
  regroup(pl, 'avant le deuxième trou', 2450, { gap: -40 });
  for (const id of pl.ids) swing(pl, id, 2500, 'k2', 3000 - pl.ids.indexOf(id) * 40, 560);
  expect(w.stats.deaths, 'noyés ou tombés').toBe(0);
  finishZone(pl, 4200);
}

const ZONES = [transfer, well, chapel, tunnel, lockerRoom, sewers];
describe("parcours complet de l'épisode 3 — The Escape (entrées réelles)", () => {
  for (const n of [1, 2, 3, 4]) {
    it(`${n === 1 ? 'solo' : `${n} joueurs`} : six zones, enchaînés puis libres, jusqu'à la victoire`, () => {
      const { w } = makeWorld(n, 0, EP3(), { solo: n === 1 });
      const pl = new Pilot(w);
      for (let z = 0; z < ZONES.length; z++) {
        expect(w.zoneIndex).toBe(z);
        const wipes = w.stats.wipes;
        ZONES[z]!(pl);
        expect(w.stats.wipes - wipes, `alarmes en zone ${z + 1}`).toBe(0);
      }
      expect(w.completed).toBe(true);
    });
  }
});
