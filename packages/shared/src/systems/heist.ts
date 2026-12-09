/**
 * Systèmes de l'épisode 2 — Bella Ciao (braquage).
 * Chaque classe est un système indépendant ; l'épisode les active dans EpisodeDef.systems.
 * Ils pourront être réutilisés par d'autres épisodes (ex. détection et cachettes dans The Escape).
 */
import { INTERACT_RANGE, PLAYER_H, PLAYER_W, TICK_RATE, WIPE_RESET_TICKS } from '../constants';
import { overlaps, stepBody } from '../physics';
import { BTN, type EntityDef, type HackMode, type LootType, type PlayerState } from '../types';
import { buildCollider, entitiesOf, type World } from '../world';
import {
  ALERT, ALERT_RATE, DOG_SMELL, DRONE_LIGHT, GUARD_SIGHT, alertDecayFactor, alertTier, depositNeed, hackHold, hackLength, hackSequence, hackTimeLimit,
  inCameraCone, laserActive, lineOfSight, playerEye, type HackKey,
} from './rules';
import type { EpisodeSystem } from './types';

type Ent<K extends EntityDef['kind']> = Extract<EntityDef, { kind: K }>;
const pcx = (p: PlayerState) => p.x + PLAYER_W / 2;
const near = (p: PlayerState, x: number, y: number, r = INTERACT_RANGE) => Math.abs(x - pcx(p)) < r && Math.abs(y - (p.y + PLAYER_H / 2)) < r + 30;
const visibleTargets = (w: World) => [...w.players.values()].filter((p) => p.status === 'alive' && !p.hidden);

/* ================================================================== */
/* Alerte : jauge 0..100, paliers, alarme = retour au checkpoint       */
/* ================================================================== */
export class AlertSystem implements EpisodeSystem {
  readonly id = 'alert' as const;
  level = 0;
  private quiet = 0;
  /** Plancher après une alarme : la sécurité reste nerveuse. */
  private floor = 0;
  constructor(private w: World) {}

  /** Alarme déclenchée par l'intrigue (fragment retiré de son socle) : pas de retour au checkpoint. */
  forced = false;
  get tier() { return alertTier(this.level); }
  get alarm() { return !!this.w.zone.alarm || this.forced; }

  reset() { this.forced = false; this.level = this.alarm ? ALERT.max : 0; this.floor = 0; this.quiet = 0; }
  /** Alarme sans élimination : toute la sécurité est en alerte maximale jusqu'à la fin de la zone. */
  trigger(x?: number, y?: number) { this.forced = true; this.level = ALERT.max; this.w.events.push({ t: 'relic', x, y }); }
  checkpointReset() { this.floor = 25; this.level = this.floor; this.quiet = 0; }

  /** Ajoute de l'alerte. À 100 : alarme, toute l'équipe revient au checkpoint. */
  raise(amount: number) {
    if (this.alarm || this.w.phase !== 'playing') return;
    this.level = Math.min(ALERT.max, this.level + amount);
    this.quiet = 0;
    if (this.level >= ALERT.max) {
      this.w.events.push({ t: 'alarm' });
      this.w.stats.wipes++;
      this.w.phase = 'wipe'; this.w.phaseTimer = WIPE_RESET_TICKS; this.w.wipeMode = 'checkpoint';
    }
  }

  step() {
    if (this.alarm) { this.level = ALERT.max; return; }
    this.quiet++;
    const decay = alertDecayFactor(this.w.zone.alertDecay, this.w.solo);
    if (this.quiet > ALERT.decayDelay && decay > 0) this.level = Math.max(this.floor, this.level - (ALERT.decay * decay) / TICK_RATE);
  }

  snapshot() { return { lv: Math.round(this.level), alarm: this.alarm ? 1 : 0 }; }
}

/* ================================================================== */
/* Détection : caméras, gardes (lampe), drones (faisceau), chiens       */
/* ================================================================== */
export class DetectionSystem implements EpisodeSystem {
  readonly id = 'detection' as const;
  /** Phase de balayage de chaque caméra (radians). */
  private phase = new Map<string, number>();
  /** Sources qui voient quelqu'un ce tick (pour le rendu : cônes rouges). */
  seeing = new Set<string>();
  private spottedCooldown = new Map<string, number>();
  angles = new Map<string, number>();
  constructor(private w: World) {}

