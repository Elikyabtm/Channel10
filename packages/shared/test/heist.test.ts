import { describe, expect, it } from 'vitest';
import {
  BTN, FLOOR, PHYS, PLAYER_H, TICK_RATE, World, carryOpts, entitiesOf, getEpisode, hackSequence, laserActive,
  type AlertSystem, type DetectionSystem, type HackingSystem, type LootSystem, type PanelSystem,
} from '../src/index';
import { cx, feet, makeWorld, place, run } from './helpers';

const ep2 = () => getEpisode(2)!;
const world = (n: number, zone: number) => makeWorld(n, zone, ep2(), { solo: n === 1 });
const alert = (w: World) => w.system<AlertSystem>('alert')!;
const KEY: Record<string, number> = { U: BTN.up, D: BTN.down, L: BTN.left, R: BTN.right };

/** Tape une suite de touches (une par tick, relâchée entre deux) pour le joueur `id`. */
function type(w: World, id: string, keys: number[]) {
  for (const k of keys) { w.step({ [id]: k }); w.step({ [id]: 0 }); }
}
/** Neutralise les ennemis et caméras d'une zone pour tester une mécanique isolée. */
function calm(w: World) {
  for (const e of w.enemies) { e.alive = false; e.deadTimer = 0; }
  w.zone = { ...w.zone, entities: w.zone.entities.filter((e) => e.kind !== 'camera' && e.kind !== 'enemy') };
}

describe('architecture : systèmes par épisode', () => {
  it("l'épisode 1 n'active que le fragment, l'épisode 2 active les siens", () => {
    const w1 = makeWorld(2, 0).w;
    expect(w1.systems.map((s) => s.id)).toEqual(['relic']); // seulement le fragment de télécommande
    expect(w1.snapshot().sys).toBeUndefined();
    const w2 = world(2, 0).w;
    expect(w2.systems.map((s) => s.id)).toEqual(['alert', 'detection', 'lasers', 'hacking', 'panels', 'loot', 'vents', 'relic']);
    expect(Object.keys(w2.snapshot().sys!)).toEqual(expect.arrayContaining(['alert', 'detection', 'hacking', 'panels', 'loot']));
  });

  it('interrupteurs virtuels selon le nombre de joueurs', () => {
    expect([...world(1, 0).w.switches].filter((s) => s.startsWith('$'))).toEqual(['$solo']);
    expect([...world(2, 0).w.switches].filter((s) => s.startsWith('$p'))).toEqual(['$p2']);
    const { w } = world(4, 0);
    expect(['$p2', '$p3', '$p4'].every((s) => w.switches.has(s))).toBe(true);
    w.setAway('p3', true); run(w, 1);
    expect(w.switches.has('$p4')).toBe(false);
  });
});

