/**
 * Feuille de route des épisodes : ce que chacun ajoute au moteur commun.
 *
 * Règle : un épisode n'est pas un simple changement de décor. Il active des systèmes existants
 * (EpisodeDef.systems) et en apporte au moins un nouveau, exclusif ; la difficulté monte d'un épisode à l'autre.
 * Les systèmes marqués « existant » sont déjà dans systems/registry.ts ; les autres sont à écrire
 * dans packages/shared/src/systems/<nom>.ts puis à inscrire dans le registre.
 *
 * Pour créer l'épisode N :
 *  1. assets : art/source/levels/NN-<nom>/{backgrounds,terrain,props,enemies} et art/source/characters/<héros>/epNN/<anim>/NN.png,
 *     puis `python3 -I tools/prepare_assets.py .` ;
 *  2. zones : packages/shared/src/levels/epNN/zones.ts (6 zones, ZoneBuilder) ;
 *  3. inscription : levels/index.ts (REGISTRY, avec systems / art / skin) et `available: true` dans constants.ts ;
 *  4. tests : un test par mécanique nouvelle et un parcours complet solo + multijoueur (test/pilot.ts).
 */
export interface EpisodePlan {
  number: number;
  /** Systèmes déjà disponibles qu'il réutilise. */
  reuses: string[];
  /** Mécaniques exclusives à créer. */
  adds: { id: string; what: string }[];
  /** Ce qui rend l'épisode plus dur que le précédent. */
  harder: string;
  status: 'jouable' | 'prévu';
}

export const EPISODE_ROADMAP: EpisodePlan[] = [
  {
    number: 1, status: 'jouable', reuses: [],
    adds: [
      { id: 'cold', what: 'froid, torches et braseros (chaleur, checkpoints)' },
      { id: 'coop-base', what: 'caisses, plaques, leviers, courte échelle, réanimation' },
    ],
    harder: 'Épisode d\'apprentissage : plateformes, entraide, poursuite finale.',
  },
  {
    number: 2, status: 'jouable', reuses: ['coop-base'],
    adds: [
      { id: 'alert', what: 'jauge d\'alerte, paliers, alarme = retour au checkpoint' },
      { id: 'detection', what: 'caméras, gardes, chiens, drones ; cachettes' },
      { id: 'lasers', what: 'lasers clignotants ou coupés par dalles, terminaux, panneaux' },
      { id: 'hacking', what: 'piratage par séquences de flèches, terminaux temporisés' },
      { id: 'panels', what: 'panneaux à neutraliser en même temps (adaptés à l\'effectif)' },
      { id: 'loot', what: 'butin à transporter, ralentissement, dépôts adaptés à l\'effectif' },
      { id: 'vents', what: 'conduits d\'aération, itinéraires alternatifs' },
    ],
    harder: 'Ennemis qui repèrent et poursuivent, conséquences collectives (alarme), contraintes de temps.',
  },
  {
    number: 3, status: 'prévu', reuses: ['alert', 'detection', 'vents'],
    adds: [
      { id: 'searchlights', what: 'projecteurs mobiles qui suivent une trajectoire' },
      { id: 'distraction', what: 'objets à lancer pour attirer un garde ailleurs (bruit)' },
      { id: 'digging', what: 'tunnel à creuser par étapes, à cacher pendant les rondes' },
    ],
    harder: 'Les gardes enquêtent sur les bruits et fouillent les cachettes ; journée chronométrée.',
  },
  {
    number: 4, status: 'prévu', reuses: ['panels', 'lasers'],
    adds: [
      { id: 'dimensions', what: 'basculer entre deux mondes : plateformes présentes d\'un seul côté' },
      { id: 'split', what: 'joueurs séparés dans des dimensions différentes qui s\'entraident' },
    ],
    harder: 'Coordination à distance : ce que fait l\'un ouvre la voie de l\'autre.',
  },
  {
    number: 5, status: 'prévu', reuses: ['detection'],
    adds: [
      { id: 'redlight', what: 'feu rouge / feu vert : bouger pendant le rouge élimine' },
      { id: 'memory', what: 'ponts de verre : mémoriser les dalles sûres, révélées une fois' },
      { id: 'timer', what: 'compte à rebours par épreuve' },
    ],
    harder: 'Erreurs sanctionnées immédiatement, mémoire et timing collectifs.',
  },
  {
    number: 6, status: 'prévu', reuses: ['alert', 'detection', 'loot'],
    adds: [
      { id: 'noise', what: 'bruit des pas et des actions qui attire les hordes' },
      { id: 'barricades', what: 'barricades à construire avec des ressources limitées' },
      { id: 'escort', what: 'survivants à escorter jusqu\'à l\'abri' },
    ],
    harder: 'Ressources rares, ennemis nombreux, protéger des personnages fragiles.',
  },
  {
    number: 7, status: 'prévu', reuses: ['hacking', 'panels'],
    adds: [
      { id: 'clues', what: 'indices répartis : chaque joueur voit une partie de la solution' },
      { id: 'countdown', what: 'chrono global de zone, pénalités par erreur' },
    ],
    harder: 'Logique et communication sous pression de temps.',
  },
  {
    number: 8, status: 'prévu', reuses: ['detection', 'vents'],
    adds: [
      { id: 'secret-passages', what: 'passages secrets révélés par des mécanismes' },
      { id: 'investigation', what: 'enquête : objets à examiner, déductions' },
      { id: 'crows', what: 'corbeaux qui donnent l\'alerte quand on court' },
    ],
    harder: 'Exploration non linéaire et ennemis sensibles au mouvement.',
  },
  {
    number: 9, status: 'prévu', reuses: ['panels', 'detection'],
    adds: [
      { id: 'powers', what: 'pouvoirs différents par héros (bouclier, vitesse, vision…)' },
      { id: 'wards', what: 'protections magiques et lumière du soleil à canaliser' },
      { id: 'ritual', what: 'rituel final à interrompre à plusieurs' },
    ],
    harder: 'Rôles complémentaires obligatoires, combat de boss coopératif.',
  },
  {
    number: 10, status: 'prévu', reuses: ['cold', 'alert', 'detection', 'lasers', 'hacking', 'panels', 'loot', 'vents', 'dimensions', 'timer', 'powers'],
    adds: [
      { id: 'radiation', what: 'radiations : jauge de survie (reprend la logique du froid)' },
      { id: 'resources', what: 'ressources à collecter et répartir pour le lancement' },
      { id: 'finale', what: 'finale : toutes les compétences des épisodes 1 à 9 enchaînées' },
    ],
    harder: 'Aboutissement : chaque zone reprend la mécanique d\'un épisode précédent, en plus difficile.',
  },
];
