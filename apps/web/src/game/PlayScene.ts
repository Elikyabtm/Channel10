'use client';
import * as Phaser from 'phaser';
import {
  BALL_ID, CHAIN_CUT, WARDEN, CAMERA_HALF_ANGLE, CRATE_SIZE, DRONE_LIGHT, ENEMY_STATS, GUARD_SIGHT, ICE_H, PLAYER_H, PLAYER_W, SPIKE_H, alertTier, entitiesOf, evalCondition, laserActive,
  type ChainSnap, type EntityDef, type GameEvent, type Rect, type ZoneDef,
} from '@channel10/shared';
import type { GameController, RPlayer, RState } from './controller';
import { createAnimations, createProceduralTextures, queueAssets, skinEntry, skinOwner, type Manifest } from './textures';
import { EscapeView } from './escapeView';
import { sfx } from '@/lib/audio';
import { getSettings } from '@/lib/profile';

export const VIEW_W = 1280;
export const VIEW_H = 720;
const AVATAR_COLORS: Record<string, number> = { aya: 0x5b7cff, nail: 0xff5b6b, lea: 0x4fd16b, tom: 0xffc845 };

type Ent<K extends EntityDef['kind']> = Extract<EntityDef, { kind: K }>;

/** Images des objets communs selon l'habillage de l'épisode (EpisodeDef.art). */
const PROPS: Record<string, Record<string, string>> = {
  ep01: {
    plateOff: 'ep01:props:plate-off', plateOn: 'ep01:props:plate-on', leverOff: 'ep01:props:lever-off', leverOn: 'ep01:props:lever-on',
    cpOff: 'ep01:props:checkpoint-off', cpOn: 'ep01:props:checkpoint-on', doorOpen: 'ep01:props:door-open', doorClosed: 'ep01:props:door-closed',
    portal: 'ep01:props:portal', crate: 'ep01:props:crate', gate: 'portcullis', ladder: 'ep01:terrain:ladder-wood',
  },
  ep02: {
    plateOff: 'ep02:props:pressure-up', plateOn: 'ep02:props:pressure-down', leverOff: 'ep02:props:lever-off', leverOn: 'ep02:props:lever-on',
    cpOff: 'ep02:props:flag-off', cpOn: 'ep02:props:flag-on', doorOpen: 'ep02:props:door-open', doorClosed: 'ep02:props:door-closed',
    portal: 'ep02:props:portal', crate: 'ep02:props:crate', gate: 'ep02:props:gate-lowered', ladder: 'ep02:terrain:ladder',
  },
};
// Hauteur (px de l'image après pipeline) du haut du plancher des passerelles ep02, sous la rambarde.
// À remesurer si les passerelles sont redessinées : première ligne opaque sur plus de 80 % de la largeur sous la rambarde.
const CATWALK_DECK: Record<string, number> = {
  'ep02:terrain:bridge-small': 61,
  'ep02:terrain:bridge-medium': 61,
  'ep02:terrain:bridge-long': 64,
};
/** Terrains de l'épisode 2 dessinés en code : [corps, bord supérieur, liseré]. */
const FLAT_SKINS: Record<string, [number, number, number]> = {
  concrete: [0x474c59, 0x8c93a3, 0x2c3039],
  marble: [0xcfc8bd, 0xf1ece3, 0xb8963e],
  metal: [0x363b45, 0x707986, 0x1e2229],
  dirt: [0x3b2c22, 0x5d4733, 0x241a13],
};
/** Terrains de l'épisode 2 représentés par une image (bureau, palette de billets, tas d'or). */
const IMAGE_SKINS: Record<string, string> = { desk: 'ep02:terrain:desk', pallet: 'ep02:terrain:cash-pallet', goldpile: 'ep02:terrain:gold-pile' };
const LOOT_IMG: Record<string, [string, number]> = { bag: ['ep02:props:loot-bag', 58], gold: ['ep02:props:gold-bar', 46], cash: ['ep02:props:cash', 48] };

