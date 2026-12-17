import { describe, expect, it } from 'vitest';
import { BTN as B, CHAIN_CUT, entitiesOf, getEpisode, type DetectionSystem, type HackingSystem, type World } from '../src/index';
import { makeWorld } from './helpers';
import { Pilot, at, cx, feet } from './pilot';

const EP3 = () => getEpisode(3)!;

function regroup(pl: Pilot, label: string, x: number, opts: Parameters<Pilot['walk']>[1] & { gap?: number } = {}, max = 2400) {
  const gap = opts.gap ?? -40;
  const target = (id: string) => x + pl.ids.indexOf(id) * gap;
  const ctrls = Object.fromEntries(pl.ids.map((id) => [id, pl.walk(target(id), opts)]));
  pl.until(label, ctrls, () => pl.ids.every((id) => at(pl.p(id), target(id), 16) && pl.p(id).onGround), max);
}
function finishZone(pl: Pilot, exitX: number) {
  const z = pl.w.zoneIndex;
  const ctrls = Object.fromEntries(pl.ids.map((id, i) => [id, pl.walk(exitX + 30 + i * 25)]));
  pl.until('sortie', ctrls, () => pl.w.zoneIndex > z || pl.w.completed, 3000);
  if (!pl.w.completed) pl.wait(90);
}

const KEY: Record<string, number> = { U: B.up, D: B.down, L: B.left, R: B.right };
const enemy = (w: World, id: string) => w.enemies.find((e) => e.id === id)!;
const ecx = (w: World, id: string) => { const e = enemy(w, id); return e.x + e.w / 2; };
function waitFor(pl: Pilot, label: string, done: () => boolean, crouch: string[] = [], max = 2400) {
  pl.until(label, Object.fromEntries(crouch.map((id) => [id, () => B.down])), done, max);
}
function goTo(pl: Pilot, id: string, x: number) {
  pl.until(`${id} vers ${x}`, { [id]: pl.walk(x, { tol: 3, noJump: true }) }, () => at(pl.p(id), x, 5) && pl.p(id).onGround, 900);
}
function hack(pl: Pilot, id: string) {
  pl.tap(id, B.interact);
  const run = pl.w.system<HackingSystem>('hacking')!.runs.get(id);
  expect(run, `${id} devrait pirater`).toBeTruthy();
  for (const k of run!.seq) { pl.w.step({ [id]: KEY[k] }); pl.w.step({}); }
  expect(pl.w.switches.has(run!.term)).toBe(true);
}
function waitCamera(pl: Pilot, camId: string, ok: (angle: number, falling: boolean) => boolean) {
  const det = pl.w.system<DetectionSystem>('detection')!;
  let prev = det.angles.get(camId) ?? 0;
  pl.until(`caméra ${camId}`, {}, () => { const a = det.angles.get(camId) ?? 0; const f = a < prev; prev = a; return ok(a, f); }, 1200);
}
/** Cachés ensemble à `stageX`, on attend que le garde s'éloigne, puis p0 l'assomme ; les autres le suivent de près (chaîne). */
function ambush(pl: Pilot, guardId: string, stageX: number, gap = -40) {
  const w = pl.w;
  regroup(pl, `abri ${guardId}`, stageX, { noJump: true, gap });
  waitFor(pl, `${guardId} s'éloigne`, () => enemy(w, guardId).dir > 0 && ecx(w, guardId) > stageX + 220, pl.ids, 3000);
  const follow: Record<string, (p: ReturnType<Pilot['p']>, t: number) => number> = {};
  pl.ids.slice(1).forEach((id, i) => { const c = pl.walk(0, { noJump: true }); follow[id] = (p, t) => pl.walk(cx(pl.p('p0')) - 45 * (i + 1), { noJump: true, tol: 10 })(p, t); void c; });
  pl.until(`assommer ${guardId}`, { p0: pl.stomp(guardId), ...follow }, () => !enemy(w, guardId).alive, 1200);
}
function passClock(pl: Pilot, gateId: string, waitX: number, afterX: number) {
  const w = pl.w;
  const g = entitiesOf(w.zone, 'gate').find((x) => x.id === gateId)!;
  const clock = entitiesOf(w.zone, 'clock').find((c) => g.open && 'on' in g.open && c.id === g.open.on)!;
  regroup(pl, `avant ${gateId}`, waitX, { noJump: true, gap: -30 });
  waitFor(pl, `${gateId} s'ouvre`, () => (w.tick + (clock.offset ?? 0)) % clock.period === 2, [], clock.period + 10);
  pl.until(`grille ${gateId} levée`, {}, () => (w.gates[gateId] ?? 0) >= 100, 120);
  regroup(pl, `après ${gateId}`, afterX, { noJump: true }, 900);
}
/** Mur à échelle : chacun grimpe (solo : boulet posé derrière, hissé par la chaîne, puis repris). */
function ladderWall(pl: Pilot, ladderX: number, top: number, onTop: number, footX: number) {
  regroup(pl, "au pied de l'échelle", footX, { noJump: true });
  if (pl.w.solo) { pl.tap('p0', B.left); dropBall(pl); }
  for (const id of pl.ids) {
    pl.until(`${id} grimpe`, { [id]: pl.climb(ladderX, top) }, () => feet(pl.p(id)) <= top + 1, 900);
    pl.until(`${id} en haut`, { [id]: pl.walk(ladderX + 140) }, () => pl.p(id).onGround && feet(pl.p(id)) <= top + 1, 600);
  }
  regroup(pl, 'en haut', onTop, { noJump: true });
  if (pl.w.solo) { expect(ball(pl.w)!.y + 64).toBeLessThanOrEqual(top + 1); pickBall(pl); }
}

