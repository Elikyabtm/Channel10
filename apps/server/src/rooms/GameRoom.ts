import { Room, type Client } from '@colyseus/core';
import {
  AVATARS, BTN, CODE_ALPHABET, DT, EPISODES, INPUT_BATCH, MAX_INPUT_QUEUE, MAX_PLAYERS, MSG, RECONNECT_GRACE_S, SNAPSHOT_EVERY,
  World, episodeUnlocked, getEpisode, isAvatar, isProfileId, parseInputMessage, sanitizeName,
  type AvatarId, type JoinOptions, type LobbyPlayer, type LobbyState, type ResultMessage,
} from '@channel10/shared';
import { progress } from '../progress';
import { accountKey, verifyAccessToken, type Account } from '../auth';

export const activeCodes = new Set<string>();
/** Tous les épisodes ouverts sans avoir terminé le précédent (tests, démonstration). */
export const UNLOCK_ALL = process.env.UNLOCK_ALL_EPISODES === '1';
export const MIN_PLAYERS_ENV = Math.max(1, Math.min(MAX_PLAYERS, Number(process.env.MIN_PLAYERS ?? 2)));

function makeCode() {
  for (let i = 0; i < 1000; i++) {
    let c = '';
    for (let j = 0; j < 5; j++) c += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    if (!activeCodes.has(c)) return c;
  }
  throw new Error('plus de code disponible');
}

interface Member extends LobbyPlayer {
  profileId: string | null;
  /** compte vérifié (Supabase) : la progression lui est attribuée plutôt qu'au profil invité */
  account: Account | null;
  queue: { seq: number; bits: number }[];
  lastQueuedSeq: number;
  lastBits: number;
  missing: number;
  msgWindowStart: number;
  msgCount: number;
  violations: number;
}

/** Nombre maximal de messages par seconde et par client avant rejet. */
const MSG_PER_SECOND = 90;
/** Ticks pendant lesquels on maintient les boutons tenus si une entrée manque (gigue réseau). */
const HOLD_MISSING_TICKS = 4;

/**
 * Salon privé CHANNEL 10. Le roomId est le code à 5 caractères.
 * Le serveur est l'unique autorité : il simule le monde à pas fixe et diffuse des snapshots.
 */
export class GameRoom extends Room {
  maxClients = MAX_PLAYERS;
  autoDispose = true;
  members = new Map<string, Member>();
  hostId = '';
  phase: LobbyState['phase'] = 'lobby';
  episodeNumber = 1;
  world: World | null = null;
  tickCount = 0;
  victoryRecorded = false;
  code = '';
  /** Salon solo : un seul joueur, monde en mode solo. Fixé à la création, jamais modifiable ensuite. */
  solo = false;
  /** Pause demandée par le joueur solo : la simulation est figée. */
  soloPaused = false;

  get minPlayers() { return this.solo ? 1 : MIN_PLAYERS_ENV; }
  get maxPlayers() { return this.solo ? 1 : MAX_PLAYERS; }

  onCreate(options: JoinOptions = {}) {
    this.solo = options?.solo === true;
    this.maxClients = this.maxPlayers;
    this.code = makeCode();
    this.roomId = this.code;
    activeCodes.add(this.code);
    this.setPrivate(true);
    this.setMetadata({ code: this.code });

    this.onMessage(MSG.avatar, (c, a) => this.guard(c) && this.onAvatar(c, a));
    this.onMessage(MSG.ready, (c, r) => this.guard(c) && this.onReady(c, r));
    this.onMessage(MSG.start, (c) => this.guard(c) && this.onStart(c));
    this.onMessage(MSG.episode, (c, n) => this.guard(c) && this.onEpisode(c, n));
    this.onMessage(MSG.input, (c, m) => this.guard(c) && this.onInput(c, m));
    this.onMessage(MSG.pause, (c, v) => { if (this.guard(c) && this.solo) this.soloPaused = v === true; });
    this.onMessage(MSG.checkpoint, (c) => { if (this.guard(c) && this.phase === 'playing') this.world?.returnToCheckpoint(c.sessionId); });
    this.onMessage(MSG.ping, (c, t) => { if (this.guard(c) && typeof t === 'number') c.send(MSG.pong, t); });
    this.onMessage('lobbyReturn', (c) => this.guard(c) && this.onLobbyReturn(c));
    // tout autre message (ex. « je suis arrivé au portail ») est ignoré : la progression est calculée ici
    this.onMessage('*', (c, type) => { this.guard(c); console.warn(`[${this.code}] message ignoré « ${String(type)} » de ${c.sessionId}`); });

    this.setSimulationInterval(() => this.update(), DT * 1000);
  }

