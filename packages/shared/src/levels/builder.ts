import type { DecorDef, EntityDef, Rect, TerrainSkin, ZoneDef } from '../types';

export const FLOOR = 880;
export const ZONE_H = 1080;

type Meta = Pick<ZoneDef, 'id' | 'episode' | 'index' | 'name' | 'subtitle' | 'width' | 'background' | 'cold' | 'objective'> & Partial<ZoneDef>;

/** Petit DSL pour écrire les zones lisiblement. Les coordonnées sont en pixels monde. */
export class ZoneBuilder {
  z: ZoneDef;
  constructor(meta: Meta) {
    this.z = {
      height: ZONE_H, spawns: [], solids: [], platforms: [], killZones: [], entities: [], decor: [],
      exit: { x: meta.width - 200, y: FLOOR - 200, w: 160, h: 200, kind: 'door' },
      ...meta,
    } as ZoneDef;
  }
  /** Sol plein depuis y jusqu'au bas de la zone. */
  ground(x: number, w: number, y = FLOOR, skin: TerrainSkin = 'ground') {
    this.z.solids.push({ x, y, w, h: this.z.height - y + 60, skin });
    return this;
  }
  /** Bloc solide (mur, rempart, colonne). */
  block(x: number, y: number, w: number, h: number, skin: TerrainSkin = 'stone') {
    this.z.solids.push({ x, y, w, h, skin });
    return this;
  }
  /** Plateforme traversable par le bas. */
  plat(x: number, y: number, w: number, skin: TerrainSkin = 'wood') {
    this.z.platforms.push({ x, y, w, h: 22, skin });
    return this;
  }
  /** Tapis roulant traversable par le bas (passerelle animée) : `speed` px/s, + = vers la droite. */
  belt(x: number, y: number, w: number, speed: number) {
    this.z.platforms.push({ x, y, w, h: 22, skin: 'catwalk', belt: speed });
    return this;
  }
  /** Tapis roulant au sol, posé sur le sol plein existant (il le recouvre sur sa largeur). */
  floorBelt(x: number, w: number, speed: number, y = FLOOR) {
    this.z.solids.push({ x, y, w, h: 22, skin: 'metal', belt: speed });
    return this;
  }
  /** Fosse mortelle (eau glacée / vide). */
  pit(x: number, w: number, y = FLOOR + 90) {
    this.z.killZones.push({ x, y, w, h: this.z.height - y + 200 });
    return this;
  }
  kill(r: Rect) { this.z.killZones.push(r); return this; }
  spawnAt(x: number, y = FLOOR) {
    this.z.spawns = [0, 1, 2, 3].map((i) => ({ x: x + i * 56, y }));
    return this;
  }
  add(...e: EntityDef[]) { this.z.entities.push(...e); return this; }
  decor(...d: DecorDef[]) { this.z.decor.push(...d); return this; }
  hint(id: string, x: number, w: number, text: string, y = 0, h = ZONE_H) {
    this.z.entities.push({ kind: 'hint', id, x, y, w, h, text });
    return this;
  }
  /** Texte alternatif d'un indice en partie solo. */
  soloHint(id: string, text: string) {
    const h = this.z.entities.find((e) => e.kind === 'hint' && e.id === id);
    if (!h || h.kind !== 'hint') throw new Error(`indice inconnu : ${id}`);
    h.solo = text;
    return this;
  }
  exit(x: number, y: number, kind: 'door' | 'portal' = 'door', w = 160, h = 200) {
    this.z.exit = { x, y: y - h, w, h, kind };
    return this;
  }
  build(): ZoneDef {
    const ids = new Set<string>();
    for (const e of this.z.entities) {
      if (ids.has(e.id)) throw new Error(`id d'entité dupliqué ${e.id} dans ${this.z.id}`);
      ids.add(e.id);
    }
    if (this.z.spawns.length !== 4) throw new Error(`${this.z.id} : 4 points d'apparition requis`);
    return this.z;
  }
}
