import { describe, expect, it } from 'vitest';
import { BTN, DT, PHYS, PLAYER_H, stepPlayerMovement, type Collider, type MoveState } from '../src/index';

const ground: Collider = { solids: [{ x: -1000, y: 500, w: 3000, h: 100 }], platforms: [], ladders: [] };
function body(x = 0, y = 500 - PLAYER_H): MoveState {
  return { x, y, vx: 0, vy: 0, facing: 1, onGround: true, coyote: 0, jumpBuffer: 0, climbing: false, noCut: false, prevBits: 0 };
}
function sim(s: MoveState, col: Collider, ticks: number, bits: (t: number) => number) {
  let minY = s.y;
  for (let t = 0; t < ticks; t++) { stepPlayerMovement(s, bits(t), col); minY = Math.min(minY, s.y); }
  return minY;
}

describe('physique joueur', () => {
  it('reste posé au sol sans dériver', () => {
    const s = body();
    sim(s, ground, 120, () => 0);
    expect(s.onGround).toBe(true);
    expect(s.y).toBeCloseTo(500 - PLAYER_H, 5);
  });

  it('saut complet ≈ 148 px, saut court nettement plus bas (saut variable)', () => {
    const full = body();
    const top = sim(full, ground, 90, () => BTN.jump);
    const short = body();
    const topShort = sim(short, ground, 90, (t) => (t < 4 ? BTN.jump : 0));
    const h = 500 - PLAYER_H - top;
    expect(h).toBeGreaterThan(135);
    expect(h).toBeLessThan(160);
    expect(500 - PLAYER_H - topShort).toBeLessThan(h * 0.6);
  });

  it('coyote time : sauter juste après avoir quitté le bord fonctionne', () => {
    const ledge: Collider = { solids: [{ x: 0, y: 500, w: 200, h: 100 }], platforms: [], ladders: [] };
    const s = body(150);
    let t0 = -1;
    for (let t = 0; t < 120; t++) {
      const bits = t0 >= 0 && t === t0 + 4 ? BTN.jump | BTN.right : BTN.right;
      stepPlayerMovement(s, bits, ledge);
      if (t0 < 0 && !s.onGround) t0 = t;
      if (t0 >= 0 && t === t0 + 4) { expect(s.vy).toBeLessThan(0); return; }
    }
    throw new Error('jamais quitté le bord');
  });

  it('ne traverse pas un mur, même à pleine vitesse', () => {
    const col: Collider = { solids: [...ground.solids, { x: 300, y: 300, w: 40, h: 200 }], platforms: [], ladders: [] };
    const s = body(0);
    sim(s, col, 200, () => BTN.right);
    expect(s.x + 34).toBeLessThanOrEqual(300);
  });

  it('plateforme traversable par le bas mais solide par le haut', () => {
    const col: Collider = { solids: ground.solids, platforms: [{ x: -100, y: 400, w: 400, h: 20 }], ladders: [] };
    const s = body(0);
    sim(s, col, 80, (t) => (t < 30 ? BTN.jump : 0));
    expect(s.onGround).toBe(true);
    expect(s.y + PLAYER_H).toBeCloseTo(400, 5);
  });

  it('échelle : on grimpe et on reste au sommet', () => {
    const col: Collider = { solids: ground.solids, platforms: [], ladders: [{ x: 0, y: 200, w: 40, h: 300 }] };
    const s = body(3);
    sim(s, col, 200, () => BTN.up);
    expect(s.y + PLAYER_H).toBeCloseTo(200, 0);
  });

  it('échelle : on l\'attrape même arrêté sur son bord (Haut ne fait pas sauter)', () => {
    // cas du grand hall (épisode 2) : le centre du personnage dépasse le bord droit de l'échelle
    const col: Collider = { solids: ground.solids, platforms: [], ladders: [{ x: 0, y: 200, w: 40, h: 300 }] };
    const s = body(36);
    sim(s, col, 200, () => BTN.up);
    expect(s.y + PLAYER_H).toBeCloseTo(200, 0);
    expect(s.x).toBeCloseTo(20 - 17, 0); // recentré sur l'échelle
  });

  it('correction de coin : un saut qui accroche une arête de quelques px continue de monter', () => {
    // plafond dont l'arête droite dépasse de 6 px au-dessus du personnage
    const lip: Collider = { solids: [...ground.solids, { x: -200, y: 330, w: 206, h: 20 }], platforms: [], ladders: [] };
    const s = body(0);
    let top = s.y;
    sim(s, lip, 40, (t) => { top = Math.min(top, s.y); return t < 30 ? BTN.jump : 0; });
    expect(top).toBeLessThan(330); // la tête dépasse le bas du plafond : le saut a continué à côté
    expect(s.x).toBeGreaterThanOrEqual(6);
    // sous un vrai plafond (plus large que la correction) : on se cogne toujours
    const roof: Collider = { solids: [...ground.solids, { x: -200, y: 330, w: 230, h: 20 }], platforms: [], ladders: [] };
    const r = body(0);
    let rtop = r.y;
    sim(r, roof, 40, (t) => { rtop = Math.min(rtop, r.y); return t < 30 ? BTN.jump : 0; });
    expect(rtop).toBeGreaterThanOrEqual(350);
  });

  it('vitesse horizontale bornée par la simulation (pas par le client)', () => {
    const s = body(0);
    sim(s, ground, 300, () => BTN.right | BTN.left | BTN.right);
    const s2 = body(0);
    sim(s2, ground, 120, () => BTN.right);
    expect(Math.abs(s2.vx)).toBeLessThanOrEqual(PHYS.runSpeed + 1e-6);
    expect(DT).toBeCloseTo(1 / 60);
  });
});
