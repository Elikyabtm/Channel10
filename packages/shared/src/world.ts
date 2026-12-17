import {
  CRATE_SIZE, DEAD_TICKS, DOWN_TICKS, INTERACT_RANGE, INVUL_TICKS, PHYS, PLAYER_H, PLAYER_MAX_HP, PLAYER_W,
  REVIVE_RANGE, REVIVE_TICKS, SOLO_SWITCH, TICK_RATE, WARMTH, WIPE_RESET_TICKS, playersSwitch, type AvatarId,
} from './constants';
import { approach, overlaps, stepBody, stepPlayerMovement, sweepX, type Collider, type MoveOpts, type SolidRef } from './physics';
import {
  BTN, type Condition, type CrateState, type EnemyState, type EnemyType, type EntityDef, type EpisodeDef, type GameEvent,
  type GamePhase, type IceState, type PlayerState, type PlayerTuple, type Rect, type Snapshot, type SystemId, type TorchState, type ZoneDef,
} from './types';
import { createSystems } from './systems/registry';
import { carryOpts } from './systems/rules';
import type { EpisodeSystem } from './systems/types';

/* ------------------------------------------------------------------ */
/* Vue dynamique minimale pour construire la géométrie de collision.   */
/* Utilisée par le serveur (état complet) et le client (snapshot).     */
/* ------------------------------------------------------------------ */
export interface DynView {
  gates: Record<string, number>;
  crates: { id: string; x: number; y: number; carriedBy: string | null }[];
  brokenIce: Set<string>;
  switches: Set<string>;
  players: { id: string; x: number; y: number; status: string }[];
  /** Épisode 3 : hauteur du plateau gauche de chaque monte-charge. */
  lifts?: Record<string, number>;
}

/** Plateaux d'un monte-charge (gauche : ya, droite : son contrepoids). */
export function liftRects(l: { id: string; ax: number; bx: number; w: number; top: number; bottom: number }, ya: number): SolidRef[] {
  const yb = l.top + l.bottom - ya;
  return [{ x: l.ax, y: ya, w: l.w, h: 24, ref: 'lift:' + l.id + ':a' }, { x: l.bx, y: yb, w: l.w, h: 24, ref: 'lift:' + l.id + ':b' }];
}
/** Mur de barreaux tant qu'ils ne sont pas arrachés. */
export const barsRect = (b: { x: number; y: number; h: number }): SolidRef => ({ x: b.x - 15, y: b.y - b.h, w: 30, h: b.h });

export const ICE_H = 34;
export const BRIDGE_H = 26;
export const SPIKE_H = 34;

type Ent<K extends EntityDef['kind']> = Extract<EntityDef, { kind: K }>;
export function entitiesOf<K extends EntityDef['kind']>(zone: ZoneDef, kind: K): Ent<K>[] {
  return zone.entities.filter((e) => e.kind === kind) as Ent<K>[];
}

export function evalCondition(c: Condition, sw: Set<string>): boolean {
  if ('always' in c) return true;
  if ('on' in c) return sw.has(c.on);
  if ('all' in c) return c.all.every((x) => evalCondition(x, sw));
  if ('any' in c) return c.any.some((x) => evalCondition(x, sw));
  if ('not' in c) return !evalCondition(c.not, sw);
  return false;
}

export function gateRect(g: Ent<'gate'>, open: number): Rect | null {
  const h = g.h * (1 - open / 100);
  return h > 2 ? { x: g.x, y: g.y, w: g.w, h } : null;
}

/** Pont-levis : abaissé (open=100) -> tablier horizontal ; relevé (<15) -> mur vertical côté charnière (gauche). */
export function drawbridgeRects(d: Ent<'drawbridge'>, open: number): { solid: Rect | null; platform: Rect | null } {
  if (open >= 99) return { solid: null, platform: { x: d.x, y: d.y, w: d.w, h: BRIDGE_H } };
  if (open < 15) return { solid: { x: d.x, y: d.y - d.w + BRIDGE_H, w: BRIDGE_H, h: d.w }, platform: null };
  return { solid: null, platform: null };
}

/** Vitesse de chute d'une torche lâchée (px par tick). */
const TORCH_FALL = 14;

export function buildCollider(zone: ZoneDef, v: DynView, selfId: string | null): Collider {
  // tapis roulants : la référence porte la vitesse, appliquée par stepPlayerMovement (serveur et prédiction à l'identique)
  const belt = (s: { belt?: number }) => (s.belt ? { ref: 'belt:' + s.belt } : {});
  // les tapis roulants d'abord : posés sur le sol plein, ils doivent l'emporter comme sol sous les pieds
  const solids: SolidRef[] = [...zone.solids].sort((a, b) => (b.belt ? 1 : 0) - (a.belt ? 1 : 0)).map((s) => ({ x: s.x, y: s.y, w: s.w, h: s.h, ...belt(s) }));
  const platforms: SolidRef[] = zone.platforms.map((s) => ({ x: s.x, y: s.y, w: s.w, h: s.h, ...belt(s) }));
  for (const g of entitiesOf(zone, 'gate')) {
    const r = gateRect(g, v.gates[g.id] ?? 0);
    if (r) solids.push(r);
  }
  for (const d of entitiesOf(zone, 'drawbridge')) {
    const r = drawbridgeRects(d, v.gates[d.id] ?? 0);
    if (r.solid) solids.push(r.solid);
    if (r.platform) platforms.push(r.platform);
  }
  for (const b of entitiesOf(zone, 'bars')) if (!v.switches.has(b.id)) solids.push(barsRect(b));
  for (const d of entitiesOf(zone, 'dirt')) if (!v.switches.has(d.id)) solids.push({ x: d.x, y: d.y, w: d.w, h: d.h, ref: 'dirt:' + d.id });
  for (const l of entitiesOf(zone, 'lift')) solids.push(...liftRects(l, v.lifts?.[l.id] ?? l.top));
  for (const c of v.crates) if (!c.carriedBy) solids.push({ x: c.x, y: c.y, w: CRATE_SIZE, h: CRATE_SIZE, ref: 'crate:' + c.id });
  for (const i of entitiesOf(zone, 'fragileIce')) {
    if (!v.brokenIce.has(i.id)) platforms.push({ x: i.x, y: i.y, w: i.w, h: ICE_H, ref: 'ice:' + i.id });
  }
  for (const p of v.players) {
    if (p.id === selfId || p.status !== 'alive') continue;
    platforms.push({ x: p.x + 3, y: p.y, w: PLAYER_W - 6, h: 8, ref: 'p:' + p.id });
  }
  const ladders = entitiesOf(zone, 'ladder')
    .filter((l) => !l.active || evalCondition(l.active, v.switches))
    .map((l) => ({ x: l.x, y: l.y, w: 40, h: l.h }));
  return { solids, platforms, ladders };
}