  reset() { this.phase.clear(); this.seeing.clear(); this.spottedCooldown.clear(); this.angles.clear(); }
  checkpointReset() { this.seeing.clear(); this.spottedCooldown.clear(); }

  private get alert() { return this.w.system<AlertSystem>('alert'); }

  step() {
    const w = this.w;
    const tier = this.alert?.tier ?? 0;
    const solids = buildCollider(w.zone, w.view(), null).solids.filter((s) => !s.ref);
    const targets = visibleTargets(w);
    const prev = this.seeing;
    this.seeing = new Set();
    let gain = 0;
    const spot = (src: string, rate: number, x: number, y: number) => {
      this.seeing.add(src);
      gain += rate / TICK_RATE;
      if (!prev.has(src) && (this.spottedCooldown.get(src) ?? 0) <= w.tick) {
        w.events.push({ t: 'spotted', e: src, x, y });
        this.spottedCooldown.set(src, w.tick + 90);
      }
    };

    // caméras : balayage sinusoïdal, plus rapide quand l'alerte monte
    for (const c of entitiesOf(w.zone, 'camera')) {
      const off = c.off && w.isOn(c.off);
      const ph = (this.phase.get(c.id) ?? 0) + ((Math.PI * 2) / c.period) * (off ? 0 : 1 + 0.5 * tier);
      this.phase.set(c.id, ph);
      const angle = c.angle + c.sweep * Math.sin(ph);
      this.angles.set(c.id, off ? c.angle + c.sweep : angle);
      if (off) continue;
      const t = targets.find((p) => { const e = playerEye(p); return inCameraCone(c, angle, e.x, e.y) && lineOfSight(c.x, c.y, e.x, e.y, solids); });
      if (t) spot(c.id, ALERT_RATE.camera, c.x, c.y);
    }

    // ennemis
    for (const e of w.enemies) {
      if (!e.alive) continue;
      const base = w.enemyBaseSpeed(e.type);
      if (e.type === 'guard' || e.type === 'dog') e.speed = base * (1 + 0.25 * tier);
      const ex = e.x + e.w / 2;
      if (e.type === 'guard') {
        const eye = { x: ex, y: e.y + 24 };
        const range = tier >= 2 ? GUARD_SIGHT.rangeAlert : GUARD_SIGHT.range;
        const slope = Math.tan((GUARD_SIGHT.halfAngle * Math.PI) / 180);
        const t = targets.find((p) => {
          const pe = playerEye(p);
          const dx = (pe.x - eye.x) * e.dir, dy = pe.y - eye.y;
          return dx > 0 && dx < range && Math.abs(dy) < dx * slope + 40 && lineOfSight(eye.x, eye.y, pe.x, pe.y, solids);
        });
        if (t) { spot(e.id, ALERT_RATE.guard, ex, e.y); e.alerted = 120; }
      } else if (e.type === 'drone') {
        const t = targets.find((p) => {
          const pe = playerEye(p);
          const bottom = e.y + e.h;
          return Math.abs(pe.x - ex) < DRONE_LIGHT.halfWidth && pe.y > bottom && pe.y - bottom < DRONE_LIGHT.depth && lineOfSight(ex, bottom, pe.x, pe.y, solids);
        });
        if (t) {
          spot(e.id, ALERT_RATE.drone, ex, e.y + e.h);
          // pendant la fuite, le drone guide la police : elle accélère tant qu'il éclaire quelqu'un
          if (this.alert?.alarm) w.chaseBoost = 30;
        }
      } else if (e.type === 'dog') {
        // le flair ne se trompe pas de cachette : seuls les conduits protègent d'un chien
        const t = [...w.players.values()].find((p) => p.status === 'alive' && !p.busy?.startsWith('vent:')
          && Math.hypot(pcx(p) - ex, p.y + PLAYER_H / 2 - (e.y + e.h / 2)) < DOG_SMELL);
        if (t) {
          if (!prev.has(e.id)) w.events.push({ t: 'bark', e: e.id, x: ex, y: e.y });
          spot(e.id, ALERT_RATE.dog, ex, e.y); e.alerted = 90;
        }
      }
    }
    if (gain > 0) this.alert?.raise(gain);
  }

