/** Constantes partagées client / serveur. Toute la simulation tourne à pas fixe. */

export const TICK_RATE = 60;
export const DT = 1 / TICK_RATE;
/** Fréquence d'envoi des snapshots serveur (tous les N ticks). */
export const SNAPSHOT_EVERY = 3; // 20 Hz
/** Nombre de pas d'entrée regroupés par message client. */
export const INPUT_BATCH = 2;
/** File d'entrées max conservée par joueur côté serveur. */
export const MAX_INPUT_QUEUE = 8;
/** Retard de rendu pour l'interpolation des entités distantes (ms). */
export const INTERP_DELAY_MS = 110;

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;
export const RECONNECT_GRACE_S = 30;

export const PHYS = {
  gravity: 2100,
  maxFall: 1150,
  runSpeed: 300,
  groundAccel: 3000,
  groundDecel: 3400,
  airAccel: 1900,
  jumpVel: 790,
  /** Multiplicateur de gravité en montée quand le saut est relâché (saut variable). */
  jumpCutGravity: 2.4,
  coyoteTicks: 7,
  jumpBufferTicks: 7,
  climbSpeed: 200,
  boostVel: 1080,
  carrySpeedFactor: 0.78,
  carryJumpFactor: 0.9,
  pushSpeed: 140,
  stompBounce: 560,
  knockbackX: 360,
  knockbackY: 380,
} as const;

export const PLAYER_W = 34;
export const PLAYER_H = 80;
export const PLAYER_MAX_HP = 3;
export const INVUL_TICKS = 75;
export const DOWN_TICKS = 12 * TICK_RATE;
export const DEAD_TICKS = 3 * TICK_RATE;
export const REVIVE_TICKS = Math.round(1.3 * TICK_RATE);
export const REVIVE_RANGE = 70;
export const INTERACT_RANGE = 70;
export const WIPE_RESET_TICKS = Math.round(2 * TICK_RATE);

export const WARMTH = {
  max: 100,
  /** Perte par seconde loin de toute chaleur. */
  drain: 3.2,
  /** Gain par seconde près d'une source. */
  gain: 30,
  torchRadius: 260,
  fireRadius: 230,
  /** Dégât quand la chaleur est à 0, toutes les N ticks. */
  freezeDamageEvery: 3 * TICK_RATE,
} as const;

export const CRATE_SIZE = 64;

export type AvatarId = 'aya' | 'nail' | 'lea' | 'tom';
export const AVATARS: { id: AvatarId; name: string; color: string }[] = [
  { id: 'aya', name: 'Aya', color: '#5b7cff' },
  { id: 'nail', name: 'Naïl', color: '#ff5b6b' },
  { id: 'lea', name: 'Anna', color: '#4fd16b' },
  { id: 'tom', name: 'Tom', color: '#ffc845' },
];
export const AVATAR_IDS = AVATARS.map((a) => a.id);

export interface EpisodeInfo {
  number: number;
  title: string;
  theme: string;
  /** true si le contenu jouable existe. Les autres épisodes sont « à venir ». */
  available: boolean;
}

export const EPISODES: EpisodeInfo[] = [
  { number: 1, title: 'Winter is Coming', theme: 'Froid, torches, ponts, glace, poursuite', available: true },
  { number: 2, title: 'Bella Ciao', theme: 'Discrétion, alerte, lasers, piratage, butin, poursuite', available: true },
  { number: 3, title: 'The Escape', theme: 'Gardiens, cachettes, diversion', available: false },
  { number: 4, title: 'The Other Side', theme: 'Dimensions parallèles', available: false },
  { number: 5, title: 'Player 456', theme: 'Mémoire, timing, plateformes', available: false },
  { number: 6, title: "Don't Look Back", theme: 'Bruit, barricades, sauvetage', available: false },
  { number: 7, title: 'The Last Card', theme: 'Indices, logique, chrono', available: false },
  { number: 8, title: 'Nevermore', theme: 'Enquête, passages secrets', available: false },
  { number: 9, title: 'Blood Moon', theme: 'Humains et vampires, protections magiques, soleil, rituel', available: false },
  { number: 10, title: 'The Last Hope', theme: 'Radiations, ressources, survie, fuite vers l\'espace', available: false },
];

/** Interrupteur virtuel présent en partie solo : les niveaux s'en servent pour leurs variantes solo. */
export const SOLO_SWITCH = '$solo';
/** Interrupteurs virtuels « au moins N joueurs actifs » ($p2, $p3, $p4) : énigmes adaptées au nombre de joueurs. */
export const playersSwitch = (n: 2 | 3 | 4) => `$p${n}`;

/** Épisode N jouable seulement si l'épisode N-1 est terminé (fragment obtenu). L'épisode 1 est toujours ouvert. */
export function episodeUnlocked(n: number, fragments: number[]): boolean {
  return n <= 1 || fragments.includes(n - 1);
}
