import { AVATAR_IDS, MAX_INPUT_QUEUE, type AvatarId } from './constants';
import { BTN_MASK } from './types';

/** Noms des messages Colyseus. */
export const MSG = {
  // client -> serveur
  avatar: 'avatar',
  ready: 'ready',
  start: 'start',
  input: 'i',
  ping: 'ping',
  episode: 'episode',
  /** solo uniquement : met la simulation serveur en pause */
  pause: 'pause',
  /** revenir au dernier checkpoint (joueur bloqué) ; validé par la simulation */
  checkpoint: 'cp',
  // serveur -> client
  lobby: 'lobby',
  snapshot: 's',
  started: 'started',
  pong: 'pong',
  error: 'err',
  result: 'result',
} as const;

export interface LobbyPlayer {
  id: string;
  name: string;
  avatar: AvatarId | null;
  ready: boolean;
  connected: boolean;
  slot: number;
}
export interface LobbyState {
  code: string;
  hostId: string;
  players: LobbyPlayer[];
  phase: 'lobby' | 'playing' | 'results';
  episode: number;
  minPlayers: number;
  maxPlayers: number;
  /** Partie solo : un seul joueur, variantes de niveau solo, pas de « prêt » requis. */
  solo: boolean;
}

export interface JoinOptions {
  name?: string;
  profileId?: string;
  /** à la création uniquement */
  solo?: boolean;
  /** jeton d'accès Supabase d'un joueur connecté (vérifié par le serveur) */
  accessToken?: string;
}

export interface ResultMessage {
  episode: number;
  stars: number;
  time: number;
  deaths: number;
  wipes: number;
  fragment: number;
}

/* --------------------------- validation ----------------------------- */
export function sanitizeName(n: unknown): string {
  if (typeof n !== 'string') return 'Joueur';
  const s = n.replace(/[^\p{L}\p{N} _\-'.]/gu, '').trim().slice(0, 16);
  return s || 'Joueur';
}
export function isAvatar(a: unknown): a is AvatarId {
  return typeof a === 'string' && (AVATAR_IDS as string[]).includes(a);
}
export function isProfileId(p: unknown): p is string {
  return typeof p === 'string' && /^[a-zA-Z0-9-]{8,64}$/.test(p);
}

/**
 * Message d'entrée : [seqDuPremier, bits1, bits2, ...]. Renvoie null si invalide.
 * Le serveur ignore tout ce qui n'est pas un tableau d'entiers de boutons.
 */
export function parseInputMessage(m: unknown): { seq: number; bits: number[] } | null {
  if (!Array.isArray(m) || m.length < 2 || m.length > MAX_INPUT_QUEUE + 1) return null;
  const [seq, ...bits] = m;
  if (!Number.isInteger(seq) || seq < 1 || seq > 2 ** 31) return null;
  for (const b of bits) if (!Number.isInteger(b) || b < 0 || b > BTN_MASK) return null;
  return { seq, bits: bits as number[] };
}

/** Code de salon : 5 caractères sans ambiguïté. */
export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function isRoomCode(c: unknown): c is string {
  return typeof c === 'string' && new RegExp(`^[${CODE_ALPHABET}]{5}$`).test(c);
}
