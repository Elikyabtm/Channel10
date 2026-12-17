import { chainStep, type ChainNode } from '../chain';
import { CRATE_SIZE, INTERACT_RANGE, PHYS, PLAYER_H, PLAYER_W, TICK_RATE } from '../constants';
import { BTN, type PlayerAnim, type PlayerState } from '../types';
import { buildCollider, entitiesOf, liftRects, type DynView, type World } from '../world';
import type { EpisodeSystem } from './types';

/*
 * Épisode 3 — The Escape : mécaniques des zones libres et du puits.
 *  - monte-charge à contrepoids (LiftSystem) ;
 *  - terre à creuser et plafonds fissurés à étayer (DigSystem) ;
 *  - uniforme de gardien et lecteurs de badge (DisguiseSystem) ;
 *  - montée des eaux (WaterSystem) ;
 *  - crochets où se suspendre et se balancer (HookSystem).
 * Tout est déterministe et rejoué à l'identique côté serveur et hors ligne.
 */

const pcx = (p: PlayerState) => p.x + PLAYER_W / 2;
const alive = (w: World) => [...w.players.values()].filter((p) => p.status === 'alive');

/* ================================================================== */
/* Monte-charge à contrepoids                                          */
/* ================================================================== */
export const LIFT = { speed: 90, /** poids d'une caisse (un joueur pèse 1, le boulet aussi) */ crate: 2, ball: 1 };

export class LiftSystem implements EpisodeSystem {
  readonly id = 'lift' as const;
  /** Hauteur du plateau gauche de chaque monte-charge. */
  ya: Record<string, number> = {};
  constructor(private w: World) {}

  reset() { this.ya = Object.fromEntries(entitiesOf(this.w.zone, 'lift').map((l) => [l.id, l.top])); }
  checkpointReset() { /* le monte-charge reste où il est */ }
  augmentView(v: DynView) { v.lifts = this.ya; }

  /** Poids posé sur un plateau : joueurs debout dessus (et ce qu'ils portent), caisses posées dessus. */
  private load(r: { x: number; y: number; w: number; ref?: string }) {
    let n = 0;
    for (const p of this.w.players.values()) {
      if (p.status === 'dead' || p.status === 'away') continue;
      if (p.groundRef === r.ref) n += 1 + (p.carrying === 'crate:ball' ? LIFT.ball : p.carrying?.startsWith('crate:') ? LIFT.crate : 0);
    }
    for (const c of this.w.crates) {
      if (c.carriedBy) continue;
      if (this.onPlate(c, r)) n += c.id === 'ball' ? LIFT.ball : LIFT.crate;
    }
    return n;
  }

  /** Caisse posée sur le plateau (son centre au-dessus) : un bord qui dépasse sur le sol ne bloque pas le plateau. */
  private onPlate(c: { x: number; y: number }, r: { x: number; y: number; w: number }) {
    const m = c.x + CRATE_SIZE / 2;
    return Math.abs(c.y + CRATE_SIZE - r.y) < 3 && m > r.x && m < r.x + r.w;
  }

  step() {
    for (const l of entitiesOf(this.w.zone, 'lift')) {
      const y0 = this.ya[l.id] ?? l.top;
      const [a, b] = liftRects(l, y0);
      const diff = this.load(a) - this.load(b);
      if (!diff) continue;
      const target = diff > 0 ? l.bottom : l.top;
      const dy = Math.sign(target - y0) * Math.min(Math.abs(target - y0), LIFT.speed / TICK_RATE);
      if (!dy) continue;
      // les passagers et les caisses suivent leur plateau
      for (const [r, d] of [[a, dy], [b, -dy]] as const) {
        for (const p of this.w.players.values()) {
          if (p.status === 'dead' || p.status === 'away') continue;
          if (p.groundRef === r.ref) p.y += d;
        }
        for (const c of this.w.crates) {
          // la caisse suit son plateau et glisse dessus si un bord dépassait sur le sol
          if (!c.carriedBy && this.onPlate(c, r)) { c.y += d; c.x = Math.max(r.x, Math.min(r.x + r.w - CRATE_SIZE, c.x)); }
        }
      }
      this.ya[l.id] = y0 + dy;
    }
  }

  snapshot() { return Object.keys(this.ya).length ? Object.fromEntries(Object.entries(this.ya).map(([k, v]) => [k, Math.round(v)])) : undefined; }
}

