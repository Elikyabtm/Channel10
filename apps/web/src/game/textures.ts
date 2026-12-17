'use client';
import type * as Phaser from 'phaser';
import { skinComplete } from '@/lib/skins';

export interface Manifest {
  characters: Record<string, AnimEntry>;
  enemies: Record<string, AnimEntry>;
  images: Record<string, { path: string; w: number; h: number }>;
  /** Tenues par épisode : skins[skin][personnage] (mêmes héros, vêtements et accessoires différents). */
  skins?: Record<string, Record<string, AnimEntry>>;
}
export interface AnimEntry { frameWidth: number; frameHeight: number; footY: number; validated: boolean; anims: Record<string, string[]> }

export const ASSET_BASE = '/assets/';

/** Clé de texture d'une image de cadre d'animation. */
export const frameKey = (owner: string, file: string) => `${owner}:${file.replace('.png', '')}`;

/** Propriétaire des cadres d'un héros dans une tenue d'épisode (« aya@ep02 »), ou tenue de base. */
export const skinOwner = (m: Manifest, avatar: string, skin?: string) => (skinComplete(m, avatar, skin) ? `${avatar}@${skin}` : avatar);
/** Entrée d'animation d'un héros (tenue d'épisode si elle existe). */
export const skinEntry = (m: Manifest, avatar: string, skin?: string): AnimEntry =>
  (skinComplete(m, avatar, skin) && m.skins![skin!][avatar]) || m.characters[avatar];

/**
 * Charge les images utiles à l'épisode : décors de son habillage (`art`), images communes de l'épisode 1
 * (replis), tenues de l'épisode (`skin`). Les fonds des autres épisodes ne sont pas téléchargés.
 */
export function queueAssets(scene: Phaser.Scene, m: Manifest, art = 'ep01', skin?: string) {
  for (const [k, v] of Object.entries(m.images)) {
    const [owner, group] = k.split(':');
    if (owner !== art && (owner !== 'ep01' || group === 'backgrounds')) continue;
    scene.load.image(k, ASSET_BASE + v.path);
  }
  if (skin && m.skins?.[skin]) {
    for (const [c, e] of Object.entries(m.skins[skin])) {
      if (!skinComplete(m, c, skin)) continue; // tenue incomplète : jamais affichée, inutile de la charger
      for (const files of Object.values(e.anims)) for (const f of files) scene.load.image(frameKey(`${c}@${skin}`, f), `${ASSET_BASE}characters/${c}/${skin}/${f}`);
    }
  }
  for (const [c, e] of Object.entries(m.characters)) {
    for (const files of Object.values(e.anims)) for (const f of files) scene.load.image(frameKey(c, f), `${ASSET_BASE}characters/${c}/${f}`);
  }
  for (const [c, e] of Object.entries(m.enemies)) {
    for (const files of Object.values(e.anims)) for (const f of files) scene.load.image(frameKey(c, f), `${ASSET_BASE}enemies/${c}/${f}`);
  }
}

