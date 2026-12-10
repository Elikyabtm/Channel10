import { it, expect } from 'vitest';
import { entitiesOf } from '../src/index';
import { makeWorld, place, run } from './helpers';

it('zone 6 : la glace de la poursuite cède en une demi-seconde, même à plusieurs', () => {
  for (const n of [1, 4]) {
    const { w, p } = makeWorld(n, 5, undefined, { solo: n === 1 });
    const ice = entitiesOf(w.zone, 'fragileIce').find((i) => i.id === 'fi4')!;
    expect(ice.limit).toBe(30);
    for (let k = 0; k < n; k++) place(p(k), ice.x + 25 + k * 35, ice.y);
    run(w, 5);
    expect(p(0).groundRef).toBe('ice:fi4');
    run(w, 20);
    expect(w.ice.find((i) => i.id === 'fi4')!.broken).toBe(0); // tient encore ~0,4 s
    run(w, 10);
    expect(w.ice.find((i) => i.id === 'fi4')!.broken).toBeGreaterThan(0);
  }
});