/* ================================================================== */
/* Terre à creuser, plafonds fissurés                                   */
/* ================================================================== */
export const DIG = { ticks: 70, reach: 26, /** avertissement avant la chute des pierres */ warn: 50, /** pause entre deux chutes */ cooldown: 90 };

export class DigSystem implements EpisodeSystem {
  readonly id = 'dig' as const;
  /** Joueur → [bloc, progression]. */
  digging = new Map<string, { id: string; t: number }>();
  /** Plafond fissuré → ticks (positif : grondement avant la chute ; négatif : pause après). */
  cracks = new Map<string, number>();
  constructor(private w: World) {}

  reset() { this.digging.clear(); this.cracks.clear(); }
  checkpointReset() { this.digging.clear(); this.cracks.clear(); }

  /** Bloc de terre juste devant le joueur (côté où il regarde). */
  private dirtAhead(p: PlayerState) {
    const front = p.facing > 0 ? p.x + PLAYER_W : p.x;
    return entitiesOf(this.w.zone, 'dirt').find((d) => !this.w.switches.has(d.id)
      && (p.facing > 0 ? d.x - front : front - (d.x + d.w)) >= -4 && (p.facing > 0 ? d.x - front : front - (d.x + d.w)) <= DIG.reach
      && p.y + PLAYER_H > d.y + 6 && p.y < d.y + d.h - 6);
  }

  interact(p: PlayerState) {
    if (p.carrying) return false;
    const d = this.dirtAhead(p);
    if (!d) return false;
    this.digging.set(p.id, { id: d.id, t: 0 });
    p.busy = 'dig:' + d.id; p.vx = 0;
    return true;
  }

  freezes(p: PlayerState) { return !!p.busy?.startsWith('dig:'); }

  /** E maintenu : on creuse ; on relâche E ou on bouge : on arrête. */
  busyInput(p: PlayerState, bits: number) {
    const job = this.digging.get(p.id);
    if (!job) return;
    if (!(bits & BTN.interact) || bits & (BTN.left | BTN.right | BTN.jump)) { this.digging.delete(p.id); p.busy = null; return; }
    job.t++;
    if (job.t % 20 === 1) this.w.events.push({ t: 'dig', p: p.id, e: job.id, x: pcx(p) + p.facing * 30, y: p.y + 40 });
    if (job.t >= DIG.ticks) {
      this.w.switches.add(job.id);
      this.digging.delete(p.id); p.busy = null;
      const d = entitiesOf(this.w.zone, 'dirt').find((x) => x.id === job.id)!;
      this.w.events.push({ t: 'dug', p: p.id, e: job.id, x: d.x + d.w / 2, y: d.y + d.h / 2 });
    }
  }

  anim(p: PlayerState): PlayerAnim | undefined { return p.busy?.startsWith('dig:') ? 'lever' : undefined; }

  /** Un étai (caisse « beam… ») posé sous le plafond fissuré le soutient. */
  private propped(c: { x: number; w: number }) {
    return this.w.crates.some((k) => k.id.startsWith('beam') && !k.carriedBy && k.x + CRATE_SIZE / 2 > c.x && k.x + CRATE_SIZE / 2 < c.x + c.w);
  }

  step() {
    for (const [pid, job] of [...this.digging]) {
      const p = this.w.players.get(pid);
      if (!p || p.status !== 'alive') { this.digging.delete(pid); if (p) p.busy = null; void job; }
    }
    for (const c of entitiesOf(this.w.zone, 'crack')) {
      let t = this.cracks.get(c.id) ?? 0;
      if (t < 0) { this.cracks.set(c.id, t + 1); continue; }
      const under = alive(this.w).filter((p) => pcx(p) > c.x && pcx(p) < c.x + c.w && p.y < c.y + 200);
      if (this.propped(c) || (!under.length && t === 0)) { this.cracks.set(c.id, 0); continue; }
      t++;
      if (t === 1) this.w.events.push({ t: 'rocks', e: c.id, x: c.x + c.w / 2, y: c.y });
      if (t >= DIG.warn) {
        for (const p of under) this.w.hurt(p, 0, true);
        this.w.events.push({ t: 'rocks', e: c.id + ':fall', x: c.x + c.w / 2, y: c.y });
        t = -DIG.cooldown;
      }
      this.cracks.set(c.id, t);
    }
  }

  snapshot() {
    const d = [...this.digging].map(([p, j]) => [p, j.id, Math.round((j.t / DIG.ticks) * 100)] as [string, string, number]);
    const c = [...this.cracks].filter(([, t]) => t > 0).map(([id]) => id);
    return d.length || c.length ? { d, c } : undefined;
  }
}

