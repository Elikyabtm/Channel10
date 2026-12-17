import { describe, expect, it } from 'vitest';
import { CRATE_SIZE, DEAD_TICKS, DOWN_TICKS, FLOOR, PLAYER_H, REVIVE_TICKS, TICK_RATE, WIPE_RESET_TICKS, getEpisode, trainingEpisode } from '../src/index';
import { B, cx, feet, makeWorld, place, run } from './helpers';

describe('règles coopératives', () => {
  it('les joueurs apparaissent au sol dans chaque zone', () => {
    for (let z = 0; z < 6; z++) {
      const { w, p } = makeWorld(4, z);
      run(w, 60);
      for (let i = 0; i < 4; i++) {
        expect(p(i).onGround, `zone ${z} joueur ${i}`).toBe(true);
        expect(p(i).status).toBe('alive');
      }
    }
  });

  it('on peut se tenir sur la tête d\'un coéquipier', () => {
    const { w, p } = makeWorld(2);
    place(p(0), 300); place(p(1), 300, FLOOR - PLAYER_H - 40);
    run(w, 60);
    expect(p(1).groundRef).toBe('p:p0');
    expect(feet(p(1))).toBeCloseTo(p(0).y, 0);
  });

  it('courte échelle (F) : le coéquipier porté franchit le mur de 300 px de la forêt', () => {
    const { w, p } = makeWorld(2);
    place(p(0), 3870); place(p(1), 3870, FLOOR - PLAYER_H - 20);
    run(w, 40);
    expect(p(1).groundRef).toBe('p:p0');
    run(w, 90, (t) => ({ p0: t === 0 ? B.help : 0, p1: B.right }));
    expect(feet(p(1))).toBeCloseTo(580, 0);
    expect(p(1).onGround).toBe(true);
  });

  it('sans courte échelle, sauter depuis la tête ne suffit pas pour ce mur', () => {
    const { w, p } = makeWorld(2);
    place(p(0), 3870); place(p(1), 3870, FLOOR - PLAYER_H - 20);
    run(w, 40);
    run(w, 90, () => ({ p1: B.jump | B.right }));
    expect(feet(p(1))).toBeGreaterThan(700);
  });

  it('levier persistant : l\'échelle se déroule et reste active', () => {
    const { w, p } = makeWorld(2);
    place(p(1), 4120, 580);
    run(w, 20);
    w.step({ p1: B.interact }); w.step({});
    expect(w.switches.has('lv1')).toBe(true);
    place(p(1), 4500); run(w, 120);
    expect(w.switches.has('lv1')).toBe(true);
    // le joueur du bas grimpe à l'échelle
    place(p(0), 3878); run(w, 20);
    run(w, 200, () => ({ p0: B.up }));
    expect(feet(p(0))).toBeCloseTo(580, 0);
  });

  it('caisse : porter, poser, pousser et s\'en servir de marche', () => {
    const { w, p } = makeWorld(1);
    const c = w.crates[0];
    place(p(0), c.x - 30); run(w, 10);
    w.step({ p0: B.interact }); w.step({});
    expect(p(0).carrying).toBe('crate:cr1');
    run(w, 30, () => ({ p0: B.right }));
    w.step({ p0: B.interact }); w.step({});
    expect(p(0).carrying).toBe(null);
    run(w, 30);
    expect(c.y + CRATE_SIZE).toBeCloseTo(FLOOR, 0);
    // pousser
    const x0 = c.x;
    place(p(0), c.x - 30); run(w, 5);
    run(w, 40, () => ({ p0: B.right }));
    expect(c.x).toBeGreaterThan(x0 + 20);
  });

  it('plaques simultanées : la herse ne s\'ouvre qu\'avec les deux plaques (forteresse)', () => {
    const { w, p } = makeWorld(3, 2);
    place(p(0), 2345); run(w, 60);
    expect(w.gates.g1).toBe(0);
    place(p(1), 2845); run(w, 60);
    expect(w.gates.g1).toBe(100);
    place(p(1), 2600); run(w, 120);
    expect(w.gates.g1).toBe(0);
  });

  it('à 2 joueurs : caisse sur une plaque + joueur sur l\'autre, le second passe et active le levier', () => {
    const { w, p } = makeWorld(2, 2);
    const c = w.crates[0];
    c.x = 2300 + 13; c.y = FLOOR - CRATE_SIZE; // caisse posée sur la plaque A
    place(p(0), 2845); place(p(1), 3100); run(w, 60);
    expect(w.gates.g1).toBe(100);
    run(w, 80, () => ({ p1: B.right }));
    expect(cx(p(1))).toBeGreaterThan(3250);
    place(p(1), 3420); run(w, 5);
    w.step({ p1: B.interact }); w.step({});
    place(p(0), 2600); run(w, 120); // le joueur quitte la plaque B
    expect(w.gates.g1).toBe(100); // le levier persistant maintient l'ouverture
  });

  it('pont-levis : le levier l\'abaisse et on traverse les douves', () => {
    const { w, p } = makeWorld(2, 2);
    place(p(0), 1200); run(w, 20);
    run(w, 60, () => ({ p0: B.right }));
    expect(cx(p(0))).toBeLessThan(1250); // le pont relevé bloque
    w.switches.add('lvb'); run(w, 60, () => ({ p0: 0 }));
    expect(w.gates.db1).toBe(100);
    run(w, 150, () => ({ p0: B.right }));
    expect(cx(p(0))).toBeGreaterThan(1700);
    expect(p(0).status).toBe('alive');
  });

  it('torche et froid : loin de la chaleur on gèle, près de la torche on se réchauffe', () => {
    const { w, p } = makeWorld(2, 1);
    place(p(0), 1500); place(p(1), 1500);
    run(w, 10 * TICK_RATE);
    expect(p(0).warmth).toBeLessThan(80);
    const t = w.torches[0]; t.x = 1520; t.y = FLOOR;
    run(w, 3 * TICK_RATE);
    expect(p(0).warmth).toBeGreaterThan(90);
  });

  it('brasero : allumé avec la torche, il ouvre la herse quand les 3 brûlent', () => {
    const { w, p } = makeWorld(2, 1);
    place(p(0), 430); run(w, 10);
    w.step({ p0: B.interact }); w.step({});
    expect(p(0).carrying).toBe('torch:t1');
    for (const [id, x] of [['br1', 1720], ['br2', 3150], ['br3', 4560]] as const) {
      place(p(0), x - 30); run(w, 10);
      w.step({ p0: B.interact }); w.step({});
      expect(w.switches.has(id)).toBe(true);
      expect(p(0).carrying).toBe('torch:t1');
    }
    run(w, 60);
    expect(w.gates.g1).toBe(100);
  });

  it('glace fragile : cède plus vite à deux, se reforme ensuite', () => {
    const solo = makeWorld(1, 4);
    place(solo.p(0), 860, 860); let ticks = 0;
    while (solo.w.ice[0].broken === 0 && ticks < 400) { solo.w.step({}); ticks++; }
    const duo = makeWorld(2, 4);
    place(duo.p(0), 840, 860); place(duo.p(1), 880, 860); let t2 = 0;
    while (duo.w.ice[0].broken === 0 && t2 < 400) { duo.w.step({}); t2++; }
    expect(t2).toBeLessThan(ticks);
    run(solo.w, 5 * TICK_RATE);
    expect(solo.w.ice[0].broken).toBe(0);
  });

  it('dégâts, à terre, réanimation par un coéquipier (F maintenu)', () => {
    const { w, p } = makeWorld(2);
    place(p(0), 300); place(p(1), 340); run(w, 10);
    for (let i = 0; i < 3; i++) { p(0).invul = 0; w.hurt(p(0), 0); }
    expect(p(0).status).toBe('down');
    run(w, REVIVE_TICKS + 5, () => ({ p1: B.help }));
    expect(p(0).status).toBe('alive');
    expect(p(0).hp).toBe(2);
  });

  it('à terre non réanimé -> mort -> réapparition au checkpoint', () => {
    const { w, p } = makeWorld(2);
    w.activeCheckpoint = 'cp1';
    place(p(0), 300); run(w, 5);
    for (let i = 0; i < 3; i++) { p(0).invul = 0; w.hurt(p(0), 0); }
    run(w, DOWN_TICKS + 2);
    expect(p(0).status).toBe('dead');
    run(w, DEAD_TICKS + 2);
    expect(p(0).status).toBe('alive');
    expect(Math.abs(cx(p(0)) - 3680)).toBeLessThan(120);
  });

  it('équipe éliminée : la zone est réinitialisée', () => {
    const { w, p } = makeWorld(2);
    w.switches.add('lv1');
    w.kill(p(0)); w.kill(p(1)); w.step({});
    expect(w.phase).toBe('wipe');
    run(w, WIPE_RESET_TICKS + 2);
    expect(w.phase).toBe('playing');
    expect(w.switches.has('lv1')).toBe(false);
    expect(p(0).status).toBe('alive');
    expect(w.stats.wipes).toBe(1);
  });

  it('sortie de zone : tous les joueurs actifs doivent être dans la porte', () => {
    const { w, p } = makeWorld(2);
    const ex = w.zone.exit;
    place(p(0), ex.x + 40); run(w, 30);
    expect(w.phase).toBe('playing');
    place(p(1), ex.x + 90); run(w, 5);
    expect(w.phase).toBe('transition');
    run(w, 2 * TICK_RATE);
    expect(w.zoneIndex).toBe(1);
  });

  it('un joueur absent (déconnecté) ne bloque pas la sortie', () => {
    const { w, p } = makeWorld(3);
    w.setAway('p2', true);
    const ex = w.zone.exit;
    place(p(0), ex.x + 40); place(p(1), ex.x + 90); run(w, 5);
    expect(w.phase).toBe('transition');
  });

  it('caisse et torche tombées dans le vide réapparaissent (pas de softlock)', () => {
    const { w } = makeWorld(1, 4);
    const t = w.torches[0]; t.x = 1000; t.y = FLOOR + 60;
    run(w, 2);
    expect(t.x).toBe(520);
    const v = makeWorld(1, 0).w;
    const c = v.crates[0]; c.x = 1150; c.y = 900;
    run(v, 60);
    expect(c.x).toBe(c.homeX);
  });

  it('poursuite : le front avance et élimine les retardataires ; respawn près d\'un coéquipier', () => {
    const { w, p } = makeWorld(2, 5);
    place(p(0), 900); place(p(1), 200); run(w, 2);
    expect(w.chaseOn).toBe(true);
    run(w, 4 * TICK_RATE);
    expect(p(1).status).toBe('dead');
    place(p(0), 3000); // le coéquipier a pris de l'avance
    run(w, DEAD_TICKS + 5);
    expect(p(1).status).toBe('alive');
    expect(Math.abs(p(1).x - p(0).x)).toBeLessThan(5);
  });

  it('écraser un squelette en lui sautant dessus', () => {
    const { w, p } = makeWorld(1);
    const e = w.enemies[0];
    e.speed = 0;
    place(p(0), e.x + e.w / 2, e.y - 60); p(0).vy = 300;
    run(w, 20);
    expect(e.alive).toBe(false);
    expect(p(0).hp).toBe(3);
  });

  it('victoire à la fin de l\'épisode (portail du Mur)', () => {
    const { w, p } = makeWorld(2, 5);
    const ex = w.zone.exit;
    place(p(0), ex.x + 60); place(p(1), ex.x + 140); run(w, 5);
    expect(w.phase).toBe('victory');
    expect(w.completed).toBe(true);
    expect(w.snapshot().stats?.stars).toBeGreaterThanOrEqual(1);
  });

  it('parcours d\'entraînement jouable en solo', () => {
    const w = makeWorld(1, 0, trainingEpisode()).w;
    expect(w.zone.id).toBe('training');
    expect(getEpisode(4)).toBeNull(); // épisodes 4 à 10 : pas encore jouables (le 3 est en construction)
  });
});
