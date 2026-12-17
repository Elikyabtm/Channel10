/**
 * Règles pures des systèmes de l'épisode 2, partagées par la simulation et le rendu client.
 * Aucune dépendance à World : utilisables pour l'affichage et la prédiction.
 */
import { PHYS, PLAYER_H, PLAYER_W } from '../constants';
import { evalCondition } from '../world';
import type { EntityDef, LootType, Rect, ZoneDef } from '../types';

type Ent<K extends EntityDef['kind']> = Extract<EntityDef, { kind: K }>;

/* ----------------------------- transport ----------------------------- */
/** Vitesse et saut selon l'objet porté : le butin lourd ralentit (lingot d'or surtout). */
export const LOOT_CARRY: Record<LootType, { speed: number; jump: number; label: string }> = {
  cash: { speed: 0.88, jump: 1, label: 'Liasse' },
  bag: { speed: 0.72, jump: 0.9, label: 'Sac de butin' },
  gold: { speed: 0.55, jump: 0.8, label: "Lingot d'or" },
};

export function lootType(zone: ZoneDef, id: string): LootType | null {
  const e = zone.entities.find((x) => x.id === id);
  return e?.kind === 'loot' ? e.type : null;
}

/** Facteurs de déplacement d'un joueur selon ce qu'il porte (serveur et prédiction client). */
export function carryOpts(zone: ZoneDef, carrying: string | null): { speedFactor: number; jumpFactor: number } {
  if (!carrying) return { speedFactor: 1, jumpFactor: 1 };
  // boulet (épisode 3, solo) : plus léger qu'une caisse, on peut sauter un fossé avec
  if (carrying === 'crate:ball') return { speedFactor: 0.9, jumpFactor: 1 };
  if (carrying.startsWith('crate:')) return { speedFactor: PHYS.carrySpeedFactor, jumpFactor: PHYS.carryJumpFactor };
  if (carrying.startsWith('loot:')) {
    const t = lootType(zone, carrying.slice(5));
    if (t) return { speedFactor: LOOT_CARRY[t].speed, jumpFactor: LOOT_CARRY[t].jump };
  }
  return { speedFactor: 1, jumpFactor: 1 };
}

/* ------------------------------- lasers ------------------------------ */
export function laserActive(l: Ent<'laser'>, tick: number, sw: Set<string>): boolean {
  if (l.off && evalCondition(l.off, sw)) return false;
  if (l.on && !evalCondition(l.on, sw)) return false;
  if (!l.period) return true;
  return (tick + (l.offset ?? 0)) % l.period < (l.activeTicks ?? Math.floor(l.period / 2));
}

/* ------------------------------ piratage ----------------------------- */
export const HACK_KEYS = ['U', 'D', 'L', 'R'] as const;
export type HackKey = (typeof HACK_KEYS)[number];

function hashStr(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
/** Séquence de flèches déterministe d'un terminal (change à chaque tentative ratée). Jamais deux fois la même flèche de suite. */
export function hackSequence(id: string, attempt: number, length: number): string {
  let x = hashStr(id) ^ Math.imul(attempt + 1, 2654435761);
  let out = '';
  for (let i = 0; i < length; i++) {
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5; x >>>= 0;
    let k = HACK_KEYS[x % 4];
    if (out.endsWith(k)) k = HACK_KEYS[(x + 1 + (x >>> 8) % 3) % 4];
    out += k;
  }
  return out;
}
/** Temps alloué pour une séquence (ticks). */
/** Solo : séquences longues raccourcies d'une flèche (5 → 4), personne pour pirater en parallèle. */
export const hackLength = (length: number, solo: boolean) => (solo && length >= 4 ? length - 1 : length);
/** Solo : un terminal temporisé reste ouvert deux fois plus longtemps (il faut courir seul à l'autre). */
export const hackHold = (hold: number, solo: boolean) => (solo ? hold * 2 : hold);
/** Baisse de l'alerte : une zone sans baisse (coffre) redescend quand même lentement en solo. */
export const alertDecayFactor = (zoneDecay: number | undefined, solo: boolean) => {
  const d = zoneDecay ?? 1;
  return d === 0 && solo ? 0.5 : d;
};
export const hackTimeLimit = (length: number, solo: boolean) => Math.round((2.5 + length * (solo ? 0.9 : 0.75)) * 60);

/* ----------------------------- détection ----------------------------- */
/** Une ligne de vue (a → b) est-elle dégagée de tout solide ? Échantillonnage tous les 12 px. */
export function lineOfSight(ax: number, ay: number, bx: number, by: number, solids: Rect[]): boolean {
  const d = Math.hypot(bx - ax, by - ay);
  const n = Math.max(1, Math.ceil(d / 12));
  for (let i = 1; i < n; i++) {
    const x = ax + ((bx - ax) * i) / n, y = ay + ((by - ay) * i) / n;
    for (const s of solids) if (x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.h) return false;
  }
  return true;
}

export const CAMERA_HALF_ANGLE = 13; // degrés
export const GUARD_SIGHT = { range: 250, rangeAlert: 330, halfAngle: 26 } as const;
export const DRONE_LIGHT = { halfWidth: 42, depth: 420 } as const;
export const DOG_SMELL = 150;
/** Gain d'alerte par seconde pour chaque source qui voit un joueur. */
export const ALERT_RATE = { camera: 55, guard: 75, drone: 60, dog: 45 } as const;
export const ALERT = { max: 100, decayDelay: 150, decay: 6, laser: 30, hackFail: 12, tier1: 40, tier2: 70 } as const;
export const alertTier = (lv: number) => (lv >= ALERT.tier2 ? 2 : lv >= ALERT.tier1 ? 1 : 0);

/** Point visé sur un joueur (tête et torse). */
export const playerEye = (p: { x: number; y: number }) => ({ x: p.x + PLAYER_W / 2, y: p.y + PLAYER_H * 0.35 });

/** Le joueur est-il dans le cône d'une caméra orientée `angle` (degrés, repère du côté `dir`) ? */
export function inCameraCone(c: Ent<'camera'>, angle: number, px: number, py: number): boolean {
  const dx = (px - c.x) * c.dir, dy = py - c.y;
  const dist = Math.hypot(dx, dy);
  if (dist > c.range || dx <= 0) return false;
  const a = (Math.atan2(dy, dx) * 180) / Math.PI;
  return Math.abs(a - angle) <= CAMERA_HALF_ANGLE;
}

/** Nombre requis par un dépôt selon le nombre de joueurs. */
export const depositNeed = (d: Ent<'deposit'>, players: number) => d.need[Math.max(1, Math.min(4, players)) - 1];
