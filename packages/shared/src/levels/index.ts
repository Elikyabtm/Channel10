import type { EpisodeDef } from '../types';
import { EP01_ZONES } from './ep01/zones';
import { trainingEpisode } from './training';

/**
 * Registre des épisodes jouables. Pour ajouter un épisode : créer levels/epXX/zones.ts,
 * l'enregistrer ici et passer `available: true` dans EPISODES (constants.ts).
 */
const REGISTRY: Record<number, () => EpisodeDef> = {
  0: trainingEpisode,
  1: () => ({ number: 1, title: 'Winter is Coming', zones: EP01_ZONES }),
};

export function getEpisode(n: number): EpisodeDef | null {
  const f = REGISTRY[n];
  return f ? f() : null;
}
export const PLAYABLE_EPISODES = Object.keys(REGISTRY).map(Number).filter((n) => n > 0);
export { trainingEpisode };
