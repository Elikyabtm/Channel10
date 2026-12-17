import { CHAIN, chainStep, type ChainLink, type ChainNode } from '../chain';
import { CRATE_SIZE, INTERACT_RANGE, PHYS, PLAYER_H, PLAYER_W } from '../constants';
import type { PlayerAnim, PlayerState } from '../types';
import { buildCollider, entitiesOf, type World } from '../world';
import type { EpisodeSystem } from './types';

/** Interrupteur virtuel : la chaîne a été coupée (pince coupe-boulons). */
export const CHAIN_CUT = '$chainCut';
/** Identifiant de la caisse « boulet » ajoutée en solo dans les zones enchaînées. */
export const BALL_ID = 'ball';

/** Snapshot : maillons [a, b, longueur], joueurs pendus, chaîne coupée. */
export interface ChainSnap { l: [string, string, number][]; h: string[]; cut: 0 | 1 }

/**
 * Épisode 3 : l'équipe est enchaînée (voisins dans l'ordre des slots), ou le joueur solo à son boulet.
 * Le boulet est une caisse ordinaire (portée avec E, pèse sur les dalles) d'identifiant BALL_ID.
 */
export class ChainSystem implements EpisodeSystem {
  readonly id = 'chain' as const;
  private lens = new Map<string, number>();
  hanging = new Set<string>();
  constructor(private w: World) {}

  active() { return !!this.w.zone.chain && !this.w.switches.has(CHAIN_CUT); }
  maxLen() { return this.w.zone.chain?.length ?? CHAIN.length; }

  reset() {
    this.lens.clear(); this.hanging.clear();
    const z = this.w.zone;
    if (z.chain && this.w.solo && !this.w.crates.some((c) => c.id === BALL_ID)) {
      const s = z.spawns[0];
      const x = Math.max(10, s.x - 90), y = s.y - CRATE_SIZE;
      this.w.crates.push({ id: BALL_ID, x, y, vx: 0, vy: 0, carriedBy: null, homeX: x, homeY: y });
    }
  }
  checkpointReset() { this.hanging.clear(); }

  /** Maillons actuels : joueurs présents (vivants ou à terre) dans l'ordre des slots, plus le boulet en solo. */
  links(): ChainLink[] {
    const ids = [...this.w.players.values()].filter((p) => p.status === 'alive' || p.status === 'down').sort((a, b) => a.slot - b.slot).map((p) => p.id);
    const ball = this.w.crates.find((c) => c.id === BALL_ID);
    if (this.w.solo && ball && !ball.carriedBy && ids.length) ids.push('crate:' + BALL_ID);
    const out: ChainLink[] = [];
    for (let i = 0; i + 1 < ids.length; i++) {
      const key = ids[i] + '|' + ids[i + 1];
      out.push({ a: ids[i], b: ids[i + 1], len: this.lens.get(key) ?? this.maxLen() });
    }
    return out;
  }

  afterMove() {
    if (!this.active()) { this.hanging.clear(); return; }
    const links = this.links();
    if (!links.length) { this.hanging.clear(); return; }
    const view = this.w.view();
    const nodes = new Map<string, ChainNode>();
    for (const p of this.w.players.values()) {
      if (p.status !== 'alive' && p.status !== 'down') continue;
      nodes.set(p.id, {
        id: p.id, kind: 'player', x: p.x, y: p.y, w: PLAYER_W, h: PLAYER_H, vx: p.vx, vy: p.vy,
        anchored: p.onGround || p.climbing, bits: p.status === 'alive' ? (this.w.lastInputs[p.id] ?? 0) : 0,
        solids: buildCollider(this.w.zone, view, p.id).solids,
      });
    }
    const ball = this.w.crates.find((c) => c.id === BALL_ID);
    if (ball) {
      nodes.set('crate:' + BALL_ID, {
        id: 'crate:' + BALL_ID, kind: 'ball', x: ball.x, y: ball.y, w: CRATE_SIZE, h: CRATE_SIZE, vx: ball.vx, vy: ball.vy,
        anchored: !!ball.onGround, solids: buildCollider(this.w.zone, view, null).solids.filter((s) => s.ref !== 'crate:' + BALL_ID),
      });
    }
    const was = this.hanging;
    const { hanging } = chainStep(nodes, links, this.maxLen());
    for (const l of links) this.lens.set(l.a + '|' + l.b, l.len);
    for (const p of this.w.players.values()) {
      const n = nodes.get(p.id);
      if (!n) continue;
      const fall = p.vy;
      p.x = n.x; p.y = n.y; p.vx = n.vx; p.vy = n.vy;
      if (hanging.has(p.id)) {
        p.coyote = PHYS.coyoteTicks; // on peut sauter depuis la chaîne
        if (!was.has(p.id) && fall > 450) this.w.events.push({ t: 'catch', p: p.id, x: p.x + PLAYER_W / 2, y: p.y });
      }
    }
    if (ball) {
      const n = nodes.get('crate:' + BALL_ID)!;
      // posé, le boulet ne glisse pas sur son élan : il n'avance que tiré par la chaîne
      ball.x = n.x; ball.y = n.y; ball.vx = n.anchored ? 0 : n.vx; ball.vy = n.vy;
    }
    this.hanging = hanging;
  }

  moveOpts(p: PlayerState) { return this.hanging.has(p.id) ? { noUpJump: true } : undefined; }
  anim(p: PlayerState): PlayerAnim | undefined { return this.hanging.has(p.id) && !p.onGround ? 'climb' : undefined; }

  interact(p: PlayerState): boolean {
    if (!this.w.zone.chain || this.w.switches.has(CHAIN_CUT)) return false;
    const px = p.x + PLAYER_W / 2, py = p.y + PLAYER_H / 2;
    const c = entitiesOf(this.w.zone, 'cutter').find((e) => Math.abs(e.x - px) < INTERACT_RANGE && Math.abs(e.y - 30 - py) < INTERACT_RANGE + 30);
    if (!c) return false;
    this.w.switches.add(CHAIN_CUT); this.hanging.clear();
    // solo : le boulet reste sur place, détaché (il disparaît : on ne le porte plus)
    for (const q of this.w.players.values()) if (q.carrying === 'crate:' + BALL_ID) q.carrying = null;
    this.w.crates = this.w.crates.filter((k) => k.id !== BALL_ID);
    p.actionTimer = 30;
    this.w.events.push({ t: 'cut', p: p.id, e: c.id, x: c.x, y: c.y });
    return true;
  }

  snapshot(): ChainSnap | undefined {
    if (!this.w.zone.chain) return undefined;
    const cut = this.w.switches.has(CHAIN_CUT);
    return { l: cut ? [] : this.links().map((l) => [l.a, l.b, Math.round(l.len)]), h: [...this.hanging], cut: cut ? 1 : 0 };
  }
}