  snapshot() {
    return { cam: [...this.angles].map(([id, a]) => [id, Math.round(a)]), see: [...this.seeing] };
  }
}

/* ================================================================== */
/* Lasers : brûlent et déclenchent l'alerte                            */
/* ================================================================== */
export class LaserSystem implements EpisodeSystem {
  readonly id = 'lasers' as const;
  constructor(private w: World) {}
  step() {
    const w = this.w;
    const lasers = entitiesOf(w.zone, 'laser').filter((l) => laserActive(l, w.tick, w.switches));
    if (!lasers.length) return;
    for (const p of w.players.values()) {
      if (p.status !== 'alive' || p.busy?.startsWith('vent:') || p.invul > 0) continue;
      const pr = { x: p.x + 6, y: p.y + 4, w: PLAYER_W - 12, h: PLAYER_H - 8 };
      const l = lasers.find((b) => overlaps(pr, b));
      if (!l) continue;
      w.events.push({ t: 'laser', p: p.id, e: l.id, x: pcx(p), y: p.y + 30 });
      w.hurt(p, p.vx >= 0 ? -1 : 1, true);
      w.system<AlertSystem>('alert')?.raise(ALERT.laser);
    }
  }
}

/* ================================================================== */
/* Piratage : séquence de flèches au terminal                          */
/* ================================================================== */
interface HackRun { term: string; seq: string; progress: number; timer: number; limit: number; mode: HackMode; reveal: number }
const KEY_BITS: Record<HackKey, number> = { U: BTN.up, D: BTN.down, L: BTN.left, R: BTN.right };
const OPPOSITE: Record<HackKey, HackKey> = { U: 'D', D: 'U', L: 'R', R: 'L' };
/** Mode mémoire : la séquence reste affichée ce temps-là (ticks), puis elle est masquée. */
export const MEMORY_REVEAL = 150;

export class HackingSystem implements EpisodeSystem {
  readonly id = 'hacking' as const;
  runs = new Map<string, HackRun>();
  private attempts = new Map<string, number>();
  /** Terminaux ouverts temporairement : ticks restants. */
  private holds = new Map<string, number>();
  constructor(private w: World) {}

  reset() { this.runs.clear(); this.attempts.clear(); this.holds.clear(); }
  checkpointReset() { for (const pid of this.runs.keys()) this.stop(pid); }

  private stop(pid: string) {
    this.runs.delete(pid);
    const p = this.w.players.get(pid);
    if (p?.busy?.startsWith('hack:')) p.busy = null;
  }

  interact(p: PlayerState) {
    const t = entitiesOf(this.w.zone, 'terminal').find((x) => near(p, x.x, x.y - 40, 64));
    if (!t || p.carrying || this.w.switches.has(t.id)) return false;
    if ([...this.runs.values()].some((r) => r.term === t.id)) return false; // un seul pirate par terminal
    const attempt = this.attempts.get(t.id) ?? 0;
    const run = { term: t.id, seq: '', progress: 0, timer: 0, limit: 0, mode: t.mode ?? 'arrows', reveal: 0 };
    this.restart(run, t, attempt);
    this.runs.set(p.id, run);
    p.busy = 'hack:' + t.id; p.vx = 0;
    this.w.events.push({ t: 'hack', p: p.id, e: t.id });
    return true;
  }

  /** Nouvelle séquence (début ou après une erreur). En mode mémoire, le temps d'observation s'ajoute au chrono. */
  private restart(r: HackRun, t: Ent<'terminal'>, attempt: number) {
    const len = hackLength(t.length, this.w.solo);
    r.seq = hackSequence(t.id, attempt, len); r.progress = 0;
    r.reveal = r.mode === 'memory' ? MEMORY_REVEAL : 0;
    r.limit = hackTimeLimit(len, this.w.solo) + r.reveal;
    r.timer = r.limit;
  }