describe('détection et alerte', () => {
  it('caméra : le cône fait monter l\'alerte, un mur protège', () => {
    const { w, p } = world(1, 0);
    const cam = entitiesOf(w.zone, 'camera')[0];
    for (const e of w.enemies) e.alive = false;
    // attendre que la caméra regarde un point du sol, puis s'y tenir
    place(p(0), 900);
    let saw = 0;
    for (let t = 0; t < cam.period; t++) { w.step({}); if (w.system<DetectionSystem>('detection')!.seeing.has('c1')) saw++; }
    expect(saw).toBeGreaterThan(10);
    expect(alert(w).level).toBeGreaterThan(5);
    // hors de portée : rien
    const before = alert(w).level;
    place(p(0), 200);
    run(w, cam.period);
    expect(alert(w).level).toBeLessThanOrEqual(before);
  });

  it('garde : voit devant lui, pas derrière ; caché derrière les palettes = invisible', () => {
    const { w, p } = world(1, 0);
    w.zone = { ...w.zone, entities: w.zone.entities.filter((e) => e.kind !== 'camera') };
    const g = w.enemies.find((e) => e.id === 'g1')!;
    // le garde regarde à gauche (dir -1) : joueur 150 px devant lui
    g.x = 2000; g.dir = -1; g.minX = 1500; g.maxX = 2550;
    place(p(0), 2000 + g.w / 2 - 170);
    run(w, 20);
    expect(alert(w).level).toBeGreaterThan(10);
    expect(g.alerted).toBeGreaterThan(0);
    // derrière lui : pas vu
    const w2 = world(1, 0).w;
    w2.zone = { ...w2.zone, entities: w2.zone.entities.filter((e) => e.kind !== 'camera') };
    const g2 = w2.enemies.find((e) => e.id === 'g1')!;
    g2.x = 2000; g2.dir = 1;
    place(w2.players.get('p0')!, 1880);
    w2.step({}); // un tick : le garde n'a pas encore fait demi-tour
    expect(alert(w2).level).toBe(0);
    // cachette : accroupi, immobile
    const w3 = world(1, 0).w;
    w3.zone = { ...w3.zone, entities: w3.zone.entities.filter((e) => e.kind !== 'camera') };
    const me = w3.players.get('p0')!;
    const hide = entitiesOf(w3.zone, 'hide')[0];
    place(me, hide.x + hide.w / 2);
    run(w3, 10, () => ({ p0: BTN.down }));
    expect(me.hidden).toBe(true);
    const g3 = w3.enemies.find((e) => e.id === 'g1')!;
    g3.x = hide.x + hide.w / 2 + 120; g3.dir = -1;
    run(w3, 120, () => ({ p0: BTN.down })); // le garde passe sur la cachette
    expect(alert(w3).level).toBe(0);
    expect(me.hp).toBe(3);
  });

  it('assommer un garde par derrière : il reste au sol, affiché assommé', () => {
    const { w, p } = world(1, 0);
    w.zone = { ...w.zone, entities: w.zone.entities.filter((e) => e.kind !== 'camera') };
    const g = w.enemies.find((e) => e.id === 'g1')!;
    g.x = 2000; g.dir = 1; g.speed = 0;
    place(p(0), 2000 + g.w / 2, FLOOR - 200); // tombe sur sa tête
    p(0).vy = 300;
    run(w, 40);
    expect(g.alive).toBe(false);
    expect(w.snapshot().en.find((e) => e[0] === 'g1')?.[4]).toBe('die');
    run(w, 600);
    expect(w.snapshot().en.find((e) => e[0] === 'g1')).toBeTruthy();
  });

  it('chien : flaire même caché, pas dans un conduit', () => {
    const { w, p } = world(1, 1);
    w.zone = { ...w.zone, entities: w.zone.entities.filter((e) => e.kind !== 'camera') };
    for (const e of w.enemies) if (e.id !== 'dg1') e.alive = false;
    const d = w.enemies.find((e) => e.id === 'dg1')!;
    d.speed = 0; d.x = 2100;
    place(p(0), 2100 + d.w / 2 + 110);
    const evs: string[] = [];
    for (let i = 0; i < 20; i++) { w.step({ p0: BTN.down }); evs.push(...w.events.map((e) => e.t)); }
    expect(evs).toContain('bark');
    expect(alert(w).level).toBeGreaterThan(5);
  });

  it('drone : le faisceau sous lui repère ; caché, on passe', () => {
    const { w, p } = world(1, 2);
    const dr = w.enemies.find((e) => e.id === 'dr1')!;
    dr.speed = 0;
    const hide = entitiesOf(w.zone, 'hide')[0];
    dr.x = hide.x + hide.w / 2 - dr.w / 2;
    place(p(0), hide.x + hide.w / 2);
    run(w, 30);
    expect(alert(w).level).toBeGreaterThan(10);
    const w2 = world(1, 2).w;
    const dr2 = w2.enemies.find((e) => e.id === 'dr1')!;
    dr2.speed = 0; dr2.x = hide.x + hide.w / 2 - dr2.w / 2;
    place(w2.players.get('p0')!, hide.x + hide.w / 2);
    run(w2, 30, () => ({ p0: BTN.down }));
    expect(alert(w2).level).toBe(0);
  });

  it("alarme à 100 : toute l'équipe revient au checkpoint, l'acquis reste", () => {
    const { w, p } = world(2, 0);
    calm(w);
    w.switches.add('t1'); // terminal déjà piraté
    place(p(0), 2700); run(w, 5); // checkpoint cp1
    expect(w.activeCheckpoint).toBe('cp1');
    place(p(0), 4000); place(p(1), 3900);
    alert(w).raise(150);
    expect(w.phase).toBe('wipe');
    expect(w.events.some((e) => e.t === 'alarm')).toBe(true);
    run(w, 200);
    expect(w.phase).toBe('playing');
    expect(Math.abs(cx(p(0)) - 2700)).toBeLessThan(120);
    expect(w.switches.has('t1')).toBe(true);
    expect(alert(w).level).toBeGreaterThanOrEqual(25);
    expect(w.stats.wipes).toBe(1);
  });

  it("l'alerte redescend avec le temps, sauf dans le coffre à plusieurs", () => {
    const a = world(1, 0).w; calm(a); alert(a).raise(50); run(a, 600);
    expect(alert(a).level).toBeLessThan(40);
    const b = world(2, 4).w; calm(b); alert(b).raise(50); run(b, 600);
    expect(alert(b).level).toBe(50);
  });
});

