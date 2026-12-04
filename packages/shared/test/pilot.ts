/**
 * Pilote de test : joue l'épisode avec de VRAIES entrées clavier (bits), sans téléportation.
 * Uniquement pour les tests (aucun bot dans le jeu). Sert à prouver qu'un parcours complet existe.
 */
import { BTN, PHYS, PLAYER_H, PLAYER_W, SPIKE_H, TICK_RATE, World, buildCollider, carryOpts, entitiesOf, laserActive, overlaps, type PlayerState } from '../src/index';

export type Ctrl = (p: PlayerState, t: number) => number;

const cx = (p: PlayerState) => p.x + PLAYER_W / 2;
const feet = (p: PlayerState) => p.y + PLAYER_H;

export class Pilot {
  private jumpHold = new Map<string, number>();
  log: string[] = [];
  constructor(public w: World) {}

  p(id: string) { return this.w.players.get(id)!; }
  get ids() { return [...this.w.players.keys()]; }

  /** Exécute les contrôleurs jusqu'à `done()` (ou échoue après `max` ticks). */
  until(label: string, ctrls: Partial<Record<string, Ctrl>>, done: () => boolean, max = 1800) {
    for (let t = 0; t < max; t++) {
      if (done()) return t;
      const inputs: Record<string, number> = {};
      for (const id of this.ids) {
        const p = this.p(id);
        const c = ctrls[id];
        inputs[id] = c && p.status === 'alive' ? c(p, t) : 0;
      }
      this.w.step(inputs);
    }
    if (done()) return max;
    const st = this.ids.map((id) => { const p = this.p(id); return `${id}(x=${cx(p).toFixed(0)} pieds=${feet(p).toFixed(0)} ${p.status} hp=${p.hp} chaleur=${p.warmth.toFixed(0)} sol=${p.onGround} ${p.groundRef ?? ''})`; }).join(' ');
    throw new Error(`[zone ${this.w.zoneIndex + 1}] étape « ${label} » non atteinte en ${max} ticks : ${st} switches=${[...this.w.switches].join(',')} morts=${this.w.stats.deaths} éliminations=${this.w.stats.wipes} tick=${this.w.tick}`);
  }

  /** Attendre sans rien faire. */
  wait(ticks: number) { for (let i = 0; i < ticks; i++) this.w.step({}); }

  /** Un seul tick avec des bits (front montant garanti par un tick à 0 avant). */
  tap(id: string, bits: number, others: Record<string, number> = {}) {
    this.w.step({ ...others });
    this.w.step({ ...others, [id]: bits });
    this.w.step({ ...others });
  }

  /**
   * Marcher vers x. Saute automatiquement devant un mur, au bord d'un vide, devant un ennemi.
   * `opts.noJump` : ne jamais sauter (attendre au bord). `opts.extra` : bits ajoutés (ex. F maintenu).
   */
  walk(x: number, opts: { noJump?: boolean; tol?: number; extra?: number; jumpAt?: number[] } = {}): Ctrl {
    return (p) => {
      const d = x - cx(p);
      const tol = opts.tol ?? 6;
      let bits = opts.extra ?? 0;
      const hold = this.jumpHold.get(p.id) ?? 0;
      if (hold > 0) { this.jumpHold.set(p.id, hold - 1); bits |= BTN.jump; }
      if (Math.abs(d) <= tol) return bits;
      const dir = Math.sign(d);
      // pics rythmés juste devant : attendre une fenêtre assez longue pour traverser
      const sp = this.spikesAhead(p, dir);
      if (sp && sp.period && p.onGround && !this.spikeWindowOk(sp)) return bits;
      // laser juste devant (épisode 2) : attendre qu'il reste éteint le temps de passer
      const lz = this.laserAhead(p, dir);
      if (lz && p.onGround && !this.laserWindowOk(lz, p)) return bits;
      bits |= dir > 0 ? BTN.right : BTN.left;
      const forced = opts.jumpAt?.some((jx) => Math.abs(cx(p) - jx) < 8) ?? false;
      if (!opts.noJump && p.onGround && !p.climbing && hold === 0 && !(p.prevBits & BTN.jump) && (forced || this.shouldJump(p, dir, Math.abs(d)))) {
        this.jumpHold.set(p.id, 16); bits |= BTN.jump;
      }
      return bits;
    };
  }

