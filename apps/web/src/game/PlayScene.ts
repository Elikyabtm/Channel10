'use client';
import * as Phaser from 'phaser';
import {
  CRATE_SIZE, ENEMY_STATS, ICE_H, PLAYER_H, PLAYER_W, SPIKE_H, entitiesOf, evalCondition, type EntityDef, type GameEvent, type ZoneDef,
} from '@channel10/shared';
import type { GameController, RPlayer, RState } from './controller';
import { createAnimations, createProceduralTextures, queueAssets, type Manifest } from './textures';
import { sfx } from '@/lib/audio';
import { getSettings } from '@/lib/profile';

export const VIEW_W = 1280;
export const VIEW_H = 720;
const AVATAR_COLORS: Record<string, number> = { aya: 0x5b7cff, nail: 0xff5b6b, lea: 0x4fd16b, tom: 0xffc845 };

type Ent<K extends EntityDef['kind']> = Extract<EntityDef, { kind: K }>;

interface PlayerView { root: Phaser.GameObjects.Container; sprite: Phaser.GameObjects.Sprite; tag: Phaser.GameObjects.Text; torch: Phaser.GameObjects.Image; ring: Phaser.GameObjects.Graphics; anim: string; avatar: string }

/**
 * Scène de rendu. Elle n'a AUCUNE autorité : elle lit l'état produit par le contrôleur
 * (prédiction locale + snapshots serveur) et l'affiche. Pas de physique Arcade.
 */
export class PlayScene extends Phaser.Scene {
  ctrl!: GameController;
  manifest!: Manifest;
  onProgress?: (p: number) => void;
  onReady?: () => void;
  builtZone = -1;
  zone!: ZoneDef;
  layer!: Phaser.GameObjects.Container;
  players = new Map<string, PlayerView>();
  enemies = new Map<string, Phaser.GameObjects.Sprite>();
  crates = new Map<string, Phaser.GameObjects.Image>();
  torches = new Map<string, Phaser.GameObjects.Container>();
  levers = new Map<string, Phaser.GameObjects.Image>();
  plates = new Map<string, Phaser.GameObjects.Image>();
  braziers = new Map<string, { off: Phaser.GameObjects.Image; on: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image; embers: Phaser.GameObjects.Particles.ParticleEmitter }>();
  checkpoints = new Map<string, Phaser.GameObjects.Image>();
  gates = new Map<string, Phaser.GameObjects.Image>();
  bridges = new Map<string, Phaser.GameObjects.Image>();
  ladders = new Map<string, Phaser.GameObjects.Image>();
  ice = new Map<string, Phaser.GameObjects.Image>();
  spikes = new Map<string, Phaser.GameObjects.TileSprite>();
  exitSprite: Phaser.GameObjects.Image | null = null;
  chaseWall: Phaser.GameObjects.Image | null = null;
  chaseBody: Phaser.GameObjects.Rectangle | null = null;
  chaseFx: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  darkness: Phaser.GameObjects.RenderTexture | null = null;
  lightSpots: { x: number; y: number; r: number }[] = [];
  fxBurst!: Phaser.GameObjects.Particles.ParticleEmitter;
  fxShards!: Phaser.GameObjects.Particles.ParticleEmitter;
  fxEmbers!: Phaser.GameObjects.Particles.ParticleEmitter;
  camTarget!: Phaser.GameObjects.Zone;
  zoneObjects: Phaser.GameObjects.GameObject[] = [];
  private evUnsub: (() => void) | null = null;

  constructor() { super('play'); }

  init(data: { ctrl: GameController; manifest: Manifest; onProgress?: (p: number) => void; onReady?: () => void }) {
    this.ctrl = data.ctrl; this.manifest = data.manifest; this.onProgress = data.onProgress; this.onReady = data.onReady;
  }

  preload() {
    this.load.on('progress', (v: number) => this.onProgress?.(v));
    queueAssets(this, this.manifest);
  }

  create() {
    createAnimations(this, this.manifest);
    createProceduralTextures(this);
    this.prepareTerrainFrames();
    this.camTarget = this.add.zone(0, 0, 2, 2);
    this.cameras.main.startFollow(this.camTarget, true, 0.12, 0.12);
    this.cameras.main.setDeadzone(160, 120);
    this.cameras.main.setRoundPixels(false);
    const listener = (e: GameEvent, isMe: boolean) => this.onEvent(e, isMe);
    this.ctrl.eventListeners.add(listener);
    this.evUnsub = () => this.ctrl.eventListeners.delete(listener);
    this.events.once('shutdown', () => this.evUnsub?.());
    this.onReady?.();
  }