export interface EnemyStats {
  w: number; h: number; speed: number; stompable: boolean; hp: number;
  /** Vole : pas de gravité, ne touche pas les joueurs (drone). */
  flying?: boolean;
  /** Reste visible, assommé, une fois vaincu (garde). */
  corpse?: boolean;
  /** Mène la poursuite : suit le front, sans collision (Roi de glace, police). */
  leadsChase?: boolean;
  /** Multiplicateur de vitesse quand il a repéré un joueur. */
  chaseMul?: number;
  /** Inoffensif au contact (drone : il ne fait que signaler). */
  harmless?: boolean;
}
export const ENEMY_STATS: Record<EnemyType, EnemyStats> = {
  skeleton: { w: 46, h: 84, speed: 70, stompable: true, hp: 1 },
  'ice-wolf': { w: 86, h: 58, speed: 110, stompable: true, hp: 1, chaseMul: 2.1 },
  'ice-warrior': { w: 52, h: 92, speed: 60, stompable: true, hp: 2 },
  'ice-king': { w: 70, h: 110, speed: 0, stompable: false, hp: 99, leadsChase: true },
  // épisode 2
  guard: { w: 40, h: 82, speed: 62, stompable: true, hp: 1, corpse: true, chaseMul: 2 },
  dog: { w: 70, h: 56, speed: 80, stompable: false, hp: 99, chaseMul: 2.3 },
  drone: { w: 96, h: 44, speed: 90, stompable: false, hp: 99, flying: true, harmless: true },
  police: { w: 60, h: 96, speed: 0, stompable: false, hp: 99, leadsChase: true },
  // épisode 3 : gardien qui contrôle les uniformes (systems/disguise.ts), ni dangereux au contact ni assommable
  warden: { w: 40, h: 82, speed: 55, stompable: false, hp: 99, harmless: true },
};

export interface WorldStats { ticks: number; deaths: number; wipes: number; stars: number }

export function newPlayer(id: string, slot: number, avatar: AvatarId, name: string): PlayerState {
  return {
    id, slot, avatar, name,
    x: 0, y: 0, vx: 0, vy: 0, facing: 1, onGround: false, coyote: 0, jumpBuffer: 0, climbing: false, noCut: false, prevBits: 0,
    status: 'alive', hp: PLAYER_MAX_HP, invul: 0, warmth: WARMTH.max, freezeTimer: 0, statusTimer: 0,
    reviveProgress: 0, carrying: null, groundRef: null, lastSeq: 0, anim: 'idle', actionTimer: 0, deaths: 0, busy: null, hidden: false,
  };
}

/**
 * Simulation autoritaire d'un épisode. Aucune méthode ne fait confiance au client :
 * seules les entrées boutons (bits) influencent l'état.
 */
export class World {
  readonly episode: EpisodeDef;
  zoneIndex = 0;
  zone!: ZoneDef;
  tick = 0;
  phase: GamePhase = 'playing';
  phaseTimer = 0;
  players = new Map<string, PlayerState>();
  crates: CrateState[] = [];
  enemies: (EnemyState & { hp: number; deadTimer: number })[] = [];
  ice: IceState[] = [];
  torches: TorchState[] = [];
  switches = new Set<string>();
  gates: Record<string, number> = {};
  activeCheckpoint: string | null = null;
  chaseX = 0;
  chaseOn = false;
  /** Ticks restants pendant lesquels la poursuite accélère (repéré par un drone pendant la fuite). */
  chaseBoost = 0;
  events: GameEvent[] = [];
  /** Où une torche tombée dans l'eau / le vide revient : dernier brasero allumé avec elle (sinon sa place d'origine). */
  torchHome = new Map<string, { x: number; y: number }>();
  /** Torche tenue par un joueur au moment de sa mort : elle lui est rendue à la réapparition si personne ne l'a prise. */
  private torchAtDeath = new Map<string, string>();
  /** Leviers temporisés en cours : ticks restants. */
  leverTimers = new Map<string, number>();
  /** Dernier retour volontaire au checkpoint (tick), pour éviter les abus. */
  private lastCpReturn = new Map<string, number>();
  /** Touches reçues au tick courant (systèmes : chaîne). */
  lastInputs: Record<string, number> = {};
  /** Touches du tick précédent d'un joueur occupé (fronts montants côté système). */
  private busyPrev = new Map<string, number>();
  stats: WorldStats = { ticks: 0, deaths: 0, wipes: 0, stars: 0 };
  /** Fragment(s) remportés : rempli à la victoire. */
  completed = false;
  /** Systèmes de gameplay propres à l'épisode (alerte, lasers…). */
  readonly systems: EpisodeSystem[];
  /** Après une élimination : réinitialiser la zone entière, ou seulement revenir au checkpoint (alarme). */
  wipeMode: 'zone' | 'checkpoint' = 'zone';

  /** Partie solo : variantes de niveau activées par l'interrupteur virtuel SOLO_SWITCH, pas d'état « à terre ». */
  readonly solo: boolean;

  constructor(episode: EpisodeDef, startZone = 0, opts: { solo?: boolean } = {}) {
    this.episode = episode;
    this.solo = !!opts.solo;
    this.systems = createSystems(this, episode.systems);
    this.loadZone(startZone);
  }

  /** Système actif de l'épisode, ou undefined. */
  system<T extends EpisodeSystem>(id: SystemId): T | undefined {
    return this.systems.find((s) => s.id === id) as T | undefined;
  }
  isOn(c: Condition) { return evalCondition(c, this.switches); }
  enemyBaseSpeed(t: EnemyType) { return ENEMY_STATS[t].speed; }

  /* ----------------------------- joueurs ----------------------------- */
  addPlayer(id: string, slot: number, avatar: AvatarId, name: string) {
    const p = newPlayer(id, slot, avatar, name);
    this.players.set(id, p);
    this.placeAtSpawn(p, this.spawnPoint(p.slot));
    return p;
  }
  removePlayer(id: string) {
    const p = this.players.get(id);
    if (p) this.dropCarried(p);
    this.players.delete(id);
  }
  setAway(id: string, away: boolean) {
    const p = this.players.get(id);
    if (!p) return;
    if (away) { this.dropCarried(p); p.status = 'away'; }
    else if (p.status === 'away') this.respawn(p);
  }
  activePlayers() { return [...this.players.values()].filter((p) => p.status !== 'away'); }

  private spawnPoint(slot: number) {
    if (this.activeCheckpoint) {
      const cp = this.zone.entities.find((e) => e.id === this.activeCheckpoint) as Ent<'checkpoint'> | undefined;
      if (cp) return { x: cp.x + (slot - 1.5) * 44, y: cp.y };
    }
    return this.zone.spawns[slot % this.zone.spawns.length];
  }
  private placeAtSpawn(p: PlayerState, s: { x: number; y: number }) {
    p.x = s.x - PLAYER_W / 2; p.y = s.y - PLAYER_H; p.vx = 0; p.vy = 0; p.onGround = false; p.climbing = false;
  }

  /* ------------------------------ zones ------------------------------ */
  loadZone(index: number) {
    this.zoneIndex = index;
    this.zone = this.episode.zones[index];
    this.resetZoneState();
    this.events.push({ t: 'zone', e: this.zone.id });
  }

