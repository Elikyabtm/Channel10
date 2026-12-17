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
  | 'ground' | 'rock' | 'wood' | 'ice' | 'wall' | 'stone' | 'bridge' | 'log' | 'invisible'
  // épisode 2 (Bella Ciao)
  | 'concrete' | 'marble' | 'metal' | 'catwalk' | 'desk' | 'pallet' | 'goldpile' | 'dirt';

/** `belt` : tapis roulant, vitesse (px/s, + = vers la droite) donnée à ce qui est posé dessus. */
export interface SolidDef extends Rect { skin: TerrainSkin; belt?: number }
export interface PlatformDef extends Rect { skin: TerrainSkin; belt?: number } // traversable par le bas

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
  /** Levier. `hold` : retombe tout seul après N ticks (obstacle temporisé), sinon reste activé. */
  | { kind: 'lever'; id: string; x: number; y: number; hold?: number }
  /** Horloge : interrupteur actif `activeTicks` ticks sur `period` (grilles et portes qui s'ouvrent et se ferment en cycle). */
  | { kind: 'clock'; id: string; period: number; activeTicks: number; offset?: number }
  | { kind: 'gate'; id: string; x: number; y: number; w: number; h: number; open: Condition; skin?: 'portcullis' | 'door' }
  | { kind: 'drawbridge'; id: string; x: number; y: number; w: number; open: Condition }
  | { kind: 'ladder'; id: string; x: number; y: number; h: number; active?: Condition; skin?: 'wood' | 'rope' }
  | { kind: 'fragileIce'; id: string; x: number; y: number; w: number; /** ticks debout avant rupture (75 par défaut) */ limit?: number }
  | { kind: 'spikes'; id: string; x: number; y: number; w: number; period?: number; activeTicks?: number; offset?: number }
  | { kind: 'torch'; id: string; x: number; y: number }
  | { kind: 'brazier'; id: string; x: number; y: number; lit?: boolean }
  | { kind: 'checkpoint'; id: string; x: number; y: number }
  | { kind: 'enemy'; id: string; type: EnemyType; x: number; y: number; minX: number; maxX: number }
  | { kind: 'hint'; id: string; x: number; y: number; w: number; h: number; text: string; /** texte affiché en solo */ solo?: string }
  /* ---- Épisode 2 : entités gérées par les systèmes de l'épisode (packages/shared/src/systems) ---- */
  /** Caméra de surveillance fixée en (x, y) ; balaie un cône vers `dir`. `off` : condition qui la neutralise. */
  | { kind: 'camera'; id: string; x: number; y: number; dir: 1 | -1; /** angle central (degrés, 0 = horizontal, + = vers le bas) */ angle: number; sweep: number; period: number; range: number; off?: Condition }
  /** Rayon laser (rectangle). Actif si `on` est vrai (par défaut toujours) et pas `off` ; `period` : clignote. */
  | { kind: 'laser'; id: string; x: number; y: number; w: number; h: number; on?: Condition; off?: Condition; period?: number; activeTicks?: number; offset?: number }
  /** Terminal à pirater : séquence de `length` flèches. `hold` : reste ouvert N ticks puis se referme (0 = définitif). */
  /** `mode` : 'arrows' (flèches affichées), 'memory' (affichées 2 s puis masquées), 'mirror' (taper la direction opposée). */
  | { kind: 'terminal'; id: string; x: number; y: number; length: number; hold?: number; mode?: HackMode }
  /** Panneau de sécurité : tous les panneaux d'un même `group` doivent être actifs en même temps. */
  | { kind: 'panel'; id: string; x: number; y: number; group: string; /** durée d'activation (ticks) */ window: number; /** ignoré s'il y a moins de joueurs */ minPlayers?: number }
  /** Butin à transporter jusqu'à un dépôt. */
  | { kind: 'loot'; id: string; x: number; y: number; type: LootType }
  /** Dépôt de butin : `need[n-1]` objets requis avec n joueurs. */
  | { kind: 'deposit'; id: string; x: number; y: number; w: number; need: [number, number, number, number] }
  /** Conduit d'aération relié au conduit `to`. */
  | { kind: 'vent'; id: string; x: number; y: number; to: string }
  /** Cachette (derrière un bureau, une palette) : accroupi immobile = invisible. */
  | { kind: 'hide'; id: string; x: number; y: number; w: number }
  /** Objet de l'intrigue sur son socle (fragment de télécommande) : E le prend et déclenche l'alarme. */
  | { kind: 'relic'; id: string; x: number; y: number }
  /* ---- Épisode 3 ---- */
  /** Pince coupe-boulons : E coupe la chaîne de toute l'équipe (interrupteur CHAIN_CUT). */
  | { kind: 'cutter'; id: string; x: number; y: number }
  /** Barreaux scellés (mur de `h` px, pieds en y) : arrachés quand deux enchaînés tirent la chaîne tendue (F maintenu), l'un agrippé à l'anneau en x. */
  | { kind: 'bars'; id: string; x: number; y: number; h: number }
  /** Crochet au plafond : enchaîné, on y passe la chaîne (poulie) ; libre, on s'y suspend et on se balance (E). */
  | { kind: 'hook'; id: string; x: number; y: number }
  /** Monte-charge à contrepoids : deux plateaux (gauche en ax, droite en bx) reliés ; le côté le plus lourd descend. */
  | { kind: 'lift'; id: string; ax: number; bx: number; w: number; top: number; bottom: number }
  /** Bloc de terre : solide tant qu'il n'est pas creusé (E maintenu contre lui). */
  | { kind: 'dirt'; id: string; x: number; y: number; w: number; h: number }
  /** Plafond fissuré (de x à x + w) : des pierres tombent sur qui passe dessous, sauf si un étai (caisse « beam… ») le soutient. */
  | { kind: 'crack'; id: string; x: number; w: number; y: number }
  /** Uniforme de gardien : E pour le revêtir (un seul joueur à la fois). */
  | { kind: 'uniform'; id: string; x: number; y: number }
  /** Lecteur de badge : E, en uniforme, ouvre (interrupteur `id`, `hold` ticks s'il est donné). */
  | { kind: 'reader'; id: string; x: number; y: number; hold?: number };