  /** Sous-cadres des textures de terrain (rebord enneigé / corps de pierre) pour les répéter proprement. */
  private prepareTerrainFrames() {
    const add = (key: string, name: string, y0: number, y1: number, x0 = 0, x1 = 0) => {
      const t = this.textures.get(key);
      const src = t.getSourceImage() as HTMLImageElement;
      if (!t.has(name)) t.add(name, 0, x0, y0, (x1 || src.width) - x0, Math.min(y1, src.height) - y0);
    };
    add('ep01:terrain:ground-long', 'top', 0, 140);
    add('ep01:terrain:wall-large', 'cap', 0, 52);
    // corps de pierre sans les bords arrondis ni les tas de neige du bas : se répète sans jour
    add('ep01:terrain:wall-large', 'body', 56, 128, 14, 322);
  }

  /* ------------------------------ construction ----------------------------- */
  private clearZone() {
    for (const o of this.zoneObjects) o.destroy();
    this.zoneObjects = [];
    for (const m of [this.players, this.enemies, this.crates, this.torches, this.levers, this.plates, this.braziers, this.checkpoints, this.gates, this.bridges, this.ladders, this.ice, this.spikes] as Map<string, unknown>[]) m.clear();
    this.exitSprite = null; this.chaseWall = null; this.chaseBody = null; this.chaseFx = null; this.darkness = null; this.lightSpots = [];
  }
  private own<T extends Phaser.GameObjects.GameObject>(o: T): T { this.zoneObjects.push(o); return o; }

  buildZone(index: number) {
    this.clearZone();
    this.builtZone = index;
    const z = this.zone = this.ctrl.zoneDef(index);
    const cam = this.cameras.main;
    cam.setBounds(0, 0, z.width, z.height);
    cam.setBackgroundColor(z.dark ? '#0b0912' : '#1b2440');

    // fond décoratif en parallaxe (aucune collision)
    const bg = this.own(this.add.image(0, 0, z.background).setOrigin(0, 0).setDepth(-100));
    const scale = (VIEW_H * 1.18) / bg.height;
    bg.setScale(scale);
    const bgW = bg.width * scale;
    const range = Math.max(1, z.width - VIEW_W);
    bg.setScrollFactor(Math.max(0, Math.min(1, (bgW - VIEW_W) / range)), 0);
    bg.y = -VIEW_H * 0.1;
    if (z.dark) bg.setTint(0x6a5f86);

    for (const d of z.decor.filter((x) => x.depth !== 'front')) this.decor(d.key, d.x, d.y, d.w, d.flip, -5, d.alpha);
    for (const s of z.solids) this.drawSolid(s.x, s.y, s.w, s.h, s.skin);
    for (const p of z.platforms) this.drawPlatform(p.x, p.y, p.w, p.skin);
    this.buildEntities(z);
    for (const d of z.decor.filter((x) => x.depth === 'front')) this.decor(d.key, d.x, d.y, d.w, d.flip, 40, d.alpha);

    // sortie : porte ou portail
    const ex = z.exit;
    if (ex.kind === 'portal') {
      const glow = this.own(this.add.image(ex.x + ex.w / 2, ex.y + ex.h / 2, 'glow-purple').setScale(2.2).setBlendMode(Phaser.BlendModes.ADD).setDepth(-2));
      this.tweens.add({ targets: glow, alpha: 0.5, scale: 2.6, duration: 1100, yoyo: true, repeat: -1 });
      this.exitSprite = this.own(this.add.image(ex.x + ex.w / 2, ex.y + ex.h, 'ep01:props:portal').setOrigin(0.5, 1).setDisplaySize(ex.w + 60, ex.h + 20).setDepth(-1));
      this.lightSpots.push({ x: ex.x + ex.w / 2, y: ex.y + ex.h / 2, r: 360 });
    } else {
      this.exitSprite = this.own(this.add.image(ex.x + ex.w / 2, ex.y + ex.h + 6, 'ep01:props:door-closed').setOrigin(0.5, 1).setDepth(-1));
      this.exitSprite.setScale((ex.w + 40) / this.exitSprite.width);
    }

    // effets d'ambiance
    if (!z.dark) {
      const snow = this.own(this.add.particles(0, 0, 'flake', {
        x: { min: -100, max: VIEW_W + 100 }, y: -20, lifespan: 7000, speedY: { min: 40, max: z.cold ? 110 : 70 }, speedX: { min: -30, max: z.cold ? -90 : 20 },
        scale: { min: 0.3, max: 1 }, alpha: { min: 0.4, max: 0.9 }, quantity: z.cold ? 3 : 1, frequency: 60,
      }));
      snow.setScrollFactor(0).setDepth(45);
    } else {
      this.darkness = this.own(this.add.renderTexture(0, 0, VIEW_W, VIEW_H).setOrigin(0, 0).setScrollFactor(0).setDepth(42));
    }
    if (z.chase) {
      // front de glace : corps uni + un seul bord dentelé (pas de répétition en colonnes)
      this.chaseBody = this.own(this.add.rectangle(0, 0, 2400, z.height, 0x284a8c, 0.93).setOrigin(1, 0).setDepth(25).setVisible(false));
      this.chaseWall = this.own(this.add.image(0, 0, 'icewall').setOrigin(1, 0).setDisplaySize(256, z.height).setDepth(25).setVisible(false));
      this.chaseFx = this.own(this.add.particles(0, 0, 'shard', { lifespan: 900, speedX: { min: 60, max: 260 }, speedY: { min: -200, max: 60 }, gravityY: 500, scale: { min: 0.6, max: 1.4 }, quantity: 2, frequency: 50, emitting: false }));
      this.chaseFx.setDepth(26);
    }
    this.fxBurst = this.own(this.add.particles(0, 0, 'dust', { lifespan: 500, speed: { min: 40, max: 160 }, scale: { start: 1.2, end: 0 }, alpha: { start: 0.9, end: 0 }, emitting: false })).setDepth(30);
    this.fxShards = this.own(this.add.particles(0, 0, 'shard', { lifespan: 1100, speedX: { min: -220, max: 220 }, speedY: { min: -320, max: -60 }, gravityY: 900, rotate: { min: 0, max: 360 }, scale: { min: 0.6, max: 1.3 }, emitting: false })).setDepth(30);
    this.fxEmbers = this.own(this.add.particles(0, 0, 'ember', { lifespan: 900, speedX: { min: -40, max: 40 }, speedY: { min: -140, max: -40 }, scale: { start: 1, end: 0 }, blendMode: Phaser.BlendModes.ADD, emitting: false })).setDepth(31);

    const me = this.ctrl.me(this.ctrl.lastRenderState);
    const sp = me ? { x: me.x, y: me.y } : { x: z.spawns[0].x, y: z.spawns[0].y - 60 };
    this.camTarget.setPosition(sp.x, sp.y);
    cam.centerOn(sp.x, sp.y);
    cam.fadeIn(450, 20, 8, 40);
  }