/* ================================================================== */
/* Uniforme et badges                                                   */
/* ================================================================== */
export const WARDEN = { sight: 230, height: 110 };

export class DisguiseSystem implements EpisodeSystem {
  readonly id = 'disguise' as const;
  /** Joueur → uniforme porté. */
  worn = new Map<string, string>();
  constructor(private w: World) {}

  reset() { this.worn.clear(); }
  checkpointReset() { this.worn.clear(); }

  isDisguised(id: string) { return this.worn.has(id); }

  interact(p: PlayerState) {
    const near = (x: number, y: number, r = INTERACT_RANGE) => Math.abs(x - pcx(p)) < r && Math.abs(y - (p.y + PLAYER_H / 2)) < r + 30;
    const u = entitiesOf(this.w.zone, 'uniform').find((e) => near(e.x, e.y - 60));
    if (u) {
      const owner = [...this.worn].find(([, id]) => id === u.id)?.[0];
      if (owner === p.id) { this.worn.delete(p.id); this.w.events.push({ t: 'disguise', p: p.id, e: '' }); return true; } // on le repose
      if (owner) return true; // déjà porté par un autre
      this.worn.set(p.id, u.id);
      p.actionTimer = 20;
      this.w.events.push({ t: 'disguise', p: p.id, e: u.id, x: u.x, y: u.y });
      return true;
    }
    const r = entitiesOf(this.w.zone, 'reader').find((e) => near(e.x, e.y - 50));
    if (r) {
      if (!this.worn.has(p.id)) { this.w.events.push({ t: 'badge', p: p.id, e: '' }); return true; } // refusé
      this.w.switches.add(r.id);
      if (r.hold) this.w.leverTimers.set(r.id, this.w.timedHold(r.hold));
      p.actionTimer = 20;
      this.w.events.push({ t: 'badge', p: p.id, e: r.id, x: r.x, y: r.y });
      return true;
    }
    return false;
  }

  step() {
    for (const [pid] of [...this.worn]) {
      const p = this.w.players.get(pid);
      if (!p || p.status === 'dead' || p.status === 'away') this.worn.delete(pid); // l'uniforme retourne au vestiaire
    }
    if (this.w.phase !== 'playing') return;
    // un gardien qui voit un détenu sans uniforme devant lui : tout le monde au checkpoint
    for (const e of this.w.enemies) {
      if (!e.alive || e.type !== 'warden') continue;
      const ex = e.x + e.w / 2;
      for (const p of alive(this.w)) {
        if (this.worn.has(p.id)) continue;
        const dx = (pcx(p) - ex) * e.dir;
        if (dx > -10 && dx < WARDEN.sight && Math.abs(p.y + PLAYER_H - (e.y + e.h)) < WARDEN.height) {
          this.w.events.push({ t: 'caught', p: p.id, e: e.id, x: ex, y: e.y });
          this.w.stats.wipes++;
          this.w.phase = 'wipe'; this.w.phaseTimer = Math.round(1.5 * TICK_RATE); this.w.wipeMode = 'checkpoint';
          return;
        }
      }
    }
  }

  snapshot() { return this.worn.size ? { u: [...this.worn.keys()] } : undefined; }
}

/* ================================================================== */
/* Montée des eaux                                                      */
/* ================================================================== */
export const WATER = { /** ticks sous l'eau avant de se noyer */ breath: 40 };

export class WaterSystem implements EpisodeSystem {
  readonly id = 'water' as const;
  level = 0;
  on = false;
  under = new Map<string, number>();
  constructor(private w: World) {}

  reset() { const z = this.w.zone.water; this.level = z?.startY ?? 0; this.on = false; this.under.clear(); }
  checkpointReset() { this.reset(); }

  step() {
    const z = this.w.zone.water;
    if (!z || this.w.phase !== 'playing') return;
    if (!this.on) {
      if (alive(this.w).some((p) => p.x > z.triggerX)) { this.on = true; this.w.events.push({ t: 'chase' }); }
      return;
    }
    this.level = Math.max(z.minY, this.level - z.speed / TICK_RATE);
    for (const p of this.w.players.values()) {
      if (p.status !== 'alive' && p.status !== 'down') { this.under.delete(p.id); continue; }
      // la tête sous l'eau
      if (p.y + 16 > this.level) {
        const t = (this.under.get(p.id) ?? 0) + 1;
        this.under.set(p.id, t);
        if (t >= WATER.breath) { this.under.delete(p.id); this.w.events.push({ t: 'drown', p: p.id, x: pcx(p), y: this.level }); this.w.kill(p); }
      } else this.under.delete(p.id);
    }
  }