  resetZoneState() {
    const z = this.zone;
    this.crates = entitiesOf(z, 'crate').map((c) => ({ id: c.id, x: c.x, y: c.y - CRATE_SIZE, vx: 0, vy: 0, carriedBy: null, homeX: c.x, homeY: c.y - CRATE_SIZE }));
    this.enemies = entitiesOf(z, 'enemy').map((e) => {
      const st = ENEMY_STATS[e.type];
      return { id: e.id, type: e.type, x: e.x - st.w / 2, y: e.y - st.h, w: st.w, h: st.h, vx: 0, vy: 0, dir: -1 as const, minX: e.minX, maxX: e.maxX, alive: true, anim: 'walk' as const, timer: 0, stompable: st.stompable, speed: st.speed, hp: st.hp, deadTimer: 0, alerted: 0 };
    });
    this.ice = entitiesOf(z, 'fragileIce').map((i) => ({ id: i.id, x: i.x, y: i.y, w: i.w, limit: i.limit ?? 75, stress: 0, broken: 0 }));
    this.torches = entitiesOf(z, 'torch').map((t) => ({ id: t.id, x: t.x, y: t.y, holder: null }));
    this.torchHome.clear();
    this.torchAtDeath.clear();
    this.switches = new Set(entitiesOf(z, 'brazier').filter((b) => b.lit).map((b) => b.id));
    if (this.solo) this.switches.add(SOLO_SWITCH);
    this.leverTimers.clear();
    this.gates = {};
    for (const g of [...entitiesOf(z, 'gate'), ...entitiesOf(z, 'drawbridge')]) this.gates[g.id] = 0;
    this.activeCheckpoint = null;
    this.chaseX = 0;
    this.chaseOn = false;
    this.chaseBoost = 0;
    this.phase = 'playing';
    this.phaseTimer = 0;
    this.wipeMode = 'zone';
    for (const p of this.players.values()) {
      p.carrying = null; p.busy = null; p.hidden = false;
      if (p.status === 'away') { this.placeAtSpawn(p, this.spawnPoint(p.slot)); continue; }
      p.status = 'alive'; p.hp = PLAYER_MAX_HP; p.warmth = WARMTH.max; p.invul = 0; p.statusTimer = 0; p.reviveProgress = 0; p.freezeTimer = 0;
      this.placeAtSpawn(p, this.spawnPoint(p.slot));
    }
    for (const s of this.systems) s.reset?.();
    this.updateSwitches();
    for (const id in this.gates) this.gates[id] = this.gateTarget(id) ? 100 : 0;
  }

  view(): DynView {
    const v: DynView = {
      gates: this.gates,
      crates: this.crates,
      brokenIce: new Set(this.ice.filter((i) => i.broken > 0).map((i) => i.id)),
      switches: this.switches,
      players: [...this.players.values()],
    };
    for (const s of this.systems) s.augmentView?.(v);
    return v;
  }

  /**
   * Retour de toute l'équipe au dernier checkpoint (alarme de l'épisode 2) : les ennemis reprennent leur ronde,
   * les objets portés sont lâchés ; ce qui est acquis (leviers, terminaux piratés, butin déposé) reste acquis.
   */
  checkpointReset() {
    const z = this.zone;
    for (const p of this.players.values()) this.dropCarried(p);
    this.enemies = entitiesOf(z, 'enemy').map((e) => {
      const st = ENEMY_STATS[e.type];
      return { id: e.id, type: e.type, x: e.x - st.w / 2, y: e.y - st.h, w: st.w, h: st.h, vx: 0, vy: 0, dir: -1 as const, minX: e.minX, maxX: e.maxX, alive: true, anim: 'walk' as const, timer: 0, stompable: st.stompable, speed: st.speed, hp: st.hp, deadTimer: 0, alerted: 0 };
    });
    for (const p of this.players.values()) {
      p.busy = null; p.hidden = false;
      if (p.status === 'away') { this.placeAtSpawn(p, this.spawnPoint(p.slot)); continue; }
      p.status = 'alive'; p.hp = PLAYER_MAX_HP; p.invul = INVUL_TICKS; p.statusTimer = 0; p.reviveProgress = 0;
      this.placeAtSpawn(p, this.spawnPoint(p.slot));
    }
    // les leviers temporisés retombent : il faudra les relancer
    for (const id of this.leverTimers.keys()) this.switches.delete(id);
    this.leverTimers.clear();
    for (const s of this.systems) s.checkpointReset?.();
    this.phase = 'playing'; this.phaseTimer = 0; this.wipeMode = 'zone';
  }

  /* ------------------------------- tick ------------------------------ */
  step(inputs: Record<string, number>) {
    this.tick++;
    this.events = this.events.filter((e) => e.t === 'zone'); // les événements « zone » survivent jusqu'au prochain snapshot
    if (this.phase !== 'playing') { this.stepPhase(); this.events = this.events.slice(-64); return; }
    this.stats.ticks++;

    const view = this.view();
    const ordered = [...this.players.values()].sort((a, b) => a.slot - b.slot);
    const before = new Map<string, number>();
    const riding = new Map<string, string>();

    for (const p of ordered) {
      if (p.status === 'away' || p.status === 'dead') continue;
      const raw = p.status === 'alive' ? (inputs[p.id] ?? 0) & 127 : 0;
      const prev = p.prevBits;
      before.set(p.id, p.x);
      // joueur occupé par un système (piratage, conduit) : ses touches vont au système, pas aux déplacements
      const wasBusy = !!p.busy;
      if (wasBusy) {
        const sysPrev = this.busyPrev.get(p.id) ?? raw;
        this.busyPrev.set(p.id, raw);
        for (const s of this.systems) s.busyInput?.(p, raw, sysPrev);
        // touches encore enfoncées en sortant : pas de nouvel appui (saut, E) au tick suivant
        if (this.systems.some((s) => s.freezes?.(p))) { p.prevBits = raw; continue; }
      } else this.busyPrev.delete(p.id);
      const bits = wasBusy ? 0 : raw;
      const col = buildCollider(this.zone, view, p.id);
      col.push = (ref, dx) => this.pushCrate(ref, dx);
      let opts: MoveOpts = carryOpts(this.zone, p.carrying);
      for (const sys of this.systems) { const o = sys.moveOpts?.(p); if (o) opts = { ...opts, ...o }; }
      const res = stepPlayerMovement(p, bits, col, opts);
      p.groundRef = res.groundRef;
      if (res.groundRef?.startsWith('p:')) riding.set(p.id, res.groundRef.slice(2));
      if (res.jumped) this.events.push({ t: 'jump', p: p.id });
      if (res.landed) this.events.push({ t: 'land', p: p.id });
      if (wasBusy) { p.prevBits = raw; continue; }
      if (p.status === 'alive') this.handleActions(p, bits, prev);
    }
    // les joueurs portés par la tête d'un coéquipier suivent son déplacement
    for (const [rid, cid] of riding) {
      const r = this.players.get(rid); const c = this.players.get(cid);
      if (!r || !c || !before.has(cid)) continue;
      const dx = c.x - before.get(cid)!;
      if (dx !== 0) {
        const solids = buildCollider(this.zone, view, rid).solids;
        r.x += sweepX({ x: r.x, y: r.y, w: PLAYER_W, h: PLAYER_H }, dx, solids);
      }
    }
    this.lastInputs = inputs;
    for (const s of this.systems) s.afterMove?.();

    this.stepCrates();
    this.stepTorches();
    this.updateSwitches();
    this.stepGates();
    this.stepIce();
    this.stepEnemies();
    this.stepHazards();
    this.stepWarmth();
    this.stepChase();
    this.updateHiding();
    for (const s of this.systems) { if (this.phase !== 'playing') break; s.step?.(); }
    if (this.phase !== 'playing') { this.events = this.events.slice(-64); return; }
    this.stepStatus();
    this.stepCheckpoints();
    this.updateAnims();
    this.checkExit();
    this.events = this.events.slice(-64);
  }

