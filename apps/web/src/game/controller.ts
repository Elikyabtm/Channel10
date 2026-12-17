'use client';
import {
  BALL_ID, BTN, CHAIN, HOOK, CRATE_SIZE, DT, INPUT_BATCH, PHYS, PLAYER_H, PLAYER_W, chainStep, type ChainNode, type ChainSnap, INTERP_DELAY_MS, MSG, World, buildCollider, carryOpts, decodePlayer, getEpisode, stepPlayerMovement, trainingEpisode,
  type AvatarId, type DecodedPlayer, type DynView, type EpisodeDef, type GameEvent, type MoveState, type PlayerAnim, type Snapshot, type ZoneDef,
} from '@channel10/shared';
import type { NetSession } from '@/lib/net';
import { Keyboard } from '@/lib/keys';

export interface RPlayer {
  id: string; slot: number; avatar: AvatarId; name: string; isMe: boolean;
  x: number; y: number; vx: number; vy: number; facing: 1 | -1; anim: PlayerAnim; status: string; hp: number; warmth: number;
  carrying: string | null; invul: boolean; statusTimer: number; reviveProgress: number; onGround: boolean;
  /** Occupé par un système (piratage, conduit) ; caché (accroupi dans une cachette ou dans un conduit). */
  busy: boolean; hidden: boolean;
}
export interface RState {
  tick: number; zone: number;
  players: RPlayer[];
  crates: { id: string; x: number; y: number; carriedBy: string }[];
  enemies: { id: string; x: number; y: number; dir: number; anim: string; alive: boolean }[];
  ice: Record<string, { stress: number; broken: boolean }>;
  torches: { id: string; x: number; y: number; holder: string }[];
  switches: Set<string>;
  gates: Record<string, number>;
  chase: number | null;
  cp: string;
  phase: Snapshot['phase'];
  phaseTimer: number;
  stats?: Snapshot['stats'];
  /** État des systèmes propres à l'épisode (alerte, détection, piratage…), voir packages/shared/src/systems. */
  sys: Record<string, unknown>;
  /** Leviers temporisés : [id, ticks restants, durée totale]. */
  timers: [string, number, number][];
}
export interface Roster { [id: string]: { avatar: AvatarId; name: string; slot: number } }

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function viewFromSnapshot(s: Snapshot, players: DecodedPlayer[]): DynView {
  return {
    gates: Object.fromEntries(s.gt),
    crates: s.cr.map(([id, x, y, c]) => ({ id, x, y, carriedBy: c || null })),
    brokenIce: new Set(s.ic.filter((i) => i[2]).map((i) => i[0])),
    switches: new Set(s.sw),
    players: players.map((p) => ({ id: p.id, x: p.x, y: p.y, status: p.status })),
    // épisode 3 : hauteur des monte-charges (plateformes mobiles)
    lifts: s.sys?.lift as Record<string, number> | undefined,
  };
}

/**
 * Pilote une partie : échantillonne le clavier à pas fixe, envoie les entrées,
 * prédit le joueur local avec la même physique que le serveur et réconcilie à chaque snapshot.
 * En mode hors ligne (entraînement), la simulation tourne localement.
 */
export class GameController {
  readonly mode: 'online' | 'offline';
  readonly episode: EpisodeDef;
  readonly keyboard = new Keyboard();
  myId: string;
  roster: Roster = {};
  paused = false;
  private acc = 0;
  private seq = 0;
  private pending: { seq: number; bits: number }[] = [];
  private sendBuf: number[] = [];
  private snaps: { t: number; s: Snapshot; players: DecodedPlayer[] }[] = [];
  private local: (MoveState & { status: string; carrying: string | null }) | null = null;
  private errX = 0; private errY = 0;
  /** Chaîne (épisode 3) : longueurs des maillons et état « pendu » prédits localement, recalés à chaque instantané. */
  private chainLens = new Map<string, number>();
  private chainHang = false;
  /** Crochet où notre personnage est suspendu (épisode 3) : prédit localement comme la chaîne. */
  private hook: { x: number; y: number; len: number } | null = null;
  private hookJump = false;
  private world: World | null = null;
  private offlineState: Snapshot | null = null;
  private unsub: (() => void)[] = [];
  eventListeners = new Set<(e: GameEvent, isMe: boolean) => void>();
  latestZone = 0;
  lastSnapshot: Snapshot | null = null;
  lastRenderState: RState | null = null;
  correctionCount = 0;

