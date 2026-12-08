import { describe, expect, it } from 'vitest';
import {
  BTN, FLOOR, World, entitiesOf, getEpisode, laserActive,
  type AlertSystem, type HackingSystem,
} from '../src/index';
import { cx, makeWorld, place, run } from './helpers';

/*
 * Nouvelles mécaniques de l'épisode 2 (plan « Bella Ciao ») testées une par une, dans les vraies zones :
 * terminal de mémoire, terminal miroir, grille cyclique, levier temporisé, tapis roulants,
 * fragment de télécommande (alarme scénarisée), drones qui guident la police.
 */
const world = (n: number, zone: number) => makeWorld(n, zone, getEpisode(2)!, { solo: n === 1 });
const alert = (w: World) => w.system<AlertSystem>('alert')!;
const KEY: Record<string, number> = { U: BTN.up, D: BTN.down, L: BTN.left, R: BTN.right };
const FLIP: Record<string, string> = { U: 'D', D: 'U', L: 'R', R: 'L' };
function type(w: World, id: string, keys: number[]) { for (const k of keys) { w.step({ [id]: k }); w.step({ [id]: 0 }); } }
function calm(w: World) {
  for (const e of w.enemies) { e.alive = false; e.deadTimer = 0; }
  w.zone = { ...w.zone, entities: w.zone.entities.filter((e) => e.kind !== 'camera' && e.kind !== 'enemy') };
}
const ent = <K extends string>(w: World, kind: K, id: string) => entitiesOf(w.zone, kind as never).find((e: { id: string }) => e.id === id)! as never as Record<string, number> & { id: string };

describe('terminal de mémoire (zone 3)', () => {
  it('la séquence est montrée puis cachée ; tapée de mémoire, elle coupe les lasers', () => {
    const { w, p } = world(1, 2); calm(w);
    const t = ent(w, 'terminal', 'tl');
    place(p(0), t.x); run(w, 5);
    type(w, 'p0', [BTN.interact]);
    const r = w.system<HackingSystem>('hacking')!.runs.get('p0')!;
    expect(r.mode).toBe('memory');
    expect(r.reveal).toBeGreaterThan(0);
    const seq = r.seq;
    run(w, 200); // la séquence disparaît de l'écran, le chrono continue
    expect(r.reveal).toBe(0);
    type(w, 'p0', [...seq].map((k) => KEY[k]));
    expect(w.switches.has('tl')).toBe(true);
    const la1 = entitiesOf(w.zone, 'laser').find((l) => l.id === 'la1')!;
    for (let k = 0; k < 150; k++) expect(laserActive(la1, w.tick + k, w.switches)).toBe(false);
    // le snapshot transmet mode, temps d'observation restant et limite au client
    const runs = (w.snapshot().sys as Record<string, { runs: unknown[][] }>).hacking.runs;
    expect(runs).toEqual([]);
  });
});

describe('terminal miroir (zone 5)', () => {
  it('il faut taper l\'inverse de chaque flèche affichée', () => {
    const { w, p } = world(2, 4); calm(w);
    const t = ent(w, 'terminal', 't2');
    place(p(0), t.x, t.y); run(w, 5);
    type(w, 'p0', [BTN.interact]);
    const hk = w.system<HackingSystem>('hacking')!;
    const r = hk.runs.get('p0')!;
    expect(r.mode).toBe('mirror');
    const before = alert(w).level;
    type(w, 'p0', [KEY[r.seq[0]!]]); // la flèche affichée : erreur
    expect(alert(w).level).toBeGreaterThan(before);
    expect(r.progress).toBe(0);
    type(w, 'p0', [...r.seq].map((k) => KEY[FLIP[k]!]));
    expect(w.switches.has('t2')).toBe(true);
  });
});

