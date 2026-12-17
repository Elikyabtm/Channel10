import type { MoveOpts } from '../physics';
import type { PlayerAnim, PlayerState, SystemId } from '../types';
import type { DynView, World } from '../world';

/**
 * Système de gameplay propre à un épisode. Le moteur commun (World) appelle ces points d'extension ;
 * un épisode active ses systèmes par `EpisodeDef.systems`. Un système n'a d'autorité que via World
 * (même simulation côté serveur et en solo hors ligne) et n'utilise aucun hasard non déterministe.
 */
export interface EpisodeSystem {
  readonly id: SystemId;
  /** Zone chargée ou réinitialisée entièrement (élimination de l'équipe). */
  reset?(): void;
  /** Tout le monde renvoyé au checkpoint (alarme) : seul l'état « en cours » est réinitialisé. */
  checkpointReset?(): void;
  /** Touche E (front montant) d'un joueur libre. Renvoie true si l'action est consommée. */
  interact?(p: PlayerState): boolean;
  /** Le joueur est occupé par ce système (p.busy) : reçoit ses entrées à la place des déplacements. */
  busyInput?(p: PlayerState, bits: number, prev: number): void;
  /** true : la physique du joueur est suspendue (déplacement piloté par le système, ex. conduit). */
  freezes?(p: PlayerState): boolean;
  /** Objet porté `kind:id` lâché (mort, E). Renvoie true s'il est géré par ce système. */
  drop?(p: PlayerState, kind: string, id: string): boolean;
  /** Options de déplacement supplémentaires d'un joueur (ex. pendu à la chaîne : Haut ne saute pas). */
  moveOpts?(p: PlayerState): Partial<MoveOpts> | undefined;
  /** Juste après le déplacement de tous les joueurs (contraintes entre corps : chaîne). */
  afterMove?(): void;
  /** Animation imposée par le système (ex. pendu à la chaîne), sinon undefined. */
  anim?(p: PlayerState): PlayerAnim | undefined;
  /** Après la mise à jour des entités communes, à chaque tick de jeu. */
  step?(): void;
  /** Complète la vue dynamique utilisée pour les collisions (ex. hauteur des monte-charges). */
  augmentView?(v: DynView): void;
  /** État envoyé aux clients (snapshot.sys[id]). */
  snapshot?(): unknown;
}

export type SystemFactory = (w: World) => EpisodeSystem;