  private decor(key: string, x: number, y: number, w?: number, flip?: boolean, depth = -5, alpha = 1) {
    if (!this.textures.exists(key)) return null;
    const img = this.own(this.add.image(x, y, key).setOrigin(0.5, 1).setDepth(depth).setAlpha(alpha).setFlipX(!!flip));
    if (w) img.setScale(w / img.width);
    if (key.includes('torch')) {
      const g = this.own(this.add.image(x, y - img.displayHeight * 0.75, 'glow').setScale(0.9).setBlendMode(Phaser.BlendModes.ADD).setDepth(depth - 1).setAlpha(0.8));
      this.tweens.add({ targets: g, alpha: 0.55, duration: 160 + Math.random() * 120, yoyo: true, repeat: -1 });
      this.lightSpots.push({ x, y: y - img.displayHeight * 0.7, r: 300 });
    }
    return img;
  }

  private drawSolid(x: number, y: number, w: number, h: number, skin: string) {
    if (skin === 'invisible') return;
    if (skin === 'ground') {
      const sc = 0.82;
      const top = this.own(this.add.tileSprite(x, y - 44 * sc, w, 140 * sc, 'ep01:terrain:ground-long', 'top').setOrigin(0, 0).setDepth(2));
      top.setTileScale(sc, sc);
      const depthTop = y - 44 * sc + 140 * sc - 6;
      if (y + h > depthTop) {
        this.own(this.add.rectangle(x + 4, depthTop, w - 8, y + h - depthTop, 0x2a2838).setOrigin(0, 0).setDepth(0.5));
        const body = this.own(this.add.tileSprite(x + 4, depthTop, w - 8, y + h - depthTop, 'ep01:terrain:wall-large', 'body').setOrigin(0, 0).setDepth(1));
        body.setTileScale(0.6, 0.6).setTint(0x7a7890);
      }
      return;
    }
    if (skin === 'stone' || skin === 'wall') {
      const sc = 0.62;
      this.own(this.add.rectangle(x, y + 10, w, Math.max(0, h - 10), 0x2e2c3c).setOrigin(0, 0).setDepth(0.5));
      const body = this.own(this.add.tileSprite(x, y + 10, w, Math.max(0, h - 10), 'ep01:terrain:wall-large', 'body').setOrigin(0, 0).setDepth(1));
      body.setTileScale(sc, sc);
      if (this.zone.dark) body.setTint(0x9a90b8);
      if (y > 210) {
        const cap = this.own(this.add.tileSprite(x - 6, y - 14, w + 12, 52 * sc, 'ep01:terrain:wall-large', 'cap').setOrigin(0, 0).setDepth(2));
        cap.setTileScale(sc, sc);
      }
      return;
    }
    if (skin === 'log') {
      this.own(this.add.image(x + w / 2, y + h, 'ep01:terrain:log').setOrigin(0.5, 1).setDisplaySize(w + 20, h + 20).setDepth(2));
      return;
    }
    if (skin === 'rock') {
      const img = this.own(this.add.image(x + w / 2, y - 12, 'ep01:terrain:rock-large').setOrigin(0.5, 0).setDepth(2));
      img.setDisplaySize(w + 24, Math.max(img.height * ((w + 24) / img.width), 60));
      if (h > 120) {
        const body = this.own(this.add.tileSprite(x + 10, y + 50, w - 20, h - 50, 'ep01:terrain:wall-large', 'body').setOrigin(0, 0).setDepth(1));
        body.setTileScale(0.55, 0.55).setTint(0x8088a8);
      }
      return;
    }
    // repli générique
    this.own(this.add.rectangle(x, y, w, h, 0x3a3650).setOrigin(0, 0).setDepth(1));
  }