  constructor(opts: { mode: 'online'; net: NetSession; episode: number } | { mode: 'offline'; avatar: AvatarId; name: string; previewZone?: number; previewEpisode?: number }) {
    this.mode = opts.mode;
    if (opts.mode === 'online') {
      this.episode = getEpisode(opts.episode)!;
      this.myId = opts.net.sessionId;
      this.net = opts.net;
      this.updateRoster();
      this.unsub.push(opts.net.on<Snapshot>('snapshot', (s) => this.onSnapshot(s)));
      this.unsub.push(opts.net.on('lobby', () => this.updateRoster()));
    } else {
      // aperçu développeur (?dev=1&ep=E&zone=N) : une zone d'un épisode en solo, hors ligne, sans progression
      const preview = opts.previewZone !== undefined ? getEpisode(opts.previewEpisode ?? 1) ?? getEpisode(1) : null;
      this.episode = preview ?? trainingEpisode();
      this.myId = 'me';
      this.world = new World(this.episode, preview ? Math.max(0, Math.min(preview.zones.length - 1, opts.previewZone!)) : 0, { solo: true });
      this.world.addPlayer('me', 0, opts.avatar, opts.name);
      this.roster = { me: { avatar: opts.avatar, name: opts.name, slot: 0 } };
      this.offlineState = this.world.snapshot();
    }
    this.keyboard.attach();
  }
  private net: NetSession | null = null;
  private localBusy = false;

  destroy() {
    this.keyboard.detach();
    this.unsub.forEach((u) => u());
    this.eventListeners.clear();
  }

  zoneDef(i = this.latestZone): ZoneDef { return this.episode.zones[Math.min(i, this.episode.zones.length - 1)]; }

  private updateRoster() {
    const l = this.net?.lobby;
    if (!l) return;
    for (const p of l.players) if (p.avatar) this.roster[p.id] = { avatar: p.avatar, name: p.name, slot: p.slot };
  }

  /** true : la simulation est figée (solo, entraînement). */
  frozen = false;

  setPaused(p: boolean, freeze = false) {
    // pause locale : en coop le personnage s'arrête mais la partie continue pour les autres ; en solo tout est figé
    this.paused = p;
    this.frozen = p && freeze;
    this.keyboard.enabled = !p;
    if (p) this.keyboard.clear();
  }

  /** Revenir au dernier checkpoint : hors ligne directement, en ligne la demande est validée par le serveur. */
  returnToCheckpoint() {
    if (this.mode === 'offline') { this.world?.returnToCheckpoint('me'); return; }
    this.net?.send(MSG.checkpoint);
  }

  /* ------------------------------ boucle ----------------------------- */
  update(dtMs: number): RState | null {
    this.acc += Math.min(dtMs, 250) / 1000;
    while (this.acc >= DT) {
      this.acc -= DT;
      this.fixedStep();
    }
    // décroissance de l'erreur de réconciliation (lissage visuel)
    const k = Math.exp(-dtMs / 90);
    this.errX *= k; this.errY *= k;
    return this.mode === 'offline' ? this.offlineRender() : this.onlineRender();
  }

  private fixedStep() {
    if (this.frozen) return;
    const bits = this.keyboard.bits();
    if (this.mode === 'offline') {
      this.world!.step({ me: bits });
      const s = this.world!.snapshot();
      this.offlineState = s;
      this.lastSnapshot = s;
      if (s.zone !== this.latestZone) this.latestZone = s.zone;
      for (const e of s.ev) this.emit(e);
      return;
    }
    if (!this.snaps.length) return;
    this.seq++;
    this.pending.push({ seq: this.seq, bits });
    if (this.pending.length > 240) this.pending.shift();
    this.sendBuf.push(bits);
    if (this.sendBuf.length >= INPUT_BATCH) {
      this.net!.send(MSG.input, [this.seq - this.sendBuf.length + 1, ...this.sendBuf]);
      this.sendBuf = [];
    }
    const last = this.snaps[this.snaps.length - 1];
    if (this.local && this.local.status === 'alive' && !this.localBusy && last.s.phase === 'playing') {
      this.predict(this.local, bits, last.s, last.players);
    }
  }