  private stepPhase() {
    this.phaseTimer--;
    for (const p of this.players.values()) if (p.status === 'alive') { p.vx = 0; p.anim = this.phase === 'victory' ? 'cheer' : 'idle'; }
    if (this.phaseTimer > 0) return;
    if (this.phase === 'wipe') {
      if (this.wipeMode === 'checkpoint') this.checkpointReset(); else this.resetZoneState();
      this.events.push({ t: 'respawn' });
    }
    else if (this.phase === 'transition') this.loadZone(this.zoneIndex + 1);
  }

  /* ---------------------------- actions E / F ------------------------ */
  private handleActions(p: PlayerState, bits: number, prev: number) {
    const ePressed = (bits & BTN.interact) !== 0 && (prev & BTN.interact) === 0;
    const fHeld = (bits & BTN.help) !== 0;
    const fPressed = fHeld && (prev & BTN.help) === 0;
    const pc = { x: p.x + PLAYER_W / 2, y: p.y + PLAYER_H / 2 };
    const near = (x: number, y: number, r = INTERACT_RANGE) => Math.abs(x - pc.x) < r && Math.abs(y - pc.y) < r + 30;

    if (p.actionTimer > 0) p.actionTimer--;

    // les systèmes de l'épisode passent en premier (dépôt de butin, terminal, conduit…)
    if (ePressed && this.systems.some((s) => s.interact?.(p))) return;

    if (ePressed) {
      if (p.carrying?.startsWith('torch:')) {
        const br = entitiesOf(this.zone, 'brazier').find((b) => !this.switches.has(b.id) && near(b.x, b.y - 40, 90));
        if (br) {
          this.switches.add(br.id); p.actionTimer = 20; this.events.push({ t: 'lit', p: p.id, e: br.id, x: br.x, y: br.y });
          // un brasero allumé sert aussi de point de reprise, et de nouvelle place pour la torche
          this.torchHome.set(p.carrying.slice(6), { x: br.x + 50, y: br.y });
          this.setCheckpoint(br.id, br.x, br.y);
        }
        else this.dropCarried(p);
      } else if (p.carrying) {
        this.dropCarried(p);
      } else {
        const lever = entitiesOf(this.zone, 'lever').find((l) => near(l.x, l.y - 30));
        const crate = this.crates.find((c) => !c.carriedBy && near(c.x + CRATE_SIZE / 2, c.y + CRATE_SIZE / 2, INTERACT_RANGE + 10) && !this.somethingOnCrate(c));
        const torch = this.torches.find((t) => !t.holder && near(t.x, t.y - 30, 80));
        if (lever && !this.switches.has(lever.id)) {
          // levier persistant : une fois activé il reste activé (aucun softlock possible) ;
          // levier temporisé : il retombe après `hold` ticks (allongé en solo, où l'on enchaîne seul les actions)
          this.switches.add(lever.id); p.actionTimer = 24;
          if (lever.hold) this.leverTimers.set(lever.id, this.timedHold(lever.hold));
          this.events.push({ t: 'lever', p: p.id, e: lever.id, x: lever.x, y: lever.y });
        } else if (torch) {
          torch.holder = p.id; p.carrying = 'torch:' + torch.id;
          this.events.push({ t: 'pickup', p: p.id, e: torch.id });
        } else if (crate) {
          crate.carriedBy = p.id; p.carrying = 'crate:' + crate.id;
          this.events.push({ t: 'pickup', p: p.id, e: crate.id });
        }
      }
    }

    // F : réanimation (maintenu) prioritaire, sinon courte échelle (front montant)
    const downMate = [...this.players.values()].find((o) => o !== p && o.status === 'down' &&
      Math.abs(o.x - p.x) < REVIVE_RANGE && Math.abs(o.y + PLAYER_H - (p.y + PLAYER_H)) < 60);
    if (downMate && fHeld) {
      downMate.reviveProgress++;
      if (downMate.reviveProgress >= REVIVE_TICKS) {
        downMate.status = 'alive'; downMate.hp = 2; downMate.invul = INVUL_TICKS; downMate.reviveProgress = 0; downMate.warmth = Math.max(downMate.warmth, 50);
        p.actionTimer = 30;
        this.events.push({ t: 'revive', p: downMate.id, e: p.id });
      }
    } else if (fPressed && p.onGround) {
      const riders = [...this.players.values()].filter((o) => o !== p && o.status === 'alive' && o.groundRef === 'p:' + p.id);
      for (const r of riders) {
        r.vy = -PHYS.boostVel; r.noCut = true; r.onGround = false; r.coyote = 0; r.groundRef = null;
        this.events.push({ t: 'boost', p: r.id, e: p.id });
      }
      if (riders.length) p.actionTimer = 20;
    }
  }

  private somethingOnCrate(c: CrateState) {
    const top = { x: c.x + 2, y: c.y - 4, w: CRATE_SIZE - 4, h: 6 };
    return [...this.players.values()].some((p) => p.status === 'alive' && overlaps(top, { x: p.x, y: p.y + PLAYER_H - 2, w: PLAYER_W, h: 4 }))
      || this.crates.some((o) => o !== c && !o.carriedBy && overlaps(top, { x: o.x, y: o.y + CRATE_SIZE - 2, w: CRATE_SIZE, h: 4 }));
  }

  dropCarried(p: PlayerState) {
    if (!p.carrying) return;
    const [kind, id] = p.carrying.split(':');
    p.carrying = null;
    if (kind === 'torch') {
      const t = this.torches.find((x) => x.id === id);
      if (t) { t.holder = null; t.x = p.x + PLAYER_W / 2; t.y = p.y + PLAYER_H; }
    } else if (kind === 'crate') {
      const c = this.crates.find((x) => x.id === id);
      if (!c) return;
      c.carriedBy = null; c.vx = 0; c.vy = 0;
      const solids = buildCollider(this.zone, this.view(), p.id).solids.filter((s) => s.ref !== 'crate:' + c.id);
      const y = p.y + PLAYER_H - CRATE_SIZE - 1;
      const candidates = [p.facing > 0 ? p.x + PLAYER_W + 2 : p.x - CRATE_SIZE - 2, p.facing > 0 ? p.x - CRATE_SIZE - 2 : p.x + PLAYER_W + 2];
      const ok = candidates.find((x) => !solids.some((s) => overlaps({ x, y, w: CRATE_SIZE, h: CRATE_SIZE }, s)));
      if (ok !== undefined) { c.x = ok; c.y = y; }
      else { c.x = p.x + PLAYER_W / 2 - CRATE_SIZE / 2; c.y = p.y - CRATE_SIZE - 2; }
      this.events.push({ t: 'drop', p: p.id, e: c.id });
    } else {
      for (const s of this.systems) if (s.drop?.(p, kind, id)) break;
    }
  }

