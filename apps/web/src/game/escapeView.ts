import * as Phaser from 'phaser';
import { PLAYER_W, entitiesOf, liftRects, type ZoneDef } from '@channel10/shared';
import type { RState } from './controller';

/*
 * Épisode 3 — The Escape : rendu des mécaniques propres à l'évasion, dessinées en code en attendant
 * les images (voir documentation/IMAGES_EP03.md) : barreaux, monte-charge, terre, fissures, étais,
 * uniforme, lecteur de badge, crochets et cordes, montée des eaux.
 */

type Own = <T extends Phaser.GameObjects.GameObject>(o: T) => T;

interface EscapeSys {
  chain?: { b?: [string, number][] };
  lift?: Record<string, number>;
  dig?: { d: [string, string, number][]; c: string[] };
  disguise?: { u: string[] };
  water?: { y: number; on: number };
  hooks?: { h: [string, number, number, number][] };
}

export class EscapeView {
  private bars = new Map<string, Phaser.GameObjects.Image>();
  private dirt = new Map<string, Phaser.GameObjects.TileSprite>();
  private cracks = new Map<string, { g: Phaser.GameObjects.Graphics; x: number; w: number; y: number }>();
  private uniforms = new Map<string, Phaser.GameObjects.Container>();
  private readers = new Map<string, Phaser.GameObjects.Graphics>();
  private caps = new Map<string, Phaser.GameObjects.Image>();
  private dyn: Phaser.GameObjects.Graphics | null = null;
  private ropes: Phaser.GameObjects.Graphics | null = null;
  private water: Phaser.GameObjects.Rectangle | null = null;
  private surface: Phaser.GameObjects.TileSprite | null = null;
  private zone: ZoneDef | null = null;

  constructor(private scene: Phaser.Scene) {}