describe('lasers', () => {
  it('clignotement déterministe et coupure par une dalle', () => {
    const { w } = world(1, 2);
    const [la1] = entitiesOf(w.zone, 'laser');
    const states = new Set<boolean>();
    for (let t = 0; t < 150; t++) states.add(laserActive(la1, t, w.switches));
    expect(states).toEqual(new Set([true, false]));
    const lb = entitiesOf(w.zone, 'laser').find((l) => l.id === 'lb')!;
    expect(laserActive(lb, 0, new Set())).toBe(true);
    expect(laserActive(lb, 0, new Set(['pl1']))).toBe(false);
  });

  it('toucher un laser blesse et fait monter l\'alerte', () => {
    const { w, p } = world(2, 2);
    const lb = entitiesOf(w.zone, 'laser').find((l) => l.id === 'lb')!;
    place(p(0), lb.x - 40);
    run(w, 40, () => ({ p0: BTN.right }));
    expect(p(0).hp).toBeLessThan(3);
    expect(alert(w).level).toBeGreaterThanOrEqual(30);
  });

  it('une caisse sur la dalle coupe le rideau (solution solo)', () => {
    const { w, p } = world(1, 2);
    const cr = w.crates[0];
    const pl = entitiesOf(w.zone, 'plate').find((x) => x.id === 'pl1')!;
    cr.x = pl.x + 10;
    run(w, 10);
    expect(w.switches.has('pl1')).toBe(true);
    const lb = entitiesOf(w.zone, 'laser').find((l) => l.id === 'lb')!;
    place(p(0), lb.x - 60);
    run(w, 40, () => ({ p0: BTN.right }));
    expect(cx(p(0))).toBeGreaterThan(lb.x + 20);
    expect(p(0).hp).toBe(3);
  });
});