  private drawPlatform(x: number, y: number, w: number, skin: string) {
    const pick = (opts: [number, string][]) => opts.find(([max]) => w <= max)?.[1] ?? opts[opts.length - 1][1];
    let key = 'ep01:terrain:wood-large', offY = 14;
    if (skin === 'wood') key = pick([[170, 'ep01:terrain:wood-small'], [300, 'ep01:terrain:wood-medium'], [99999, 'ep01:terrain:wood-large']]);
    else if (skin === 'rock') { key = pick([[150, 'ep01:terrain:rock-small'], [260, 'ep01:terrain:rock-medium'], [99999, 'ep01:terrain:rock-large']]); offY = 16; }
    else if (skin === 'ice') { key = 'ep01:terrain:ice-medium'; offY = 12; }
    else if (skin === 'stone') {
      const t = this.own(this.add.tileSprite(x, y - 12, w, 40, 'ep01:terrain:wall-large', 'cap').setOrigin(0, 0).setDepth(2));
      t.setTileScale(0.62, 0.62);
      return;
    }
    if (w > 500 && skin === 'wood') {
      for (let px = x; px < x + w; px += 400) this.drawPlatform(px, y, Math.min(400, x + w - px), skin);
      return;
    }
    const img = this.own(this.add.image(x + w / 2, y - offY, key).setOrigin(0.5, 0).setDepth(2));
    const s = (w + 20) / img.width;
    img.setScale(s, Math.min(s, 0.9));
  }

