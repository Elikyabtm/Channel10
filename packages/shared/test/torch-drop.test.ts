import { it, expect } from 'vitest';
import { BTN, FLOOR, entitiesOf } from '../src/index';
import { makeWorld, place, run } from './helpers';

it('zone 2 (solo) : torche lâchée en l\'air : elle tombe au sol, ou revient si elle tombe dans le vide', () => {
  const { w, p } = makeWorld(1, 1, undefined, { solo: true });
  const t = entitiesOf(w.zone, 'torch')[0]!;
  place(p(0), t.x); run(w, 3); w.step({ p0: BTN.interact }); w.step({});
  expect(p(0).carrying).toBe('torch:' + t.id);
  // lâchée en plein saut au-dessus du sol : elle tombe sur le sol
  place(p(0), 1180, 600); w.step({ p0: BTN.interact }); w.step({});
  expect(p(0).carrying).toBeNull();
  run(w, 60);
  expect(w.torches[0]!.y).toBe(FLOOR);
  // lâchée au-dessus du vide : elle revient à sa place, à portée
  place(p(0), w.torches[0]!.x); run(w, 3); w.step({ p0: BTN.interact }); w.step({});
  const pit = w.zone.killZones[0]!;
  place(p(0), pit.x + pit.w / 2, 600); w.step({ p0: BTN.interact }); w.step({});
  run(w, 90);
  expect(w.torches[0]!.x).toBe(t.x);
  expect(w.torches[0]!.y).toBe(t.y);
});