  private fail(p: PlayerState, r: HackRun) {
    const n = (this.attempts.get(r.term) ?? 0) + 1;
    this.attempts.set(r.term, n);
    const t = entitiesOf(this.w.zone, 'terminal').find((x) => x.id === r.term)!;
    this.restart(r, t, n);
    this.w.events.push({ t: 'hackfail', p: p.id, e: r.term });
    this.w.system<AlertSystem>('alert')?.raise(ALERT.hackFail);
  }

  busyInput(p: PlayerState, bits: number, prev: number) {
    const r = this.runs.get(p.id);
    if (!r || !p.busy?.startsWith('hack:')) return;
    const pressed = bits & ~prev;
    // E ou saut : abandonner (la progression est perdue)
    if (pressed & (BTN.interact | BTN.jump)) { this.stop(p.id); return; }
    // miroir : il faut taper la direction opposée à celle affichée
    const shown = r.seq[r.progress] as HackKey;
    const want = KEY_BITS[r.mode === 'mirror' ? OPPOSITE[shown] : shown];
    const arrows = pressed & (BTN.up | BTN.down | BTN.left | BTN.right);
    if (!arrows) return;
    // mémoire : la séquence disparaît dès la première touche (on la tape de tête)
    r.reveal = 0;
    if (arrows === want) {
      r.progress++;
      if (r.progress >= r.seq.length) {
        const t = entitiesOf(this.w.zone, 'terminal').find((x) => x.id === r.term)!;
        this.w.switches.add(r.term);
        if (t.hold) this.holds.set(r.term, hackHold(t.hold, this.w.solo));
        this.w.events.push({ t: 'hacked', p: p.id, e: r.term, x: t.x, y: t.y });
        p.actionTimer = 20;
        this.stop(p.id);
      }
    } else this.fail(p, r);
  }

  step() {
    for (const [pid, r] of [...this.runs]) {
      const p = this.w.players.get(pid);
      if (!p || p.status !== 'alive' || p.busy !== 'hack:' + r.term) { this.stop(pid); continue; }
      if (r.reveal > 0) r.reveal--;
      if (--r.timer <= 0) this.fail(p, r);
    }
    for (const [id, left] of [...this.holds]) {
      if (left <= 1) { this.holds.delete(id); this.w.switches.delete(id); this.w.events.push({ t: 'gate', e: id }); }
      else this.holds.set(id, left - 1);
    }
  }

  snapshot() {
    return {
      runs: [...this.runs].map(([pid, r]) => [pid, r.term, r.seq, r.progress, r.timer, r.mode, r.reveal, r.limit]),
      holds: [...this.holds].map(([id, t]) => [id, t]),
    };
  }
}

/* ================================================================== */
/* Panneaux de sécurité à neutraliser en même temps                    */
/* ================================================================== */
export class PanelSystem implements EpisodeSystem {
  readonly id = 'panels' as const;
  timers = new Map<string, number>();
  constructor(private w: World) {}

  reset() { this.timers.clear(); }
  checkpointReset() { for (const id of this.timers.keys()) this.w.switches.delete(id); this.timers.clear(); }

  /** Seuls les panneaux prévus pour le nombre de joueurs présents comptent. */
  private effective(group: string) {
    const n = this.w.activePlayers().length;
    return entitiesOf(this.w.zone, 'panel').filter((x) => x.group === group && (x.minPlayers ?? 1) <= n);
  }

  interact(p: PlayerState) {
    const pn = entitiesOf(this.w.zone, 'panel').find((x) => near(p, x.x, x.y - 40, 64));
    if (!pn || this.w.switches.has(pn.group)) return false;
    const n = Math.max(1, this.w.activePlayers().length);
    // en solo, le temps laissé pour courir d'un panneau à l'autre est allongé
    const window = Math.round(pn.window * (n === 1 ? 3 : 1));
    this.timers.set(pn.id, window);
    this.w.switches.add(pn.id);
    p.actionTimer = 16;
    this.w.events.push({ t: 'panel', p: p.id, e: pn.id, x: pn.x, y: pn.y });
    const group = this.effective(pn.group);
    if (group.every((x) => this.w.switches.has(x.id))) {
      this.w.switches.add(pn.group);
      for (const x of entitiesOf(this.w.zone, 'panel').filter((y) => y.group === pn.group)) { this.timers.delete(x.id); this.w.switches.add(x.id); }
      this.w.events.push({ t: 'sync', e: pn.group, x: pn.x, y: pn.y });
    }
    return true;
  }

