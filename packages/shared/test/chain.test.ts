import { describe, it, expect } from 'vitest';
import { BALL_ID, CHAIN, CHAIN_CUT, FLOOR, PLAYER_H, PLAYER_W, ZONE_H, type EpisodeDef, type PlayerState, type World } from '../src/index';
import { ZoneBuilder } from '../src/levels/builder';
import { B, makeWorld, place, run, cx, feet } from './helpers';

/** Zone d'essai : sol, fosse profonde (1000 → 1400, zone mortelle tout en bas), sol, pince à x = 2600. */
function testEpisode(chain = true): EpisodeDef {
  const b = new ZoneBuilder({
    id: 'ep03-test', episode: 3, index: 0, name: 'Essai', subtitle: 'Essai', width: 3200,
    background: 'x', cold: false, objective: 'x', respawnMode: 'teammate', ...(chain ? { chain: {} } : {}),
  });
  b.spawnAt(200).ground(0, 1000).pit(1000, 400, ZONE_H - 10).ground(1400, 1800)
    .add({ kind: 'cutter', id: 'pince', x: 2600, y: FLOOR })
    .exit(3000, FLOOR);
  return { number: 3, title: 'Essai', zones: [b.build()], systems: ['chain'] };
}

const mid = (p: PlayerState) => ({ x: p.x + PLAYER_W / 2, y: p.y + PLAYER_H * 0.55 });
const dist = (a: PlayerState, b: PlayerState) => Math.hypot(mid(a).x - mid(b).x, mid(a).y - mid(b).y);
const ballOf = (w: World) => w.crates.find((c) => c.id === BALL_ID)!;

describe('chaîne de forçats (épisode 3)', () => {
  it('deux joueurs : impossible de s\'éloigner au-delà de la chaîne ; celui qui tire traîne l\'autre', () => {
    const { w, p } = makeWorld(2, 0, testEpisode());
    const x1 = cx(p(1));
    run(w, 120, () => ({ p0: B.left }));
    expect(dist(p(0), p(1))).toBeLessThanOrEqual(CHAIN.length + 3);
    expect(cx(p(1))).toBeLessThan(x1 - 40); // p1, immobile, a été traîné
    expect(p(0).status).toBe('alive');
  });

  it('sans chaîne (zone normale), rien ne change', () => {
    const { w, p } = makeWorld(2, 0, testEpisode(false));
    run(w, 120, () => ({ p0: B.left }));
    expect(dist(p(0), p(1))).toBeGreaterThan(CHAIN.length + 50);
  });

  it('un joueur qui tombe dans la fosse reste pendu au bout de la chaîne, puis remonte en grimpant', () => {
    const { w, p } = makeWorld(2, 0, testEpisode());
    place(p(1), 960); place(p(0), 900); run(w, 10);
    // p1 avance dans le vide, p0 reste au sol
    run(w, 40, () => ({ p1: B.right }));
    run(w, 90);
    expect(p(1).status).toBe('alive');
    expect(feet(p(1))).toBeGreaterThan(FLOOR + 40);
    expect(feet(p(1))).toBeLessThan(ZONE_H - 10);
    expect(p(1).anim).toBe('climb');
    const sys = w.system<{ hanging: Set<string> }>('chain')!;
    expect(sys.hanging.has('p1')).toBe(true);
    // Haut : il grimpe le long de la chaîne (sans sauter)
    const y0 = p(1).y;
    run(w, 60, () => ({ p1: B.up }));
    expect(p(1).y).toBeLessThan(y0 - 50);
    expect(p(1).status).toBe('alive');
  });

  it('pendu, le bouton saut fait sauter depuis la chaîne ; le coéquipier qui recule le hisse', () => {
    const { w, p } = makeWorld(2, 0, testEpisode());
    place(p(1), 1060, FLOOR + 140); place(p(0), 960); run(w, 30);
    expect(w.system<{ hanging: Set<string> }>('chain')!.hanging.has('p1')).toBe(true);
    w.step({ p1: B.jump });
    expect(p(1).vy).toBeLessThan(-300);
    run(w, 60);
    const y0 = p(1).y;
    run(w, 60, () => ({ p0: B.left }));
    expect(p(1).y).toBeLessThan(y0 - 60);
  });

  it('si tout le monde tombe, c\'est la chute', () => {
    const { w, p } = makeWorld(2, 0, testEpisode());
    place(p(0), 1150, FLOOR - 200); place(p(1), 1250, FLOOR - 200);
    run(w, 120);
    expect(p(0).status === 'alive' && p(1).status === 'alive').toBe(false);
  });

  it('quatre joueurs enchaînés en ligne : chaque voisin reste à portée de chaîne', () => {
    const { w, p } = makeWorld(4, 0, testEpisode());
    run(w, 150, () => ({ p3: B.right, p0: B.left }));
    for (const [a, b] of [[0, 1], [1, 2], [2, 3]]) expect(dist(p(a), p(b))).toBeLessThanOrEqual(CHAIN.length + 2);
  });

  it('solo : un boulet est enchaîné au joueur ; on le traîne, on le porte (E), il retient au-dessus du vide', () => {
    const { w, p } = makeWorld(1, 0, testEpisode(), { solo: true });
    const ball = ballOf(w);
    expect(ball).toBeTruthy();
    const bx = ball.x;
    run(w, 150, () => ({ p0: B.right }));
    expect(ball.x).toBeGreaterThan(bx + 200); // traîné
    // porter : E près du boulet
    place(p(0), ball.x - 40); run(w, 5);
    w.step({ p0: B.interact }); w.step({});
    expect(p(0).carrying).toBe('crate:' + BALL_ID);
    // poser au bord de la fosse, puis descendre dedans : le boulet retient
    place(p(0), 940); run(w, 5);
    p(0).facing = -1; w.step({ p0: B.interact }); w.step({});
    expect(p(0).carrying).toBeNull();
    run(w, 30);
    run(w, 40, () => ({ p0: B.right }));
    run(w, 90);
    expect(p(0).status).toBe('alive');
    expect(feet(p(0))).toBeGreaterThan(FLOOR + 40);
    expect(ballOf(w).y + 64).toBeLessThanOrEqual(FLOOR + 1); // le boulet est resté au sol
  });

  it('la pince coupe la chaîne : les joueurs sont libres', () => {
    const { w, p } = makeWorld(2, 0, testEpisode());
    place(p(0), 2560); place(p(1), 2500); run(w, 10);
    w.step({ p0: B.interact }); w.step({});
    expect(w.switches.has(CHAIN_CUT)).toBe(true);
    run(w, 150, () => ({ p0: B.right }));
    expect(dist(p(0), p(1))).toBeGreaterThan(CHAIN.length + 100);
    expect(w.snapshot().sys?.chain).toMatchObject({ cut: 1, l: [] });
  });
});