interface LaserView { def: Ent<'laser'>; beam: Phaser.GameObjects.Rectangle; core: Phaser.GameObjects.Rectangle; emit: Phaser.GameObjects.Image[] }
interface PanelView { def: Ent<'panel'>; img: Phaser.GameObjects.Image; bar: Phaser.GameObjects.Graphics; bolt: Phaser.GameObjects.Graphics; note: Phaser.GameObjects.Text | null }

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
  private belts: { t: Phaser.GameObjects.TileSprite; speed: number }[] = [];
  private leverBars!: Phaser.GameObjects.Graphics;
  braziers = new Map<string, { off: Phaser.GameObjects.Image; on: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image; embers: Phaser.GameObjects.Particles.ParticleEmitter }>();
  checkpoints = new Map<string, Phaser.GameObjects.Image>();
  gates = new Map<string, Phaser.GameObjects.Image>();
  bridges = new Map<string, Phaser.GameObjects.Image>();
  ladders = new Map<string, Phaser.GameObjects.Image>();
  ice = new Map<string, Phaser.GameObjects.Image>();
  spikes = new Map<string, Phaser.GameObjects.TileSprite>();
  cameraProps = new Map<string, Phaser.GameObjects.Image>();
  lasers = new Map<string, LaserView>();
  terminals = new Map<string, Phaser.GameObjects.Image>();
  panels = new Map<string, PanelView>();
  loot = new Map<string, Phaser.GameObjects.Image>();
  deposits = new Map<string, Phaser.GameObjects.Text>();
  vents = new Map<string, Phaser.GameObjects.Image>();
  /** Fragment de télécommande sur son socle (dessiné en code : aucun visuel fourni). */
  relics = new Map<string, Phaser.GameObjects.Container>();
  cutters = new Map<string, Phaser.GameObjects.Container>();
  /** Chaîne de forçats (épisode 3), redessinée à chaque image. */
  private chainG: Phaser.GameObjects.Graphics | null = null;
  /** Mécaniques de l'épisode 3 (barreaux, monte-charge, terre, uniforme, crochets, eau). */
  private escape = new EscapeView(this);
  marks = new Map<string, Phaser.GameObjects.Text>();
  cones: Phaser.GameObjects.Graphics | null = null;
  police: Phaser.GameObjects.Container | null = null;
  /** Murs pleins de la zone (occultation des cônes de vision). */
  occluders: Rect[] = [];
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
  /* caméra suivie à la main : zone morte, anticipation lissée, lissage exponentiel (indépendant des FPS) */
  private camFocus = { x: 0, y: 0 };
  private camPos = { x: 0, y: 0 };
  private camLook = 0;
  /* sensations : tremblement par « trauma » (décroît en temps réel), étirement des personnages */
  private trauma = 0;
  private shakeT = 0;
  private flashTimes: number[] = [];
  private flashTint?: Phaser.GameObjects.Rectangle;
  private squash = new Map<string, { sx: number; sy: number }>();
  zoneObjects: Phaser.GameObjects.GameObject[] = [];
  private evUnsub: (() => void) | null = null;

  constructor() { super('play'); }

  /** Habillage de l'épisode (préfixe des images) et clé d'un objet commun dans cet habillage. */
  get art() { return this.ctrl.episode.art ?? 'ep01'; }
  private prop(name: string) {
    const k = (PROPS[this.art] ?? PROPS.ep01)[name] ?? PROPS.ep01[name];
    return this.textures.exists(k) ? k : PROPS.ep01[name];
  }

  init(data: { ctrl: GameController; manifest: Manifest; onProgress?: (p: number) => void; onReady?: () => void }) {
    this.ctrl = data.ctrl; this.manifest = data.manifest; this.onProgress = data.onProgress; this.onReady = data.onReady;
  }

  preload() {
    this.load.on('progress', (v: number) => this.onProgress?.(v));
    queueAssets(this, this.manifest, this.art, this.ctrl.episode.skin);
  }

  create() {
    createAnimations(this, this.manifest);
    createProceduralTextures(this);
    EscapeView.textures(this);
    this.prepareTerrainFrames();
    this.camTarget = this.add.zone(0, 0, 2, 2);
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
    for (const m of [this.players, this.enemies, this.crates, this.torches, this.levers, this.plates, this.braziers, this.checkpoints, this.gates, this.bridges, this.ladders, this.ice, this.spikes,
      this.cameraProps, this.lasers, this.terminals, this.panels, this.loot, this.deposits, this.vents, this.marks, this.relics, this.cutters] as Map<string, unknown>[]) m.clear();
    this.escape.destroyCaps(); this.escape.clear();
    this.cones = null; this.police = null; this.occluders = []; this.belts = [];
    this.exitSprite = null; this.chaseWall = null; this.chaseBody = null; this.chaseFx = null; this.darkness = null; this.lightSpots = [];
  }
  private own<T extends Phaser.GameObjects.GameObject>(o: T): T { this.zoneObjects.push(o); return o; }

  buildZone(index: number) {
    this.clearZone();
    this.leverBars = this.own(this.add.graphics().setDepth(30));
    this.builtZone = index;
    const z = this.zone = this.ctrl.zoneDef(index);
    this.chainG = z.chain ? this.own(this.add.graphics().setDepth(18)) : null;
    const cam = this.cameras.main;
    cam.setBounds(0, 0, z.width, z.height);
    cam.setBackgroundColor(z.dark ? '#0b0912' : '#1b2440');
    this.occluders = z.solids.filter((s) => s.skin !== 'invisible' && s.h > 60);

    // fond décoratif en parallaxe (aucune collision)
    const bg = this.own(this.add.image(0, 0, z.background).setOrigin(0, 0).setDepth(-100));
    const scale = (VIEW_H * 1.18) / bg.height;
    bg.setScale(scale);
    const bgW = bg.width * scale;
    const range = Math.max(1, z.width - VIEW_W);
    bg.setScrollFactor(Math.max(0, Math.min(1, (bgW - VIEW_W) / range)), 0);
    bg.y = -VIEW_H * 0.1;
    if (z.dark) bg.setTint(this.art === 'ep01' ? 0x6a5f86 : 0x7d7690);

    for (const d of z.decor.filter((x) => x.depth !== 'front')) this.decor(d.key, d.x, d.y, d.w, d.flip, -5, d.alpha);
    for (const s of z.solids) this.drawSolid(s.x, s.y, s.w, s.h, s.skin);
    for (const p of z.platforms) { this.drawPlatform(p.x, p.y, p.w, p.skin); if (p.belt) this.drawBelt(p.x, p.y, p.w, p.belt); }
    for (const s of z.solids) if (s.belt) this.drawBelt(s.x, s.y, s.w, s.belt);
    this.buildEntities(z);
    for (const d of z.decor.filter((x) => x.depth === 'front')) this.decor(d.key, d.x, d.y, d.w, d.flip, 40, d.alpha);

    // sortie : porte ou portail
    const ex = z.exit;
    if (ex.kind === 'portal') {
      const glow = this.own(this.add.image(ex.x + ex.w / 2, ex.y + ex.h / 2, 'glow-purple').setScale(2.2).setBlendMode(Phaser.BlendModes.ADD).setDepth(-2));
      this.tweens.add({ targets: glow, alpha: 0.5, scale: 2.6, duration: 1100, yoyo: true, repeat: -1 });
      this.exitSprite = this.own(this.add.image(ex.x + ex.w / 2, ex.y + ex.h, this.prop('portal')).setOrigin(0.5, 1).setDepth(-1));
      // ép. 1 : arche étirée sur la zone de sortie ; ép. 2 : ascenseur à l'échelle des héros (environ 2 fois leur taille)
      if (this.art === 'ep01') this.exitSprite.setDisplaySize(ex.w + 60, ex.h + 20); else this.exitSprite.setScale(170 / this.exitSprite.height);
      this.lightSpots.push({ x: ex.x + ex.w / 2, y: ex.y + ex.h / 2, r: 360 });
    } else {
      this.exitSprite = this.own(this.add.image(ex.x + ex.w / 2, ex.y + ex.h + 6, this.prop('doorClosed')).setOrigin(0.5, 1).setDepth(-1));
      this.exitSprite.setScale((ex.w + 40) / this.exitSprite.width);
    }

    // effets d'ambiance : neige (épisode 1), poussière en suspension (banque), obscurité
    const ambience = z.ambience ?? (z.dark ? 'none' : 'snow');
    if (ambience === 'snow') {
      const snow = this.own(this.add.particles(0, 0, 'flake', {
        x: { min: -100, max: VIEW_W + 100 }, y: -20, lifespan: 7000, speedY: { min: 40, max: z.cold ? 110 : 70 }, speedX: { min: -30, max: z.cold ? -90 : 20 },
        scale: { min: 0.3, max: 1 }, alpha: { min: 0.4, max: 0.9 }, quantity: z.cold ? 3 : 1, frequency: 60,
      }));
      snow.setScrollFactor(0).setDepth(45);
    } else if (ambience === 'dust') {
      const dust = this.own(this.add.particles(0, 0, 'dust', {
        x: { min: 0, max: VIEW_W }, y: { min: 0, max: VIEW_H }, lifespan: 6000, speedX: { min: -8, max: 8 }, speedY: { min: -6, max: 6 },
        scale: { min: 0.08, max: 0.22 }, alpha: { start: 0, end: 0.5, ease: 'Sine.easeInOut' }, frequency: 220,
      }));
      dust.setScrollFactor(0).setDepth(45);
    }
    if (z.dark) this.darkness = this.own(this.add.renderTexture(0, 0, VIEW_W, VIEW_H).setOrigin(0, 0).setScrollFactor(0).setDepth(42));
    // cônes de vision (caméras, lampes des gardes, faisceaux des drones) : visibles même dans le noir
    if (this.ctrl.episode.systems?.includes('detection') || this.ctrl.episode.systems?.includes('disguise')) this.cones = this.own(this.add.graphics().setDepth(z.dark ? 43 : 15).setBlendMode(Phaser.BlendModes.ADD));
    if (z.chase && z.chaseSkin === 'police') {
      // poursuite policière : nuit percée de gyrophares rouges et bleus qui avancent avec le front
      this.chaseBody = this.own(this.add.rectangle(0, 0, 2400, z.height, 0x07070f, 0.92).setOrigin(1, 0).setDepth(25).setVisible(false));
      const red = this.add.image(0, -40, 'glow-red').setScale(2.4).setBlendMode(Phaser.BlendModes.ADD);
      const blue = this.add.image(0, 40, 'glow-blue').setScale(2.4).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.2);
      const bar = this.add.rectangle(-30, 0, 60, 16, 0x15151d).setStrokeStyle(2, 0x3a3a48);
      this.police = this.own(this.add.container(0, 760, [red, blue, bar]).setDepth(26).setVisible(false));
      this.tweens.add({ targets: red, alpha: 0.15, duration: 260, yoyo: true, repeat: -1 });
      this.tweens.add({ targets: blue, alpha: 1, duration: 260, yoyo: true, repeat: -1 });
    } else if (z.chase) {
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
    this.camFocus = { x: sp.x, y: sp.y };
    this.camPos = { x: sp.x, y: sp.y };
    this.camLook = 0;
    this.trauma = 0;
    cam.centerOn(sp.x, sp.y);
    this.flashTint = this.own(this.add.rectangle(0, 0, VIEW_W, VIEW_H, 0xffffff, 0).setOrigin(0, 0).setScrollFactor(0).setDepth(60));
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
    if (FLAT_SKINS[skin]) { this.drawFlat(x, y, w, h, skin); return; }
    if (IMAGE_SKINS[skin]) {
      // meuble ou pile servant d'obstacle : l'image couvre le bloc, pieds au sol
      const img = this.own(this.add.image(x + w / 2, y + h + 4, IMAGE_SKINS[skin]).setOrigin(0.5, 1).setDepth(2));
      const sx = (w + 24) / img.width;
      img.setScale(sx, Math.max(sx, (h + 18) / img.height));
      return;
    }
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

  /** Sol, murs et planchers de l'épisode 2 : aplats dessinés en code (béton, marbre, métal, terre). */
  private drawFlat(x: number, y: number, w: number, h: number, skin: string) {
    const [body, top, line] = FLAT_SKINS[skin];
    const g = this.own(this.add.graphics().setDepth(2));
    g.fillStyle(body, 1).fillRect(x, y, w, h);
    g.fillStyle(top, 1).fillRect(x, y, w, 12);
    g.fillStyle(line, 1).fillRect(x, y + 12, w, 3);
    if (skin === 'concrete' || skin === 'dirt') {
      g.fillStyle(line, 0.5);
      for (let px = x + 90; px < x + w; px += 180) g.fillRect(px, y + 15, 3, Math.min(h - 15, 70));
    } else if (skin === 'marble') {
      g.lineStyle(2, 0xa59c8f, 0.5);
      for (let px = x + 40; px < x + w; px += 140) g.lineBetween(px, y + 20, px + 50, y + Math.min(h, 90));
      g.fillStyle(line, 1).fillRect(x, y + 12, w, 4);
    } else if (skin === 'metal') {
      g.fillStyle(0x9aa3b0, 1);
      for (let px = x + 12; px < x + w - 6; px += 40) g.fillCircle(px, y + 6, 2.5);
      if (h > 40) for (let py = y + 50; py < y + h - 10; py += 80) g.fillStyle(line, 0.7).fillRect(x + 6, py, w - 12, 3);
    }
  }

  /** Tapis roulant : chevrons qui défilent dans le sens du tapis, posés sur le plancher. */
  private drawBelt(x: number, y: number, w: number, speed: number) {
    const key = speed > 0 ? 'belt-r' : 'belt-l';
    if (!this.textures.exists(key)) {
      const g = this.make.graphics({}, false);
      g.fillStyle(0x1d2028, 1).fillRect(0, 0, 32, 12);
      g.fillStyle(0xffc23a, 1);
      if (speed > 0) { g.fillTriangle(6, 1, 16, 6, 6, 11); g.fillTriangle(18, 1, 28, 6, 18, 11); }
      else { g.fillTriangle(16, 1, 6, 6, 16, 11); g.fillTriangle(28, 1, 18, 6, 28, 11); }
      g.generateTexture(key, 32, 12); g.destroy();
    }
    const t = this.own(this.add.tileSprite(x, y - 2, w, 12, key).setOrigin(0, 0).setDepth(3).setAlpha(0.95));
    this.belts.push({ t, speed });
  }

  private drawPlatform(x: number, y: number, w: number, skin: string) {
    if (skin === 'catwalk') {
      // passerelle métallique de l'épisode 2 : découpée en tronçons pour garder les proportions
      if (w > 780) { for (let px = x; px < x + w; px += 700) this.drawPlatform(px, y, Math.min(700, x + w - px), skin); return; }
      const key = w <= 250 ? 'ep02:terrain:bridge-small' : w <= 420 ? 'ep02:terrain:bridge-medium' : 'ep02:terrain:bridge-long';
      if (this.textures.exists(key)) {
        // ligne (en px source) où commence le plancher gris : la rambarde jaune doit dépasser au-dessus
        const deck = CATWALK_DECK[key] ?? 0;
        const img = this.own(this.add.image(x + w / 2, y, key).setOrigin(0.5, 0).setDepth(2));
        const sx = (w + 16) / img.width;
        const sy = Math.min(sx, 0.4); // garde-corps à hauteur de taille, structure sous le plancher pas trop épaisse
        img.setScale(sx, sy);
        img.y = y - deck * sy + 1;
        return;
      }
    }
    if (FLAT_SKINS[skin]) { this.drawFlat(x, y, w, 22, skin); return; }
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
      const key = l.skin === 'rope' ? 'ep01:terrain:ladder-rope' : this.prop('ladder');
      this.ladders.set(l.id, this.own(this.add.image(l.x + 20, l.y - 12, key).setOrigin(0.5, 0).setDisplaySize(56, l.h + 12).setDepth(3)));
    }
    for (const g of entitiesOf(z, 'gate')) {
      const key = g.skin === 'door' && this.art !== 'ep01' ? this.prop('doorClosed') : this.prop('gate');
      const img = this.own(this.add.image(g.x - 7, g.y, key).setOrigin(0, 0).setDisplaySize(g.w + 14, g.h).setDepth(4));
      img.setData('door', key === this.prop('doorClosed'));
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
      // ép. 2 : dalle plus massive que la pierre de l'ép. 1, à peine plus large que la zone de pression
      const w = (p.w ?? 90) + (this.art === 'ep01' ? 20 : 6);
      const img = this.own(this.add.image(p.x + (p.w ?? 90) / 2, p.y + 4, this.prop('plateOff')).setOrigin(0.5, 1).setDepth(5));
      img.setScale(w / img.width);
      this.plates.set(p.id, img);
    }
    for (const l of entitiesOf(z, 'lever')) {
      const img = this.own(this.add.image(l.x, l.y + 4, this.prop('leverOff')).setOrigin(0.5, 1).setDepth(5));
      // ép. 1 : levier couché (84 px de large) ; ép. 2 : levier debout, ramené à mi-hauteur d'un héros
      img.setScale(this.art === 'ep01' ? 84 / img.width : 54 / img.height);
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
      const img = this.own(this.add.image(c.x, c.y + 6, this.prop('cpOff')).setOrigin(0.5, 1).setDepth(-1));
      img.setScale(this.art === 'ep01' ? 120 / img.width : 110 / img.height);
      this.checkpoints.set(c.id, img);
    }
    this.buildHeistEntities(z);
    this.escape.build(z, (o) => this.own(o));
  }

  /** Entités des systèmes de l'épisode 2 (caméras, lasers, terminaux, panneaux, butin, dépôts, conduits). */
  private buildHeistEntities(z: ZoneDef) {
    for (const c of entitiesOf(z, 'camera')) {
      const img = this.own(this.add.image(c.x, c.y, 'ep02:props:camera-normal').setOrigin(0.5, 0.35).setDepth(16));
      img.setScale(72 / img.width).setFlipX(c.dir < 0);
      this.cameraProps.set(c.id, img);
    }
    for (const l of entitiesOf(z, 'laser')) {
      const vertical = l.h >= l.w;
      const beam = this.own(this.add.rectangle(l.x - 4, l.y, l.w + 8, l.h, 0xff2a3a, 0.35).setOrigin(0, 0).setBlendMode(Phaser.BlendModes.ADD).setDepth(z.dark ? 43 : 14));
      const core = this.own(this.add.rectangle(l.x + l.w / 2 - 2, l.y, 4, l.h, 0xffd0d4, 0.95).setOrigin(0, 0).setDepth(z.dark ? 43 : 14));
      if (!vertical) { beam.setPosition(l.x, l.y - 4).setSize(l.w, l.h + 8); core.setPosition(l.x, l.y + l.h / 2 - 2).setSize(l.w, 4); }
      const emit: Phaser.GameObjects.Image[] = [];
      const ends = vertical ? [[l.x + l.w / 2, l.y, 90], [l.x + l.w / 2, l.y + l.h, -90]] : [[l.x, l.y + l.h / 2, 0], [l.x + l.w, l.y + l.h / 2, 180]];
      for (const [ex, ey, ang] of ends) {
        const e = this.own(this.add.image(ex, ey, 'ep02:props:laser-on').setDepth(14).setAngle(ang));
        e.setScale(34 / e.width);
        emit.push(e);
      }
      this.lasers.set(l.id, { def: l, beam, core, emit });
    }
    for (const t of entitiesOf(z, 'terminal')) {
      const img = this.own(this.add.image(t.x, t.y + 2, 'ep02:props:panel-off').setOrigin(0.5, 1).setDepth(5));
      img.setScale(54 / img.width);
      this.terminals.set(t.id, img);
    }
    for (const pn of entitiesOf(z, 'panel')) {
      const img = this.own(this.add.image(pn.x, pn.y + 2, 'ep02:props:panel-off').setOrigin(0.5, 1).setDepth(5).setTint(0xffc27a));
      img.setScale(48 / img.width);
      const bar = this.own(this.add.graphics().setDepth(6));
      // éclair : distingue un panneau de sécurité (à activer ensemble) d'un terminal à pirater
      const bolt = this.own(this.add.graphics().setDepth(6));
      bolt.fillStyle(0xffd23f, 1).lineStyle(2, 0x2a1146, 1);
      const bx = pn.x, by = pn.y - img.displayHeight - 30;
      const pts = [{ x: bx + 3, y: by }, { x: bx - 7, y: by + 13 }, { x: bx, y: by + 13 }, { x: bx - 3, y: by + 24 }, { x: bx + 8, y: by + 9 }, { x: bx + 1, y: by + 9 }];
      bolt.fillPoints(pts, true).strokePoints(pts, true);
      // panneau réservé aux grandes équipes : indiqué clairement pour qu'on ne le cherche pas à moins
      const note = pn.minPlayers && pn.minPlayers > 1 ? this.own(this.add.text(pn.x, by - 4, `${pn.minPlayers} joueurs et +`, {
        fontFamily: 'Fredoka, system-ui', fontSize: '16px', color: '#d8d0ff', stroke: '#1a0f2e', strokeThickness: 4,
      }).setOrigin(0.5, 1).setDepth(6)) : null;
      this.panels.set(pn.id, { def: pn, img, bar, bolt, note });
    }
    for (const d of entitiesOf(z, 'deposit')) {
      const g = this.own(this.add.graphics().setDepth(3));
      for (let px = d.x; px < d.x + d.w; px += 28) {
        g.fillStyle(0xf5c542, 0.9).fillRect(px, d.y - 6, 14, 6);
        g.fillStyle(0x1b1b22, 0.9).fillRect(px + 14, d.y - 6, 14, 6);
      }
      const glow = this.own(this.add.rectangle(d.x, d.y - 150, d.w, 144, 0xf5c542, 0.08).setOrigin(0, 0).setDepth(3));
      this.tweens.add({ targets: glow, alpha: 0.4, duration: 900, yoyo: true, repeat: -1 });
      const label = this.own(this.add.text(d.x + d.w / 2, d.y - 170, '', {
        fontFamily: 'Fredoka, system-ui', fontSize: '22px', color: '#ffe27a', stroke: '#1a0f2e', strokeThickness: 5,
      }).setOrigin(0.5, 1).setDepth(44));
      this.deposits.set(d.id, label);
    }
    for (const v of entitiesOf(z, 'vent')) {
      const img = this.own(this.add.image(v.x, v.y + 2, 'ep02:props:vent-closed').setOrigin(0.5, 1).setDepth(3));
      img.setScale(78 / img.width);
      this.vents.set(v.id, img);
    }
    for (const r of entitiesOf(z, 'relic')) {
      // socle en marbre et vitrine, fragment de télécommande (boîtier noir, antenne, voyant rouge)
      const base = this.own(this.add.graphics().setDepth(5));
      const ice = this.art === 'ep01'; // épisode 1 : socle de pierre givrée
      base.fillStyle(ice ? 0x4a5866 : 0x2b2730, 1).fillRect(r.x - 30, r.y - 64, 60, 64);
      base.fillStyle(ice ? 0xdff4ff : 0xd8d0c4, 1).fillRect(r.x - 36, r.y - 70, 72, 10).fillRect(r.x - 34, r.y - 8, 68, 8);
      base.lineStyle(3, 0x1a0f2e, 1).strokeRect(r.x - 30, r.y - 64, 60, 64);
      const glow = this.add.image(0, 0, 'glow-purple').setScale(0.5).setBlendMode(Phaser.BlendModes.ADD);
      const dev = this.add.graphics();
      dev.fillStyle(0x1a1a22, 1).fillRoundedRect(-13, -20, 26, 40, 5);
      dev.lineStyle(3, 0xffc23a, 1).strokeRoundedRect(-13, -20, 26, 40, 5);
      dev.fillStyle(0xff3040, 1).fillCircle(0, -9, 4);
      dev.fillStyle(0x6c6c7c, 1).fillCircle(-5, 4, 3).fillCircle(5, 4, 3).fillCircle(0, 12, 3);
      dev.lineStyle(3, 0x1a1a22, 1).lineBetween(8, -20, 12, -32);
      const c = this.own(this.add.container(r.x, r.y - 98, [glow, dev]).setDepth(6));
      this.tweens.add({ targets: c, y: r.y - 106, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      this.relics.set(r.id, c);
    }
    for (const k of entitiesOf(z, 'cutter')) {
      // pince coupe-boulons sur un établi (épisode 3)
      const bench = this.own(this.add.graphics().setDepth(5));
      bench.fillStyle(0x5a3b22, 1).fillRect(k.x - 50, k.y - 46, 100, 12);
      bench.fillStyle(0x3d2615, 1).fillRect(k.x - 44, k.y - 34, 10, 34).fillRect(k.x + 34, k.y - 34, 10, 34);
      const glow = this.add.image(0, 0, 'glow').setScale(0.45).setBlendMode(Phaser.BlendModes.ADD);
      const img = this.add.image(0, 0, 'cutter');
      const c = this.own(this.add.container(k.x, k.y - 74, [glow, img]).setDepth(6));
      this.tweens.add({ targets: c, y: k.y - 80, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      this.cutters.set(k.id, c);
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
    for (const [id, img] of this.plates) img.setTexture(this.prop(st.switches.has(id) ? 'plateOn' : 'plateOff'));
    for (const [id, img] of this.levers) img.setTexture(this.prop(st.switches.has(id) ? 'leverOn' : 'leverOff'));
    for (const [id, c] of this.relics) c.setVisible(!st.switches.has(id));
    for (const c of this.cutters.values()) c.setVisible(!st.switches.has(CHAIN_CUT));
    // leviers temporisés : jauge qui se vide au-dessus du levier
    this.leverBars.clear();
    for (const [id, left, total] of st.timers) {
      const l = this.zone.entities.find((e) => e.id === id) as Ent<'lever'> | undefined;
      if (!l) continue;
      const frac = Math.max(0, Math.min(1, left / total));
      const bx = l.x - 30, by = l.y - 78;
      this.leverBars.fillStyle(0x000000, 0.55).fillRect(bx - 2, by - 2, 64, 11);
      this.leverBars.fillStyle(frac > 0.3 ? 0xffc23a : 0xff5050, 1).fillRect(bx, by, 60 * frac, 7);
    }
    for (const b of this.belts) b.t.tilePositionX -= (b.speed * this.game.loop.delta) / 1000;
    for (const [id, b] of this.braziers) {
      const lit = st.switches.has(id);
      b.on.setVisible(lit); b.off.setVisible(!lit); b.glow.setVisible(lit); b.embers.emitting = lit;
    }
    for (const [id, img] of this.checkpoints) img.setTexture(this.prop(st.cp === id ? 'cpOn' : 'cpOff'));
    for (const [id, img] of this.gates) {
      const g = z.entities.find((e) => e.id === id) as Ent<'gate'>;
      const open = (st.gates[id] ?? 0) / 100;
      if (img.getData('door')) {
        // porte blindée : elle s'ouvre (image ouverte) au lieu de coulisser
        const tex = this.prop(open > 0.5 ? 'doorOpen' : 'doorClosed');
        if (img.texture.key !== tex) img.setTexture(tex).setDisplaySize(open > 0.5 ? g.w + 60 : g.w + 14, g.h);
        img.setAlpha(open > 0.5 ? 0.85 : 1);
        continue;
      }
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
      this.exitSprite.setTexture(this.prop(anyNear ? 'doorOpen' : 'doorClosed'));
    }

    this.syncCrates(st);
    this.syncTorches(st);
    this.syncHeist(st);
    this.syncEnemies(st);
    this.syncPlayers(st);
    this.drawChain(st);
    this.escape.sync(st, this.time.now);
    this.drawCones(st);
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
        img = this.own(this.add.image(0, 0, c.id === BALL_ID ? 'ball' : EscapeView.crateTexture(c.id) ?? this.prop('crate')).setOrigin(0, 0).setDepth(8));
        img.setDisplaySize(CRATE_SIZE + 6, CRATE_SIZE + 6);
        this.crates.set(c.id, img);
      }
      const carrier = c.carriedBy ? st.players.find((p) => p.id === c.carriedBy) : null;
      // tenue d'épisode : les dessins de portage ont les bras tendus mais vides, la caisse est dessinée ici
      if (carrier && (c.id === BALL_ID || skinOwner(this.manifest, carrier.avatar, this.ctrl.episode.skin).includes('@'))) {
        const size = 52;
        img.setDisplaySize(size, size).setDepth(19).setVisible(carrier.status === 'alive');
        img.setPosition(carrier.x + PLAYER_W / 2 + carrier.facing * 20 - size / 2, carrier.y + PLAYER_H - 44 - size / 2);
        continue;
      }
      img.setDisplaySize(CRATE_SIZE + 6, CRATE_SIZE + 6).setDepth(8);
      img.setPosition(c.x - 3, c.y - 6);
      img.setVisible(!c.carriedBy); // portée : dessinée dans l'animation « carry » de la tenue de base
    }
    // objet retiré (boulet détaché quand la chaîne est coupée)
    for (const [id, img] of this.crates) if (!seen.has(id)) { img.destroy(); this.crates.delete(id); }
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
      const look = type === 'warden' ? 'guard' : type; // gardien de prison : dessin du vigile en attendant le sien
      const entry = this.manifest.enemies[look];
      if (!entry) continue; // ex. police : représentée par les gyrophares de la poursuite
      if (!s) {
        s = this.own(this.add.sprite(0, 0, '__DEFAULT').setOrigin(0.5, entry.footY / entry.frameHeight).setDepth(type === 'ice-king' ? 27 : 18));
        if (type === 'ice-king') s.setScale(1.6);
        this.enemies.set(e.id, s);
      }
      s.setPosition(e.x + stats.w / 2, e.y + stats.h);
      s.setFlipX(e.dir < 0);
      const anim = `${look}-${e.alive ? (e.anim === 'attack' ? 'attack' : e.anim === 'idle' ? 'idle' : 'walk') : 'die'}`;
      if (s.anims.currentAnim?.key !== anim) s.play(anim);
      // ennemis à pose unique (épisode 2) : la marche est suggérée par un balancement en code
      if (entry.anims.walk?.length === 1 && e.alive) {
        const t = this.time.now / 1000 + e.x * 0.01;
        if (stats.flying) { s.y += Math.sin(t * 3) * 6; s.setAngle(Math.sin(t * 2) * 3); }
        else if (e.anim !== 'idle') { s.y -= Math.abs(Math.sin(t * (type === 'dog' ? 14 : 9))) * (type === 'dog' ? 5 : 3); s.setAngle(Math.sin(t * 9) * 2.5); }
        else s.setAngle(0);
      } else s.setAngle(0);
      // point d'exclamation au-dessus d'un ennemi qui repère quelqu'un
      const seeing = (st.sys.detection as { see?: string[] } | undefined)?.see?.includes(e.id) ?? false;
      let mark = this.marks.get(e.id);
      if (seeing && !mark) {
        mark = this.own(this.add.text(0, 0, '!', { fontFamily: 'Fredoka, system-ui', fontSize: '34px', color: '#ff4040', stroke: '#1a0f2e', strokeThickness: 6 }).setOrigin(0.5, 1).setDepth(44));
        this.marks.set(e.id, mark);
      }
      if (mark) { mark.setVisible(seeing && e.alive); mark.setPosition(e.x + stats.w / 2, e.y - 14 + Math.sin(this.time.now / 80) * 3); }
      if (type === 'ice-king') s.setVisible(st.chase !== null);
    }
    for (const [id, s] of this.enemies) if (!seen.has(id)) { s.destroy(); this.enemies.delete(id); }
  }

  /** État des systèmes de l'épisode : caméras, lasers, terminaux, panneaux, butin, dépôts, conduits. */
  private syncHeist(st: RState) {
    const sys = st.sys as {
      detection?: { cam: [string, number][]; see: string[] };
      hacking?: { runs: [string, string, string, number, number][]; holds: [string, number][] };
      panels?: [string, number][];
      loot?: { it: [string, number, number, string, number][]; dep: [string, number, number][] };
    };
    const see = new Set(sys.detection?.see ?? []);
    for (const [id, img] of this.cameraProps) {
      const c = this.zone.entities.find((e) => e.id === id) as Ent<'camera'>;
      const off = c.off && evalCondition(c.off, st.switches);
      img.setTexture(see.has(id) ? 'ep02:props:camera-alert' : 'ep02:props:camera-normal').setAlpha(off ? 0.55 : 1);
    }
    for (const v of this.lasers.values()) {
      const on = laserActive(v.def, st.tick, st.switches);
      const warn = !on && v.def.period ? ((st.tick + (v.def.offset ?? 0)) % v.def.period) > v.def.period - 20 : false;
      v.beam.setVisible(on || warn).setAlpha(on ? 0.32 + Math.sin(this.time.now / 40) * 0.08 : 0.12);
      v.core.setVisible(on);
      for (const e of v.emit) e.setTexture(on ? 'ep02:props:laser-on' : 'ep02:props:laser-off');
    }
    const holds = new Map(sys.hacking?.holds ?? []);
    for (const [id, img] of this.terminals) {
      const open = st.switches.has(id);
      img.setTexture(open ? 'ep02:props:panel-on' : 'ep02:props:panel-off');
      // terminal temporisé : clignote quand il va se refermer
      const h = holds.get(id);
      img.setAlpha(h !== undefined && h < 180 && Math.floor(this.time.now / 150) % 2 ? 0.55 : 1);
    }
    const timers = new Map(sys.panels ?? []);
    for (const [id, v] of this.panels) {
      const synced = st.switches.has(v.def.group);
      const on = synced || st.switches.has(id);
      v.img.setTexture(on ? 'ep02:props:panel-on' : 'ep02:props:panel-off').setTint(synced ? 0xffffff : on ? 0xaaffaa : 0xffc27a);
      v.bar.clear();
      const t = timers.get(id);
      if (t !== undefined && !synced) {
        const n = Math.max(1, st.players.filter((p) => p.status !== 'away').length);
        const frac = Math.min(1, t / (v.def.window * (n === 1 ? 3 : 1)));
        v.bar.fillStyle(0x000000, 0.5).fillRect(v.def.x - 30, v.def.y - 92, 60, 7);
        v.bar.fillStyle(frac > 0.35 ? 0x6dff9b : 0xff5050, 1).fillRect(v.def.x - 30, v.def.y - 92, 60 * frac, 7);
      }
      const unused = (v.def.minPlayers ?? 1) > st.players.filter((p) => p.status !== 'away').length;
      v.img.setAlpha(unused ? 0.3 : 1);
      v.bolt.setVisible(!unused);
      v.note?.setVisible(unused);
    }
    // butin : position du serveur ; celui que je porte suit ma position prédite
    const me = st.players.find((p) => p.isMe);
    const seenLoot = new Set<string>();
    for (const [id, x, y, holder, dep] of sys.loot?.it ?? []) {
      seenLoot.add(id);
      let img = this.loot.get(id);
      const def = this.zone.entities.find((e) => e.id === id) as Ent<'loot'> | undefined;
      const [key, w] = LOOT_IMG[def?.type ?? 'bag'];
      if (!img) { img = this.own(this.add.image(0, 0, key).setOrigin(0.5, 1)); img.setScale(w / img.width); this.loot.set(id, img); }
      const carrier = holder ? st.players.find((p) => p.id === holder) : null;
      if (carrier) img.setPosition(carrier.x + PLAYER_W / 2 - carrier.facing * 10, carrier.y + 18 + 36).setDepth(carrier.isMe ? 23 : 21);
      else img.setPosition(x + 22, y + 36).setDepth(dep ? 4 : 7);
      img.setVisible(!(carrier && carrier.hidden && !carrier.isMe));
      img.setAngle(carrier ? Math.sin(this.time.now / 120) * 4 : 0);
      if (!carrier && !dep && me && Math.abs(me.x - x) < 90) img.setTint(0xfff3b0); else img.clearTint();
    }
    for (const [id, img] of this.loot) if (!seenLoot.has(id)) { img.destroy(); this.loot.delete(id); }
    for (const [id, count, need] of sys.loot?.dep ?? []) {
      const label = this.deposits.get(id);
      if (label) label.setText(count >= need ? 'Butin sécurisé' : `Butin : ${count} / ${need}`).setColor(count >= need ? '#6dff9b' : '#ffe27a');
    }
    for (const [id, img] of this.vents) {
      const v = this.zone.entities.find((e) => e.id === id) as Ent<'vent'>;
      const near = st.players.some((p) => p.status === 'alive' && Math.abs(p.x + PLAYER_W / 2 - v.x) < 70 && Math.abs(p.y + PLAYER_H - v.y) < 60);
      img.setTexture(near ? 'ep02:props:vent-open' : 'ep02:props:vent-closed');
    }
  }

  /** Rayon depuis (x, y) dans la direction `a` (radians), arrêté par le premier mur plein. */
  private ray(x: number, y: number, a: number, range: number) {
    const dx = Math.cos(a), dy = Math.sin(a);
    let d = 0;
    for (; d < range; d += 12) {
      const px = x + dx * d, py = y + dy * d;
      if (py > this.zone.height || this.occluders.some((r) => px > r.x && px < r.x + r.w && py > r.y && py < r.y + r.h)) break;
    }
    return { x: x + dx * Math.min(d, range), y: y + dy * Math.min(d, range) };
  }
  private fan(g: Phaser.GameObjects.Graphics, x: number, y: number, center: number, half: number, range: number, color: number, alpha: number) {
    const pts: { x: number; y: number }[] = [{ x, y }];
    const n = 10;
    for (let i = 0; i <= n; i++) pts.push(this.ray(x, y, center - half + (2 * half * i) / n, range));
    g.fillStyle(color, alpha).fillPoints(pts, true);
  }

  /** Cônes de vision : caméras (angle diffusé par le serveur), lampes des gardes, faisceaux des drones. */
  private drawCones(st: RState) {
    const g = this.cones;
    if (!g) return;
    g.clear();
    const det = st.sys.detection as { cam: [string, number][]; see: string[] } | undefined;
    const see = new Set(det?.see ?? []);
    const angles = new Map(det?.cam ?? []);
    const tier = alertTier((st.sys.alert as { lv?: number } | undefined)?.lv ?? 0);
    const D = Math.PI / 180;
    const dim = this.zone.dark ? 0.6 : 1; // dans le noir, le cône est dessiné au-dessus de l'obscurité : plus discret
    for (const c of entitiesOf(this.zone, 'camera')) {
      if (c.off && evalCondition(c.off, st.switches)) continue;
      const a = (angles.get(c.id) ?? c.angle) * D;
      const center = c.dir > 0 ? a : Math.PI - a;
      this.fan(g, c.x, c.y, center, CAMERA_HALF_ANGLE * D, c.range, see.has(c.id) ? 0xff2a2a : 0xffe680, (see.has(c.id) ? 0.34 : 0.2) * dim);
    }
    for (const e of st.enemies) {
      if (!e.alive) continue;
      const type = (this.zone.entities.find((x) => x.id === e.id) as Ent<'enemy'> | undefined)?.type;
      const stats = type ? ENEMY_STATS[type] : null;
      if (!stats) continue;
      const ex = e.x + stats.w / 2;
      if (type === 'guard') {
        const range = tier >= 2 ? GUARD_SIGHT.rangeAlert : GUARD_SIGHT.range;
        this.fan(g, ex + e.dir * 10, e.y + 24, e.dir > 0 ? 0.12 : Math.PI - 0.12, GUARD_SIGHT.halfAngle * D, range, see.has(e.id) ? 0xff3030 : 0xfff2a0, see.has(e.id) ? 0.3 : 0.16);
      } else if (type === 'warden') {
        // gardien de prison : champ de vision à hauteur d'homme, devant lui (un détenu sans uniforme y est repéré)
        const y = e.y + stats.h, x0 = ex + e.dir * 10, x1 = ex + e.dir * WARDEN.sight;
        g.fillStyle(0xfff2a0, 0.14).fillPoints([{ x: x0, y: e.y + 20 }, { x: x1, y: y - WARDEN.height }, { x: x1, y }, { x: x0, y }], true);
      } else if (type === 'drone') {
        const top = e.y + stats.h;
        const l = this.ray(ex - DRONE_LIGHT.halfWidth, top, Math.PI / 2, DRONE_LIGHT.depth);
        const r = this.ray(ex + DRONE_LIGHT.halfWidth, top, Math.PI / 2, DRONE_LIGHT.depth);
        g.fillStyle(see.has(e.id) ? 0xff3030 : 0x9fe8ff, see.has(e.id) ? 0.3 : 0.16)
          .fillPoints([{ x: ex - 14, y: top }, { x: ex + 14, y: top }, r, l], true);
      }
    }
  }

  private playerView(p: RPlayer): PlayerView {
    let v = this.players.get(p.id);
    if (v && v.avatar === p.avatar) return v;
    v?.root.destroy();
    // tenue de l'épisode si elle existe (même héros, vêtements différents), sinon tenue de base
    const entry = skinEntry(this.manifest, p.avatar, this.ctrl.episode.skin);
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

  /** Chaîne de forçats : maillons entre les chevilles (et l'anneau du boulet), qui pendent quand elle est lâche. */
  private drawChain(st: RState) {
    const g = this.chainG;
    if (!g) return;
    g.clear();
    const snap = st.sys.chain as ChainSnap | undefined;
    if (!snap || snap.cut) return;
    const point = (id: string): { x: number; y: number } | null => {
      if (id.startsWith('crate:')) {
        const c = st.crates.find((k) => 'crate:' + k.id === id);
        return c ? { x: c.x + CRATE_SIZE / 2, y: c.y + 8 } : null;
      }
      const p = st.players.find((k) => k.id === id);
      return p && p.status !== 'dead' && p.status !== 'away' ? { x: p.x + PLAYER_W / 2, y: p.y + PLAYER_H - 10 } : null;
    };
    for (const [a, b, len] of snap.l) {
      const p0 = point(a), p1 = point(b);
      if (!p0 || !p1) continue;
      const d = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      const sag = Math.max(0, len - d) * 0.55 + 3;
      const mx = (p0.x + p1.x) / 2, my = (p0.y + p1.y) / 2 + sag;
      const n = Math.max(6, Math.round((d + sag) / 9));
      const pts: { x: number; y: number }[] = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n, u = 1 - t;
        pts.push({ x: u * u * p0.x + 2 * u * t * mx + t * t * p1.x, y: u * u * p0.y + 2 * u * t * my + t * t * p1.y });
      }
      g.lineStyle(8, 0x1c1d22, 1);
      g.strokePoints(pts, false);
      // maillons : un trait clair sur deux
      g.lineStyle(4, 0xb4bac6, 1);
      for (let i = 0; i < pts.length - 1; i += 2) g.lineBetween(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
      g.lineStyle(2, 0x5d626e, 1);
      for (let i = 1; i < pts.length - 1; i += 2) g.lineBetween(pts[i].x, pts[i].y - 1.5, pts[i + 1].x, pts[i + 1].y - 1.5);
      // anneaux aux chevilles
      g.lineStyle(3, 0x2a2d35, 1).strokeCircle(p0.x, p0.y, 5).strokeCircle(p1.x, p1.y, 5);
    }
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
      const owner = skinOwner(this.manifest, p.avatar, this.ctrl.episode.skin);
      let anim = `${owner}-${p.anim}`;
      if (!this.anims.exists(anim)) anim = `${owner}-idle`;
      if (v.anim !== anim) { v.sprite.play(anim); v.anim = anim; }
      // dans un conduit : invisible pour les autres, silhouette pour soi ; accroupi : tassé
      const inVent = p.busy && p.hidden && p.anim !== 'hack';
      if (inVent && !p.isMe) { v.root.setVisible(false); continue; }
      // étirement / écrasement : revient vers 1 en ~0,15 s (temps réel)
      const sq = this.squash.get(p.id);
      let qx = 1, qy = 1;
      if (sq) {
        const k = 1 - Math.exp(-18 * Math.min(0.1, this.game.loop.rawDelta / 1000));
        sq.sx += (1 - sq.sx) * k; sq.sy += (1 - sq.sy) * k;
        if (Math.abs(sq.sx - 1) < 0.01 && Math.abs(sq.sy - 1) < 0.01) this.squash.delete(p.id);
        else { qx = sq.sx; qy = sq.sy; }
      }
      v.sprite.setScale(qx, (p.anim === 'crouch' ? 0.8 : 1) * qy);
      if (p.anim === 'carry') v.sprite.anims.timeScale = Math.abs(p.vx) < 15 ? 0 : 1; else v.sprite.anims.timeScale = 1;
      v.sprite.setAlpha(inVent ? 0.25 : p.hidden ? 0.5 : p.invul ? (Math.floor(this.time.now / 90) % 2 ? 0.45 : 1) : 1);
      v.tag.setAlpha(p.hidden ? 0.5 : 1);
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
    if (this.police) {
      const on = st.chase !== null;
      this.police.setVisible(on); this.chaseBody!.setVisible(on);
      if (on) { this.police.x = st.chase! + 30; this.chaseBody!.x = st.chase! - 10; }
      return;
    }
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
    this.camTarget.setPosition(tx, ty);
    // temps réel écoulé (s), borné pour ne pas sauter après un onglet en arrière-plan
    const dt = Math.min(0.1, this.game.loop.rawDelta / 1000);
    const k = (rate: number) => 1 - Math.exp(-rate * dt);
    // anticipation : on regarde devant soi, sans à-coup quand on se retourne
    this.camLook += (me.facing * 60 - this.camLook) * k(4);
    // zone morte (160 × 120) : le cadrage ne bouge que si la cible en sort
    const DZ_X = 80, DZ_Y = 60;
    const gx = tx + this.camLook, gy = ty;
    const ox = gx - this.camFocus.x, oy = gy - this.camFocus.y;
    if (Math.abs(ox) > DZ_X) this.camFocus.x += ox - Math.sign(ox) * DZ_X;
    if (Math.abs(oy) > DZ_Y) this.camFocus.y += oy - Math.sign(oy) * DZ_Y;
    this.camPos.x += (this.camFocus.x - this.camPos.x) * k(8);
    this.camPos.y += (this.camFocus.y - this.camPos.y) * k(8);
    // tremblement : trauma² × sinus à fréquences sans rapport (pas de bruit image par image)
    let sx = 0, sy = 0;
    if (this.trauma > 0) {
      const strength = getSettings().shakeStrength;
      this.trauma = Math.max(0, this.trauma - 1.3 * dt);
      this.shakeT += dt * 30;
      const a = this.trauma * this.trauma * strength;
      sx = 14 * a * Math.sin(this.shakeT * 1.7);
      sy = 10 * a * Math.sin(this.shakeT * 2.3 + 1);
    }
    this.cameras.main.centerOn(this.camPos.x + sx, this.camPos.y + sy);
  }

  /** Ajoute du « trauma » de caméra (0..1, cumulatif, plafonné). */
  private addTrauma(a: number) { this.trauma = Math.min(1, this.trauma + a); }

  /**
   * Éclair d'écran. Jamais plus de 3 par seconde (WCAG 2.3.1) ; avec « Réduire les flashs »,
   * une teinte légère et brève remplace l'éclair plein écran.
   */
  private flash(ms: number, r: number, g: number, b: number) {
    const now = this.time.now;
    this.flashTimes = this.flashTimes.filter((t) => now - t < 1000);
    if (this.flashTimes.length >= 3) return;
    this.flashTimes.push(now);
    if (!getSettings().reduceFlash) { this.cameras.main.flash(ms, r, g, b); return; }
    const t = this.flashTint;
    if (!t) return;
    this.tweens.killTweensOf(t);
    t.setFillStyle(Phaser.Display.Color.GetColor(r, g, b), 0.18);
    this.tweens.add({ targets: t, fillAlpha: 0, duration: ms * 2, ease: 'Sine.easeOut' });
  }

  /** Étirement (saut) ou écrasement (atterrissage) d'un personnage, purement visuel. */
  private pop(id: string, sx: number, sy: number) { this.squash.set(id, { sx, sy }); }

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
    // anciens appels (durée, intensité Phaser) convertis en trauma
    const shake = (_ms: number, i: number) => this.addTrauma(Math.min(0.8, i * 45));
    const p = e.p ? this.ctrl.lastRenderState?.players.find((x) => x.id === e.p) : null;
    const px = p ? p.x + PLAYER_W / 2 : e.x ?? 0, py = p ? p.y + PLAYER_H : e.y ?? 0;
    switch (e.t) {
      case 'jump': if (isMe) sfx.jump(); this.fxBurst?.explode(5, px, py); if (e.p) this.pop(e.p, 0.86, 1.14); break;
      case 'land': if (isMe) sfx.land(); this.fxBurst?.explode(6, px, py); if (e.p) this.pop(e.p, 1.18, 0.84); break;
      case 'hurt': if (isMe) { sfx.hurt(); shake(180, 0.008); this.flash(120, 255, 60, 60); } break;
      case 'down': sfx.down(); break;
      case 'dead': if (isMe) shake(300, 0.012); this.fxShards?.explode(12, e.x ?? px, (e.y ?? py) + 40); break;
      case 'revive': sfx.revive(); this.fxEmbers?.explode(20, px, py - 40); break;
      case 'lever':
        sfx.lever();
        // verrou du coffre : sans ce message, rien ne bouge à l'écran (la porte est déjà ouverte)
        if (e.e === 'lk') this.floatText(e.x ?? px, (e.y ?? py) - 130, 'Porte bloquée ouverte !', '#6dff9b');
        break;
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
      case 'freeze': if (isMe) { sfx.freeze(); this.flash(150, 150, 200, 255); } break;
      // épisode 2
      case 'spotted': sfx.spotted(); this.floatText(e.x ?? px, (e.y ?? py) - 30, 'Repéré !', '#ff6060'); break;
      case 'alarm': sfx.alarm(); shake(700, 0.01); this.flash(300, 255, 30, 30); this.floatText(this.cameras.main.midPoint.x, this.cameras.main.midPoint.y - 120, 'ALARME !', '#ff4040'); break;
      case 'laser': sfx.laser(); if (isMe) this.flash(120, 255, 40, 60); break;
      case 'hack': if (isMe) sfx.key(); break;
      case 'hackfail': sfx.error(); if (isMe) shake(160, 0.006); break;
      case 'relic':
        if (this.art === 'ep01') { sfx.chase(); shake(700, 0.01); this.flash(260, 140, 220, 255); this.floatText(e.x ?? px, (e.y ?? py) - 140, 'Fragment récupéré… le Roi de glace s\'éveille !', '#9fe4ff'); }
        else { sfx.alarm(); shake(600, 0.008); this.flash(260, 255, 30, 30); this.floatText(e.x ?? px, (e.y ?? py) - 140, 'Fragment récupéré… ALARME !', '#ff4040'); }
        break;
      // épisode 3
      case 'cut': sfx.hacked(); shake(250, 0.006); this.floatText(e.x ?? px, (e.y ?? py) - 120, 'Chaîne coupée ! Vous êtes libres', '#ffe27a'); break;
      case 'pull': sfx.lever(); shake(120, 0.004); break;
      case 'tear': sfx.break(); shake(320, 0.009); this.fxShards?.explode(18, e.x ?? px, e.y ?? py); this.floatText(e.x ?? px, (e.y ?? py) - 120, 'Barreaux arrachés !', '#ffe27a'); break;
      case 'hookon': if (isMe) sfx.pickup(); break;
      case 'hookoff': if (isMe) sfx.jump(); break;
      case 'dig': this.fxBurst?.explode(4, e.x ?? px, e.y ?? py); break;
      case 'dug': sfx.break(); this.fxBurst?.explode(16, e.x ?? px, e.y ?? py); break;
      case 'rocks':
        if (e.e?.endsWith(':fall')) { sfx.break(); shake(400, 0.01); this.fxShards?.explode(30, e.x ?? px, e.y ?? py); }
        else { sfx.crack(); shake(200, 0.004); this.floatText(e.x ?? px, (e.y ?? py) + 40, 'Ça va s\'effondrer !', '#ffb36b'); }
        break;
      case 'disguise': sfx.pickup(); if (e.e) this.floatText(e.x ?? px, (e.y ?? py) - 190, 'Déguisé en gardien', '#c9d3ff'); break;
      case 'caught': sfx.spotted(); shake(500, 0.01); this.floatText(e.x ?? px, (e.y ?? py) - 30, 'Halte ! Retour en cellule', '#ff6060'); break;
      case 'badge':
        if (e.e) { sfx.hacked(); this.floatText(e.x ?? px, (e.y ?? py) - 150, 'Badge accepté', '#6dff9b'); }
        else { sfx.error(); if (isMe) this.floatText(px, py - 130, 'Badge de gardien requis', '#ff6060'); }
        break;
      case 'drown': if (isMe) { this.flash(250, 40, 120, 200); } this.floatText(e.x ?? px, (e.y ?? py) - 30, 'Glou glou…', '#9fe8ff'); break;
      case 'catch': sfx.land(); shake(160, 0.005); if (isMe) this.floatText(px, py - 120, 'Retenu !', '#c9d3ff'); break;
      case 'hacked': sfx.hacked(); this.floatText(e.x ?? px, (e.y ?? py) - 110, 'Piraté !', '#6dff9b'); break;
      case 'panel': sfx.lever(); break;
      case 'sync': sfx.hacked(); this.floatText(e.x ?? px, (e.y ?? py) - 110, 'Panneaux synchronisés !', '#6dff9b'); break;
      case 'deposit': sfx.deposit(); this.floatText(e.x ?? px, (e.y ?? py) - 120, '+1', '#ffe27a'); break;
      case 'vent': if (e.e === 'full') { if (isMe) this.floatText(px, py - 130, 'Trop chargé !', '#ffb36b'); } else sfx.vent(); break;
      case 'bark': sfx.bark(); this.floatText(e.x ?? px, (e.y ?? py) - 20, 'Ouaf !', '#ffb36b'); break;
    }
  }

  private floatText(x: number, y: number, text: string, color = '#ffe27a') {
    const t = this.own(this.add.text(x, y, text, { fontFamily: 'Fredoka, system-ui', fontSize: '26px', color, stroke: '#2a1146', strokeThickness: 6 }).setOrigin(0.5).setDepth(50));
    this.tweens.add({ targets: t, y: y - 60, alpha: 0, duration: 1400, onComplete: () => t.destroy() });
  }
}