  private predict(st: MoveState & { carrying: string | null }, bits: number, s: Snapshot, players: DecodedPlayer[]) {
    const zone = this.zoneDef(s.zone);
    const col = buildCollider(zone, viewFromSnapshot(s, players), this.myId);
    // même ralentissement que le serveur (caisse, sac de butin, lingot…)
    const opts = carryOpts(zone, st.carrying);
    const chain = s.sys?.chain as ChainSnap | undefined;
    stepPlayerMovement(st, bits, col, this.chainHang || this.hook ? { ...opts, noUpJump: true } : opts);
    if (chain && !chain.cut && chain.l.length) this.predictChain(st, bits, s, players, chain, col.solids);
    if (this.hook) this.predictHook(st, bits, col.solids);
  }

  /** Balancement au crochet : même règle que HookSystem (corde de longueur fixe, Saut fait lâcher vers le haut). */
  private predictHook(st: MoveState, bits: number, solids: ChainNode['solids']) {
    const h = this.hook!;
    const jump = (bits & BTN.jump) !== 0, pressed = jump && !this.hookJump;
    this.hookJump = jump;
    if (pressed || st.onGround) {
      if (!st.onGround) { st.vy = Math.min(st.vy, -PHYS.jumpVel * 0.75); st.vx *= 1.15; }
      this.hook = null;
      return;
    }
    const me: ChainNode = { id: this.myId, kind: 'player', x: st.x, y: st.y, w: PLAYER_W, h: PLAYER_H, vx: st.vx, vy: st.vy, anchored: false, bits, solids };
    const anchor: ChainNode = { id: 'hook', kind: 'ball', x: h.x, y: h.y, w: 0, h: 0, vx: 0, vy: 0, anchored: true, solids: [], fixed: true };
    const link = { a: 'hook', b: this.myId, len: h.len };
    chainStep(new Map([['hook', anchor], [this.myId, me]]), [link], HOOK.rope);
    h.len = Math.max(HOOK.minRope, Math.min(HOOK.rope, link.len));
    st.x = me.x; st.y = me.y; st.vx = me.vx; st.vy = me.vy;
  }

  /** Même contrainte que le serveur, mais seul notre personnage bouge : les autres et le boulet sont figés à leur dernière position connue. */
  private predictChain(st: MoveState, bits: number, s: Snapshot, players: DecodedPlayer[], chain: ChainSnap, solids: ChainNode['solids']) {
    const mine = chain.l.filter(([a, b]) => a === this.myId || b === this.myId);
    if (!mine.length) { this.chainHang = false; return; }
    const nodes = new Map<string, ChainNode>();
    nodes.set(this.myId, { id: this.myId, kind: 'player', x: st.x, y: st.y, w: PLAYER_W, h: PLAYER_H, vx: st.vx, vy: st.vy, anchored: st.onGround || st.climbing, bits, solids });
    for (const [a, b] of mine) {
      const o = a === this.myId ? b : a;
      if (o.startsWith('crate:')) {
        const c = s.cr.find((k) => 'crate:' + k[0] === o);
        if (c) nodes.set(o, { id: o, kind: 'ball', x: c[1], y: c[2], w: CRATE_SIZE, h: CRATE_SIZE, vx: 0, vy: 0, anchored: true, solids: [], fixed: true });
      } else {
        const p = players.find((k) => k.id === o);
        if (p) nodes.set(o, { id: o, kind: 'player', x: p.x, y: p.y, w: PLAYER_W, h: PLAYER_H, vx: 0, vy: 0, anchored: p.onGround || p.climbing, solids: [], fixed: true });
      }
    }
    const links = mine.map(([a, b, len]) => ({ a, b, len: this.chainLens.get(a + '|' + b) ?? len }));
    const { hanging } = chainStep(nodes, links, CHAIN.length);
    for (const l of links) this.chainLens.set(l.a + '|' + l.b, l.len);
    const n = nodes.get(this.myId)!;
    st.x = n.x; st.y = n.y; st.vx = n.vx; st.vy = n.vy;
    this.chainHang = hanging.has(this.myId);
    if (this.chainHang) st.coyote = PHYS.coyoteTicks;
  }