  /** Textures dessinées en code (une seule fois). */
  static textures(scene: Phaser.Scene) {
    const tx = scene.textures;
    const gfx = () => scene.make.graphics({}, false);
    if (!tx.exists('ep3-bars')) {
      const w = 40, h = 256, g = gfx();
      for (let x = 2; x < w; x += 12) { g.fillStyle(0x2c2f36, 1).fillRect(x, 0, 8, h); g.fillStyle(0x7d8492, 1).fillRect(x + 1, 0, 2, h); }
      g.fillStyle(0x23262c, 1).fillRect(0, 20, w, 8).fillRect(0, h - 28, w, 8);
      g.fillStyle(0xc9a24a, 1).fillCircle(w / 2, h / 2, 7); g.lineStyle(3, 0x5a4410, 1).strokeCircle(w / 2, h / 2, 7); // l'anneau
      g.generateTexture('ep3-bars', w, h); g.destroy();
    }
    if (!tx.exists('ep3-dirt')) {
      const s = 64, c = tx.createCanvas('ep3-dirt', s, s)!, ctx = c.getContext();
      ctx.fillStyle = '#5a3d25'; ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 70; i++) {
        ctx.fillStyle = ['#6e4b2e', '#46301d', '#7a5a3a', '#3b2818'][i % 4];
        const r = 2 + ((i * 37) % 5);
        ctx.beginPath(); ctx.arc((i * 53) % s, (i * 29) % s, r, 0, Math.PI * 2); ctx.fill();
      }
      c.refresh();
    }
    if (!tx.exists('ep3-beam')) {
      const s = 64, g = gfx();
      g.fillStyle(0x8a5a2b, 1).fillRect(22, 0, 20, s); g.fillStyle(0xa8743f, 1).fillRect(25, 0, 5, s);
      g.fillStyle(0x6b431f, 1).fillRect(4, 0, 56, 10).fillRect(4, s - 10, 56, 10);
      g.lineStyle(2, 0x3b2410, 1).strokeRect(22, 0, 20, s).strokeRect(4, 0, 56, 10).strokeRect(4, s - 10, 56, 10);
      g.generateTexture('ep3-beam', s, s); g.destroy();
    }
    if (!tx.exists('ep3-plate')) {
      const w = 150, h = 24, g = gfx();
      g.fillStyle(0x3a3f48, 1).fillRect(0, 0, w, h); g.fillStyle(0x6c7380, 1).fillRect(0, 0, w, 5);
      g.fillStyle(0xe0b23a, 1); for (let x = 6; x < w; x += 28) g.fillTriangle(x, h, x + 12, 6, x + 24, h);
      g.lineStyle(2, 0x1c1f24, 1).strokeRect(0, 0, w, h);
      g.generateTexture('ep3-plate', w, h); g.destroy();
    }
    if (!tx.exists('ep3-cap')) {
      const g = gfx();
      g.fillStyle(0x1f2b4a, 1).fillRoundedRect(4, 0, 30, 14, 5); g.fillStyle(0x121a2e, 1).fillRect(0, 12, 40, 5);
      g.fillStyle(0xd8b340, 1).fillCircle(19, 7, 3);
      g.generateTexture('ep3-cap', 40, 18); g.destroy();
    }
    if (!tx.exists('ep3-water')) {
      const w = 128, h = 16, g = gfx();
      g.fillStyle(0x7fc3d6, 0.9); for (let x = 0; x < w; x += 32) g.fillEllipse(x + 16, 8, 30, 8);
      g.generateTexture('ep3-water', w, h); g.destroy();
    }
  }

  clear() {
    for (const m of [this.bars, this.dirt, this.cracks, this.uniforms, this.readers, this.caps] as Map<string, unknown>[]) m.clear();
    this.dyn = this.ropes = null; this.water = null; this.surface = null; this.zone = null;
  }

  build(z: ZoneDef, own: Own) {
    this.zone = z;
    const add = this.scene.add;
    for (const b of entitiesOf(z, 'bars')) {
      const img = own(add.image(b.x, b.y, 'ep3-bars').setOrigin(0.5, 1).setDepth(7));
      img.setDisplaySize(40, Math.min(b.h, 420));
      this.bars.set(b.id, img);
    }
    for (const d of entitiesOf(z, 'dirt')) {
      this.dirt.set(d.id, own(add.tileSprite(d.x, d.y, d.w, d.h, 'ep3-dirt').setOrigin(0, 0).setDepth(7)));
    }
    for (const c of entitiesOf(z, 'crack')) {
      const g = own(add.graphics().setDepth(7));
      g.lineStyle(4, 0x1a120b, 1);
      for (let x = c.x + 20; x < c.x + c.w - 20; x += 46) g.lineBetween(x, c.y, x + 14, c.y + 16).lineBetween(x + 14, c.y + 16, x + 6, c.y + 30).lineBetween(x + 14, c.y + 16, x + 30, c.y + 22);
      g.fillStyle(0x8a6a48, 0.6); for (let x = c.x + 10; x < c.x + c.w; x += 60) g.fillTriangle(x, c.y, x + 14, c.y, x + 7, c.y + 10);
      this.cracks.set(c.id, { g, x: c.x, w: c.w, y: c.y });
    }
    for (const u of entitiesOf(z, 'uniform')) {
      // portant : uniforme bleu marine et casquette
      const g = add.graphics();
      g.lineStyle(4, 0x8b9099, 1).lineBetween(-36, -150, 36, -150).lineBetween(0, -150, 0, 0).lineBetween(-22, 0, 22, 0);
      g.fillStyle(0x1f2b4a, 1).fillRoundedRect(-22, -140, 44, 70, 6).fillRect(-18, -72, 15, 44).fillRect(3, -72, 15, 44);
      g.fillStyle(0xd8b340, 1).fillCircle(-10, -122, 4).fillRect(6, -128, 10, 8);
      const cap = add.image(0, -160, 'ep3-cap');
      this.uniforms.set(u.id, own(add.container(u.x, u.y, [g, cap]).setDepth(6)));
    }
    for (const r of entitiesOf(z, 'reader')) {
      const g = own(add.graphics().setDepth(6));
      g.fillStyle(0x6c727d, 1).fillRect(r.x - 4, r.y - 96, 8, 96);
      this.readers.set(r.id, g);
      const box = own(add.graphics().setDepth(6));
      box.fillStyle(0x23272e, 1).fillRoundedRect(r.x - 16, r.y - 132, 32, 44, 5);
      box.lineStyle(2, 0x0b0d10, 1).strokeRoundedRect(r.x - 16, r.y - 132, 32, 44, 5);
      box.fillStyle(0xd0d6de, 1).fillRect(r.x - 9, r.y - 114, 18, 4);
    }
    for (const k of entitiesOf(z, 'hook')) {
      const g = own(add.graphics().setDepth(6));
      g.lineStyle(5, 0x5d626e, 1).lineBetween(k.x, 0, k.x, k.y - 14);
      g.lineStyle(6, 0x9aa1ad, 1).beginPath(); g.arc(k.x, k.y - 2, 11, -Math.PI * 0.1, Math.PI * 1.05, false); g.strokePath();
      g.fillStyle(0x9aa1ad, 1).fillCircle(k.x - 11, k.y - 4, 4);
      const glow = own(add.image(k.x, k.y, 'glow').setScale(0.35).setBlendMode(Phaser.BlendModes.ADD).setDepth(5).setAlpha(0.5));
      this.scene.tweens.add({ targets: glow, alpha: 0.2, duration: 800, yoyo: true, repeat: -1 });
    }
    if (entitiesOf(z, 'lift').length || entitiesOf(z, 'bars').length || entitiesOf(z, 'dirt').length) this.dyn = own(add.graphics().setDepth(9));
    if (entitiesOf(z, 'hook').length) this.ropes = own(add.graphics().setDepth(19));
    if (z.water) {
      this.water = own(add.rectangle(0, z.height, z.width, 10, 0x1d5a6e, 0.62).setOrigin(0, 0).setDepth(26));
      this.surface = own(add.tileSprite(0, z.height, z.width, 16, 'ep3-water').setOrigin(0, 0.5).setDepth(27));
    }
  }

  /** Crate du jeu : quelle texture (étai, sinon la caisse habituelle). */
  static crateTexture(id: string) { return id.startsWith('beam') ? 'ep3-beam' : null; }

  sync(st: RState, time: number) {
    const z = this.zone;
    if (!z) return;
    const sys = st.sys as EscapeSys;
    for (const [id, img] of this.bars) img.setVisible(!st.switches.has(id));
    for (const [id, t] of this.dirt) t.setVisible(!st.switches.has(id));
    const rumbling = new Set(sys.dig?.c ?? []);
    for (const [id, c] of this.cracks) c.g.x = rumbling.has(id) ? Math.sin(time / 25) * 2 : 0;
    const worn = sys.disguise?.u ?? [];
    for (const u of this.uniforms.values()) u.setVisible(worn.length === 0);

    const g = this.dyn;
    if (g) {
      g.clear();
      // monte-charge : plateaux, câble par-dessus la poulie
      for (const l of entitiesOf(z, 'lift')) {
        const [a, b] = liftRects(l, sys.lift?.[l.id] ?? l.top);
        const top = Math.min(l.top, l.bottom) - 300;
        g.lineStyle(4, 0x2a2d33, 1).lineBetween(a.x + a.w / 2, a.y, a.x + a.w / 2, top).lineBetween(a.x + a.w / 2, top, b.x + b.w / 2, top).lineBetween(b.x + b.w / 2, top, b.x + b.w / 2, b.y);
        g.fillStyle(0x6c7380, 1).fillCircle(a.x + a.w / 2, top, 12).fillCircle(b.x + b.w / 2, top, 12);
        for (const r of [a, b]) {
          g.fillStyle(0x3a3f48, 1).fillRect(r.x, r.y, r.w, r.h);
          g.fillStyle(0x6c7380, 1).fillRect(r.x, r.y, r.w, 5);
          g.fillStyle(0xe0b23a, 1); for (let x = r.x + 6; x < r.x + r.w - 20; x += 28) g.fillTriangle(x, r.y + r.h, x + 12, r.y + 6, x + 24, r.y + r.h);
          g.lineStyle(2, 0x1c1f24, 1).strokeRect(r.x, r.y, r.w, r.h);
        }
      }
      // jauges : barreaux qu'on arrache, terre qu'on creuse
      for (const [id, v] of sys.chain?.b ?? []) {
        const b = entitiesOf(z, 'bars').find((e) => e.id === id);
        if (b) this.gauge(g, b.x, b.y - Math.min(b.h, 420) - 18, v / 100, 0xffc23a);
      }
      for (const [, id, v] of sys.dig?.d ?? []) {
        const d = entitiesOf(z, 'dirt').find((e) => e.id === id);
        if (d) this.gauge(g, d.x + d.w / 2, d.y - 16, v / 100, 0xc9935a);
      }
    }
    // cordes des crochets
    if (this.ropes) {
      this.ropes.clear();
      for (const [pid, hx, hy] of sys.hooks?.h ?? []) {
        const p = st.players.find((k) => k.id === pid);
        if (!p) continue;
        this.ropes.lineStyle(4, 0x8a6a3a, 1).lineBetween(hx, hy, p.x + PLAYER_W / 2, p.y + 10);
      }
    }
    // casquette sur la tête du faux gardien
    const seen = new Set<string>();
    for (const pid of worn) {
      const p = st.players.find((k) => k.id === pid);
      if (!p || p.status === 'dead' || p.status === 'away') continue;
      seen.add(pid);
      let cap = this.caps.get(pid);
      if (!cap) { cap = this.scene.add.image(0, 0, 'ep3-cap').setDepth(23); this.caps.set(pid, cap); }
      cap.setPosition(p.x + PLAYER_W / 2 + p.facing * 2, p.y + 4).setFlipX(p.facing < 0);
    }
    for (const [id, cap] of this.caps) if (!seen.has(id)) { cap.destroy(); this.caps.delete(id); }
    // eau
    if (this.water && this.surface && sys.water) {
      const y = Math.min(sys.water.y, z.height + 40);
      this.water.setPosition(0, y).setSize(z.width, Math.max(0, z.height + 60 - y));
      this.surface.setPosition(0, y + Math.sin(time / 300) * 2);
      this.surface.tilePositionX += 0.6;
    }
  }

  destroyCaps() { for (const c of this.caps.values()) c.destroy(); this.caps.clear(); }

  private gauge(g: Phaser.GameObjects.Graphics, cx: number, y: number, frac: number, color: number) {
    const w = 70;
    g.fillStyle(0x000000, 0.6).fillRect(cx - w / 2 - 2, y - 2, w + 4, 11);
    g.fillStyle(color, 1).fillRect(cx - w / 2, y, w * Math.max(0, Math.min(1, frac)), 7);
  }
}