  step() {
    for (const [id, t] of [...this.timers]) {
      if (t <= 1) { this.timers.delete(id); this.w.switches.delete(id); } else this.timers.set(id, t - 1);
    }
  }

  snapshot() { return [...this.timers].map(([id, t]) => [id, t]); }
}

/* ================================================================== */
/* Butin : ramasser, porter (ralentit), déposer                         */
/* ================================================================== */
interface LootState { id: string; type: LootType; x: number; y: number; vy: number; holder: string | null; deposited: boolean; homeX: number; homeY: number }
const LOOT_W = 44, LOOT_H = 36;

export class LootSystem implements EpisodeSystem {
  readonly id = 'loot' as const;
  items: LootState[] = [];
  counts = new Map<string, number>();
  constructor(private w: World) {}

  reset() {
    this.items = entitiesOf(this.w.zone, 'loot').map((l) => ({ id: l.id, type: l.type, x: l.x - LOOT_W / 2, y: l.y - LOOT_H, vy: 0, holder: null, deposited: false, homeX: l.x - LOOT_W / 2, homeY: l.y - LOOT_H }));
    this.counts.clear();
  }
  /** Alarme : le butin en main retourne à sa place ; le butin déposé reste acquis. */
  checkpointReset() {
    for (const it of this.items) if (!it.deposited) { it.holder = null; it.x = it.homeX; it.y = it.homeY; it.vy = 0; }
  }

  interact(p: PlayerState) {
    if (p.carrying?.startsWith('loot:')) { this.w.dropCarried(p); return true; }
    if (p.carrying) return false;
    const it = this.items.find((i) => !i.holder && !i.deposited && near(p, i.x + LOOT_W / 2, i.y + LOOT_H / 2, 64));
    if (!it) return false;
    it.holder = p.id; p.carrying = 'loot:' + it.id;
    this.w.events.push({ t: 'pickup', p: p.id, e: it.id });
    return true;
  }

  drop(p: PlayerState, kind: string, id: string) {
    if (kind !== 'loot') return false;
    const it = this.items.find((i) => i.id === id);
    if (it) { it.holder = null; it.x = pcx(p) - LOOT_W / 2 + p.facing * 20; it.y = p.y + PLAYER_H - LOOT_H; it.vy = 0; }
    this.w.events.push({ t: 'drop', p: p.id, e: id });
    return true;
  }

  step() {
    const w = this.w;
    const n = Math.max(1, w.activePlayers().length);
    const deposits = entitiesOf(w.zone, 'deposit');
    const col = buildCollider(w.zone, w.view(), null);
    for (const it of this.items) {
      if (it.deposited) continue;
      if (it.holder) {
        const p = w.players.get(it.holder);
        if (!p || p.status !== 'alive') { if (p && p.carrying === 'loot:' + it.id) w.dropCarried(p); else it.holder = null; continue; }
        it.x = pcx(p) - LOOT_W / 2 - p.facing * 10; it.y = p.y + 18;
        // dépôt automatique en entrant dans la zone de dépôt
        const d = deposits.find((x) => overlaps({ x: x.x, y: x.y - 140, w: x.w, h: 160 }, { x: p.x, y: p.y, w: PLAYER_W, h: PLAYER_H }));
        if (d) {
          it.deposited = true; it.holder = null; p.carrying = null;
          this.counts.set(d.id, (this.counts.get(d.id) ?? 0) + 1);
          it.x = d.x + 10 + ((this.counts.get(d.id)! - 1) % 4) * (LOOT_W + 4); it.y = d.y - LOOT_H;
          w.events.push({ t: 'deposit', p: p.id, e: d.id, x: d.x + d.w / 2, y: d.y });
        }
        continue;
      }
      const body = { x: it.x, y: it.y, w: LOOT_W, h: LOOT_H, vx: 0, vy: it.vy, onGround: false };
      stepBody(body, col.solids, col.platforms.filter((r) => !r.ref?.startsWith('p:')));
      it.x = body.x; it.y = body.y; it.vy = body.vy;
      if (w.zone.killZones.some((k) => overlaps(body, k)) || it.y > w.zone.height) { it.x = it.homeX; it.y = it.homeY; it.vy = 0; }
    }
    for (const d of deposits) {
      if ((this.counts.get(d.id) ?? 0) >= depositNeed(d, n)) {
        if (!w.switches.has(d.id)) { w.switches.add(d.id); w.events.push({ t: 'gate', e: d.id }); }
      }
    }
  }