  private pushCrate(ref: string, dx: number): number {
    const c = this.crates.find((x) => 'crate:' + x.id === ref);
    if (!c || c.carriedBy || this.somethingOnCrate(c)) return 0;
    const lim = PHYS.pushSpeed / TICK_RATE;
    const want = Math.max(-lim, Math.min(lim, dx));
    const solids = buildCollider(this.zone, this.view(), null).solids.filter((s) => s.ref !== ref);
    const moved = sweepX({ x: c.x, y: c.y, w: CRATE_SIZE, h: CRATE_SIZE }, want, solids);
    c.x += moved;
    return moved;
  }

  /* --------------------------- entités -------------------------------- */
  private stepCrates() {
    const view = this.view();
    for (const c of this.crates) {
      if (c.carriedBy) {
        const p = this.players.get(c.carriedBy);
        if (!p || p.status !== 'alive') { if (p) this.dropCarried(p); else c.carriedBy = null; continue; }
        c.x = p.x + PLAYER_W / 2 - CRATE_SIZE / 2 + p.facing * 20; c.y = p.y + 10; continue;
      }
      const col = buildCollider(this.zone, view, null);
      const solids = col.solids.filter((s) => s.ref !== 'crate:' + c.id);
      const body = { x: c.x, y: c.y, w: CRATE_SIZE, h: CRATE_SIZE, vx: c.vx, vy: c.vy, onGround: false };
      stepBody(body, solids, col.platforms.filter((p) => !p.ref?.startsWith('p:')));
      c.x = body.x; c.y = body.y; c.vx = body.vx; c.vy = body.vy; c.onGround = body.onGround;
      if (this.zone.killZones.some((k) => overlaps(body, k)) || c.y > this.zone.height + 200) {
        c.x = c.homeX; c.y = c.homeY; c.vx = 0; c.vy = 0; // la caisse réapparaît : pas de softlock
      }
    }
  }

  private stepTorches() {
    let col: Collider | null = null;
    for (const t of this.torches) {
      if (!t.holder) {
        // une torche lâchée en l'air (saut, coup reçu, échelle) tombe jusqu'au sol : jamais suspendue hors d'atteinte
        col ??= buildCollider(this.zone, this.view(), null);
        let land = Infinity;
        for (const r of [...col.solids, ...col.platforms]) {
          if (t.x >= r.x && t.x <= r.x + r.w && r.y >= t.y - 0.5 && r.y <= t.y + TORCH_FALL) land = Math.min(land, r.y);
        }
        t.y = land !== Infinity ? land : t.y + TORCH_FALL;
        // torche tombée dans l'eau / le vide : elle revient à sa place (pas de softlock)
        const r = { x: t.x - 10, y: t.y - 40, w: 20, h: 40 };
        if (this.zone.killZones.some((k) => overlaps(r, k)) || t.y > this.zone.height) {
          const def = this.zone.entities.find((e) => e.id === t.id) as Ent<'torch'> | undefined;
          const home = this.torchHome.get(t.id) ?? def;
          if (home) { t.x = home.x; t.y = home.y; }
        }
        continue;
      }
      const p = this.players.get(t.holder);
      if (!p || p.status !== 'alive') { t.holder = null; if (p) { p.carrying = null; t.x = p.x + PLAYER_W / 2; t.y = p.y + PLAYER_H; } continue; }
      t.x = p.x + PLAYER_W / 2 + p.facing * 14; t.y = p.y + PLAYER_H - 20;
    }
  }

  /** Durée d'un levier temporisé : plus longue en solo et à mesure que l'équipe grandit (plus loin à courir à plusieurs, rien à attendre seul). */
  timedHold(hold: number) { return this.solo ? hold * 2 : hold; }

  private updateSwitches() {
    // interrupteurs virtuels « au moins N joueurs » : énigmes adaptées à l'effectif
    const n = this.activePlayers().length;
    for (const k of [2, 3, 4] as const) { if (n >= k) this.switches.add(playersSwitch(k)); else this.switches.delete(playersSwitch(k)); }
    // horloges : grilles et portes à cycle
    for (const c of entitiesOf(this.zone, 'clock')) {
      if ((this.tick + (c.offset ?? 0)) % c.period < c.activeTicks) this.switches.add(c.id); else this.switches.delete(c.id);
    }
    // leviers temporisés
    for (const [id, left] of [...this.leverTimers]) {
      if (left <= 1) { this.leverTimers.delete(id); this.switches.delete(id); this.events.push({ t: 'gate', e: id }); }
      else this.leverTimers.set(id, left - 1);
    }
    // les plaques sont recalculées à chaque tick ; leviers/braseros/checkpoints sont persistants
    for (const pl of entitiesOf(this.zone, 'plate')) {
      const r = { x: pl.x, y: pl.y - 10, w: pl.w ?? 90, h: 14 };
      const pressed = [...this.players.values()].some((p) => p.status === 'alive' && p.onGround && overlaps(r, { x: p.x, y: p.y + PLAYER_H - 4, w: PLAYER_W, h: 6 }))
        || this.crates.some((c) => !c.carriedBy && overlaps(r, { x: c.x, y: c.y + CRATE_SIZE - 4, w: CRATE_SIZE, h: 6 }));
      const was = this.switches.has(pl.id);
      if (pressed && !was) { this.switches.add(pl.id); this.events.push({ t: 'plate', e: pl.id, x: pl.x, y: pl.y }); }
      if (!pressed && was) this.switches.delete(pl.id);
    }
  }

  private gateTarget(id: string) {
    const g = this.zone.entities.find((e) => e.id === id) as Ent<'gate'> | Ent<'drawbridge'> | undefined;
    return g ? evalCondition(g.open, this.switches) : false;
  }

  private stepGates() {
    for (const id in this.gates) {
      const target = this.gateTarget(id) ? 100 : 0;
      const prev = this.gates[id];
      this.gates[id] = approach(prev, target, 100 / (0.7 * TICK_RATE));
      if (prev === 0 && this.gates[id] > 0) this.events.push({ t: 'gate', e: id });
      // une porte qui se referme ne doit pas écraser un joueur : on la bloque si quelqu'un est dessous
      const g = this.zone.entities.find((e) => e.id === id);
      if (g?.kind === 'gate' && this.gates[id] < prev) {
        const r = gateRect(g, this.gates[id]);
        if (r && ([...this.players.values()].some((p) => p.status !== 'away' && p.status !== 'dead' && overlaps(r, { x: p.x, y: p.y, w: PLAYER_W, h: PLAYER_H }))
          || this.crates.some((c) => overlaps(r, { x: c.x, y: c.y, w: CRATE_SIZE, h: CRATE_SIZE })))) this.gates[id] = prev;
      }
    }
  }

