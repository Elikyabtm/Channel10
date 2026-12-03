import { describe, expect, it } from 'vitest';
import { DEAD_TICKS, FLOOR, TICK_RATE } from '../src/index';
import { B, cx, makeWorld, place, run } from './helpers';

/** Donne la torche t1 au joueur (zone Village). */
function giveTorch(w: ReturnType<typeof makeWorld>['w'], id: string) {
  const t = w.torches.find((x) => x.id === 't1')!;
  t.holder = id; w.players.get(id)!.carrying = 'torch:t1';
  return t;
}

describe('torche, braseros et checkpoints', () => {
  it('allumer un brasero en fait un point de reprise', () => {
    const { w, p } = makeWorld(2, 1);
    giveTorch(w, 'p0');
    place(p(0), 1720); run(w, 10);
    run(w, 3, () => ({ p0: B.interact }));
    expect(w.switches.has('br1')).toBe(true);
    expect(w.activeCheckpoint).toBe('br1');
    // une mort renvoie près du brasero allumé, pas au début de la zone
    w.kill(p(1)); run(w, DEAD_TICKS + 5);
    expect(p(1).status).toBe('alive');
    expect(Math.abs(cx(p(1)) - 1720)).toBeLessThan(120);
  });

  it('un brasero en arrière ne remplace pas un checkpoint plus avancé', () => {
    const { w, p } = makeWorld(1, 1, undefined, { solo: true });
    place(p(0), 2900); run(w, 10);
    expect(w.activeCheckpoint).toBe('cp1');
    giveTorch(w, 'p0');
    place(p(0), 1720); run(w, 10);
    run(w, 3, () => ({ p0: B.interact }));
    expect(w.switches.has('br1')).toBe(true);
    expect(w.activeCheckpoint).toBe('cp1');
  });

  it('en mourant, le joueur retrouve sa torche à la réapparition', () => {
    const { w, p } = makeWorld(1, 1, undefined, { solo: true });
    const t = giveTorch(w, 'p0');
    place(p(0), 1200); run(w, 5);
    w.kill(p(0));
    expect(t.holder).toBeNull();
    run(w, DEAD_TICKS + 5);
    expect(p(0).status).toBe('alive');
    expect(t.holder).toBe('p0');
    expect(p(0).carrying).toBe('torch:t1');
  });

  it('si un coéquipier a ramassé la torche entre-temps, il la garde', () => {
    const { w, p } = makeWorld(2, 1);
    const t = giveTorch(w, 'p0');
    place(p(0), 1200); place(p(1), 1260); run(w, 5);
    w.kill(p(0));
    t.holder = 'p1'; p(1).carrying = 'torch:t1';
    run(w, DEAD_TICKS + 5);
    expect(p(0).status).toBe('alive');
    expect(t.holder).toBe('p1');
    expect(p(0).carrying).toBeNull();
  });

  it('une torche tombée dans le vide revient au dernier brasero allumé avec elle', () => {
    const { w, p } = makeWorld(1, 1, undefined, { solo: true });
    const t = giveTorch(w, 'p0');
    place(p(0), 1720); run(w, 10);
    run(w, 3, () => ({ p0: B.interact }));
    expect(w.switches.has('br1')).toBe(true);
    t.holder = null; p(0).carrying = null;
    t.x = 1800; t.y = 5000; // hors de la zone
    run(w, 2);
    expect(Math.abs(t.x - 1770)).toBeLessThan(5);
    expect(t.y).toBe(FLOOR);
  });

  it('retour volontaire au checkpoint : garde la torche, limité dans le temps', () => {
    const { w, p } = makeWorld(1, 1, undefined, { solo: true });
    place(p(0), 2900); run(w, 10);
    expect(w.activeCheckpoint).toBe('cp1');
    giveTorch(w, 'p0');
    place(p(0), 3400); run(w, 10);
    expect(w.returnToCheckpoint('p0')).toBe(true);
    run(w, 30);
    expect(Math.abs(cx(p(0)) - 2900)).toBeLessThan(80);
    expect(p(0).carrying).toBe('torch:t1');
    expect(w.returnToCheckpoint('p0')).toBe(false); // trop tôt
    run(w, 3 * TICK_RATE);
    expect(w.returnToCheckpoint('p0')).toBe(true);
  });

  it('retour au checkpoint : sans checkpoint, retour au départ ; refusé mort ou pendant la poursuite', () => {
    const { w, p } = makeWorld(1, 0, undefined, { solo: true });
    place(p(0), 900); run(w, 10);
    expect(w.returnToCheckpoint('p0')).toBe(true);
    run(w, 30);
    expect(cx(p(0))).toBeLessThan(500);
    w.kill(p(0));
    expect(w.returnToCheckpoint('p0')).toBe(false);
    const chase = makeWorld(1, 5, undefined, { solo: true });
    expect(chase.w.returnToCheckpoint('p0')).toBe(false);
  });
});
