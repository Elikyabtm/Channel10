'use client';
import { Client, type Room } from 'colyseus.js';
import { MSG, type JoinOptions, type LobbyState, type ResultMessage, type Snapshot } from '@channel10/shared';
import { SERVER_URL, getName, getProfileId } from './profile';
import { getAccessToken } from './auth';

type Listener<T> = (v: T) => void;

/** Session réseau : un salon Colyseus + reconnexion automatique. */
export class NetSession {
  client = new Client(SERVER_URL);
  room: Room | null = null;
  lobby: LobbyState | null = null;
  slot = 0;
  latency = 0;
  status: 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'closed' = 'idle';
  private listeners = new Map<string, Set<Listener<any>>>();
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private leaving = false;

  on<T = unknown>(ev: 'lobby' | 'snapshot' | 'started' | 'error' | 'result' | 'status', f: Listener<T>) {
    if (!this.listeners.has(ev)) this.listeners.set(ev, new Set());
    this.listeners.get(ev)!.add(f);
    return () => this.listeners.get(ev)!.delete(f);
  }
  private emit(ev: string, v: unknown) { this.listeners.get(ev)?.forEach((f) => f(v)); }
  private setStatus(s: NetSession['status']) { this.status = s; this.emit('status', s); }

  get sessionId() { return this.room?.sessionId ?? ''; }
  get isHost() { return !!this.lobby && this.lobby.hostId === this.sessionId; }

  async create(solo = false) {
    this.setStatus('connecting');
    return this.attach(await this.client.create('channel10', await this.joinOptions({ solo })));
  }
  async join(code: string) {
    this.setStatus('connecting');
    return this.attach(await this.client.joinById(code.trim().toUpperCase(), await this.joinOptions({})));
  }
  /** Pseudo, profil invité et, si le joueur est connecté, son jeton de compte (vérifié par le serveur). */
  private async joinOptions(extra: JoinOptions): Promise<JoinOptions> {
    const accessToken = await getAccessToken();
    return { name: getName(), profileId: getProfileId(), ...extra, ...(accessToken ? { accessToken } : {}) };
  }
  /** Tente de reprendre un salon après rechargement de la page. */
  async resume(): Promise<boolean> {
    const token = sessionStorage.getItem('c10.reconnect');
    if (!token) return false;
    try { this.setStatus('reconnecting'); this.attach(await this.client.reconnect(token)); return true; }
    catch { sessionStorage.removeItem('c10.reconnect'); this.setStatus('idle'); return false; }
  }

  private attach(room: Room) {
    this.room = room;
    this.leaving = false;
    sessionStorage.setItem('c10.reconnect', room.reconnectionToken);
    room.onMessage(MSG.lobby, (l: LobbyState) => {
      this.lobby = l;
      const me = l.players.find((p) => p.id === room.sessionId);
      if (me) this.slot = me.slot;
      this.emit('lobby', l);
    });
    room.onMessage(MSG.snapshot, (s: Snapshot) => this.emit('snapshot', s));
    room.onMessage(MSG.started, (s: { episode: number; slot: number }) => { this.slot = s.slot; this.emit('started', s); });
    room.onMessage(MSG.error, (e: string) => this.emit('error', e));
    room.onMessage(MSG.result, (r: ResultMessage) => this.emit('result', r));
    room.onMessage(MSG.pong, (t: number) => { this.latency = Math.round(performance.now() - t); });
    room.onLeave((code) => {
      this.stopPing();
      if (this.leaving || code === 1000 || code === 4000) { this.closed(); return; }
      // coupure inattendue : reconnexion automatique pendant le délai de grâce
      this.reconnectLoop(room.reconnectionToken);
    });
    this.startPing();
    this.setStatus('connected');
    return room;
  }

  private async reconnectLoop(token: string) {
    this.setStatus('reconnecting');
    for (let i = 0; i < 12 && !this.leaving; i++) {
      await new Promise((r) => setTimeout(r, 1000 + i * 500));
      try { this.attach(await this.client.reconnect(token)); return; } catch { /* nouvel essai */ }
    }
    this.closed();
    this.emit('error', 'Connexion perdue avec le serveur.');
  }
  private closed() { sessionStorage.removeItem('c10.reconnect'); this.room = null; this.lobby = null; this.setStatus('closed'); }

  private startPing() {
    this.stopPing();
    this.pingTimer = setInterval(() => this.room?.send(MSG.ping, performance.now()), 2000);
  }
  private stopPing() { if (this.pingTimer) clearInterval(this.pingTimer); this.pingTimer = null; }

  send(type: string, data?: unknown) { this.room?.send(type, data); }
  async leave() {
    this.leaving = true;
    this.stopPing();
    sessionStorage.removeItem('c10.reconnect');
    try { await this.room?.leave(true); } catch { /* déjà fermé */ }
    this.room = null; this.lobby = null;
    this.setStatus('idle');
  }
}