  snapshot() { return this.w.zone.water ? { y: Math.round(this.level), on: this.on ? 1 : 0 } : undefined; }
}

/* ================================================================== */
/* Crochets : se suspendre, se balancer                                 */
/* ================================================================== */
export const HOOK = { reach: 120, rope: 150, minRope: 60 };

export class HookSystem implements EpisodeSystem {
  readonly id = 'hooks' as const;
  /** Joueur → crochet et longueur de corde. */
  hung = new Map<string, { id: string; x: number; y: number; len: number }>();
  /** Saut déjà enfoncé au tick précédent (p.prevBits est déjà mis à jour quand afterMove s'exécute). */
  private jumpPrev = new Set<string>();
  constructor(private w: World) {}

  reset() { this.hung.clear(); this.jumpPrev.clear(); }
  checkpointReset() { this.hung.clear(); this.jumpPrev.clear(); }

  /** Crochet à portée des mains (le haut du joueur). */
  private reachable(p: PlayerState) {
    const hx = pcx(p), hy = p.y + 8;
    return entitiesOf(this.w.zone, 'hook').find((k) => Math.hypot(k.x - hx, k.y - hy) < HOOK.reach && k.y < hy);
  }

  interact(p: PlayerState) {
    if (this.hung.has(p.id)) { this.release(p, false); return true; }
    if (p.carrying || this.w.zone.chain && !this.w.switches.has('$chainCut')) return false;
    const k = this.reachable(p);
    if (!k) return false;
    const len = Math.max(HOOK.minRope, Math.min(HOOK.rope, Math.hypot(k.x - pcx(p), k.y - (p.y + PLAYER_H * 0.55))));
    this.hung.set(p.id, { id: k.id, x: k.x, y: k.y, len });
    if (p.prevBits & BTN.jump) this.jumpPrev.add(p.id); else this.jumpPrev.delete(p.id); // saut encore enfoncé : pas de lâcher immédiat
    this.w.events.push({ t: 'hookon', p: p.id, e: k.id, x: k.x, y: k.y });
    return true;
  }

  private release(p: PlayerState, jump: boolean) {
    this.hung.delete(p.id);
    if (jump) { p.vy = Math.min(p.vy, -PHYS.jumpVel * 0.75); p.vx *= 1.15; }
    this.w.events.push({ t: 'hookoff', p: p.id, x: pcx(p), y: p.y });
  }

  moveOpts(p: PlayerState) { return this.hung.has(p.id) ? { noUpJump: true } : undefined; }

  afterMove() {
    for (const [pid, h] of [...this.hung]) {
      const p = this.w.players.get(pid);
      if (!p || p.status !== 'alive') { this.hung.delete(pid); continue; }
      const bits = this.w.lastInputs[pid] ?? 0;
      const jumpNow = (bits & BTN.jump) !== 0, jumpPressed = jumpNow && !this.jumpPrev.has(pid);
      if (jumpNow) this.jumpPrev.add(pid); else this.jumpPrev.delete(pid);
      if (jumpPressed || p.onGround) { if (!p.onGround) this.release(p, true); else this.hung.delete(pid); continue; }
      const view = this.w.view();
      const me: ChainNode = { id: pid, kind: 'player', x: p.x, y: p.y, w: PLAYER_W, h: PLAYER_H, vx: p.vx, vy: p.vy, anchored: false, bits, solids: buildCollider(this.w.zone, view, pid).solids };
      const hook: ChainNode = { id: 'hook', kind: 'ball', x: h.x, y: h.y, w: 0, h: 0, vx: 0, vy: 0, anchored: true, solids: [], fixed: true };
      const link = { a: 'hook', b: pid, len: h.len };
      chainStep(new Map([['hook', hook], [pid, me]]), [link], HOOK.rope);
      h.len = Math.max(HOOK.minRope, Math.min(HOOK.rope, link.len));
      p.x = me.x; p.y = me.y; p.vx = me.vx; p.vy = me.vy;
    }
  }

  anim(p: PlayerState): PlayerAnim | undefined { return this.hung.has(p.id) ? 'climb' : undefined; }

  snapshot() { return this.hung.size ? { h: [...this.hung].map(([p, k]) => [p, k.x, k.y, Math.round(k.len)] as [string, number, number, number]) } : undefined; }
}

