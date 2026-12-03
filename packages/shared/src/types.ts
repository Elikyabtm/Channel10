import type { AvatarId } from './constants';

export interface Rect { x: number; y: number; w: number; h: number }
export interface Vec { x: number; y: number }

/* ------------------------------------------------------------------ */
/* Entrées                                                             */
/* ------------------------------------------------------------------ */
export const BTN = {
  left: 1,
  right: 2,
  up: 4,
  down: 8,
  jump: 16,
  interact: 32, // E
  help: 64, // F (entraide / réanimation)
} as const;
export const BTN_MASK = 127;

/* ------------------------------------------------------------------ */
/* Définition de niveau (data-driven)                                  */
/* ------------------------------------------------------------------ */
export type TerrainSkin =
  | 'ground' | 'rock' | 'wood' | 'ice' | 'wall' | 'stone' | 'bridge' | 'log' | 'invisible';

export interface SolidDef extends Rect { skin: TerrainSkin }
export interface PlatformDef extends Rect { skin: TerrainSkin } // traversable par le bas

/** Condition logique sur l'état des interrupteurs (plaques, leviers, braseros…). */
export type Condition =
  | { on: string }
  | { all: Condition[] }
  | { any: Condition[] }
  | { not: Condition }
  | { always: true };

export interface DecorDef { key: string; x: number; y: number; w?: number; flip?: boolean; depth?: 'back' | 'front'; alpha?: number }

export type EntityDef =
  | { kind: 'crate'; id: string; x: number; y: number }
  | { kind: 'plate'; id: string; x: number; y: number; w?: number }
  | { kind: 'lever'; id: string; x: number; y: number }
  | { kind: 'gate'; id: string; x: number; y: number; w: number; h: number; open: Condition; skin?: 'portcullis' | 'door' }
  | { kind: 'drawbridge'; id: string; x: number; y: number; w: number; open: Condition }
  | { kind: 'ladder'; id: string; x: number; y: number; h: number; active?: Condition; skin?: 'wood' | 'rope' }
  | { kind: 'fragileIce'; id: string; x: number; y: number; w: number }
  | { kind: 'spikes'; id: string; x: number; y: number; w: number; period?: number; activeTicks?: number; offset?: number }
  | { kind: 'torch'; id: string; x: number; y: number }
  | { kind: 'brazier'; id: string; x: number; y: number; lit?: boolean }
  | { kind: 'checkpoint'; id: string; x: number; y: number }
  | { kind: 'enemy'; id: string; type: EnemyType; x: number; y: number; minX: number; maxX: number }
  | { kind: 'hint'; id: string; x: number; y: number; w: number; h: number; text: string; /** texte affiché en solo */ solo?: string };

export type EnemyType = 'skeleton' | 'ice-wolf' | 'ice-warrior' | 'ice-king';

export interface ZoneDef {
  id: string;
  episode: number;
  index: number; // 0..n-1
  name: string;
  subtitle: string;
  width: number;
  height: number;
  background: string; // clé image
  cold: boolean;
  dark?: boolean;
  /** Position de départ des 4 joueurs (pieds). */
  spawns: Vec[];
  solids: SolidDef[];
  platforms: PlatformDef[];
  /** Zones mortelles (eau glacée, vide). */
  killZones: Rect[];
  entities: EntityDef[];
  decor: DecorDef[];
  exit: Rect & { kind: 'door' | 'portal' };
  /** Poursuite (zone finale). */
  chase?: { triggerX: number; startX: number; speed: number; maxX: number };
  /** Mode de réapparition après mort. */
  respawnMode?: 'checkpoint' | 'teammate';
  objective: string;
}

export interface EpisodeDef {
  number: number;
  title: string;
  zones: ZoneDef[];
}

/* ------------------------------------------------------------------ */
/* État d'exécution                                                    */
/* ------------------------------------------------------------------ */
export type PlayerStatus = 'alive' | 'down' | 'dead' | 'away';

export interface MoveState {
  x: number; y: number; // coin haut-gauche de la hitbox
  vx: number; vy: number;
  facing: 1 | -1;
  onGround: boolean;
  coyote: number;
  jumpBuffer: number;
  climbing: boolean;
  /** Propulsé (courte échelle, rebond) : pas de coupure de saut tant que vy < 0. */
  noCut: boolean;
  /** Bouton saut tenu au tick précédent (front montant). */
  prevBits: number;
}

export interface PlayerState extends MoveState {
  id: string;
  slot: number;
  avatar: AvatarId;
  name: string;
  status: PlayerStatus;
  hp: number;
  invul: number;
  warmth: number;
  freezeTimer: number;
  statusTimer: number; // down / dead
  reviveProgress: number;
  carrying: string | null;
  groundRef: string | null;
  lastSeq: number;
  /** Animation courante (calculée par la simulation). */
  anim: PlayerAnim;
  actionTimer: number; // animation levier / encouragement
  deaths: number;
}

export type PlayerAnim = 'idle' | 'walk' | 'run' | 'jump' | 'fall' | 'climb' | 'carry' | 'lever' | 'down' | 'cheer' | 'hurt';

export interface CrateState { id: string; x: number; y: number; vx: number; vy: number; carriedBy: string | null; homeX: number; homeY: number }
export interface EnemyState {
  id: string; type: EnemyType; x: number; y: number; w: number; h: number; vx: number; vy: number;
  dir: 1 | -1; minX: number; maxX: number; alive: boolean; anim: 'walk' | 'attack' | 'die' | 'idle'; timer: number; stompable: boolean; speed: number;
}
export interface IceState { id: string; x: number; y: number; w: number; stress: number; broken: number /* ticks restants avant reformation, 0 = intact */ }
export interface TorchState { id: string; x: number; y: number; holder: string | null }

export interface GameEvent {
  t: 'jump' | 'land' | 'hurt' | 'down' | 'dead' | 'revive' | 'respawn' | 'lever' | 'plate' | 'gate' | 'checkpoint'
    | 'stomp' | 'crack' | 'break' | 'pickup' | 'drop' | 'lit' | 'boost' | 'zone' | 'wipe' | 'victory' | 'chase' | 'freeze';
  p?: string; // joueur
  e?: string; // entité
  x?: number; y?: number;
}

/* ------------------------------------------------------------------ */
/* Snapshot réseau (compact)                                           */
/* ------------------------------------------------------------------ */
/** [id, x, y, vx, vy, flags, anim, hp, warmth, lastSeq, statusTimer, reviveProgress, carrying, coyote, jumpBuffer, prevBits] */
export type PlayerTuple = [string, number, number, number, number, number, string, number, number, number, number, number, string, number, number, number];

export interface Snapshot {
  tick: number;
  zone: number;
  ps: PlayerTuple[];
  /** caisses [id, x, y, carriedBy] */
  cr: [string, number, number, string][];
  /** ennemis [id, x, y, dir, anim, alive] */
  en: [string, number, number, number, string, number][];
  /** glace [id, stress(0..100), broken(0/1)] */
  ic: [string, number, number][];
  /** torches [id, x, y, holder] */
  to: [string, number, number, string][];
  /** interrupteurs actifs (plaques, leviers, braseros, checkpoint actif) */
  sw: string[];
  /** ouverture des portes/ponts 0..100 */
  gt: [string, number][];
  chase: number | null; // position du front (null = inactif)
  cp: string; // checkpoint actif
  ev: GameEvent[];
  phase: GamePhase;
  phaseTimer: number;
  stats?: { ticks: number; deaths: number; wipes: number; stars: number };
}

export type GamePhase = 'playing' | 'transition' | 'wipe' | 'victory';