  private shouldJump(p: PlayerState, dir: number, dist: number) {
    const col = buildCollider(this.w.zone, this.w.view(), p.id);
    const f = feet(p);
    const surfaces = [...col.solids, ...col.platforms.filter((r) => !r.ref?.startsWith('p:'))];
    const ahead = cx(p) + dir * (PLAYER_W / 2 + 10);
    const support = dist < 24 || surfaces.some((r) => ahead >= r.x && ahead <= r.x + r.w && r.y >= f - 4 && r.y <= f + 40);
    const front = { x: dir > 0 ? p.x + PLAYER_W : p.x - 14, y: p.y + 6, w: 14, h: PLAYER_H - 12 };
    const wall = col.solids.some((r) => overlaps(front, r));
    const enemy = this.w.enemies.some((e) => e.alive && Math.abs(e.y + e.h - f) < 60 && (e.x + e.w / 2 - cx(p)) * dir > 0 && Math.abs(e.x + e.w / 2 - cx(p)) < 120);
    const sp = this.spikesAhead(p, dir);
    return !support || wall || enemy || (!!sp && !sp.period);
  }

  private spikesAhead(p: PlayerState, dir: number) {
    return entitiesOf(this.w.zone, 'spikes').find((s) => {
      const gap = dir > 0 ? s.x - (p.x + PLAYER_W) : p.x - (s.x + s.w);
      return gap >= -4 && gap <= 22 && Math.abs(s.y + SPIKE_H - feet(p)) < 12;
    });
  }

  private spikeWindowOk(s: { w: number; period?: number; activeTicks?: number; offset?: number }) {
    const period = s.period!; const act = s.activeTicks ?? Math.floor(period / 2);
    const phase = (this.w.tick + (s.offset ?? 0)) % period;
    if (phase < act) return false;
    const cross = Math.ceil(((s.w + PLAYER_W + 10) / PHYS.runSpeed) * TICK_RATE) + 2;
    return period - phase >= cross;
  }

  private laserAhead(p: PlayerState, dir: number) {
    return entitiesOf(this.w.zone, 'laser').find((l) => {
      const gap = dir > 0 ? l.x - (p.x + PLAYER_W) : p.x - (l.x + l.w);
      return gap >= -2 && gap <= 24 && p.y < l.y + l.h && p.y + PLAYER_H > l.y;
    });
  }

  private laserWindowOk(l: { x: number; w: number }, p: PlayerState) {
    const speed = PHYS.runSpeed * carryOpts(this.w.zone, p.carrying).speedFactor;
    const cross = Math.ceil(((l.w + PLAYER_W + 40) / speed) * TICK_RATE) + 4;
    const def = entitiesOf(this.w.zone, 'laser').find((x) => x.x === l.x)!;
    for (let t = 0; t < cross; t++) if (laserActive(def, this.w.tick + t, this.w.switches)) return false;
    return true;
  }

  /** Monter sur la tête du porteur (sauter dessus puis se centrer). */
  mount(porter: string): Ctrl {
    return (p) => {
      const q = this.p(porter);
      if (p.groundRef === 'p:' + porter) return 0;
      const d = cx(q) - cx(p);
      let bits = Math.abs(d) > 4 ? (d > 0 ? BTN.right : BTN.left) : 0;
      const hold = this.jumpHold.get(p.id) ?? 0;
      if (hold > 0) { this.jumpHold.set(p.id, hold - 1); bits |= BTN.jump; }
      else if (p.onGround && Math.abs(d) < 70 && !(p.prevBits & BTN.jump)) { this.jumpHold.set(p.id, 16); bits |= BTN.jump; }
      // pendant la montée, ne pas dépasser le porteur
      if (!p.onGround && p.vy < 0 && Math.abs(d) < 30) bits &= ~(BTN.left | BTN.right);
      return bits;
    };
  }

  /** Chasser un ennemi : s'approcher, sauter quand il est proche, retomber sur sa tête. */
  stomp(enemyId: string): Ctrl {
    return (p) => {
      const e = this.w.enemies.find((x) => x.id === enemyId);
      if (!e || !e.alive) return 0;
      const d = e.x + e.w / 2 - cx(p);
      let bits = Math.abs(d) > 6 ? (d > 0 ? BTN.right : BTN.left) : 0;
      const hold = this.jumpHold.get(p.id) ?? 0;
      if (hold > 0) { this.jumpHold.set(p.id, hold - 1); bits |= BTN.jump; }
      else if (p.onGround && Math.abs(d) < 140 && !(p.prevBits & BTN.jump)) { this.jumpHold.set(p.id, 16); bits |= BTN.jump; }
      return bits;
    };
  }

  /** Grimper une échelle jusqu'à ce que les pieds atteignent `topY`. */
  climb(ladderX: number, topY: number): Ctrl {
    const go = this.walk(ladderX + 20, { noJump: true, tol: 4 });
    return (p) => (Math.abs(cx(p) - (ladderX + 20)) > 6 && !p.climbing ? go(p, 0) : feet(p) > topY + 1 ? BTN.up : 0);
  }

  idle: Ctrl = () => 0;
}

export const at = (p: PlayerState, x: number, tol = 12) => Math.abs(cx(p) - x) <= tol;
export const ground = (p: PlayerState) => p.onGround;
export { cx, feet };