/** Animations Phaser construites à partir des cadres individuels (pas de spritesheet régulière). */
export function createAnimations(scene: Phaser.Scene, m: Manifest) {
  const mk = (key: string, owner: string, files: string[] | undefined, frameRate: number, repeat = -1) => {
    if (!files?.length || scene.anims.exists(key)) return;
    scene.anims.create({ key, frames: files.map((f) => ({ key: frameKey(owner, f) })), frameRate, repeat });
  };
  for (const [c, e] of Object.entries(m.characters)) {
    const a = e.anims;
    mk(`${c}-idle`, c, [a.walk[0], a.walk[0], a.walk[1], a.walk[0]], 2);
    mk(`${c}-walk`, c, a.walk, 8);
    mk(`${c}-run`, c, a.run, 12);
    mk(`${c}-jump`, c, a.jump?.slice(0, 3), 10, 0);
    mk(`${c}-fall`, c, a.jump?.slice(3), 6);
    mk(`${c}-climb`, c, a.fall?.slice(0, 2), 6);
    mk(`${c}-carry`, c, a.carry, 8);
    mk(`${c}-lever`, c, a.lever, 10, 0);
    mk(`${c}-down`, c, a.down, 8, 0);
    mk(`${c}-hurt`, c, a.down?.slice(0, 1), 1, 0);
    mk(`${c}-cheer`, c, a.cheer, 8);
    mk(`${c}-hack`, c, a.lever?.slice(0, 1) ?? a.walk.slice(0, 1), 1, 0);
    mk(`${c}-crouch`, c, a.walk.slice(0, 1), 1, 0);
  }
  // tenues d'épisode : seules marche, course, saut et attente existent ; les autres poses reprennent ces cadres
  for (const [skin, chars] of Object.entries(m.skins ?? {})) {
    for (const [c, e] of Object.entries(chars)) {
      const o = `${c}@${skin}`, a = e.anims;
      if (!scene.textures.exists(frameKey(o, (a.idle ?? a.walk)[0]))) continue; // tenue non chargée (autre épisode)
      const idle = a.idle ?? a.walk.slice(0, 1);
      mk(`${o}-idle`, o, idle, 3);
      mk(`${o}-walk`, o, a.walk, 8);
      mk(`${o}-run`, o, a.run ?? a.walk, 12);
      mk(`${o}-jump`, o, a.jump?.slice(0, 3), 10, 0);
      mk(`${o}-fall`, o, a.fall ?? a.jump?.slice(-1), 6);
      mk(`${o}-climb`, o, a.climb ?? a.walk, 5);
      mk(`${o}-carry`, o, a.carry ?? a.walk, 6);
      mk(`${o}-lever`, o, a.lever ?? idle.slice(0, 1), 10, 0);
      mk(`${o}-down`, o, a.down ?? idle.slice(0, 1), 8, 0);
      mk(`${o}-hurt`, o, a.down?.slice(0, 1) ?? idle.slice(0, 1), 1, 0);
      mk(`${o}-cheer`, o, a.cheer ?? a.jump ?? idle, 8);
      mk(`${o}-hack`, o, a.hack ?? idle, 4);
      mk(`${o}-crouch`, o, a.crouch ?? idle.slice(0, 1), 1, 0);
    }
  }
  for (const [c, e] of Object.entries(m.enemies)) {
    const a = e.anims;
    mk(`${c}-idle`, c, a.idle, 6);
    mk(`${c}-walk`, c, a.walk, c === 'ice-wolf' ? 12 : c === 'guard' ? 4 : c === 'dog' ? 8 : 9);
    mk(`${c}-attack`, c, a.attack, 12);
    mk(`${c}-die`, c, a.die, 10, 0);
  }
}