  private onSnapshot(s: Snapshot) {
    const players = s.ps.map(decodePlayer);
    this.snaps.push({ t: performance.now(), s, players });
    if (this.snaps.length > 40) this.snaps.shift();
    this.lastSnapshot = s;
    for (const e of s.ev) this.emit(e);
    if (s.zone !== this.latestZone) { this.latestZone = s.zone; this.local = null; this.pending = []; this.errX = this.errY = 0; }

    // réconciliation : état serveur + rejeu des entrées non acquittées
    const me = players.find((p) => p.id === this.myId);
    if (!me) { this.local = null; return; }
    // occupé (piratage, conduit) : le serveur ne déplace pas le personnage avec les touches, on ne prédit pas
    this.localBusy = me.busy;
    const before = this.local ? { x: this.local.x, y: this.local.y } : null;
    this.pending = this.pending.filter((p) => p.seq > me.lastSeq);
    const chain = s.sys?.chain as ChainSnap | undefined;
    this.chainLens.clear();
    this.chainHang = !!chain?.h.includes(this.myId);
    const hk = (s.sys?.hooks as { h: [string, number, number, number][] } | undefined)?.h.find(([pid]) => pid === this.myId);
    this.hook = hk ? { x: hk[1], y: hk[2], len: hk[3] } : null;
    this.hookJump = (me.prevBits & BTN.jump) !== 0;
    const st = {
      x: me.x, y: me.y, vx: me.vx, vy: me.vy, facing: me.facing, onGround: me.onGround, coyote: me.coyote,
      jumpBuffer: me.jumpBuffer, climbing: me.climbing, prevBits: me.prevBits, noCut: me.noCut, status: me.status, carrying: me.carrying,
    };
    if (me.status === 'alive' && !me.busy && s.phase === 'playing') for (const p of this.pending) this.predict(st, p.bits, s, players);
    if (before) {
      const dx = before.x - st.x, dy = before.y - st.y;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) this.correctionCount++;
      if (Math.hypot(dx, dy) < 90) { this.errX += dx; this.errY += dy; } else { this.errX = 0; this.errY = 0; }
    }
    this.local = st;
  }

  private emit(e: GameEvent) {
    for (const f of this.eventListeners) f(e, e.p === this.myId);
  }

  /* ------------------------------ rendu ------------------------------ */
  private toRPlayer(p: DecodedPlayer): RPlayer {
    const r = this.roster[p.id] ?? { avatar: 'aya' as AvatarId, name: '?', slot: 0 };
    return {
      id: p.id, slot: r.slot, avatar: r.avatar, name: r.name, isMe: p.id === this.myId,
      x: p.x, y: p.y, vx: p.vx, vy: p.vy, facing: p.facing, anim: p.anim, status: p.status, hp: p.hp, warmth: p.warmth,
      carrying: p.carrying, invul: p.invul, statusTimer: p.statusTimer, reviveProgress: p.reviveProgress, onGround: p.onGround,
      busy: p.busy, hidden: p.hidden,
    };
  }

  private baseState(s: Snapshot): RState {
    return {
      tick: s.tick, zone: s.zone, players: [], crates: s.cr.map(([id, x, y, c]) => ({ id, x, y, carriedBy: c })),
      enemies: s.en.map(([id, x, y, dir, anim, alive]) => ({ id, x, y, dir, anim, alive: !!alive })),
      ice: Object.fromEntries(s.ic.map(([id, st, b]) => [id, { stress: st, broken: !!b }])),
      torches: s.to.map(([id, x, y, h]) => ({ id, x, y, holder: h })),
      switches: new Set(s.sw), gates: Object.fromEntries(s.gt), chase: s.chase, cp: s.cp, phase: s.phase, phaseTimer: s.phaseTimer, stats: s.stats,
      sys: s.sys ?? {}, timers: s.tm ?? [],
    };
  }

  private offlineRender(): RState {
    const s = this.offlineState!;
    const st = this.baseState(s);
    st.players = s.ps.map((t) => this.toRPlayer(decodePlayer(t)));
    return st;
  }

  private onlineRender(): RState | null {
    if (!this.snaps.length) return null;
    const rt = performance.now() - INTERP_DELAY_MS;
    let i = this.snaps.length - 1;
    while (i > 0 && this.snaps[i - 1].t > rt) i--;
    const a = this.snaps[Math.max(0, i - 1)], b = this.snaps[i];
    const latest = this.snaps[this.snaps.length - 1];
    const span = b.t - a.t;
    const t = span > 0 ? Math.max(0, Math.min(1, (rt - a.t) / span)) : 1;
    const sameZone = a.s.zone === b.s.zone;
    const st = this.baseState(latest.s);

    // entités interpolées entre a et b (états discrets pris dans le dernier snapshot)
    if (sameZone) {
      const crA = new Map(a.s.cr.map((c) => [c[0], c]));
      st.crates = b.s.cr.map(([id, x, y, c]) => { const o = crA.get(id); return { id, x: o ? lerp(o[1], x, t) : x, y: o ? lerp(o[2], y, t) : y, carriedBy: c }; });
      const enA = new Map(a.s.en.map((e) => [e[0], e]));
      st.enemies = b.s.en.map(([id, x, y, dir, anim, alive]) => { const o = enA.get(id); return { id, x: o ? lerp(o[1], x, t) : x, y: o ? lerp(o[2], y, t) : y, dir, anim, alive: !!alive }; });
      const toA = new Map(a.s.to.map((e) => [e[0], e]));
      st.torches = b.s.to.map(([id, x, y, h]) => { const o = toA.get(id); return { id, x: o ? lerp(o[1], x, t) : x, y: o ? lerp(o[2], y, t) : y, holder: h }; });
      if (a.s.chase !== null && b.s.chase !== null) st.chase = lerp(a.s.chase, b.s.chase, t);
    }
    const pa = new Map(a.players.map((p) => [p.id, p]));
    st.players = b.players.map((p) => {
      const r = this.toRPlayer(p);
      const o = pa.get(p.id);
      if (o && sameZone && o.status === p.status) { r.x = lerp(o.x, p.x, t); r.y = lerp(o.y, p.y, t); }
      return r;
    });
    // joueur local : position prédite + lissage, statut/infos du dernier snapshot
    const meLatest = latest.players.find((p) => p.id === this.myId);
    const meIdx = st.players.findIndex((p) => p.id === this.myId);
    if (meLatest && meIdx >= 0) {
      const r = this.toRPlayer(meLatest);
      if (this.local && meLatest.status === 'alive' && !meLatest.busy && latest.s.phase === 'playing') {
        r.x = this.local.x + this.errX; r.y = this.local.y + this.errY; r.vx = this.local.vx; r.vy = this.local.vy;
        r.facing = this.local.facing; r.onGround = this.local.onGround;
        const serverOnly: PlayerAnim[] = ['lever', 'hurt', 'carry', 'down', 'cheer', 'hack', 'crouch'];
        if (!serverOnly.includes(meLatest.anim)) {
          r.anim = this.local.climbing ? 'climb' : !this.local.onGround ? (this.local.vy < 0 ? 'jump' : 'fall')
            : Math.abs(this.local.vx) > 200 ? 'run' : Math.abs(this.local.vx) > 15 ? 'walk' : 'idle';
        }
      }
      // occupé (conduit, piratage) : position interpolée du serveur, plus fluide que le dernier snapshot brut
      if (meLatest.busy) { r.x = st.players[meIdx].x; r.y = st.players[meIdx].y; }
      st.players[meIdx] = r;
    }
    return st;
  }

  me(st: RState | null) { return st?.players.find((p) => p.isMe) ?? null; }
}
