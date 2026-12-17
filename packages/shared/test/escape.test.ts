import { describe, expect, it } from 'vitest';
import { BARS, CHAIN_CUT, DIG, FLOOR, PLAYER_H, PLAYER_MAX_HP, WATER, getEpisode, type DisguiseSystem, type HookSystem, type LiftSystem, type WaterSystem, type World } from '../src/index';
import { B, cx, makeWorld, place, run } from './helpers';

/* Épisode 3 — mécaniques propres à The Escape (une par test, positions posées à la main). */
const EP3 = () => getEpisode(3)!;
const settle = (w: World) => run(w, 20);

describe('épisode 3 — barreaux (enchaînés)', () => {
  it("l'un agrippé à l'anneau, l'autre tire chaîne tendue (F maintenu tous les deux) : les barreaux cèdent", () => {
    const { w, p } = makeWorld(2, 0, EP3());
    place(p(0), 3900 - 36); place(p(1), 3900 - 120); settle(w);
    const t = run2(w, 400, () => ({ p0: B.help, p1: B.left | B.help }), () => w.switches.has('br1'));
    expect(w.switches.has('br1')).toBe(true);
    expect(t).toBeGreaterThanOrEqual(BARS.pull);
  });
  it("sans personne à l'anneau, tirer ne sert à rien", () => {
    const { w, p } = makeWorld(2, 0, EP3());
    place(p(0), 3900 - 36); place(p(1), 3900 - 120); settle(w);
    run(w, 300, () => ({ p1: B.left | B.help }));
    expect(w.switches.has('br1')).toBe(false);
  });
  it('solo : le boulet calé contre l\'anneau, le joueur tire', () => {
    const { w, p } = makeWorld(1, 0, EP3(), { solo: true });
    const ball = w.crates.find((c) => c.id === 'ball')!;
    ball.x = 3900 - 80; ball.y = FLOOR - 64; place(p(0), 3900 - 160); settle(w);
    run2(w, 400, () => ({ p0: B.left | B.help }), () => w.switches.has('br1'));
    expect(w.switches.has('br1')).toBe(true);
  });
});

describe('épisode 3 — monte-charge à contrepoids', () => {
  it('une caisse sur le plateau du fond fait monter le pont ; deux joueurs dessus le tiennent, trois l\'enfoncent', () => {
    const { w, p } = makeWorld(4, 1, EP3());
    const lift = w.system<LiftSystem>('lift')!;
    const cr = w.crates.find((c) => c.id === 'cr1')!;
    cr.x = 40; cr.y = FLOOR - 64;
    run(w, 150);
    expect(lift.ya.lf1).toBe(FLOOR + 170); // plateau du fond en bas = pont du puits à niveau
    // deux joueurs sur le pont (1300 → 1450) : il tient
    place(p(0), 1330); place(p(1), 1420); place(p(2), 1250); place(p(3), 1100);
    run(w, 60);
    expect(lift.ya.lf1).toBe(FLOOR + 170);
    // un troisième : il s'enfonce
    place(p(2), 1375); run(w, 30);
    expect(lift.ya.lf1).toBeLessThan(FLOOR + 170);
  });
});

describe('épisode 3 — terre et plafonds fissurés', () => {
  it('E maintenu devant la terre : elle est creusée ; lâcher E trop tôt ne suffit pas', () => {
    const { w, p } = makeWorld(1, 3, EP3());
    place(p(0), 700 - 19); settle(w);
    run(w, 3, (t) => ({ p0: t === 1 ? B.right : 0 }));
    run(w, DIG.ticks - 20, (t) => ({ p0: t === 0 ? 0 : B.interact }));
    run(w, 10);
    expect(w.switches.has('d1')).toBe(false);
    run(w, DIG.ticks + 10, (t) => ({ p0: t === 0 ? 0 : B.interact }));
    expect(w.switches.has('d1')).toBe(true);
  });
  it('sous une fissure, les pierres tombent après le grondement ; un étai posé dessous les retient', () => {
    const { w, p } = makeWorld(1, 3, EP3());
    w.switches.add('d1');
    place(p(0), 1470); settle(w);
    run(w, DIG.warn + 5);
    expect(p(0).hp).toBe(PLAYER_MAX_HP - 1);
    const { w: w2, p: p2 } = makeWorld(1, 3, EP3());
    const beam = w2.crates.find((c) => c.id === 'beam1')!;
    beam.x = 1400; beam.y = FLOOR - 64;
    place(p2(0), 1500); settle(w2);
    run(w2, DIG.warn + 30);
    expect(p2(0).hp).toBe(PLAYER_MAX_HP);
  });
});