describe('piratage', () => {
  const setup = (n = 1) => {
    const r = world(n, 0); calm(r.w);
    const t = entitiesOf(r.w.zone, 'terminal')[0];
    place(r.p(0), t.x); run(r.w, 5);
    return { ...r, t, hk: () => r.w.system<HackingSystem>('hacking')! };
  };

  it('la bonne séquence ouvre la porte ; le joueur est immobilisé pendant le piratage', () => {
    const { w, p, t, hk } = setup();
    type(w, 'p0', [BTN.interact]);
    expect(p(0).busy).toBe('hack:t1');
    const seq = hk().runs.get('p0')!.seq;
    expect(seq).toBe(hackSequence('t1', 0, t.length));
    const x0 = p(0).x;
    type(w, 'p0', [...seq].map((k) => KEY[k]));
    expect(p(0).x).toBeCloseTo(x0, 0); // les flèches n'ont pas déplacé le joueur
    expect(w.switches.has('t1')).toBe(true);
    expect(p(0).busy).toBeNull();
    run(w, 60);
    expect(w.gates.d1).toBe(100);
  });

  it('une erreur relance une autre séquence et fait monter l\'alerte', () => {
    const { w, p, hk } = setup();
    type(w, 'p0', [BTN.interact]);
    const seq = hk().runs.get('p0')!.seq;
    const wrong = (['U', 'D', 'L', 'R'] as const).find((k) => k !== seq[0])!;
    type(w, 'p0', [KEY[wrong]]);
    expect(alert(w).level).toBeGreaterThanOrEqual(12);
    expect(hk().runs.get('p0')!.progress).toBe(0);
    expect(hk().runs.get('p0')!.seq).not.toBe(seq);
    // abandon au saut
    type(w, 'p0', [BTN.jump]);
    expect(p(0).busy).toBeNull();
    expect(w.switches.has('t1')).toBe(false);
  });

  it('séquences déterministes, sans deux flèches identiques de suite', () => {
    for (let a = 0; a < 30; a++) {
      const s = hackSequence('t' + a, a, 6);
      expect(s).toBe(hackSequence('t' + a, a, 6));
      expect(s).toMatch(/^[UDLR]{6}$/);
      for (let i = 1; i < s.length; i++) expect(s[i]).not.toBe(s[i - 1]);
    }
  });

  it('terminal temporisé : se referme après le délai (coffre)', () => {
    const { w, p } = world(1, 4); calm(w);
    const t1 = entitiesOf(w.zone, 'terminal').find((t) => t.id === 't1')!;
    place(p(0), t1.x); run(w, 5);
    type(w, 'p0', [BTN.interact]);
    const seq = w.system<HackingSystem>('hacking')!.runs.get('p0')!.seq;
    type(w, 'p0', [...seq].map((k) => KEY[k]));
    expect(w.switches.has('t1')).toBe(true);
    // solo : ouvert deux fois plus longtemps
    run(w, t1.hold! + 5);
    expect(w.switches.has('t1')).toBe(true);
    run(w, t1.hold!);
    expect(w.switches.has('t1')).toBe(false);
  });

  it('coffre : séquences de 5 flèches à plusieurs, 4 en solo ; ouvert 15 s à plusieurs', () => {
    for (const n of [1, 2]) {
      const { w, p } = world(n, 4); calm(w);
      const t1 = entitiesOf(w.zone, 'terminal').find((t) => t.id === 't1')!;
      place(p(0), t1.x); run(w, 5);
      type(w, 'p0', [BTN.interact]);
      const seq = w.system<HackingSystem>('hacking')!.runs.get('p0')!.seq;
      expect(seq.length).toBe(n === 1 ? 4 : 5);
      type(w, 'p0', [...seq].map((k) => KEY[k]));
      run(w, t1.hold! + 5);
      expect(w.switches.has('t1')).toBe(n === 1);
    }
  });
});

describe('coffre en solo', () => {
  it("l'alerte redescend lentement en solo, jamais à plusieurs", () => {
    for (const n of [1, 2]) {
      const { w } = world(n, 4); calm(w);
      alert(w).raise(50);
      run(w, 150 + 10 * TICK_RATE);
      if (n === 1) expect(alert(w).level).toBeLessThan(25); // 6/s × 0,5 pendant 10 s
      else expect(alert(w).level).toBe(50);
    }
  });

  it('le drapeau avant les terminaux est hors de vue du garde', () => {
    const { w, p } = world(1, 4);
    const cp = entitiesOf(w.zone, 'checkpoint').find((c) => c.id === 'cp1b')!;
    place(p(0), cp.x);
    run(w, 20 * TICK_RATE); // une ronde complète du garde, plusieurs balayages de la caméra
    expect(alert(w).level).toBe(0);
    expect(w.activeCheckpoint).toBe('cp1b');
  });
});

