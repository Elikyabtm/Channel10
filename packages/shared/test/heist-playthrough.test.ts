import { describe, expect, it } from 'vitest';
import {
  BTN as B, PHYS, PLAYER_W, TICK_RATE, entitiesOf, getEpisode, laserActive,
  type AlertSystem, type DetectionSystem, type HackingSystem, type LootSystem, type World,
} from '../src/index';
import { makeWorld } from './helpers';
import { Pilot, at, cx, feet } from './pilot';

/*
 * Parcours complets de l'épisode 2 — Bella Ciao — joués avec de vraies entrées clavier
 * (aucune téléportation, aucune modification de l'état). Le pilote observe le jeu comme un joueur
 * (position des gardes, angle des caméras, séquence affichée au terminal) et attend le bon moment.
 * Prouve que chaque zone est terminable en solo, à 2, 3 et 4, sans déclencher l'alarme.
 */

type WalkOpts = Parameters<Pilot['walk']>[1];
const KEY: Record<string, number> = { U: B.up, D: B.down, L: B.left, R: B.right };
const alertOf = (w: World) => w.system<AlertSystem>('alert')!;
const enemy = (w: World, id: string) => w.enemies.find((e) => e.id === id)!;
const ecx = (w: World, id: string) => { const e = enemy(w, id); return e.x + e.w / 2; };

/** Tout le monde rejoint sa position (premier en `x`, les autres derrière, espacés de `gap`). */
function regroup(pl: Pilot, label: string, x: number, opts: WalkOpts & { gap?: number; ids?: string[] } = {}, max = 2400) {
  const ids = opts.ids ?? pl.ids;
  const gap = opts.gap ?? -40;
  const target = (id: string) => x + ids.indexOf(id) * gap;
  const ctrls = Object.fromEntries(ids.map((id) => [id, pl.walk(target(id), opts)]));
  pl.until(label, ctrls, () => ids.every((id) => at(pl.p(id), target(id), 14) && pl.p(id).onGround), max);
}

/** Attendre sans bouger qu'une condition soit vraie (les joueurs listés restent accroupis s'ils le souhaitent). */
function waitFor(pl: Pilot, label: string, done: () => boolean, crouch: string[] = [], max = 2400) {
  const ctrls = Object.fromEntries(crouch.map((id) => [id, () => B.down]));
  pl.until(label, ctrls, done, max);
}

function press(pl: Pilot, id: string, key = B.interact) { pl.tap(id, key); }

/** Pirater le terminal devant lequel se tient `id` : E puis la séquence affichée. */
function hack(pl: Pilot, id: string) {
  press(pl, id);
  const run = pl.w.system<HackingSystem>('hacking')!.runs.get(id);
  expect(run, `${id} devrait pirater`).toBeTruthy();
  const flip: Record<string, string> = { U: 'D', D: 'U', L: 'R', R: 'L' };
  if (run!.mode === 'memory') expect(run!.reveal).toBeGreaterThan(0); // la séquence n'est montrée qu'un temps
  for (const k of run!.seq) { pl.w.step({ [id]: KEY[run!.mode === 'mirror' ? flip[k]! : k] }); pl.w.step({}); }
  expect(pl.w.switches.has(run!.term)).toBe(true);
}

/** Franchir un laser clignotant : attendre une fenêtre éteinte assez longue, puis passer. */
function passLaser(pl: Pilot, laserId: string, ids = pl.ids) {
  const l = entitiesOf(pl.w.zone, 'laser').find((x) => x.id === laserId)!;
  regroup(pl, `avant ${laserId}`, l.x - 50, { ids });
  const cross = Math.ceil(((80 + 40 * ids.length) / PHYS.runSpeed) * TICK_RATE) + 6;
  const clear = () => { for (let t = 0; t < cross; t++) if (laserActive(l, pl.w.tick + t, pl.w.switches)) return false; return true; };
  waitFor(pl, `fenêtre ${laserId}`, clear, [], 600);
  regroup(pl, `après ${laserId}`, l.x + 60 + 40 * (ids.length - 1), { ids, gap: -40, noJump: true }, 600);
}