const ball = (w: World) => w.crates.find((c) => c.id === 'ball');

/** Solo : prendre le boulet (E) pour pouvoir sauter. */
function pickBall(pl: Pilot) {
  const b = ball(pl.w)!;
  pl.until('vers le boulet', { p0: pl.walk(b.x + 32 + (cx(pl.p('p0')) > b.x + 32 ? 50 : -50), { noJump: true, tol: 4 }) }, () => Math.abs(cx(pl.p('p0')) - (b.x + 32)) < 60 && pl.p('p0').onGround, 600);
  pl.tap('p0', B.interact);
  expect(pl.p('p0').carrying).toBe('crate:ball');
}
function dropBall(pl: Pilot) { pl.tap('p0', B.interact); expect(pl.p('p0').carrying).toBeNull(); }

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
  // porte tenue par la dalle
  if (solo) { pl.tap('p0', B.left); dropBall(pl); }
  pl.until('vers la caisse', { p0: pl.walk(3440, { noJump: true, tol: 4 }) }, () => at(pl.p('p0'), 3440, 5) && pl.p('p0').onGround, 600);
  pl.tap('p0', B.interact);
  expect(pl.p('p0').carrying).toBe('crate:cr1');
  pl.until('vers la dalle', { p0: pl.walk(3680, { noJump: true, tol: 4 }) }, () => at(pl.p('p0'), 3680, 5), 600);
  pl.tap('p0', B.interact | B.right);
  pl.wait(30);
  expect(pl.w.switches.has('pl1')).toBe(true);
  if (solo) pickBall(pl);
  finishZone(pl, 4000);
}

function laundry(pl: Pilot) {
  const w = pl.w, solo = w.solo; // en début de zone, le boulet est posé (on ne porte rien)
  regroup(pl, 'après le tapis', 1200, { gap: -45 }, 2400);
  ambush(pl, 'g1', 1650 + 12 * (pl.ids.length - 1), -30);
  regroup(pl, 'checkpoint', 2600, { gap: -50 });
  expect(w.activeCheckpoint).toBe('cp1');
  if (solo) pickBall(pl);
  regroup(pl, 'après la passerelle', 3300, { gap: -55 });
  expect(w.stats.deaths, 'morts à la passerelle').toBe(0);
  regroup(pl, 'au levier', 3480, { noJump: true, gap: -45 });
  if (solo) { pl.tap('p0', B.left); dropBall(pl); }
  pl.tap('p0', B.interact);
  expect(w.switches.has('lv1')).toBe(true);
  if (solo) pickBall(pl);
  pl.until('grille levée', {}, () => (w.gates.gl ?? 0) >= 100, 120);
  finishZone(pl, 4100);
}

