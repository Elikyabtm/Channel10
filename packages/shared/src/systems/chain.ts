import { CHAIN, chainStep, type ChainLink, type ChainNode } from '../chain';
import { CRATE_SIZE, INTERACT_RANGE, PHYS, PLAYER_H, PLAYER_W } from '../constants';
import { BTN, type PlayerAnim, type PlayerState } from '../types';
import { buildCollider, entitiesOf, type World } from '../world';
import type { EpisodeSystem } from './types';

/** Interrupteur virtuel : la chaîne a été coupée (pince coupe-boulons). */
export const CHAIN_CUT = '$chainCut';
/** Identifiant de la caisse « boulet » ajoutée en solo dans les zones enchaînées. */
export const BALL_ID = 'ball';

/** Snapshot : maillons [a, b, longueur], joueurs pendus, chaîne coupée, barreaux en cours d'arrachage [id, %]. */
export interface ChainSnap { l: [string, string, number][]; h: string[]; cut: 0 | 1; b?: [string, number][] }

/** Barreaux : ticks de traction nécessaires, portée de l'anneau. */
export const BARS = { pull: 90, grip: 55, wedge: 75 };

/**
 * Épisode 3 : l'équipe est enchaînée (voisins dans l'ordre des slots), ou le joueur solo à son boulet.
 * Le boulet est une caisse ordinaire (portée avec E, pèse sur les dalles) d'identifiant BALL_ID.
 */
export class ChainSystem implements EpisodeSystem {
  readonly id = 'chain' as const;
  private lens = new Map<string, number>();
  hanging = new Set<string>();
  /** Progression de l'arrachage de chaque grille de barreaux (ticks). */
  pull = new Map<string, number>();
  /** Corps agrippés aux barreaux ce tick (figés pour la chaîne). */
  private gripping = new Set<string>();
  constructor(private w: World) {}

  active() { return !!this.w.zone.chain && !this.w.switches.has(CHAIN_CUT); }
  maxLen() { return this.w.zone.chain?.length ?? CHAIN.length; }

  reset() {
    this.lens.clear(); this.hanging.clear(); this.pull.clear(); this.gripping.clear();
    const z = this.w.zone;
    if (z.chain && this.w.solo && !this.w.crates.some((c) => c.id === BALL_ID)) {
      const s = z.spawns[0];
      const x = Math.max(10, s.x - 90), y = s.y - CRATE_SIZE;
      this.w.crates.push({ id: BALL_ID, x, y, vx: 0, vy: 0, carriedBy: null, homeX: x, homeY: y });
    }
  }
  checkpointReset() { this.hanging.clear(); this.pull.clear(); }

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
    this.updateBars(nodes, links);
    for (const id of this.gripping) { const n = nodes.get(id); if (n) n.fixed = true; }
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
  anim(p: PlayerState): PlayerAnim | undefined {
    if (this.hanging.has(p.id) && !p.onGround) return 'climb';
    if (this.isPulling(p)) return 'lever';
    return undefined;
  }

  /**
   * Barreaux : un corps agrippé à l'anneau (joueur qui maintient F, ou boulet posé contre les barreaux)
   * et son voisin de chaîne qui tire plus loin, chaîne tendue, F maintenu : la grille cède après BARS.pull ticks.
   */
  private updateBars(nodes: Map<string, ChainNode>, links: ChainLink[]) {
    this.gripping.clear();
    const F = (id: string) => ((this.w.players.get(id) && this.w.players.get(id)!.status === 'alive' ? this.w.lastInputs[id] ?? 0 : 0) & BTN.help) !== 0;
    const ncx = (n: ChainNode) => n.x + n.w / 2;
    for (const bar of entitiesOf(this.w.zone, 'bars')) {
      if (this.w.switches.has(bar.id)) continue;
      let pulling = false;
      for (const l of links) {
        for (const [hid, oid] of [[l.a, l.b], [l.b, l.a]]) {
          const h = nodes.get(hid), o = nodes.get(oid);
          if (!h || !o || o.kind !== 'player' || !F(oid)) continue;
          const dh = Math.abs(ncx(h) - bar.x), d0 = Math.abs(ncx(o) - bar.x);
          const holds = h.kind === 'ball' ? dh < BARS.wedge && h.anchored : dh < BARS.grip && F(hid) && h.anchored && Math.abs(h.y + h.h - bar.y) < 30;
          if (!holds) continue;
          const sameSide = Math.sign(ncx(h) - bar.x) === Math.sign(ncx(o) - bar.x) || Math.abs(ncx(h) - bar.x) < 20;
          if (!sameSide || d0 <= dh + 40) continue;
          this.gripping.add(hid);
          const d = Math.hypot(ncx(o) - ncx(h), (o.y + o.h * 0.55) - (h.y + (h.kind === 'ball' ? h.h / 2 : h.h * 0.55)));
          if (d >= l.len - 8 && o.anchored) pulling = true;
        }
      }
      const v = this.pull.get(bar.id) ?? 0;
      if (pulling) {
        if (v % 30 === 0) this.w.events.push({ t: 'pull', e: bar.id, x: bar.x, y: bar.y - bar.h / 2 });
        if (v + 1 >= BARS.pull) {
          this.w.switches.add(bar.id); this.pull.delete(bar.id);
          this.w.events.push({ t: 'tear', e: bar.id, x: bar.x, y: bar.y - bar.h / 2 });
        } else this.pull.set(bar.id, v + 1);
      } else if (v > 0) this.pull.set(bar.id, Math.max(0, v - 2));
    }
  }

  /** Tirer sur la chaîne (F maintenu, chaîne tendue vers des barreaux) : animation « levier ». */
  isPulling(p: PlayerState) {
    return this.pull.size > 0 && !!(this.w.lastInputs[p.id] & BTN.help) && p.onGround;
  }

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
    const b = [...this.pull].filter(([, v]) => v > 0).map(([id, v]) => [id, Math.round((v / BARS.pull) * 100)] as [string, number]);
    return { l: cut ? [] : this.links().map((l) => [l.a, l.b, Math.round(l.len)]), h: [...this.hanging], cut: cut ? 1 : 0, ...(b.length ? { b } : {}) };
  }
}