/** Franchir une grille cyclique : attendre (accroupis à `waitX`) qu'elle vienne de s'ouvrir, puis passer. */
function passClock(pl: Pilot, gateId: string, waitX: number, afterX: number) {
  const w = pl.w;
  const g = entitiesOf(w.zone, 'gate').find((x) => x.id === gateId)!;
  const clock = entitiesOf(w.zone, 'clock').find((c) => g.open && 'on' in g.open && c.id === g.open.on)!;
  regroup(pl, `avant ${gateId}`, waitX, { noJump: true, gap: -30 });
  waitFor(pl, `${gateId} s'ouvre`, () => (w.tick + (clock.offset ?? 0)) % clock.period === 2, pl.ids, clock.period + 10);
  pl.until(`grille ${gateId} levée`, {}, () => (w.gates[gateId] ?? 0) >= 100, 120);
  regroup(pl, `après ${gateId}`, afterX, { noJump: true }, 900);
}

/** Tous à la sortie : attendre le changement de zone (ou la victoire). */
function finishZone(pl: Pilot, exitX: number, opts: WalkOpts = {}) {
  const z = pl.w.zoneIndex;
  const ctrls = Object.fromEntries(pl.ids.map((id, i) => [id, pl.walk(exitX + 30 + i * 25, opts)]));
  pl.until('sortie', ctrls, () => pl.w.zoneIndex > z || pl.w.completed, 3000);
  if (!pl.w.completed) pl.wait(90);
}

/**
 * Assommer un garde par derrière : attendre à l'abri (`stageX`, hors de portée de sa lampe) qu'il
 * s'éloigne en nous tournant le dos, puis le suivre ; p0 lui saute sur la tête, les autres restent derrière.
 */
function ambush(pl: Pilot, guardId: string, stageX: number, gap = -40) {
  const w = pl.w;
  regroup(pl, `abri ${guardId}`, stageX, { noJump: true, gap });
  waitFor(pl, `${guardId} s'éloigne`, () => enemy(w, guardId).dir > 0 && ecx(w, guardId) > stageX + 280, [], 3000);
  const follow = Object.fromEntries(pl.ids.slice(1).map((id, i) => [id, pl.walk(stageX + 120 - i * 40, { noJump: true })]));
  pl.until(`assommer ${guardId}`, { p0: pl.stomp(guardId), ...follow }, () => !enemy(w, guardId).alive, 900);
}

/** Traverser sous une caméra au moment où son cône se relève (angle bas, en baisse). */
function waitCamera(pl: Pilot, camId: string, ok: (angle: number, falling: boolean) => boolean) {
  const det = pl.w.system<DetectionSystem>('detection')!;
  let prev = det.angles.get(camId) ?? 0;
  pl.until(`caméra ${camId}`, {}, () => {
    const a = det.angles.get(camId) ?? 0;
    const falling = a < prev; prev = a;
    return ok(a, falling);
  }, 1200);
}

/** Un joueur va en `x` puis appuie sur E (ou une autre touche). */
function goAndPress(pl: Pilot, id: string, x: number, key: number = B.interact, opts: WalkOpts = {}) {
  pl.until(`${id} vers ${x}`, { [id]: pl.walk(x, { tol: 3, ...opts }) }, () => at(pl.p(id), x, 5) && pl.p(id).onGround);
  pl.tap(id, key);
}

/** Courte échelle : `porter` en place en `x`, `rider` monte puis est propulsé, puis va en `destX`. */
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
function arrival(pl: Pilot) {
  const w = pl.w;
  // la caisse posée contre le quai sert de marche
  goAndPress(pl, 'p0', 270, B.interact, { noJump: true });
  expect(pl.p('p0').carrying).toBe('crate:cr1');
  goAndPress(pl, 'p0', 350, B.interact | B.right);
  expect(pl.p('p0').carrying).toBeNull();
  regroup(pl, 'avant la caméra', 700);
  waitCamera(pl, 'c1', (a, falling) => a < 26 && falling);
  regroup(pl, 'sous la caméra', 1280, { noJump: true }, 900);
  ambush(pl, 'g1', 1300, -30);
  regroup(pl, 'checkpoint', 2780);
  expect(w.activeCheckpoint).toBe('cp1');
  pl.until('terminal', { p0: pl.walk(2960, { tol: 3, noJump: true }) }, () => at(pl.p('p0'), 2960, 4) && pl.p('p0').onGround);
  hack(pl, 'p0');
  pl.wait(50);
  finishZone(pl, 4520);
}

