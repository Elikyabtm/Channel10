import { describe, expect, it } from 'vitest';
import { DEAD_TICKS, FLOOR, SOLO_SWITCH, WIPE_RESET_TICKS } from '../src/index';
import { makeWorld, place, run } from './helpers';

describe('mode solo', () => {
  it('l\'interrupteur solo est présent en solo, jamais en multijoueur', () => {
    expect(makeWorld(1, 0, undefined, { solo: true }).w.switches.has(SOLO_SWITCH)).toBe(true);
    expect(makeWorld(2, 0).w.switches.has(SOLO_SWITCH)).toBe(false);
  });

  it('variantes de niveau : échelles déroulées et une seule plaque suffit (forteresse)', () => {
    const { w } = makeWorld(1, 2, undefined, { solo: true });
    run(w, 60);
    const cr = w.crates[0]!;
    cr.x = 2300; cr.y = FLOOR - 64; // caisse sur la plaque A
    run(w, 80);
    expect(w.gates.g1).toBe(100);
    const multi = makeWorld(2, 2).w;
    multi.crates[0]!.x = 2300; multi.crates[0]!.y = FLOOR - 64;
    run(multi, 80);
    expect(multi.gates.g1).toBe(0); // en coop, il faut les deux plaques
  });

  it('plus de cœurs : mort directe (personne pour relever) puis retour au checkpoint, sans réinitialiser la zone', () => {
    const { w, p } = makeWorld(1, 2, undefined, { solo: true });
    w.switches.add('lvb'); run(w, 60);
    for (let i = 0; i < 3; i++) { p(0).invul = 0; w.hurt(p(0), 1); }
    expect(p(0).status).toBe('dead');
    run(w, DEAD_TICKS + 5);
    expect(p(0).status).toBe('alive');
    expect(w.phase).toBe('playing');
    expect(w.switches.has('lvb')).toBe(true); // le levier activé est conservé
    expect(w.stats.wipes).toBe(0);
  });

  it('poursuite : rattrapé par le front de glace, la zone recommence', () => {
    const { w, p } = makeWorld(1, 5, undefined, { solo: true });
    place(p(0), 900); run(w, 30);
    w.chaseX = 960; run(w, 5);
    expect(w.phase).toBe('wipe');
    run(w, WIPE_RESET_TICKS + 2);
    expect(w.phase).toBe('playing');
    expect(p(0).status).toBe('alive');
  });
});