  onDispose() { activeCodes.delete(this.code); }

  /* -------------------------- connexion ----------------------------- */
  /** Un jeton fourni doit être valide ; sans jeton, le joueur rejoint en invité. */
  async onAuth(_client: Client, options: JoinOptions = {}) {
    if (options.accessToken === undefined) return { account: null };
    const account = await verifyAccessToken(options.accessToken);
    if (!account) throw new Error('Session expirée : reconnectez-vous à votre compte.');
    return { account };
  }

  onJoin(client: Client, options: JoinOptions = {}, auth?: { account: Account | null }) {
    if (this.phase !== 'lobby') throw new Error('Partie déjà lancée');
    if (this.members.size >= this.maxPlayers) throw new Error(this.solo ? 'Partie solo' : 'Salon complet');
    const used = new Set([...this.members.values()].map((m) => m.slot));
    let slot = 0; while (used.has(slot)) slot++;
    const m: Member = {
      id: client.sessionId, name: sanitizeName(options.name), avatar: null, ready: false, connected: true, slot,
      profileId: isProfileId(options.profileId) ? options.profileId : null,
      account: auth?.account ?? null,
      queue: [], lastQueuedSeq: 0, lastBits: 0, missing: 0, msgWindowStart: Date.now(), msgCount: 0, violations: 0,
    };
    // avatar libre attribué par défaut
    const taken = new Set([...this.members.values()].map((x) => x.avatar));
    m.avatar = AVATARS.map((a) => a.id).find((a) => !taken.has(a)) ?? null;
    this.members.set(client.sessionId, m);
    if (!this.hostId) this.hostId = client.sessionId;
    if (this.members.size >= this.maxPlayers) this.lock();
    this.broadcastLobby();
  }

  async onLeave(client: Client, consented: boolean) {
    const m = this.members.get(client.sessionId);
    if (!m) return;
    m.connected = false;
    m.queue = [];
    this.world?.setAway(m.id, true);
    if (this.hostId === m.id) this.transferHost();
    this.broadcastLobby();
    if (!consented) {
      try {
        await this.allowReconnection(client, RECONNECT_GRACE_S);
        m.connected = true;
        this.soloPaused = false;
        m.missing = 0; m.lastBits = 0;
        if (this.world) this.world.setAway(m.id, false);
        if (!this.hostId || !this.members.get(this.hostId)?.connected) this.hostId = m.id;
        this.broadcastLobby();
        if (this.phase !== 'lobby') client.send(MSG.started, { episode: this.episodeNumber, slot: m.slot });
        return;
      } catch { /* délai de grâce écoulé */ }
    }
    this.removeMember(m.id);
  }

  private removeMember(id: string) {
    this.members.delete(id);
    this.world?.removePlayer(id);
    if (this.hostId === id) this.transferHost();
    if (this.members.size < this.maxPlayers && this.phase === 'lobby') this.unlock();
    // trop peu de joueurs pour continuer : retour propre au salon
    if (this.phase === 'playing' && this.members.size < this.minPlayers) this.backToLobby('Pas assez de joueurs pour continuer.');
    this.broadcastLobby();
  }

  private transferHost() {
    const next = [...this.members.values()].filter((m) => m.connected).sort((a, b) => a.slot - b.slot)[0];
    this.hostId = next?.id ?? '';
  }