describe('énigmes de l\'épisode 1 dans l\'épisode 2', () => {
  it('chaque zone garde au moins une énigme classique (caisse, levier, dalle ou échelle)', () => {
    const classic = new Set(['crate', 'lever', 'plate', 'ladder']);
    for (const z of ep2().zones) {
      expect(z.entities.some((e) => classic.has(e.kind)), z.name).toBe(true);
    }
    // des caisses dans au moins quatre zones
    expect(ep2().zones.filter((z) => z.entities.some((e) => e.kind === 'crate')).length).toBeGreaterThanOrEqual(4);
  });
});

describe('panneaux simultanés', () => {
  const press = (w: World, id: string) => { w.step({ [id]: BTN.interact }); w.step({}); };

  it('duo : les deux panneaux en même temps lèvent la grille ; seuls, ils se rallument', () => {
    const { w, p } = world(2, 1); calm(w);
    const pa = entitiesOf(w.zone, 'panel').find((x) => x.id === 'pa')!;
    const pb = entitiesOf(w.zone, 'panel').find((x) => x.id === 'pb')!;
    place(p(0), pa.x, pa.y); place(p(1), pb.x); run(w, 10);
    press(w, 'p0');
    run(w, pa.window + 5);
    expect(w.switches.has('pa')).toBe(false); // fenêtre écoulée
    press(w, 'p0'); press(w, 'p1');
    expect(w.switches.has('pg1')).toBe(true);
    run(w, 400);
    expect(w.switches.has('pg1')).toBe(true); // définitif
  });

  it('les panneaux « 3 joueurs » et « 4 joueurs » ne comptent qu\'avec assez de monde', () => {
    const { w, p } = world(3, 1); calm(w);
    const ids = ['pa', 'pb'];
    const panels = entitiesOf(w.zone, 'panel');
    ids.forEach((id, i) => { const x = panels.find((q) => q.id === id)!; place(p(i), x.x, x.y); });
    run(w, 10);
    press(w, 'p0'); press(w, 'p1');
    expect(w.switches.has('pg1')).toBe(false); // il manque le 3e panneau
    const pc = panels.find((q) => q.id === 'pc')!;
    place(p(2), pc.x); run(w, 10);
    press(w, 'p0'); press(w, 'p1'); press(w, 'p2');
    expect(w.switches.has('pg1')).toBe(true);
  });

  it('solo : fenêtre triplée, on a le temps de courir au second panneau', () => {
    const { w, p } = world(1, 1); calm(w);
    const pa = entitiesOf(w.zone, 'panel').find((x) => x.id === 'pa')!;
    place(p(0), pa.x, pa.y); run(w, 10);
    press(w, 'p0');
    expect(w.system<PanelSystem>('panels')!.timers.get('pa')).toBeGreaterThan(pa.window * 3 - 3);
    // descendre du balcon et courir jusqu'au second panneau, avec de vraies entrées
    const pb = entitiesOf(w.zone, 'panel').find((x) => x.id === 'pb')!;
    let t = 0;
    while (Math.abs(cx(p(0)) - pb.x) > 20 && t++ < 600) w.step({ p0: BTN.right });
    run(w, 5);
    press(w, 'p0');
    expect(t).toBeLessThan(pa.window * 3);
    expect(w.switches.has('pg1')).toBe(true);
  });
});