  private buildEntities(z: ZoneDef) {
    for (const l of entitiesOf(z, 'ladder')) {
      const key = l.skin === 'rope' ? 'ep01:terrain:ladder-rope' : 'ep01:terrain:ladder-wood';
      this.ladders.set(l.id, this.own(this.add.image(l.x + 20, l.y - 12, key).setOrigin(0.5, 0).setDisplaySize(56, l.h + 12).setDepth(3)));
    }
    for (const g of entitiesOf(z, 'gate')) {
      const img = this.own(this.add.image(g.x - 7, g.y, 'portcullis').setOrigin(0, 0).setDisplaySize(g.w + 14, g.h).setDepth(4));
      this.gates.set(g.id, img);
    }
    for (const d of entitiesOf(z, 'drawbridge')) {
      const img = this.own(this.add.image(d.x, d.y + 2, 'drawbridge').setOrigin(0, 0).setDisplaySize(d.w, 30).setDepth(4));
      const water = this.own(this.add.rectangle(d.x, d.y + 40, d.w, 300, 0x2b4f7a, 0.85).setOrigin(0, 0).setDepth(3));
      this.tweens.add({ targets: water, alpha: 0.7, duration: 1400, yoyo: true, repeat: -1 });
      this.bridges.set(d.id, img);
    }
    for (const k of z.killZones) {
      if (z.entities.some((e) => e.kind === 'drawbridge' && Math.abs(e.x - k.x) < 4)) continue;
      // eau glacée / vide : rendu décoratif seulement (la mortalité est calculée par la simulation)
      const icy = z.cold || z.index === 4;
      const water = this.own(this.add.rectangle(k.x, k.y - 10, k.w, z.height - k.y + 20, icy ? 0x264d7e : 0x0d0a1c, icy ? 0.9 : 0.55).setOrigin(0, 0).setDepth(0));
      if (icy) {
        const shine = this.own(this.add.rectangle(k.x, k.y - 10, k.w, 6, 0xbfe6ff, 0.8).setOrigin(0, 0).setDepth(0));
        this.tweens.add({ targets: [water, shine], alpha: '-=0.15', duration: 1600, yoyo: true, repeat: -1 });
      }
    }
    for (const i of entitiesOf(z, 'fragileIce')) {
      const img = this.own(this.add.image(i.x + i.w / 2, i.y - 10, 'ep01:terrain:ice-medium').setOrigin(0.5, 0).setDepth(3));
      img.setDisplaySize(i.w + 18, ICE_H + 40);
      this.ice.set(i.id, img);
    }
    for (const s of entitiesOf(z, 'spikes')) {
      const t = this.own(this.add.tileSprite(s.x, s.y + SPIKE_H, s.w, 56, 'ep01:terrain:spikes-large').setOrigin(0, 1).setDepth(3));
      t.setTileScale(56 / 98, 56 / 98);
      this.spikes.set(s.id, t);
    }
    for (const p of entitiesOf(z, 'plate')) {
      const w = (p.w ?? 90) + 20;
      const img = this.own(this.add.image(p.x + (p.w ?? 90) / 2, p.y + 4, 'ep01:props:plate-off').setOrigin(0.5, 1).setDepth(5));
      img.setScale(w / img.width);
      this.plates.set(p.id, img);
    }
    for (const l of entitiesOf(z, 'lever')) {
      const img = this.own(this.add.image(l.x, l.y + 4, 'ep01:props:lever-off').setOrigin(0.5, 1).setDepth(5));
      img.setScale(84 / img.width);
      this.levers.set(l.id, img);
    }
    for (const b of entitiesOf(z, 'brazier')) {
      const off = this.own(this.add.image(b.x, b.y + 6, 'ep01:props:campfire-off').setOrigin(0.5, 1).setDepth(5));
      off.setScale(110 / off.width);
      const on = this.own(this.add.image(b.x, b.y + 6, 'ep01:props:campfire-on').setOrigin(0.5, 1).setDepth(5));
      on.setScale(110 / on.width);
      const glow = this.own(this.add.image(b.x, b.y - 40, 'glow').setScale(1.6).setBlendMode(Phaser.BlendModes.ADD).setDepth(4));
      this.tweens.add({ targets: glow, scale: 1.75, alpha: 0.8, duration: 220, yoyo: true, repeat: -1 });
      const embers = this.own(this.add.particles(b.x, b.y - 50, 'ember', { lifespan: 1100, speedX: { min: -25, max: 25 }, speedY: { min: -120, max: -50 }, scale: { start: 0.9, end: 0 }, frequency: 120, blendMode: Phaser.BlendModes.ADD })).setDepth(6);
      this.braziers.set(b.id, { off, on, glow, embers });
    }
    for (const c of entitiesOf(z, 'checkpoint')) {
      const img = this.own(this.add.image(c.x, c.y + 6, 'ep01:props:checkpoint-off').setOrigin(0.5, 1).setDepth(-1));
      img.setScale(120 / img.width);
      this.checkpoints.set(c.id, img);
    }
  }