  private stepIce() {
    for (const i of this.ice) {
      if (i.broken > 0) {
        i.broken--;
        const r = { x: i.x, y: i.y, w: i.w, h: ICE_H };
        if (i.broken === 0 && [...this.players.values()].some((p) => overlaps(r, { x: p.x, y: p.y, w: PLAYER_W, h: PLAYER_H }))) i.broken = 1;
        continue;
      }
      const load = [...this.players.values()].filter((p) => p.status === 'alive' && p.groundRef === 'ice:' + i.id).length
        + this.crates.filter((c) => !c.carriedBy && Math.abs(c.y + CRATE_SIZE - i.y) < 2 && c.x + CRATE_SIZE > i.x && c.x < i.x + i.w).length;
      const before = i.stress;
      // glace « rapide » : le poids ne s'additionne pas, sinon une équipe la briserait instantanément
      if (load > 0) i.stress += i.limit < 75 ? 1 : load;
      else i.stress = Math.max(0, i.stress - 0.6 * i.limit / 75);
      const crack = i.limit * 40 / 75;
      if (before < crack && i.stress >= crack) this.events.push({ t: 'crack', e: i.id, x: i.x + i.w / 2, y: i.y });
      if (i.stress >= i.limit) {
        i.broken = 4 * TICK_RATE; i.stress = 0;
        this.events.push({ t: 'break', e: i.id, x: i.x + i.w / 2, y: i.y });
        for (const p of this.players.values()) if (p.groundRef === 'ice:' + i.id) { p.onGround = false; p.groundRef = null; }
      }
    }
  }

  private stepEnemies() {
    const view = this.view();
    const col = buildCollider(this.zone, view, null);
    const solids = col.solids;
    const platforms = col.platforms.filter((p) => !p.ref?.startsWith('p:'));
    for (const e of this.enemies) {
      if (!e.alive) { if (e.deadTimer > 0) e.deadTimer--; continue; }
      const st = ENEMY_STATS[e.type];
      if (st.leadsChase) {
        // meneur de la poursuite (Roi de glace, police) : il suit le front, sans collision physique
        if (this.chaseOn) { e.x = this.chaseX - e.w + 30; e.dir = 1; e.anim = 'walk'; } else e.anim = 'idle';
        continue;
      }
      if (e.timer > 0) e.timer--;
      if (e.alerted > 0) e.alerted--;
      let speed = e.speed;
      const target = [...this.players.values()].find((p) => p.status === 'alive' && !p.hidden && Math.abs(p.y + PLAYER_H - (e.y + e.h)) < 70 && Math.abs(p.x - e.x) < 260 && Math.sign(p.x - e.x) === e.dir);
      if (e.type === 'ice-wolf' && target) speed *= st.chaseMul ?? 1;
      if (e.alerted > 0 && st.chaseMul) {
        // ennemi en alerte : fonce vers le joueur visible le plus proche, sans quitter sa zone de ronde
        const prey = [...this.players.values()].filter((p) => p.status === 'alive' && !p.hidden && Math.abs(p.y + PLAYER_H - (e.y + e.h)) < 90)
          .sort((a, b) => Math.abs(a.x - e.x) - Math.abs(b.x - e.x))[0];
        if (prey && Math.abs(prey.x + PLAYER_W / 2 - (e.x + e.w / 2)) > 8) e.dir = (prey.x + PLAYER_W / 2 > e.x + e.w / 2 ? 1 : -1);
        speed *= st.chaseMul;
      }
      e.anim = e.timer > 0 || e.alerted > 0 ? 'attack' : 'walk';
      e.vx = e.dir * speed;
      if (st.flying) {
        e.x += e.vx / TICK_RATE;
        if ((e.dir > 0 && e.x + e.w / 2 >= e.maxX) || (e.dir < 0 && e.x + e.w / 2 <= e.minX)) e.dir = (e.dir * -1) as 1 | -1;
        continue;
      }
      const body = { x: e.x, y: e.y, w: e.w, h: e.h, vx: e.vx, vy: e.vy, onGround: false };
      const { hitWall } = stepBody(body, solids, platforms, 0);
      e.x = body.x; e.y = body.y; e.vy = body.vy;
      // demi-tour aux bornes de patrouille, aux murs et au bord du vide
      const aheadX = e.dir > 0 ? e.x + e.w + 4 : e.x - 4;
      const groundAhead = [...solids, ...platforms].some((r) => aheadX >= r.x && aheadX <= r.x + r.w && e.y + e.h + 8 >= r.y && e.y + e.h - 4 <= r.y);
      if (hitWall || (body.onGround && !groundAhead) || (e.dir > 0 && e.x + e.w / 2 >= e.maxX) || (e.dir < 0 && e.x + e.w / 2 <= e.minX)) {
        e.dir = (e.dir * -1) as 1 | -1;
        if (e.alerted > 0) { e.x = Math.max(e.minX - e.w / 2, Math.min(e.maxX - e.w / 2, e.x)); }
      }
      if (e.y > this.zone.height + 200) { e.alive = false; continue; }
      if (st.harmless) continue;

      for (const p of this.players.values()) {
        if (p.status !== 'alive' || p.hidden) continue;
        const pr = { x: p.x, y: p.y, w: PLAYER_W, h: PLAYER_H };
        const er = { x: e.x + 6, y: e.y + 6, w: e.w - 12, h: e.h - 6 };
        if (!overlaps(pr, er)) continue;
        const feet = p.y + PLAYER_H;
        if (p.vy > 60 && feet - e.y < 26 && e.stompable) {
          p.vy = -PHYS.stompBounce; p.noCut = true; p.onGround = false;
          e.hp--;
          this.events.push({ t: 'stomp', p: p.id, e: e.id, x: e.x + e.w / 2, y: e.y });
          if (e.hp <= 0) { e.alive = false; e.anim = 'die'; e.deadTimer = st.corpse ? 1e9 : TICK_RATE; }
          else e.timer = 20;
        } else if (p.invul === 0) {
          e.timer = 30;
          this.hurt(p, Math.sign(p.x - e.x) || 1);
        }
      }
    }
  }

  spikesActive(s: Ent<'spikes'>) {
    if (!s.period) return true;
    return (this.tick + (s.offset ?? 0)) % s.period < (s.activeTicks ?? Math.floor(s.period / 2));
  }

  private stepHazards() {
    for (const p of this.players.values()) {
      if (p.status !== 'alive' && p.status !== 'down') continue;
      const pr = { x: p.x + 4, y: p.y, w: PLAYER_W - 8, h: PLAYER_H };
      if (this.zone.killZones.some((k) => overlaps(pr, k)) || p.y > this.zone.height + 100) { this.kill(p); continue; }
      if (p.status !== 'alive') continue;
      for (const s of entitiesOf(this.zone, 'spikes')) {
        if (!this.spikesActive(s)) continue;
        if (overlaps(pr, { x: s.x + 6, y: s.y + 8, w: s.w - 12, h: SPIKE_H - 8 })) this.hurt(p, p.vx >= 0 ? -1 : 1, true);
      }
    }
  }