function hall(pl: Pilot) {
  const w = pl.w;
  const n = pl.ids.length;
  regroup(pl, 'pied de l\'échelle', 1150, { noJump: true });
  for (const id of pl.ids) {
    pl.until(`${id} grimpe`, { [id]: pl.climb(1250, 560) }, () => feet(pl.p(id)) <= 561, 900);
    pl.until(`${id} sur le balcon`, { [id]: pl.walk(1340, { noJump: true }) }, () => at(pl.p(id), 1340, 14) && pl.p(id).onGround, 600);
  }
  regroup(pl, 'cachette du balcon', 2470, { noJump: true, gap: -28 });
  const panels = entitiesOf(w.zone, 'panel').filter((p) => (p.minPlayers ?? 1) <= n);
  const pa = panels.find((p) => p.id === 'pa')!;
  const floor = panels.filter((p) => p.id !== 'pa');
  // p0 prend le panneau du balcon, les autres sautent du balcon vers les panneaux du sol (tous dans la même fenêtre)
  const targets = Object.fromEntries(pl.ids.map((id, i) => [id, i === 0 ? pa.x : floor[i - 1].x]));
  const ctrls = Object.fromEntries(pl.ids.map((id) => [id, pl.walk(targets[id], { noJump: true, tol: 3 })]));
  pl.until('à chacun son panneau', ctrls, () => pl.ids.every((id) => at(pl.p(id), targets[id], 4) && pl.p(id).onGround), 1500);
  if (n === 1) {
    press(pl, 'p0');
    pl.until('sauter du balcon', { p0: pl.walk(3520, { noJump: true, tol: 3 }) }, () => at(pl.p('p0'), 3520, 4) && pl.p('p0').onGround, 900);
    press(pl, 'p0');
  } else {
    // ensemble : E au même moment
    pl.w.step(Object.fromEntries(pl.ids.map((id) => [id, B.interact])));
    pl.w.step({});
  }
  expect(w.switches.has('pg1')).toBe(true);
  pl.wait(60);
  // la caisse sur la dalle garde la porte de sortie ouverte pour tous
  regroup(pl, 'devant la caisse', 4000, { noJump: true });
  goAndPress(pl, 'p0', 4100);
  expect(pl.p('p0').carrying).toBe('crate:cr1');
  goAndPress(pl, 'p0', 4370, B.interact | B.right);
  expect(w.switches.has('pl1')).toBe(true);
  pl.until('porte ouverte', {}, () => w.gates.g2d >= 100, 200);
  finishZone(pl, 4950);
}