function yard(pl: Pilot) {
  const w = pl.w, solo = w.solo; // en début de zone, le boulet est posé (on ne porte rien)
  regroup(pl, 'avant le projecteur', 700, { noJump: true });
  waitCamera(pl, 'c1', (a, falling) => a < 26 && falling);
  regroup(pl, 'sous le projecteur', 1280, { noJump: true }, 900);
  ambush(pl, 'g1', 1650 + 12 * (pl.ids.length - 1), -30);
  regroup(pl, 'checkpoint', 2850, { noJump: true });
  expect(w.activeCheckpoint).toBe('cp1');
  if (solo) pickBall(pl);
  ladderWall(pl, 3060, 580, 3420, 3020);
  // descendre du grillage (solo : boulet en main)
  const panels = entitiesOf(w.zone, 'panel').filter((p) => (p.minPlayers ?? 1) <= pl.ids.length);
  const targets = Object.fromEntries(pl.ids.map((id, i) => [id, panels[panels.length - 1 - i]!.x]));
  pl.until('à chacun son panneau', Object.fromEntries(pl.ids.map((id) => [id, pl.walk(targets[id]!, { noJump: true, tol: 3 })])),
    () => pl.ids.every((id) => at(pl.p(id), targets[id]!, 4) && pl.p(id).onGround), 1500);
  // E au même moment (solo : le boulet reste en main, le panneau passe avant)
  pl.w.step(Object.fromEntries(pl.ids.map((id) => [id, B.interact]))); pl.w.step({});
  expect(w.switches.has('pg1')).toBe(true);
  pl.until('porte de l\'atelier', {}, () => (w.gates.g2 ?? 0) >= 100, 200);
  regroup(pl, 'devant la pince', 4420, { noJump: true, gap: -45 });
  pl.tap('p0', B.interact);
  expect(w.switches.has(CHAIN_CUT)).toBe(true);
  expect(ball(w)).toBeFalsy();
  pl.until('atelier ouvert', {}, () => (w.gates.g3 ?? 0) >= 100, 200);
  finishZone(pl, 4850);
}

function sewers(pl: Pilot) {
  const w = pl.w;
  regroup(pl, 'après l\'égout', 1700, { gap: -60 }, 2400);
  regroup(pl, 'devant le conduit', 1900, { noJump: true });
  for (const id of pl.ids) {
    goTo(pl, id, 2000);
    pl.tap(id, B.interact);
    pl.until(`${id} sort du conduit`, {}, () => !pl.p(id).busy && cx(pl.p(id)) > 2200, 600);
    goTo(pl, id, 2360 + pl.ids.indexOf(id) * 30);
  }
  passClock(pl, 'gc', 2850, 3100);
  expect(w.activeCheckpoint).toBe('cp1');
  regroup(pl, 'derrière la caisse', 3120, { noJump: true });
  goTo(pl, 'p0', 3160);
  pl.tap('p0', B.interact);
  expect(pl.p('p0').carrying).toBe('crate:cr1');
  goTo(pl, 'p0', 3580);
  pl.tap('p0', B.interact | B.right);
  pl.wait(20);
  expect(w.switches.has('pl1')).toBe(true);
  finishZone(pl, 4400);
}

function tower(pl: Pilot) {
  const w = pl.w;
  goTo(pl, 'p0', 800);
  hack(pl, 'p0');
  ambush(pl, 'g1', 1650 + 12 * (pl.ids.length - 1), -30);
  regroup(pl, 'checkpoint', 2850, { noJump: true });
  for (const id of pl.ids) {
    pl.until(`${id} grimpe`, { [id]: pl.climb(3000, 580) }, () => feet(pl.p(id)) <= 581, 900);
    pl.until(`${id} au mirador`, { [id]: pl.walk(3200 + pl.ids.indexOf(id) * 30, { noJump: true }) }, () => pl.p(id).onGround && feet(pl.p(id)) <= 581, 600);
  }
  goTo(pl, 'p0', 3420);
  pl.tap('p0', B.interact);
  expect(w.switches.has('frag')).toBe(true);
  pl.until('porte ouverte', {}, () => (w.gates.gf ?? 0) >= 100, 200);
  finishZone(pl, 4100);
}

function escape(pl: Pilot) {
  const w = pl.w;
  regroup(pl, 'départ', 300, { noJump: true });
  regroup(pl, 'fuite', 4000, {}, 1800);
  goTo(pl, 'p0', 4150);
  pl.tap('p0', B.interact);
  expect(w.switches.has('lv1')).toBe(true);
  pl.wait(40);
  finishZone(pl, 4900);
}

const ZONES = [transfer, laundry, yard, sewers, tower, escape];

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