  private stepWarmth() {
    if (!this.zone.cold) { for (const p of this.players.values()) p.warmth = WARMTH.max; return; }
    const sources: { x: number; y: number; r: number }[] = [
      ...this.torches.map((t) => ({ x: t.x, y: t.y - 30, r: WARMTH.torchRadius })),
      ...entitiesOf(this.zone, 'brazier').filter((b) => this.switches.has(b.id)).map((b) => ({ x: b.x, y: b.y - 40, r: WARMTH.fireRadius })),
    ];
    for (const p of this.players.values()) {
      if (p.status !== 'alive') continue;
      const cx = p.x + PLAYER_W / 2, cy = p.y + PLAYER_H / 2;
      const warm = sources.some((s) => (s.x - cx) ** 2 + (s.y - cy) ** 2 < s.r * s.r);
      p.warmth = Math.max(0, Math.min(WARMTH.max, p.warmth + (warm ? WARMTH.gain : -WARMTH.drain) / TICK_RATE));
      if (p.warmth <= 0) {
        p.freezeTimer++;
        if (p.freezeTimer >= WARMTH.freezeDamageEvery) { p.freezeTimer = 0; this.events.push({ t: 'freeze', p: p.id }); this.hurt(p, 0); }
      } else p.freezeTimer = 0;
    }
  }

  private stepChase() {
    const c = this.zone.chase;
    if (!c) return;
    if (!this.chaseOn) {
      if (this.activePlayers().some((p) => p.status === 'alive' && p.x > c.triggerX)) {
        this.chaseX = c.startX; this.chaseOn = true; this.events.push({ t: 'chase' });
      }
      return;
    }
    const boost = this.chaseBoost > 0 ? 1.3 : 1;
    if (this.chaseBoost > 0) this.chaseBoost--;
    this.chaseX = Math.min(c.maxX, this.chaseX + (c.speed * boost) / TICK_RATE);
    for (const p of this.players.values()) {
      if ((p.status === 'alive' || p.status === 'down') && p.x + PLAYER_W * 0.6 < this.chaseX) this.kill(p);
    }
  }

  private stepStatus() {
    for (const p of this.players.values()) {
      if (p.invul > 0) p.invul--;
      if (p.status === 'down') {
        p.statusTimer--;
        if (p.statusTimer <= 0) this.kill(p);
        // la progression de réanimation retombe si personne n'aide
        const helper = [...this.players.values()].some((o) => o.status === 'alive' && (o.prevBits & BTN.help) && Math.abs(o.x - p.x) < REVIVE_RANGE);
        if (!helper) p.reviveProgress = Math.max(0, p.reviveProgress - 2);
      } else if (p.status === 'dead') {
        p.statusTimer--;
        if (p.statusTimer <= 0 && (this.solo || this.activePlayers().some((o) => o.status === 'alive'))) this.respawn(p);
      }
    }
    const active = this.activePlayers();
    // solo : une mort renvoie au checkpoint ; seule la poursuite (front de glace) réinitialise la zone
    const soloRespawn = this.solo && !this.zone.chase;
    if (active.length > 0 && !soloRespawn && !active.some((p) => p.status === 'alive')) {
      this.phase = 'wipe'; this.phaseTimer = WIPE_RESET_TICKS; this.stats.wipes++;
      this.events.push({ t: 'wipe' });
    }
  }

  private stepCheckpoints() {
    for (const cp of entitiesOf(this.zone, 'checkpoint')) {
      if (this.activeCheckpoint === cp.id) continue;
      const r = { x: cp.x - 50, y: cp.y - 160, w: 100, h: 170 };
      if ([...this.players.values()].some((p) => p.status === 'alive' && overlaps(r, { x: p.x, y: p.y, w: PLAYER_W, h: PLAYER_H }))) {
        this.setCheckpoint(cp.id, cp.x, cp.y);
      }
    }
  }

  /** Active un point de reprise (drapeau ou brasero), sauf s'il est en arrière du point actuel. */
  private setCheckpoint(id: string, x: number, y: number) {
    const cur = this.activeCheckpoint ? this.zone.entities.find((e) => e.id === this.activeCheckpoint) as { x: number } | undefined : undefined;
    if (cur && cur.x > x) return;
    this.activeCheckpoint = id;
    this.events.push({ t: 'checkpoint', e: id, x, y });
  }

  /**
   * Retour volontaire au dernier checkpoint (joueur bloqué). Validé ici : vivant, partie en cours,
   * pas pendant la poursuite, au plus une fois toutes les 3 s. Ne soigne pas ; la torche tenue suit le joueur.
   */
  returnToCheckpoint(id: string): boolean {
    const p = this.players.get(id);
    if (!p || p.status !== 'alive' || this.phase !== 'playing' || this.zone.chase) return false;
    const last = this.lastCpReturn.get(id);
    if (last !== undefined && this.tick - last < 3 * TICK_RATE) return false;
    this.lastCpReturn.set(id, this.tick);
    if (p.carrying?.startsWith('crate:')) this.dropCarried(p);
    this.placeAtSpawn(p, this.spawnPoint(p.slot));
    p.invul = Math.max(p.invul, 30);
    this.events.push({ t: 'respawn', p: p.id });
    return true;
  }

  /** Cachettes : accroupi (bas maintenu), immobile, au sol dans une cachette = invisible. Conduit = invisible. */
  private updateHiding() {
    const spots = entitiesOf(this.zone, 'hide');
    for (const p of this.players.values()) {
      if (p.busy?.startsWith('vent:')) { p.hidden = true; continue; }
      if (!spots.length || p.status !== 'alive' || p.busy) { p.hidden = false; continue; }
      const c = p.x + PLAYER_W / 2, f = p.y + PLAYER_H;
      p.hidden = !p.carrying && p.onGround && (p.prevBits & BTN.down) !== 0 && Math.abs(p.vx) < 30
        && spots.some((h) => c > h.x && c < h.x + h.w && Math.abs(f - h.y) < 12);
    }
  }

  private updateAnims() {
    for (const p of this.players.values()) {
      if (p.status === 'down' || p.status === 'dead') { p.anim = 'down'; continue; }
      if (p.invul > INVUL_TICKS - 14) { p.anim = 'hurt'; continue; }
      if (p.busy?.startsWith('hack:')) { p.anim = 'hack'; continue; }
      if (p.hidden && !p.busy) { p.anim = 'crouch'; continue; }
      if (p.climbing) { p.anim = 'climb'; continue; }
      const forced = this.systems.map((s) => s.anim?.(p)).find((a) => a);
      if (forced) { p.anim = forced; continue; }
      if (p.actionTimer > 0) { p.anim = 'lever'; continue; }
      if (p.carrying?.startsWith('crate:') || p.carrying?.startsWith('loot:')) { p.anim = 'carry'; continue; }
      if (!p.onGround) { p.anim = p.vy < 0 ? 'jump' : 'fall'; continue; }
      const s = Math.abs(p.vx);
      p.anim = s > 200 ? 'run' : s > 15 ? 'walk' : 'idle';
    }
  }

  private checkExit() {
    const active = this.activePlayers();
    if (!active.length) return;
    const ex = this.zone.exit;
    const allIn = active.every((p) => p.status === 'alive' && overlaps(ex, { x: p.x, y: p.y, w: PLAYER_W, h: PLAYER_H }));
    if (!allIn) return;
    const last = this.zoneIndex >= this.episode.zones.length - 1;
    if (last) {
      this.phase = 'victory'; this.phaseTimer = 999999; this.completed = true;
      this.stats.stars = this.computeStars();
      this.events.push({ t: 'victory' });
    } else {
      this.phase = 'transition'; this.phaseTimer = Math.round(1.2 * TICK_RATE);
    }
  }