function lasers(pl: Pilot) {
  const w = pl.w;
  for (const id of ['la1', 'la2', 'la3']) passLaser(pl, id);
  // pousser la caisse sur la dalle : le rideau laser se coupe
  regroup(pl, 'derrière la caisse', 1700, { noJump: true });
  pl.until('pousser la caisse', { p0: pl.walk(1950 + 13 - PLAYER_W / 2 + 4, { noJump: true, tol: 2 }) }, () => w.switches.has('pl1'), 900);
  regroup(pl, 'passer le rideau', 2420, {}, 1200);
  // porte verrouillée : le dernier passe par le conduit et l'ouvre au levier de l'autre côté
  const scout = pl.ids[pl.ids.length - 1]!;
  goAndPress(pl, scout, 2470, B.interact, { noJump: true });
  pl.until('sortie du conduit', {}, () => !pl.p(scout).busy && cx(pl.p(scout)) > 2650, 600);
  goAndPress(pl, scout, 2800, B.interact, { noJump: true });
  expect(w.switches.has('lvb')).toBe(true);
  pl.until('porte ouverte', {}, () => w.gates.gb >= 100, 200);
  expect(w.activeCheckpoint).toBe('cp1');
  regroup(pl, 'checkpoint 2', 2900, { noJump: true }, 900);
  expect(w.activeCheckpoint).toBe('cp2');
  // drone : cachés derrière le bureau, on le laisse passer
  regroup(pl, 'cachette 1', 3030 + 15 * (pl.ids.length - 1), { noJump: true, gap: -30 });
  waitFor(pl, 'le drone passe', () => enemy(w, 'dr1').dir < 0 && ecx(w, 'dr1') < 3010, pl.ids, 1800);
  regroup(pl, 'cachette 2', 3430 + 15 * (pl.ids.length - 1), { noJump: true, gap: -30 });
  waitFor(pl, 'le drone repart', () => enemy(w, 'dr1').dir < 0 && ecx(w, 'dr1') < 3300, pl.ids, 1800);
  passClock(pl, 'gc', 3430 + 15 * (pl.ids.length - 1), 3780);
  expect(w.activeCheckpoint).toBe('cp3');
  if (pl.ids.length === 1) {
    // solo : l'échelle est déjà là
    climbAll(pl, ['p0'], 3858, 580, 4110);
    pl.tap('p0', B.interact);
  } else {
    // courte échelle jusqu'au levier, qui déroule l'échelle pour les autres
    boost(pl, 'p0', 'p1', 3872, 4110, 580);
    pl.tap('p1', B.interact);
    climbAll(pl, pl.ids.filter((id) => id !== 'p1'), 3858, 580, 4000);
  }
  expect(w.switches.has('lv1')).toBe(true);
  finishZone(pl, 4600);
}

function printing(pl: Pilot) {
  const w = pl.w;
  const n = pl.ids.length;
  const loot = w.system<LootSystem>('loot')!;
  // contourner le premier garde par le conduit, puis l'assommer par derrière
  regroup(pl, 'devant le conduit', 1660, { noJump: true, gap: 0 });
  for (const id of pl.ids) { press(pl, id); pl.wait(4); }
  pl.until('sortie du conduit', {}, () => pl.ids.every((id) => !pl.p(id).busy), 600);
  waitFor(pl, 'g1 regarde ailleurs', () => enemy(w, 'g1').dir < 0 && ecx(w, 'g1') < 2250, [], 1200);
  pl.until('par-dessus la palette', { p0: pl.walk(2470, { tol: 8 }) }, () => cx(pl.p('p0')) < 2490 && pl.p('p0').onGround, 600);
  pl.until('assommer g1', { p0: pl.stomp('g1') }, () => !enemy(w, 'g1').alive, 900);
  // laser clignotant, puis embuscade du second garde
  passLaser(pl, 'la1');
  // chaque joueur rapporte des objets jusqu'au chariot (n + 1 requis)
  const dep = entitiesOf(w.zone, 'deposit')[0];
  const reachable = ['l7', 'l5', 'l4', 'l3', 'l1'];
  let next = 0;
  while (!w.switches.has('dep1')) {
    const ids = pl.ids.slice(0, Math.min(n, dep.need[n - 1] - (loot.counts.get('dep1') ?? 0)));
    const mine = Object.fromEntries(ids.map((id) => [id, reachable[next++]]));
    for (const id of ids) {
      const it = loot.items.find((i) => i.id === mine[id])!;
      pl.until(`${id} vers ${it.id}`, { [id]: pl.walk(it.x + 22, { tol: 6 }) }, () => at(pl.p(id), it.x + 22, 8) && pl.p(id).onGround, 2400);
      press(pl, id);
      expect(pl.p(id).carrying).toBe('loot:' + it.id);
    }
    const ctrls = Object.fromEntries(ids.map((id, i) => [id, pl.walk(dep.x + 40 + i * 40, { tol: 10 })]));
    pl.until('au chariot', ctrls, () => ids.every((id) => !pl.p(id).carrying), 3600);
  }
  expect(w.switches.has('dep1')).toBe(true);
  pl.wait(60);
  finishZone(pl, 5300);
}

