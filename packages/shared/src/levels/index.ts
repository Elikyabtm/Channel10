import type { EpisodeDef } from '../types';
import { EP01_ZONES } from './ep01/zones';
import { EP02_ZONES } from './ep02/zones';
import { EP03_ZONES } from './ep03/zones';
import { trainingEpisode } from './training';

/**
 * Registre des épisodes jouables. Pour ajouter un épisode : créer levels/epXX/zones.ts,
 * l'enregistrer ici et passer `available: true` dans EPISODES (constants.ts).
 */
const REGISTRY: Record<number, () => EpisodeDef> = {
  0: trainingEpisode,
  1: () => ({ number: 1, title: 'Winter is Coming', zones: EP01_ZONES, art: 'ep01', systems: ['relic'] }),
  2: () => ({
    number: 2, title: 'Bella Ciao', zones: EP02_ZONES, art: 'ep02', skin: 'ep02',
    systems: ['alert', 'detection', 'lasers', 'hacking', 'panels', 'loot', 'vents', 'relic'],
  }),
  // images et tenues provisoires de l'épisode 2 en attendant celles de l'épisode 3
  3: () => ({ number: 3, title: 'The Escape', zones: EP03_ZONES, art: 'ep02', skin: 'ep02', systems: ['chain', 'alert', 'detection', 'hacking', 'panels', 'vents', 'relic'] }),
};

export function getEpisode(n: number): EpisodeDef | null {
  const f = REGISTRY[n];
  return f ? f() : null;
}
export const PLAYABLE_EPISODES = Object.keys(REGISTRY).map(Number).filter((n) => n > 0);
export { trainingEpisode };
export { EPISODE_ROADMAP, type EpisodePlan } from './roadmap';