  snapshot() {
    return {
      it: this.items.map((i) => [i.id, Math.round(i.x), Math.round(i.y), i.holder ?? '', i.deposited ? 1 : 0]),
      dep: entitiesOf(this.w.zone, 'deposit').map((d) => [d.id, this.counts.get(d.id) ?? 0, depositNeed(d, Math.max(1, this.w.activePlayers().length))]),
    };
  }
}

/* ================================================================== */
/* Conduits d'aération : passage caché vers un autre conduit            */
/* ================================================================== */
interface VentTrip { from: { x: number; y: number }; to: { x: number; y: number }; t: number; total: number }
const VENT_SPEED = 620; // px/s

export class VentSystem implements EpisodeSystem {
  readonly id = 'vents' as const;
  trips = new Map<string, VentTrip>();
  constructor(private w: World) {}

  reset() { this.trips.clear(); }
  checkpointReset() { this.trips.clear(); }

  interact(p: PlayerState) {
    const v = entitiesOf(this.w.zone, 'vent').find((x) => near(p, x.x, x.y - 40, 60));
    if (!v) return false;
    if (p.carrying) { this.w.events.push({ t: 'vent', p: p.id, e: 'full' }); return true; } // trop encombré pour s'y glisser
    const to = entitiesOf(this.w.zone, 'vent').find((x) => x.id === v.to);
    if (!to) return false;
    const total = Math.max(30, Math.round((Math.hypot(to.x - v.x, to.y - v.y) / VENT_SPEED) * TICK_RATE));
    this.trips.set(p.id, { from: { x: v.x, y: v.y }, to: { x: to.x, y: to.y }, t: 0, total });
    p.busy = 'vent:' + to.id; p.hidden = true; p.vx = 0; p.vy = 0;
    this.w.events.push({ t: 'vent', p: p.id, e: v.id, x: v.x, y: v.y });
    return true;
  }

  freezes(p: PlayerState) { return !!p.busy?.startsWith('vent:'); }

  step() {
    for (const [pid, tr] of [...this.trips]) {
      const p = this.w.players.get(pid);
      if (!p || p.status !== 'alive') { this.trips.delete(pid); if (p) { p.busy = null; p.hidden = false; } continue; }
      tr.t++;
      const k = Math.min(1, tr.t / tr.total);
      p.x = tr.from.x + (tr.to.x - tr.from.x) * k - PLAYER_W / 2;
      p.y = tr.from.y + (tr.to.y - tr.from.y) * k - PLAYER_H;
      p.vx = 0; p.vy = 0; p.onGround = true;
      if (k >= 1) {
        this.trips.delete(pid); p.busy = null; p.hidden = false; p.invul = Math.max(p.invul, 20);
        this.w.events.push({ t: 'vent', p: p.id, x: tr.to.x, y: tr.to.y });
      }
    }
  }
}

/* ================================================================== */
/* Fragment de télécommande : le prendre déclenche l'alarme            */
/* ================================================================== */
export class RelicSystem implements EpisodeSystem {
  readonly id = 'relic' as const;
  constructor(private w: World) {}

  interact(p: PlayerState) {
    const r = entitiesOf(this.w.zone, 'relic').find((x) => !this.w.switches.has(x.id) && near(p, x.x, x.y - 40, 70));
    if (!r) return false; // le fragment se ramasse même les mains prises (torche, butin)
    this.w.switches.add(r.id);
    p.actionTimer = 24;
    this.w.events.push({ t: 'pickup', p: p.id, e: r.id, x: r.x, y: r.y });
    // épisode avec alerte (Bella Ciao) : l'alarme sonne ; sinon, simple événement scénarisé
    const alert = this.w.system<AlertSystem>('alert');
    if (alert) alert.trigger(r.x, r.y); else this.w.events.push({ t: 'relic', x: r.x, y: r.y });
    return true;
  }
}
