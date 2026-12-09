'use client';
/** Profil invité local : aucun compte requis. La progression officielle est tenue par le serveur. */
export interface Settings {
  volume: number; sfx: boolean; music: boolean;
  /** Intensité des tremblements de caméra, 0 (aucun) à 1. */
  shakeStrength: number;
  /** Remplace les éclairs plein écran par une teinte légère (photosensibilité). */
  reduceFlash: boolean;
  showHints: boolean;
  /** Passe le jeu en plein écran au premier clic ou à la première touche de la partie. */
  fullscreen: boolean;
}
const DEFAULTS: Settings = { volume: 0.6, sfx: true, music: true, shakeStrength: 1, reduceFlash: false, showHints: true, fullscreen: true };

function safeGet(k: string): string | null { try { return localStorage.getItem(k); } catch { return null; } }
function safeSet(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* stockage indisponible */ } }

export function getProfileId(): string {
  let id = safeGet('c10.profileId');
  if (!id) {
    id = (globalThis.crypto?.randomUUID?.() ?? `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);
    safeSet('c10.profileId', id);
  }
  return id;
}
export function getName(): string { return safeGet('c10.name') || ''; }
export function setName(n: string) { safeSet('c10.name', n); }
export function getSettings(): Settings {
  try {
    const raw = JSON.parse(safeGet('c10.settings') || '{}');
    // ancien réglage tout-ou-rien « tremblements de caméra »
    if (raw.shakeStrength === undefined && raw.screenShake === false) raw.shakeStrength = 0;
    delete raw.screenShake;
    return { ...DEFAULTS, ...raw };
  } catch { return DEFAULTS; }
}
export function saveSettings(s: Settings) { safeSet('c10.settings', JSON.stringify(s)); }

/** URL du serveur temps réel ; `?server=ws://hote:port` permet de la surcharger (tests, proxy). */
function serverUrl() {
  const fromQuery = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('server') : null;
  if (fromQuery && /^wss?:\/\/[\w.\-:]+$/.test(fromQuery)) return fromQuery;
  return process.env.NEXT_PUBLIC_SERVER_URL || 'ws://localhost:2567';
}
export const SERVER_URL = serverUrl();
export const HTTP_URL = SERVER_URL.replace(/^ws/, 'http');

export interface ServerProgress { fragments: number[]; episodes: Record<string, { stars: number; bestTime: number }>; /** serveur en mode « tous les épisodes ouverts » */ unlockAll?: boolean }

/** L'épisode n est-il jouable ? (N ouvert quand N-1 est terminé ; le serveur vérifie de son côté.) */
export function isUnlocked(prog: ServerProgress | null, n: number) {
  return n <= 1 || !!prog?.unlockAll || !!prog?.fragments.includes(n - 1);
}
export async function fetchProgress(): Promise<ServerProgress | null> {
  try {
    // connecté : progression du compte ; sinon celle du profil invité de cet appareil
    const { getAccessToken } = await import('./auth');
    const token = await getAccessToken();
    const r = token
      ? await fetch(`${HTTP_URL}/progress/me`, { cache: 'no-store', headers: { Authorization: `Bearer ${token}` } })
      : await fetch(`${HTTP_URL}/progress/${getProfileId()}`, { cache: 'no-store' });
    if (!r.ok) return null;
    const p = (await r.json()) as ServerProgress;
    const h = await fetch(`${HTTP_URL}/health`, { cache: 'no-store' }).then((x) => x.json()).catch(() => null);
    return { ...p, unlockAll: !!h?.unlockAll };
  } catch { return null; }
}