describe('épisode 3 — uniforme, gardien et badge', () => {
  it('sans uniforme, le gardien renvoie tout le monde au checkpoint ; en uniforme, il laisse passer', () => {
    const { w, p } = makeWorld(1, 4, EP3());
    const g = w.enemies.find((e) => e.id === 'w1')!;
    g.dir = -1;
    place(p(0), g.x + g.w / 2 - 120); run(w, 5);
    expect(w.phase).toBe('wipe');

    const { w: w2, p: p2 } = makeWorld(1, 4, EP3());
    place(p2(0), 520); settle(w2);
    run(w2, 3, (t) => ({ p0: t === 1 ? B.interact : 0 }));
    expect(w2.system<DisguiseSystem>('disguise')!.isDisguised('p0')).toBe(true);
    const g2 = w2.enemies.find((e) => e.id === 'w1')!;
    g2.dir = -1;
    place(p2(0), g2.x + g2.w / 2 - 120); run(w2, 30);
    expect(w2.phase).toBe('playing');
  });
  it('le lecteur refuse un détenu sans uniforme, et ouvre la passerelle à un faux gardien', () => {
    const { w, p } = makeWorld(2, 4, EP3());
    place(p(0), 2500); settle(w);
    run(w, 3, (t) => ({ p0: t === 1 ? B.interact : 0 }));
    expect(w.switches.has('rd1')).toBe(false);
    w.system<DisguiseSystem>('disguise')!.worn.set('p0', 'u1');
    run(w, 3, (t) => ({ p0: t === 1 ? B.interact : 0 }));
    expect(w.switches.has('rd1')).toBe(true);
  });
  it('un seul uniforme : un second joueur ne peut pas le prendre', () => {
    const { w, p } = makeWorld(2, 4, EP3());
    place(p(0), 510); place(p(1), 540); settle(w);
    run(w, 3, (t) => ({ p0: t === 1 ? B.interact : 0 }));
    run(w, 3, (t) => ({ p1: t === 1 ? B.interact : 0 }));
    const d = w.system<DisguiseSystem>('disguise')!;
    expect(d.isDisguised('p0')).toBe(true);
    expect(d.isDisguised('p1')).toBe(false);
  });
});

describe('épisode 3 — montée des eaux', () => {
  it("l'eau ne monte qu'une fois l'équipe partie, et noie qui reste dessous", () => {
    const { w, p } = makeWorld(1, 5, EP3());
    const water = w.system<WaterSystem>('water')!;
    const y0 = water.level;
    run(w, 120);
    expect(water.level).toBe(y0);
    place(p(0), 600); settle(w);
    expect(water.on).toBe(true);
    // on attend sur place : l'eau atteint la tête, puis noyade
    const t = run2(w, 60 * 40, () => ({}), () => p(0).status !== 'alive');
    expect(p(0).status).not.toBe('alive');
    expect(water.level).toBeLessThan(p(0).y + PLAYER_H);
    expect(t).toBeGreaterThan(WATER.breath);
  });
});

describe('épisode 3 — crochets', () => {
  it('encore enchaînés, on ne peut pas s\'accrocher ; libres, on se suspend et Saut fait lâcher vers le haut', () => {
    const { w, p } = makeWorld(1, 2, EP3());
    const hooks = w.system<HookSystem>('hooks')!;
    w.switches.delete(CHAIN_CUT);
    place(p(0), 2070, 600 + 140); p(0).y = 600 + 30; // mains sous le crochet
    w.step({ p0: B.interact }); w.step({});
    expect(hooks.hung.has('p0')).toBe(false);
    w.switches.add(CHAIN_CUT);
    place(p(0), 2070, 600 + 140); p(0).y = 600 + 30;
    w.step({}); w.step({ p0: B.interact });
    expect(hooks.hung.has('p0')).toBe(true);
    run(w, 30, () => ({ p0: B.right }));
    expect(hooks.hung.has('p0')).toBe(true);
    expect(Math.hypot(cx(p(0)) - 2070, p(0).y + PLAYER_H * 0.55 - 600)).toBeLessThan(160);
    w.step({ p0: B.jump });
    expect(hooks.hung.has('p0')).toBe(false);
    expect(p(0).vy).toBeLessThan(0);
  });
});

/** Avance jusqu'à `done` (au plus `max` ticks) ; renvoie le nombre de ticks écoulés. */
function run2(w: World, max: number, inp: (t: number) => Record<string, number>, done: () => boolean) {
  for (let t = 0; t < max; t++) { if (done()) return t; w.step(inp(t)); }
  return max;
}