  /** Limitation du débit des messages. Renvoie false si le message doit être ignoré. */
  private guard(c: Client): boolean {
    const m = this.members.get(c.sessionId);
    if (!m) return false;
    const now = Date.now();
    if (now - m.msgWindowStart > 1000) { m.msgWindowStart = now; m.msgCount = 0; }
    m.msgCount++;
    if (m.msgCount > MSG_PER_SECOND) {
      m.violations++;
      if (m.violations > 200) c.leave(4002, 'Trop de messages');
      return false;
    }
    return true;
  }

  /* ----------------------------- lobby ------------------------------ */
  private onAvatar(c: Client, a: unknown) {
    const m = this.members.get(c.sessionId)!;
    if (this.phase !== 'lobby' || m.ready || !isAvatar(a)) return;
    if ([...this.members.values()].some((o) => o !== m && o.avatar === a)) { c.send(MSG.error, 'Avatar déjà choisi'); return; }
    m.avatar = a as AvatarId;
    this.broadcastLobby();
  }
  private onReady(c: Client, r: unknown) {
    const m = this.members.get(c.sessionId)!;
    if (this.phase !== 'lobby' || typeof r !== 'boolean') return;
    if (r && !m.avatar) return;
    m.ready = r;
    this.broadcastLobby();
  }
  private onEpisode(c: Client, n: unknown) {
    if (c.sessionId !== this.hostId || this.phase !== 'lobby' || !Number.isInteger(n)) return;
    const info = EPISODES.find((e) => e.number === n);
    if (!info?.available || !getEpisode(n as number)) { c.send(MSG.error, 'Épisode à venir'); return; }
    // progression : l'épisode N s'ouvre quand l'hôte a terminé l'épisode N-1
    const host = this.members.get(c.sessionId)!;
    const key = host.account ? accountKey(host.account) : host.profileId;
    const fragments = key ? progress.get(key).fragments : [];
    if (!UNLOCK_ALL && !episodeUnlocked(n as number, fragments)) {
      c.send(MSG.error, `Terminez d'abord l'épisode ${(n as number) - 1} pour débloquer celui-ci.`); return;
    }
    this.episodeNumber = n as number;
    this.broadcastLobby();
  }
  canStart(): string | null {
    const ms = [...this.members.values()];
    if (this.phase !== 'lobby') return 'Partie déjà en cours';
    if (ms.length < this.minPlayers) return `Il faut au moins ${this.minPlayers} joueurs`;
    if (ms.some((m) => !m.connected)) return 'Un joueur est en cours de reconnexion';
    if (ms.some((m) => !m.avatar)) return 'Choisissez un avatar';
    if (!this.solo && ms.some((m) => !m.ready)) return 'Tous les joueurs doivent être prêts';
    if (new Set(ms.map((m) => m.avatar)).size !== ms.length) return 'Avatars en double';
    return null;
  }
  private onStart(c: Client) {
    if (c.sessionId !== this.hostId) return;
    const err = this.canStart();
    if (err) { c.send(MSG.error, err); return; }
    const ep = getEpisode(this.episodeNumber);
    if (!ep) return;
    this.world = new World(ep, 0, { solo: this.solo });
    for (const m of this.members.values()) this.world.addPlayer(m.id, m.slot, m.avatar!, m.name);
    for (const m of this.members.values()) { m.queue = []; m.lastQueuedSeq = 0; m.lastBits = 0; }
    this.phase = 'playing';
    this.victoryRecorded = false;
    this.soloPaused = false;
    this.lock();
    this.broadcastLobby();
    for (const cl of this.clients) cl.send(MSG.started, { episode: this.episodeNumber, slot: this.members.get(cl.sessionId)?.slot ?? 0 });
  }
  private onLobbyReturn(c: Client) {
    if (c.sessionId !== this.hostId || this.phase !== 'results') return;
    this.backToLobby();
  }
  private backToLobby(reason?: string) {
    this.world = null;
    this.phase = 'lobby';
    for (const m of this.members.values()) { m.ready = false; m.queue = []; }
    if (this.members.size < this.maxPlayers) this.unlock();
    if (reason) this.broadcast(MSG.error, reason);
    this.broadcastLobby();
  }