function vault(pl: Pilot) {
  const w = pl.w;
  const n = pl.ids.length;
  ambush(pl, 'g1', 620);
  regroup(pl, 'avant les terminaux', 1900, { noJump: true });
  if (n === 1) {
    pl.until('terminal 1', { p0: pl.walk(2150, { noJump: true, tol: 3 }) }, () => at(pl.p('p0'), 2150, 4) && pl.p('p0').onGround, 600);
    hack(pl, 'p0');
    pl.until('terminal 2', { p0: pl.walk(2700, { tol: 3, jumpAt: [2520] }) }, () => at(pl.p('p0'), 2700, 4) && pl.p('p0').onGround && feet(pl.p('p0')) < 760, 900);
    hack(pl, 'p0');
  } else {
    // deux pirates : p0 pirate dès qu'il arrive (fenêtre de la caméra), p1 sur la passerelle hors de vue
    const t2 = { p1: pl.walk(2700, { tol: 3, jumpAt: [2520] }) };
    pl.until('terminal 1', { p0: pl.walk(2150, { noJump: true, tol: 3 }), ...t2 }, () => at(pl.p('p0'), 2150, 4) && pl.p('p0').onGround, 1200);
    hack(pl, 'p0');
    pl.until('terminal 2', t2, () => at(pl.p('p1'), 2700, 4) && pl.p('p1').onGround && feet(pl.p('p1')) < 760, 1200);
    hack(pl, 'p1');
  }
  pl.wait(50);
  expect(w.gates.vd).toBeGreaterThan(90);
  regroup(pl, 'dans le coffre', 3200, { gap: -36 }, 1800);
  press(pl, 'p0'); // verrou
  expect(w.switches.has('lk')).toBe(true);
  // panneaux : pb (dehors) puis pa (dedans) ; à plusieurs, chacun le sien
  const panels = entitiesOf(w.zone, 'panel').filter((p) => (p.minPlayers ?? 1) <= n);
  if (n === 1) {
    pl.until('panneau dehors', { p0: pl.walk(2450, { tol: 3, noJump: true }) }, () => at(pl.p('p0'), 2450, 4) && pl.p('p0').onGround, 900);
    press(pl, 'p0');
    pl.until('panneau dedans', { p0: pl.walk(3400, { tol: 3, noJump: true }) }, () => at(pl.p('p0'), 3400, 4) && pl.p('p0').onGround, 900);
    press(pl, 'p0');
  } else {
    // le panneau en hauteur d'abord (courte échelle), le porteur prend ensuite le dernier panneau du sol
    const order = ['pc', 'pa', 'pb', 'pd'].filter((id) => panels.some((p) => p.id === id));
    for (let i = 0; i < order.length; i++) {
      const pn = panels.find((p) => p.id === order[i])!;
      const id = pl.ids[i];
      if (pn.y < 700) {
        const porter = pl.ids[order.length - 1];
        pl.until('porteur', { [porter]: pl.walk(3290, { noJump: true, tol: 2 }) }, () => at(pl.p(porter), 3290, 3) && pl.p(porter).onGround, 900);
        pl.until('monter', { [id]: pl.mount(porter) }, () => pl.p(id).groundRef === 'p:' + porter, 600);
        pl.tap(porter, B.help);
        pl.until('sur la corniche', { [id]: pl.walk(pn.x) }, () => feet(pl.p(id)) <= pn.y + 1 && pl.p(id).onGround, 600);
      } else pl.until(`${id} → ${pn.id}`, { [id]: pl.walk(pn.x, { noJump: true, tol: 3 }) }, () => at(pl.p(id), pn.x, 4) && pl.p(id).onGround, 1500);
    }
    // placer les autres : tous sont arrivés, appui commun
    pl.w.step(Object.fromEntries(order.map((_, i) => [pl.ids[i], B.interact])));
    pl.w.step({});
  }
  expect(w.switches.has('pg1')).toBe(true);
  // garde du coffre, puis l'or (un lingot par joueur)
  regroup(pl, 'dans le coffre', 3450, { gap: -36, noJump: true }, 1800);
  waitFor(pl, 'g2 s\'éloigne', () => enemy(w, 'g2').dir > 0 && ecx(w, 'g2') > 3950, [], 2400);
  pl.until('assommer g2', { p0: pl.stomp('g2') }, () => !enemy(w, 'g2').alive, 900);
  const loot = w.system<LootSystem>('loot')!;
  const golds = loot.items.filter((i) => i.type === 'gold');
  const ids = pl.ids;
  for (let i = 0; i < ids.length; i++) {
    const it = golds[i];
    pl.until(`${ids[i]} vers ${it.id}`, { [ids[i]]: pl.walk(it.x + 22, { tol: 6 }) }, () => at(pl.p(ids[i]), it.x + 22, 8) && pl.p(ids[i]).onGround, 1800);
    press(pl, ids[i]);
  }
  const ctrls = Object.fromEntries(ids.map((id, i) => [id, pl.walk(4440 + i * 40, { tol: 10 })]));
  pl.until('au monte-charge', ctrls, () => w.switches.has('lift'), 3600);
  pl.wait(60);
  // le fragment de télécommande : la sortie s'ouvre, l'alarme sonne (sans retour au checkpoint)
  expect(w.gates.gf ?? 0).toBe(0);
  regroup(pl, 'devant le fragment', 4860, { noJump: true }, 1800);
  const wipes = w.stats.wipes;
  press(pl, 'p0');
  expect(w.switches.has('frag')).toBe(true);
  expect(alertOf(w).alarm).toBe(true);
  pl.wait(40);
  expect(w.stats.wipes).toBe(wipes);
  expect(w.phase).toBe('playing');
  finishZone(pl, 5040);
}