  /* ------------------------------ mise à jour ------------------------------ */
  update() {
    // temps réel écoulé : le delta « lissé » de Phaser ralentirait la simulation sur une machine lente
    const st = this.ctrl.update(this.game.loop.rawDelta);
    this.ctrl.lastRenderState = st;
    if (!st) return;
    if (st.zone !== this.builtZone) this.buildZone(st.zone);
    const z = this.zone;

    // interrupteurs et mécanismes
    for (const [id, img] of this.plates) img.setTexture(st.switches.has(id) ? 'ep01:props:plate-on' : 'ep01:props:plate-off');
    for (const [id, img] of this.levers) img.setTexture(st.switches.has(id) ? 'ep01:props:lever-on' : 'ep01:props:lever-off');
    for (const [id, b] of this.braziers) {
      const lit = st.switches.has(id);
      b.on.setVisible(lit); b.off.setVisible(!lit); b.glow.setVisible(lit); b.embers.emitting = lit;
    }
    for (const [id, img] of this.checkpoints) img.setTexture(st.cp === id ? 'ep01:props:checkpoint-on' : 'ep01:props:checkpoint-off');
    for (const [id, img] of this.gates) {
      const g = z.entities.find((e) => e.id === id) as Ent<'gate'>;
      const open = (st.gates[id] ?? 0) / 100;
      img.y = g.y - g.h * open;
      img.setCrop(0, (img.height) * open, img.width, img.height * (1 - open));
    }
    for (const [id, img] of this.bridges) img.setAngle(-90 * (1 - (st.gates[id] ?? 0) / 100));
    for (const [id, img] of this.ladders) {
      const l = z.entities.find((e) => e.id === id) as Ent<'ladder'>;
      const active = !l.active || evalCondition(l.active, st.switches);
      img.setAlpha(active ? 1 : 0.18);
    }
    for (const [id, img] of this.ice) {
      const s = st.ice[id];
      if (!s) continue;
      img.setVisible(!s.broken);
      img.setTexture(s.stress > 50 ? 'ep01:terrain:ice-cracked' : 'ep01:terrain:ice-medium');
      img.x = (z.entities.find((e) => e.id === id) as Ent<'fragileIce'>).x + (z.entities.find((e) => e.id === id) as Ent<'fragileIce'>).w / 2 + (s.stress > 50 ? Math.sin(st.tick) * 1.5 : 0);
    }
    for (const [id, t] of this.spikes) {
      const s = z.entities.find((e) => e.id === id) as Ent<'spikes'>;
      let up = 1;
      if (s.period) {
        const ph = (st.tick + (s.offset ?? 0)) % s.period;
        const act = s.activeTicks ?? Math.floor(s.period / 2);
        up = ph < act ? 1 : ph > s.period - 12 ? 0.35 : 0;
      }
      t.y = s.y + SPIKE_H + (1 - up) * 46;
    }
    if (this.exitSprite && z.exit.kind === 'door') {
      const anyNear = st.players.some((p) => p.status === 'alive' && p.x > z.exit.x - 200);
      this.exitSprite.setTexture(anyNear ? 'ep01:props:door-open' : 'ep01:props:door-closed');
    }

    this.syncCrates(st);
    this.syncTorches(st);
    this.syncEnemies(st);
    this.syncPlayers(st);
    this.syncChase(st);
    this.syncCamera(st);
    this.drawDarkness(st);
  }

  private syncCrates(st: RState) {
    const seen = new Set<string>();
    for (const c of st.crates) {
      seen.add(c.id);
      let img = this.crates.get(c.id);
      if (!img) {
        img = this.own(this.add.image(0, 0, 'ep01:props:crate').setOrigin(0, 0).setDepth(8));
        img.setDisplaySize(CRATE_SIZE + 6, CRATE_SIZE + 6);
        this.crates.set(c.id, img);
      }
      img.setPosition(c.x - 3, c.y - 6);
      img.setVisible(!c.carriedBy); // portée : dessinée dans l'animation « carry » du personnage
    }
  }