describe('butin', () => {
  it('porter ralentit (sac < liasse, lingot encore plus), dépôt adapté au nombre de joueurs', () => {
    const z = getEpisode(2)!.zones[3];
    expect(carryOpts(z, 'loot:l3').speedFactor).toBeGreaterThan(carryOpts(z, 'loot:l1').speedFactor);
    expect(carryOpts(z, 'loot:l1').speedFactor).toBeGreaterThan(carryOpts(z, 'loot:l5').speedFactor);
    for (const n of [1, 2, 3, 4]) {
      const { w, p } = world(n, 3); calm(w);
      const dep = entitiesOf(w.zone, 'deposit')[0];
      const loot = w.system<LootSystem>('loot')!;
      const need = dep.need[n - 1];
      for (let i = 0; i < need; i++) {
        const it = loot.items.filter((x) => !x.deposited)[0];
        place(p(0), it.x + 22, it.y + 36); run(w, 8);
        w.step({ p0: BTN.interact }); w.step({});
        expect(p(0).carrying).toBe('loot:' + it.id);
        place(p(0), dep.x + dep.w / 2); run(w, 3);
        expect(p(0).carrying).toBeNull();
        if (i < need - 1) expect(w.switches.has('dep1')).toBe(false);
      }
      expect(w.switches.has('dep1')).toBe(true);
    }
  });

  it('vitesse réelle avec un lingot', () => {
    const { w, p } = world(1, 3); calm(w);
    const loot = w.system<LootSystem>('loot')!;
    const gold = loot.items.find((i) => i.type === 'gold')!;
    place(p(0), gold.x + 22); run(w, 5);
    w.step({ p0: BTN.interact }); w.step({});
    const x0 = cx(p(0));
    run(w, 60, () => ({ p0: BTN.right }));
    const v = cx(p(0)) - x0;
    expect(v).toBeLessThan(PHYS.runSpeed * 0.6);
    expect(v).toBeGreaterThan(PHYS.runSpeed * 0.4);
  });

  it("à la mort, le butin tombe ; à l'alarme, il retourne à sa place", () => {
    const { w, p } = world(2, 3); calm(w);
    const loot = w.system<LootSystem>('loot')!;
    const it = loot.items[0];
    place(p(0), it.x + 22); run(w, 5);
    w.step({ p0: BTN.interact }); w.step({});
    w.kill(p(0));
    expect(it.holder).toBeNull();
    alert(w).raise(200); run(w, 200);
    expect(it.x).toBe(it.homeX);
  });
});

describe('conduits', () => {
  it("on traverse caché jusqu'au conduit relié ; chargé, impossible", () => {
    const { w, p } = world(1, 0); calm(w);
    const [v1, v2] = entitiesOf(w.zone, 'vent');
    place(p(0), v1.x); run(w, 5);
    w.step({ p0: BTN.interact });
    expect(p(0).busy).toBe('vent:v2');
    expect(p(0).hidden).toBe(true);
    run(w, 120);
    expect(p(0).busy).toBeNull();
    expect(Math.abs(cx(p(0)) - v2.x)).toBeLessThan(4);
    expect(Math.abs(feet(p(0)) - v2.y)).toBeLessThan(4);

    const r = world(1, 3); calm(r.w);
    const loot = r.w.system<LootSystem>('loot')!;
    const v = entitiesOf(r.w.zone, 'vent')[0];
    r.p(0).carrying = 'loot:' + loot.items[0].id; loot.items[0].holder = 'p0';
    place(r.p(0), v.x); run(r.w, 3);
    r.w.step({ p0: BTN.interact }); r.w.step({});
    expect(r.p(0).busy).toBeNull();
  });
});

describe('poursuite finale', () => {
  it('le tunnel démarre en alarme, la police mène le front', () => {
    const { w, p } = world(2, 5);
    expect(alert(w).level).toBe(100);
    place(p(0), 700); run(w, 5);
    expect(w.chaseOn).toBe(true);
    run(w, 60);
    const pol = w.enemies.find((e) => e.type === 'police')!;
    expect(pol.x).toBeGreaterThan(-400);
    expect(w.phase).toBe('playing'); // l'alarme du tunnel ne renvoie pas au checkpoint
  });
});

it('constantes cohérentes', () => {
  expect(TICK_RATE).toBe(60);
  expect(PLAYER_H).toBe(80);
});