function tunnel(pl: Pilot) {
  const w = pl.w;
  regroup(pl, 'départ', 300, { noJump: true });
  regroup(pl, 'fuite', 3200, {}, 1800);
  passLaser(pl, 'la1');
  passLaser(pl, 'la2');
  // le levier lève la grille, la police aux trousses
  pl.until('levier', { p0: pl.walk(4150, { noJump: true, tol: 3 }) }, () => at(pl.p('p0'), 4150, 4) && pl.p('p0').onGround, 900);
  press(pl, 'p0');
  expect(w.switches.has('lv1')).toBe(true);
  pl.wait(45);
  finishZone(pl, 6050);
}

const ZONES = [arrival, hall, lasers, printing, vault, tunnel];

function play(n: number, from = 0, to = 5) {
  const { w } = makeWorld(n, from, getEpisode(2)!, { solo: n === 1 });
  const pl = new Pilot(w);
  if (process.env.DBG) {
    const orig = w.step.bind(w);
    let last = 0;
    w.step = (inp) => {
      orig(inp);
      const a = alertOf(w).level;
      const ev = w.events.filter((e) => ['spotted', 'alarm', 'bark', 'laser', 'hurt'].includes(e.t));
      if (Math.floor(a / 10) !== Math.floor(last / 10) || ev.length) {
        console.log(`z${w.zoneIndex + 1} t${w.tick} alerte=${a.toFixed(0)} voit=${[...w.system<DetectionSystem>('detection')!.seeing].join(',')} ${ev.map((e) => e.t + ':' + (e.e ?? e.p)).join(' ')} | ${[...w.players.values()].map((p) => `${p.id}@${Math.round(cx(p))},${Math.round(feet(p))}`).join(' ')}`);
      }
      last = a;
    };
  }
  let alarms = 0;
  for (let z = from; z <= to; z++) {
    expect(w.zoneIndex).toBe(z);
    const before = w.stats.wipes;
    ZONES[z]!(pl);
    alarms += w.stats.wipes - before;
    pl.log.push(`zone ${z + 1} : alerte max ok, morts ${w.stats.deaths}`);
  }
  return { w, alarms };
}

describe("parcours complet de l'épisode 2 — Bella Ciao (entrées réelles)", () => {
  for (const n of [1, 2, 3, 4]) {
    it(`${n === 1 ? 'solo' : `${n} joueurs`} : les six zones jusqu'à la victoire, sans alarme`, () => {
      const { w, alarms } = play(n);
      expect(w.completed).toBe(true);
      expect(w.phase).toBe('victory');
      expect(alarms).toBe(0);
      expect(alertOf(w).level).toBe(100); // le tunnel finit en alarme
    });
  }
});

export { play };