/** Textures générées en code (lueurs, flocons, herse, pont-levis, front de glace). */
export function createProceduralTextures(scene: Phaser.Scene) {
  const tx = scene.textures;
  const radial = (key: string, size: number, stops: [number, string][]) => {
    if (tx.exists(key)) return;
    const c = tx.createCanvas(key, size, size)!;
    const ctx = c.getContext();
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    for (const [o, col] of stops) g.addColorStop(o, col);
    ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
    c.refresh();
  };
  radial('glow', 256, [[0, 'rgba(255,190,90,0.9)'], [0.35, 'rgba(255,140,40,0.35)'], [1, 'rgba(255,120,20,0)']]);
  radial('glow-cold', 256, [[0, 'rgba(170,220,255,0.8)'], [0.4, 'rgba(120,180,255,0.25)'], [1, 'rgba(100,160,255,0)']]);
  radial('glow-purple', 256, [[0, 'rgba(210,140,255,0.95)'], [0.4, 'rgba(160,80,255,0.35)'], [1, 'rgba(120,40,255,0)']]);
  radial('light', 512, [[0, 'rgba(0,0,0,1)'], [0.55, 'rgba(0,0,0,0.85)'], [1, 'rgba(0,0,0,0)']]);
  radial('flake', 16, [[0, 'rgba(255,255,255,1)'], [0.5, 'rgba(255,255,255,0.7)'], [1, 'rgba(255,255,255,0)']]);
  radial('ember', 12, [[0, 'rgba(255,240,180,1)'], [0.6, 'rgba(255,150,40,0.8)'], [1, 'rgba(255,90,0,0)']]);
  radial('glow-red', 256, [[0, 'rgba(255,60,60,0.95)'], [0.4, 'rgba(255,30,30,0.35)'], [1, 'rgba(255,0,0,0)']]);
  radial('glow-blue', 256, [[0, 'rgba(80,140,255,0.95)'], [0.4, 'rgba(40,90,255,0.35)'], [1, 'rgba(0,40,255,0)']]);
  radial('dust', 24, [[0, 'rgba(235,240,255,0.9)'], [1, 'rgba(235,240,255,0)']]);

  if (!tx.exists('shard')) {
    const g = scene.make.graphics({}, false);
    g.fillStyle(0xbfe6ff, 1); g.fillTriangle(0, 10, 6, 0, 12, 10); g.lineStyle(1, 0x5a8fc0, 1); g.strokeTriangle(0, 10, 6, 0, 12, 10);
    g.generateTexture('shard', 12, 10); g.destroy();
  }
  if (!tx.exists('ball')) {
    // boulet de forçat (épisode 3, en attendant l'image) : sphère de fonte et anneau
    const size = 72;
    const c = tx.createCanvas('ball', size, size)!;
    const ctx = c.getContext();
    const g = ctx.createRadialGradient(size * 0.38, size * 0.36, 2, size / 2, size / 2, size * 0.46);
    g.addColorStop(0, '#9aa0ad'); g.addColorStop(0.35, '#4b4f5a'); g.addColorStop(1, '#16171c');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(size / 2, size / 2 + 3, size * 0.44, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#0b0b0e'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.strokeStyle = '#7d828e'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(size / 2, 9, 7, 0, Math.PI * 2); ctx.stroke();
    c.refresh();
  }
  if (!tx.exists('cutter')) {
    // pince coupe-boulons (épisode 3, en attendant l'image)
    const w = 90, h = 46;
    const g = scene.make.graphics({}, false);
    g.lineStyle(7, 0xc0392b, 1); g.lineBetween(4, 10, 56, 21); g.lineBetween(4, 36, 56, 25);
    g.lineStyle(3, 0x2b0d0a, 1); g.strokeCircle(58, 23, 6);
    g.fillStyle(0x9aa3ad, 1); g.fillTriangle(60, 17, 88, 20, 62, 23); g.fillTriangle(60, 29, 88, 26, 62, 23);
    g.lineStyle(1.5, 0x3b4048, 1); g.strokeTriangle(60, 17, 88, 20, 62, 23); g.strokeTriangle(60, 29, 88, 26, 62, 23);
    g.generateTexture('cutter', w, h); g.destroy();
  }
  if (!tx.exists('portcullis')) {
    // herse en fer forgé dessinée en code (aucun asset fourni)
    const w = 64, h = 320;
    const g = scene.make.graphics({}, false);
    g.fillStyle(0x000000, 0);
    for (let x = 6; x < w; x += 14) { g.fillStyle(0x2a2633, 1); g.fillRect(x, 0, 7, h); g.fillStyle(0x5d5870, 1); g.fillRect(x + 1, 0, 2, h); }
    for (let y = 18; y < h; y += 46) { g.fillStyle(0x2a2633, 1); g.fillRect(0, y, w, 8); g.fillStyle(0x6d6880, 1); g.fillRect(0, y + 1, w, 2); }
    for (let x = 6; x < w; x += 14) { g.fillStyle(0x3a3546, 1); g.fillTriangle(x - 1, h - 14, x + 8, h - 14, x + 3.5, h); }
    g.generateTexture('portcullis', w, h); g.destroy();
  }
  if (!tx.exists('drawbridge')) {
    const w = 420, h = 30;
    const g = scene.make.graphics({}, false);
    for (let x = 0; x < w; x += 35) {
      g.fillStyle(0x6b4428, 1); g.fillRect(x, 4, 33, h - 8);
      g.fillStyle(0x8a5a35, 1); g.fillRect(x + 2, 6, 29, 5);
      g.fillStyle(0x3d2615, 1); g.fillRect(x + 33, 4, 2, h - 8);
    }
    g.fillStyle(0x2b2b33, 1); g.fillRect(0, 10, w, 4); g.fillRect(0, h - 12, w, 3);
    g.fillStyle(0xeaf4ff, 1); for (let x = 0; x < w; x += 22) g.fillEllipse(x + 11, 4, 20, 6);
    g.generateTexture('drawbridge', w, h); g.destroy();
  }
  if (!tx.exists('icewall')) {
    const w = 256, h = 1200;
    const c = tx.createCanvas('icewall', w, h)!;
    const ctx = c.getContext();
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(40,70,140,0.95)'); g.addColorStop(0.7, 'rgba(120,190,255,0.92)'); g.addColorStop(1, 'rgba(230,248,255,0.95)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(0, 0);
    for (let y = 0; y <= h; y += 40) ctx.lineTo(w - 10 - ((y / 40) % 2 ? 34 : 0) - (Math.sin(y * 0.05) * 12), y);
    ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 3;
    for (let i = 0; i < 18; i++) { const y = Math.random() * h; ctx.beginPath(); ctx.moveTo(w * 0.3, y); ctx.lineTo(w * 0.8, y + 30); ctx.stroke(); }
    c.refresh();
  }
}
