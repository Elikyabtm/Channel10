import { FLOOR, ZoneBuilder } from './builder';
import type { EpisodeDef } from '../types';

/** Parcours d'entraînement (phase 1) : jouable en solo, hors ligne, sans serveur. */
export function trainingEpisode(): EpisodeDef {
  const b = new ZoneBuilder({
    id: 'training', episode: 0, index: 0, name: 'Parcours d\'entraînement', subtitle: 'Solo · Hors ligne',
    width: 4200, background: 'ep01:backgrounds:01-forest', cold: false,
    objective: 'Apprenez les contrôles et atteignez la porte.',
  });
  b.spawnAt(140)
    .ground(0, 900)
    .block(500, 810, 160, 70, 'stone')
    .pit(900, 150)
    .ground(1050, 650)
    .plat(1200, 760, 180, 'wood')
    .plat(1430, 660, 180, 'wood')
    .pit(1700, 420)
    .plat(1800, 800, 140, 'rock')
    .plat(2000, 760, 120, 'ice')
    .ground(2120, 2080)
    .block(2700, 560, 260, 320, 'stone')
    .block(3300, 300, 120, 320, 'stone')
    .add(
      { kind: 'ladder', id: 'ld1', x: 2656, y: 560, h: 320, skin: 'wood' },
      { kind: 'crate', id: 'cr1', x: 3050, y: FLOOR },
      { kind: 'plate', id: 'p1', x: 3180, y: FLOOR, w: 90 },
      { kind: 'gate', id: 'g1', x: 3345, y: 620, w: 50, h: 260, open: { on: 'p1' }, skin: 'portcullis' },
      { kind: 'spikes', id: 'sp1', x: 3550, y: FLOOR - 34, w: 160, period: 120, activeTicks: 60 },
      { kind: 'enemy', id: 'sk1', type: 'skeleton', x: 3900, y: FLOOR, minX: 3750, maxX: 4000 },
      { kind: 'checkpoint', id: 'cp1', x: 2300, y: FLOOR },
    )
    .hint('h1', 0, 500, 'Q/D, A/D ou ←/→ : bouger · Espace / Z / W / ↑ : sauter (maintenir = plus haut)')
    .hint('h2', 1050, 650, 'Le saut pardonne un court instant après avoir quitté le bord')
    .hint('h3', 2500, 200, 'Z / W / ↑ : grimper à l\'échelle')
    .hint('h4', 2960, 360, 'E : porter la caisse puis la poser sur la plaque')
    .hint('h5', 3450, 400, 'Les pics sortent en rythme · sautez sur le squelette')
    .exit(4060, FLOOR, 'door', 120, 200);
  return { number: 0, title: 'Entraînement', zones: [b.build()] };
}