  lobbyState(): LobbyState {
    return {
      code: this.code, hostId: this.hostId, phase: this.phase, episode: this.episodeNumber,
      minPlayers: this.minPlayers, maxPlayers: this.maxPlayers, solo: this.solo,
      players: [...this.members.values()].sort((a, b) => a.slot - b.slot).map(({ id, name, avatar, ready, connected, slot }) => ({ id, name, avatar, ready, connected, slot })),
    };
  }
  private broadcastLobby() { this.broadcast(MSG.lobby, this.lobbyState()); }

  /* ----------------------------- jeu -------------------------------- */
  private onInput(c: Client, msg: unknown) {
    if (this.phase !== 'playing') return;
    const m = this.members.get(c.sessionId)!;
    const parsed = parseInputMessage(msg);
    if (!parsed) { m.violations++; return; }
    if (parsed.bits.length > INPUT_BATCH * 4) return;
    parsed.bits.forEach((bits, i) => {
      const seq = parsed.seq + i;
      if (seq <= m.lastQueuedSeq) return; // doublon / rejeu
      m.lastQueuedSeq = seq;
      m.queue.push({ seq, bits });
    });
    // file bornée : un client qui envoie trop vite ne peut pas accélérer son personnage
    const p = this.world?.players.get(m.id);
    while (m.queue.length > MAX_INPUT_QUEUE) {
      const dropped = m.queue.shift()!;
      if (p) p.lastSeq = dropped.seq;
      // un appui bref (saut, E, F) contenu dans l'entrée jetée est reporté sur la suivante : il n'est jamais perdu
      m.queue[0]!.bits |= dropped.bits & (BTN.jump | BTN.interact | BTN.help);
    }
  }

  update() {
    if (this.phase === 'lobby' || !this.world) return;
    // solo : pause réelle, et monde figé pendant une déconnexion (personne d'autre ne joue)
    if (this.solo && (this.soloPaused || [...this.members.values()].some((m) => !m.connected))) return;
    const inputs: Record<string, number> = {};
    for (const m of this.members.values()) {
      const p = this.world.players.get(m.id);
      if (!p) continue;
      const next = m.queue.shift();
      if (next) {
        inputs[m.id] = next.bits; m.lastBits = next.bits; m.missing = 0; p.lastSeq = next.seq;
      } else if (m.connected && m.missing < HOLD_MISSING_TICKS) {
        // entrée manquante : on garde les directions tenues, sans répéter les fronts (saut, E, F)
        m.missing++;
        inputs[m.id] = m.lastBits & 0b1111 | (m.lastBits & 16);
      } else inputs[m.id] = 0;
    }
    this.world.step(inputs);
    this.tickCount++;

    if (this.world.completed && !this.victoryRecorded) this.onVictory();
    if (this.tickCount % SNAPSHOT_EVERY === 0) this.broadcast(MSG.snapshot, this.world.snapshot());
  }

  private async onVictory() {
    this.victoryRecorded = true;
    const w = this.world!;
    const result: ResultMessage = {
      episode: this.episodeNumber, stars: w.stats.stars, time: Math.round(w.stats.ticks * DT), deaths: w.stats.deaths, wipes: w.stats.wipes, fragment: this.episodeNumber,
    };
    const profiles = [...this.members.values()].map((m) => (m.account ? accountKey(m.account) : m.profileId)).filter((x): x is string => !!x);
    await progress.recordVictory(profiles, this.episodeNumber, result.stars, result.time);
    this.broadcast(MSG.result, result);
    this.clock.setTimeout(() => { if (this.phase === 'playing') { this.phase = 'results'; this.broadcastLobby(); } }, 2500);
  }
}