  private syncTorches(st: RState) {
    for (const t of st.torches) {
      let c = this.torches.get(t.id);
      if (!c) {
        const img = this.add.image(0, 0, 'ep01:props:torch-on').setOrigin(0.5, 1);
        img.setScale(46 / img.width);
        const glow = this.add.image(0, -img.displayHeight * 0.75, 'glow').setScale(1.3).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.85);
        this.tweens.add({ targets: glow, alpha: 0.6, scale: 1.4, duration: 180, yoyo: true, repeat: -1 });
        c = this.own(this.add.container(0, 0, [glow, img]).setDepth(21));
        this.torches.set(t.id, c);
      }
      const holder = t.holder ? st.players.find((p) => p.id === t.holder) : null;
      if (holder) c.setPosition(holder.x + PLAYER_W / 2 + holder.facing * 16, holder.y + PLAYER_H - 22);
      else c.setPosition(t.x, t.y + 4);
      if (Math.random() < 0.3) this.fxEmbers.emitParticleAt(c.x + (Math.random() - 0.5) * 10, c.y - 60, 1);
    }
  }

  private syncEnemies(st: RState) {
    const seen = new Set<string>();
    for (const e of st.enemies) {
      seen.add(e.id);
      const type = (this.zone.entities.find((x) => x.id === e.id) as Ent<'enemy'> | undefined)?.type ?? 'skeleton';
      const stats = ENEMY_STATS[type];
      let s = this.enemies.get(e.id);
      if (!s) {
        const entry = this.manifest.enemies[type];
        s = this.own(this.add.sprite(0, 0, '__DEFAULT').setOrigin(0.5, entry.footY / entry.frameHeight).setDepth(type === 'ice-king' ? 27 : 18));
        if (type === 'ice-king') s.setScale(1.6);
        this.enemies.set(e.id, s);
      }
      s.setPosition(e.x + stats.w / 2, e.y + stats.h);
      s.setFlipX(e.dir < 0);
      const anim = `${type}-${e.alive ? (e.anim === 'attack' ? 'attack' : e.anim === 'idle' ? 'idle' : 'walk') : 'die'}`;
      if (s.anims.currentAnim?.key !== anim) s.play(anim);
      if (type === 'ice-king') s.setVisible(st.chase !== null);
    }
    for (const [id, s] of this.enemies) if (!seen.has(id)) { s.destroy(); this.enemies.delete(id); }
  }

  private playerView(p: RPlayer): PlayerView {
    let v = this.players.get(p.id);
    if (v && v.avatar === p.avatar) return v;
    v?.root.destroy();
    const entry = this.manifest.characters[p.avatar];
    const sprite = this.add.sprite(0, 0, '__DEFAULT').setOrigin(0.5, entry.footY / entry.frameHeight);
    const torch = this.add.image(14, -50, 'ep01:props:torch-on').setOrigin(0.5, 1).setVisible(false);
    torch.setScale(40 / torch.width);
    const color = AVATAR_COLORS[p.avatar] ?? 0xffffff;
    const tag = this.add.text(0, -118, p.name, {
      fontFamily: 'Fredoka, system-ui, sans-serif', fontSize: '15px', color: '#ffffff', stroke: '#1a0f2e', strokeThickness: 4,
    }).setOrigin(0.5, 1);
    tag.setTint(color);
    const ring = this.add.graphics();
    const root = this.own(this.add.container(0, 0, [sprite, torch, ring, tag]).setDepth(p.isMe ? 22 : 20));
    v = { root, sprite, tag, torch, ring, anim: '', avatar: p.avatar };
    this.players.set(p.id, v);
    return v;
  }

  private syncPlayers(st: RState) {
    const seen = new Set<string>();
    for (const p of st.players) {
      seen.add(p.id);
      const v = this.playerView(p);
      const visible = p.status !== 'dead' && p.status !== 'away';
      v.root.setVisible(visible);
      if (!visible) continue;
      v.root.setPosition(p.x + PLAYER_W / 2, p.y + PLAYER_H);
      v.sprite.setFlipX(p.facing < 0);
      v.tag.setText(p.isMe ? `▼ ${p.name}` : p.name);
      // décale les pseudos des joueurs proches pour qu'ils restent lisibles
      const close = st.players.filter((o) => o.id !== p.id && o.status === 'alive' && Math.abs(o.x - p.x) < 70 && o.slot < p.slot).length;
      v.tag.y = -112 - close * 18;
      let anim = `${p.avatar}-${p.anim}`;
      if (p.anim === 'carry' && Math.abs(p.vx) < 15) anim = `${p.avatar}-carry`;
      if (v.anim !== anim) { v.sprite.play(anim); v.anim = anim; }
      if (p.anim === 'carry') v.sprite.anims.timeScale = Math.abs(p.vx) < 15 ? 0 : 1; else v.sprite.anims.timeScale = 1;
      v.sprite.setAlpha(p.invul ? (Math.floor(this.time.now / 90) % 2 ? 0.45 : 1) : 1);
      // le froid bleuit le personnage
      const cold = this.zone.cold ? Math.max(0, 1 - p.warmth / 60) : 0;
      if (cold > 0.05) v.sprite.setTint(Phaser.Display.Color.GetColor(255 - 90 * cold, 255 - 40 * cold, 255)); else v.sprite.clearTint();
      const holdsTorch = !!p.carrying?.startsWith('torch:');
      v.torch.setVisible(false);
      if (holdsTorch) v.torch.setPosition(p.facing * 16, -30);
      // anneau de réanimation
      v.ring.clear();
      if (p.status === 'down') {
        const frac = p.reviveProgress / 78;
        v.ring.lineStyle(5, 0x000000, 0.4).strokeCircle(0, -60, 22);
        v.ring.lineStyle(5, 0x6dff9b, 1).beginPath().arc(0, -60, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac).strokePath();
        v.tag.setText(`${p.name} · F !`);
      }
    }
    for (const [id, v] of this.players) if (!seen.has(id)) { v.root.destroy(); this.players.delete(id); }
  }

  private syncChase(st: RState) {
    if (!this.chaseWall) return;
    const on = st.chase !== null;
    this.chaseWall.setVisible(on);
    this.chaseBody!.setVisible(on);
    if (on) {
      this.chaseWall.x = st.chase! + 40;
      this.chaseBody!.x = st.chase! + 40 - 250;
      this.chaseFx!.emitting = true;
      this.chaseFx!.setPosition(st.chase! + 20, 700);
    } else this.chaseFx!.emitting = false;
  }

  private syncCamera(st: RState) {
    const me = st.players.find((p) => p.isMe);
    if (!me) return;
    let tx = me.x + PLAYER_W / 2, ty = me.y + PLAYER_H / 2 - 60;
    if (me.status === 'dead' || me.status === 'away') {
      // spectateur : suivre un coéquipier vivant
      const mate = st.players.find((p) => !p.isMe && p.status === 'alive');
      if (mate) { tx = mate.x; ty = mate.y - 60; }
    }
    this.camTarget.setPosition(tx + me.facing * 60, ty);
  }

  private drawDarkness(st: RState) {
    if (!this.darkness) return;
    const cam = this.cameras.main;
    const rt = this.darkness;
    rt.clear();
    rt.fill(0x05030a, 0.82);
    const erase = (x: number, y: number, r: number) => {
      const sx = x - cam.scrollX, sy = y - cam.scrollY;
      if (sx < -r || sy < -r || sx > VIEW_W + r || sy > VIEW_H + r) return;
      rt.erase('light', sx - r, sy - r);
    };
    for (const p of st.players) if (p.status === 'alive' || p.status === 'down') erase(p.x + PLAYER_W / 2, p.y + 30, 256);
    for (const l of this.lightSpots) erase(l.x, l.y, 256);
    for (const t of st.torches) erase(t.x, t.y - 50, 256);
  }

  /* -------------------------------- effets -------------------------------- */
  private onEvent(e: GameEvent, isMe: boolean) {
    const settings = getSettings();
    const shake = (ms: number, i: number) => settings.screenShake && this.cameras.main.shake(ms, i);
    const p = e.p ? this.ctrl.lastRenderState?.players.find((x) => x.id === e.p) : null;
    const px = p ? p.x + PLAYER_W / 2 : e.x ?? 0, py = p ? p.y + PLAYER_H : e.y ?? 0;
    switch (e.t) {
      case 'jump': if (isMe) sfx.jump(); this.fxBurst?.explode(5, px, py); break;
      case 'land': if (isMe) sfx.land(); this.fxBurst?.explode(6, px, py); break;
      case 'hurt': if (isMe) { sfx.hurt(); shake(180, 0.008); this.cameras.main.flash(120, 255, 60, 60); } break;
      case 'down': sfx.down(); break;
      case 'dead': if (isMe) shake(300, 0.012); this.fxShards?.explode(12, e.x ?? px, (e.y ?? py) + 40); break;
      case 'revive': sfx.revive(); this.fxEmbers?.explode(20, px, py - 40); break;
      case 'lever': sfx.lever(); break;
      case 'plate': sfx.plate(); break;
      case 'gate': sfx.gate(); break;
      case 'checkpoint': sfx.checkpoint(); this.fxEmbers?.explode(30, e.x ?? 0, (e.y ?? 0) - 100); this.floatText(e.x ?? 0, (e.y ?? 0) - 180, 'Checkpoint !'); break;
      case 'stomp': sfx.stomp(); this.fxBurst?.explode(12, e.x ?? 0, e.y ?? 0); break;
      case 'crack': sfx.crack(); break;
      case 'break': sfx.break(); this.fxShards?.explode(24, e.x ?? 0, e.y ?? 0); break;
      case 'pickup': if (isMe) sfx.pickup(); break;
      case 'lit': sfx.lit(); this.fxEmbers?.explode(40, e.x ?? 0, (e.y ?? 0) - 40); break;
      case 'boost': sfx.boost(); this.fxBurst?.explode(14, px, py); break;
      case 'zone': sfx.zone(); break;
      case 'chase': sfx.chase(); shake(800, 0.006); break;
      case 'wipe': shake(500, 0.01); break;
      case 'victory': sfx.victory(); this.fxEmbers?.explode(80, px || this.zone.exit.x + 100, py || this.zone.exit.y); break;
      case 'freeze': if (isMe) { sfx.freeze(); this.cameras.main.flash(150, 150, 200, 255); } break;
    }
  }

  private floatText(x: number, y: number, text: string) {
    const t = this.own(this.add.text(x, y, text, { fontFamily: 'Fredoka, system-ui', fontSize: '26px', color: '#ffe27a', stroke: '#2a1146', strokeThickness: 6 }).setOrigin(0.5).setDepth(50));
    this.tweens.add({ targets: t, y: y - 60, alpha: 0, duration: 1400, onComplete: () => t.destroy() });
  }
}