export type LootType = 'bag' | 'gold' | 'cash';
export type HackMode = 'arrows' | 'memory' | 'mirror';

export type EnemyType = 'skeleton' | 'ice-wolf' | 'ice-warrior' | 'ice-king' | 'guard' | 'dog' | 'drone' | 'police' | 'warden';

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
  /** Ambiance : neige (défaut, épisode 1), poussière, aucune. */
  ambience?: 'snow' | 'dust' | 'none';
  /** Alarme déclenchée d'office (poursuite finale de l'épisode 2). */
  alarm?: boolean;
  /** Multiplicateur de la baisse naturelle de l'alerte (0 : elle ne redescend jamais). */
  alertDecay?: number;
  /** Habillage de la poursuite : front de glace (défaut) ou police. */
  chaseSkin?: 'ice' | 'police';
  /** Épisode 3 : l'équipe est enchaînée (voisins de slot ; le boulet en solo). Longueur par défaut CHAIN.length. */
  chain?: { length?: number };
  /** Épisode 3 : l'eau monte (y de la surface) dès qu'un joueur dépasse triggerX, jusqu'à minY. */
  water?: { startY: number; speed: number; triggerX: number; minY: number };
}

/** Identifiants des systèmes de jeu propres à un épisode (voir systems/registry.ts). */
export type SystemId = 'alert' | 'detection' | 'lasers' | 'hacking' | 'panels' | 'loot' | 'vents' | 'relic' | 'chain' | 'lift' | 'dig' | 'disguise' | 'water' | 'hooks';

export interface EpisodeDef {
  number: number;
  title: string;
  zones: ZoneDef[];
  /** Systèmes de gameplay propres à l'épisode, ajoutés au moteur commun. */
  systems?: SystemId[];
  /** Jeu de graphismes (préfixe des clés d'images) : 'ep01', 'ep02'… */
  art?: string;
  /** Tenue des héros : clé de skin du manifeste ('ep02'…). Absente : tenue de base. */
  skin?: string;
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
  /** Occupé par un système (piratage, conduit…) : ne se déplace pas, n'interagit pas. Ex. 'hack:t1'. */
  busy: string | null;
  /** Invisible pour la détection (cachette, conduit). */
  hidden: boolean;
}

export type PlayerAnim = 'idle' | 'walk' | 'run' | 'jump' | 'fall' | 'climb' | 'carry' | 'lever' | 'down' | 'cheer' | 'hurt' | 'hack' | 'crouch';

export interface CrateState { id: string; x: number; y: number; vx: number; vy: number; carriedBy: string | null; homeX: number; homeY: number; onGround?: boolean }
export interface EnemyState {
  id: string; type: EnemyType; x: number; y: number; w: number; h: number; vx: number; vy: number;
  dir: 1 | -1; minX: number; maxX: number; alive: boolean; anim: 'walk' | 'attack' | 'die' | 'idle'; timer: number; stompable: boolean; speed: number;
  /** Ticks restants de poursuite (ennemi qui a repéré un joueur). */
  alerted: number;
}
export interface IceState { id: string; x: number; y: number; w: number; limit: number; stress: number; broken: number /* ticks restants avant reformation, 0 = intact */ }
export interface TorchState { id: string; x: number; y: number; holder: string | null }

export interface GameEvent {
  t: 'jump' | 'land' | 'hurt' | 'down' | 'dead' | 'revive' | 'respawn' | 'lever' | 'plate' | 'gate' | 'checkpoint'
    | 'stomp' | 'crack' | 'break' | 'pickup' | 'drop' | 'lit' | 'boost' | 'zone' | 'wipe' | 'victory' | 'chase' | 'freeze'
    // épisode 2
    | 'spotted' | 'alarm' | 'laser' | 'hack' | 'hackfail' | 'hacked' | 'panel' | 'sync' | 'deposit' | 'vent' | 'bark' | 'relic'
    // épisode 3
    | 'cut' | 'catch' | 'pull' | 'tear' | 'hookon' | 'hookoff' | 'dig' | 'dug' | 'rocks' | 'disguise' | 'caught' | 'badge' | 'drown';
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
  /** État des systèmes propres à l'épisode (clé = SystemId). */
  sys?: Record<string, unknown>;
  /** Leviers temporisés : [id, ticks restants, durée totale]. */
  tm?: [string, number, number][];
}

export type GamePhase = 'playing' | 'transition' | 'wipe' | 'victory';