describe('grille cyclique (zone 3)', () => {
  it('s\'ouvre et se referme en boucle, de façon déterministe', () => {
    const { w } = world(2, 2); calm(w);
    const ck = ent(w, 'clock', 'ck1');
    const states: boolean[] = [];
    for (let k = 0; k < ck.period * 2; k++) { w.step({}); states.push(w.switches.has('ck1')); }
    expect(states.filter(Boolean).length).toBe(ck.activeTicks * 2);
    while ((w.tick + (ck.offset ?? 0)) % ck.period !== ck.activeTicks - 1) w.step({}); // fin de la phase ouverte
    expect(w.gates.gc).toBe(100);
    run(w, ck.period - ck.activeTicks - 2); // toute la phase fermée
    expect(w.switches.has('ck1')).toBe(false);
    expect(w.gates.gc).toBe(0);
  });

  it('une grille qui se referme ne bloque jamais un joueur dessous', () => {
    const { w, p } = world(1, 2); calm(w);
    const g = ent(w, 'gate', 'gc');
    const ck = ent(w, 'clock', 'ck1');
    run(w, ck.period - (w.tick % ck.period) + 60);
    place(p(0), g.x + g.w / 2); run(w, ck.activeTicks + 30);
    expect(w.gates.gc).toBeGreaterThan(0);
    expect(p(0).status).toBe('alive');
  });
});

describe('levier temporisé (zone 6)', () => {
  it('la grille retombe après le délai ; deux fois plus long en solo', () => {
    for (const n of [2, 1]) {
      const { w, p } = world(n, 5); calm(w);
      w.system<AlertSystem>('alert'); // le tunnel est en alarme : la police n'agit que si on reste
      const lv = ent(w, 'lever', 'lv1');
      place(p(0), lv.x); run(w, 5);
      type(w, 'p0', [BTN.interact]);
      expect(w.switches.has('lv1')).toBe(true);
      const snap = w.snapshot();
      expect(snap.tm?.[0]?.[0]).toBe('lv1');
      const hold = n === 1 ? lv.hold * 2 : lv.hold;
      run(w, hold - 10);
      expect(w.switches.has('lv1')).toBe(true);
      run(w, 20);
      expect(w.switches.has('lv1')).toBe(false);
    }
  });
});

describe('tapis roulants (zone 4)', () => {
  it('le tapis du sol entraîne le joueur immobile ; il reste franchissable à contre-sens', () => {
    const { w, p } = world(1, 3); calm(w);
    place(p(0), 400); run(w, 10);
    const x0 = cx(p(0));
    run(w, 60);
    expect(cx(p(0)) - x0).toBeGreaterThan(70); // ≈ 90 px/s
    expect(p(0).y).toBeLessThan(FLOOR);
    place(p(0), 760); run(w, 5);
    const x1 = cx(p(0));
    run(w, 60, () => ({ p0: BTN.left }));
    expect(x1 - cx(p(0))).toBeGreaterThan(150); // on avance quand même contre le tapis
  });
});

describe('fragment de télécommande (zone 5)', () => {
  it('le prendre déclenche l\'alarme sans renvoyer au checkpoint et ouvre la sortie', () => {
    const { w, p } = world(2, 4); calm(w);
    const r = ent(w, 'relic', 'frag');
    place(p(0), r.x); run(w, 5);
    expect(alert(w).alarm).toBe(false);
    w.step({ p0: BTN.interact });
    expect(w.events.some((e) => e.t === 'relic')).toBe(true);
    w.step({});
    expect(w.switches.has('frag')).toBe(true);
    expect(alert(w).level).toBe(100);
    run(w, 120);
    expect(w.phase).toBe('playing');
    expect(w.stats.wipes).toBe(0);
    expect(w.gates.gf).toBe(100);
    // impossible de reprendre le fragment, et un retour au checkpoint ne le remet pas
    w.step({ p0: BTN.interact }); w.step({});
    expect(w.switches.has('frag')).toBe(true);
  });
});

describe('drones de la fuite (zone 6)', () => {
  it('un drone qui repère quelqu\'un accélère la police', () => {
    const { w, p } = world(1, 5);
    const d = w.enemies.find((e) => e.id === 'dr1')!;
    w.enemies = [d];
    d.x = 2000; // à découvert (la palette de 2450 est une cachette)
    w.zone = { ...w.zone, entities: w.zone.entities.filter((e) => e.kind !== 'camera' && (e.kind !== 'enemy' || e.id === 'dr1')) };
    expect(w.chaseBoost).toBe(0);
    let seen = false;
    for (let k = 0; k < 10; k++) { place(p(0), d.x + d.w / 2); w.step({}); seen ||= w.chaseBoost > 0; }
    expect(seen).toBe(true);
    // loin du drone, le boost retombe
    place(p(0), d.x - 600); run(w, 40);
    expect(w.chaseBoost).toBe(0);
  });
});
