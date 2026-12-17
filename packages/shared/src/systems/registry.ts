import type { SystemId } from '../types';
import type { World } from '../world';
import { AlertSystem, DetectionSystem, HackingSystem, LaserSystem, LootSystem, PanelSystem, RelicSystem, VentSystem } from './heist';
import { ChainSystem } from './chain';
import { DigSystem, DisguiseSystem, HookSystem, LiftSystem, WaterSystem } from './escape';
import type { EpisodeSystem, SystemFactory } from './types';

/**
 * Registre des systèmes de gameplay. Un épisode les active par leur identifiant (EpisodeDef.systems),
 * dans l'ordre d'exécution indiqué ici. Ajouter un système : l'écrire dans systems/, l'inscrire ici.
 */
export const SYSTEMS: Record<SystemId, SystemFactory> = {
  alert: (w) => new AlertSystem(w),
  detection: (w) => new DetectionSystem(w),
  lasers: (w) => new LaserSystem(w),
  hacking: (w) => new HackingSystem(w),
  panels: (w) => new PanelSystem(w),
  loot: (w) => new LootSystem(w),
  vents: (w) => new VentSystem(w),
  relic: (w) => new RelicSystem(w),
  chain: (w) => new ChainSystem(w),
  lift: (w) => new LiftSystem(w),
  dig: (w) => new DigSystem(w),
  disguise: (w) => new DisguiseSystem(w),
  water: (w) => new WaterSystem(w),
  hooks: (w) => new HookSystem(w),
};
const ORDER = Object.keys(SYSTEMS) as SystemId[];

export function createSystems(w: World, ids: SystemId[] = []): EpisodeSystem[] {
  return ORDER.filter((id) => ids.includes(id)).map((id) => SYSTEMS[id](w));
}