  computeStars() {
    let stars = 3;
    if (this.stats.wipes > 0) stars--;
    if (this.stats.deaths > 3 * Math.max(1, this.players.size)) stars--;
    return Math.max(1, stars);
  }

  /* ------------------------- dégâts / statuts ------------------------ */
  hurt(p: PlayerState, dir: number, hazard = false) {
    if (p.status !== 'alive' || p.invul > 0) return;
    p.hp--;
    p.invul = INVUL_TICKS;
    if (dir !== 0 || hazard) { p.vx = dir * PHYS.knockbackX; p.vy = -PHYS.knockbackY; p.onGround = false; p.climbing = false; }
    this.events.push({ t: 'hurt', p: p.id, x: p.x, y: p.y });
    if (p.busy?.startsWith('hack:')) p.busy = null; // un coup interrompt le piratage
    if (p.hp <= 0) {
      // en solo personne ne peut relever le joueur : retour direct au checkpoint
      if (this.solo) { this.kill(p); return; }
      this.dropCarried(p);
      p.status = 'down'; p.statusTimer = DOWN_TICKS; p.reviveProgress = 0; p.vx = 0;
      this.events.push({ t: 'down', p: p.id, x: p.x, y: p.y });
    }
  }

  kill(p: PlayerState) {
    if (p.status === 'dead' || p.status === 'away') return;
    p.busy = null; p.hidden = false;
    if (p.carrying?.startsWith('torch:')) this.torchAtDeath.set(p.id, p.carrying.slice(6));
    this.dropCarried(p);
    p.status = 'dead'; p.statusTimer = DEAD_TICKS; p.hp = 0; p.vx = 0; p.vy = 0; p.deaths++; p.reviveProgress = 0;
    this.stats.deaths++;
    this.events.push({ t: 'dead', p: p.id, x: p.x, y: p.y });
  }

  respawn(p: PlayerState) {
    p.status = 'alive'; p.hp = PLAYER_MAX_HP; p.invul = INVUL_TICKS; p.warmth = WARMTH.max; p.statusTimer = 0; p.freezeTimer = 0; p.carrying = null;
    if (this.zone.respawnMode === 'teammate') {
      const mates = this.activePlayers().filter((o) => o !== p && o.status === 'alive' && o.onGround);
      const mate = mates.sort((a, b) => b.x - a.x)[0];
      if (mate) { p.x = mate.x; p.y = mate.y; p.vx = 0; p.vy = 0; this.events.push({ t: 'respawn', p: p.id }); this.giveBackTorch(p); return; }
    }
    this.placeAtSpawn(p, this.spawnPoint(p.slot));
    this.events.push({ t: 'respawn', p: p.id });
    this.giveBackTorch(p);
  }

  /** La torche que le joueur tenait en mourant lui revient, si personne ne l'a ramassée entre-temps. */
  private giveBackTorch(p: PlayerState) {
    const tid = this.torchAtDeath.get(p.id);
    this.torchAtDeath.delete(p.id);
    const t = tid ? this.torches.find((x) => x.id === tid) : undefined;
    if (!t || t.holder) return;
    t.holder = p.id; p.carrying = 'torch:' + t.id;
    this.events.push({ t: 'pickup', p: p.id, e: t.id });
  }

  /* ----------------------------- snapshot ---------------------------- */
  snapshot(): Snapshot {
    const r = (v: number) => Math.round(v * 10) / 10;
    const events = this.events;
    this.events = [];
    return {
      tick: this.tick,
      zone: this.zoneIndex,
      ps: [...this.players.values()].map((p): PlayerTuple => [
        p.id, r(p.x), r(p.y), r(p.vx), r(p.vy),
        (p.facing > 0 ? 1 : 0) | (p.onGround ? 2 : 0) | (p.climbing ? 4 : 0) | (p.status === 'alive' ? 8 : 0) | (p.status === 'down' ? 16 : 0)
          | (p.status === 'dead' ? 32 : 0) | (p.status === 'away' ? 64 : 0) | (p.invul > 0 ? 128 : 0) | (p.noCut ? 256 : 0)
          | (p.busy ? 512 : 0) | (p.hidden ? 1024 : 0),
        p.anim, p.hp, Math.round(p.warmth), p.lastSeq, p.statusTimer, p.reviveProgress, p.carrying ?? '', p.coyote, p.jumpBuffer, p.prevBits,
      ]),
      cr: this.crates.map((c) => [c.id, r(c.x), r(c.y), c.carriedBy ?? '']),
      en: this.enemies.filter((e) => e.alive || e.deadTimer > 0).map((e) => [e.id, r(e.x), r(e.y), e.dir, e.alive ? e.anim : 'die', e.alive ? 1 : 0]),
      ic: this.ice.map((i) => [i.id, Math.min(100, Math.round(i.stress / i.limit * 100)), i.broken > 0 ? 1 : 0]),
      to: this.torches.map((t) => [t.id, r(t.x), r(t.y), t.holder ?? '']),
      sw: [...this.switches],
      gt: Object.entries(this.gates).map(([k, v]) => [k, Math.round(v)]),
      chase: this.chaseOn ? Math.round(this.chaseX) : null,
      cp: this.activeCheckpoint ?? '',
      ev: events,
      phase: this.phase,
      phaseTimer: this.phaseTimer,
      stats: this.phase === 'victory' ? { ...this.stats } : undefined,
      tm: this.leverTimers.size ? [...this.leverTimers].map(([id, t]) => {
        const l = this.zone.entities.find((e) => e.id === id) as Ent<'lever'>;
        return [id, t, this.timedHold(l.hold ?? t)] as [string, number, number];
      }) : undefined,
      sys: this.systems.some((s) => s.snapshot) ? Object.fromEntries(this.systems.filter((s) => s.snapshot).map((s) => [s.id, s.snapshot!()])) : undefined,
    };
  }
}

/** Décode un tuple joueur du snapshot. */
export function decodePlayer(t: PlayerTuple) {
  const [id, x, y, vx, vy, flags, anim, hp, warmth, lastSeq, statusTimer, reviveProgress, carrying, coyote, jumpBuffer, prevBits] = t;
  const status = flags & 8 ? 'alive' : flags & 16 ? 'down' : flags & 32 ? 'dead' : flags & 64 ? 'away' : 'alive';
  return {
    id, x, y, vx, vy, facing: (flags & 1 ? 1 : -1) as 1 | -1, onGround: !!(flags & 2), climbing: !!(flags & 4), status: status as PlayerState['status'], invul: !!(flags & 128), noCut: !!(flags & 256), anim: anim as PlayerState['anim'],
    busy: !!(flags & 512), hidden: !!(flags & 1024),
    hp, warmth, lastSeq, statusTimer, reviveProgress, carrying: carrying || null, coyote: coyote ?? 0, jumpBuffer: jumpBuffer ?? 0, prevBits: prevBits ?? 0,
  };
}
export type DecodedPlayer = ReturnType<typeof decodePlayer>;
