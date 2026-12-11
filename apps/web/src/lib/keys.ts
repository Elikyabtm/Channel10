'use client';
import { BTN } from '@channel10/shared';

/**
 * Clavier : on lit `event.code` (position physique) pour couvrir ZQSD (AZERTY) et WASD (QWERTY),
 * et `event.key` en secours. Espace saute, E interagit, F entraide.
 */
const CODE_MAP: Record<string, number> = {
  KeyA: BTN.left, ArrowLeft: BTN.left,
  KeyD: BTN.right, ArrowRight: BTN.right,
  KeyW: BTN.up, ArrowUp: BTN.up,
  KeyS: BTN.down, ArrowDown: BTN.down,
  Space: BTN.jump,
  KeyE: BTN.interact,
  KeyF: BTN.help,
};
const KEY_MAP: Record<string, number> = { q: BTN.left, z: BTN.up, a: BTN.left, w: BTN.up, d: BTN.right, s: BTN.down, e: BTN.interact, f: BTN.help, ' ': BTN.jump };

/**
 * Manette (disposition « standard » de l'API Gamepad) : stick gauche avec zone morte radiale,
 * croix, A/Croix = saut, X/Carré ou B/Rond = interagir, Y/Triangle = entraide, Start = pause.
 */
const PAD_DEAD = 0.35;
function padBits(): { bits: number; start: boolean } {
  let bits = 0, start = false;
  let pads: (Gamepad | null)[] = [];
  try { pads = navigator.getGamepads?.() ? [...navigator.getGamepads()] : []; } catch { /* API absente */ }
  for (const gp of pads) {
    if (!gp || !gp.connected) continue;
    const btn = (i: number) => !!gp.buttons[i]?.pressed;
    const ax = gp.axes[0] ?? 0, ay = gp.axes[1] ?? 0;
    const mag = Math.hypot(ax, ay);
    if (mag > PAD_DEAD) {
      // une seule direction, l'axe dominant : une diagonale ne compte pas comme deux flèches
      // (le piratage attend une flèche à la fois)
      if (Math.abs(ax) >= Math.abs(ay)) bits |= ax > 0 ? BTN.right : BTN.left;
      else bits |= ay < 0 ? BTN.up : BTN.down;
    }
    if (btn(12)) bits |= BTN.up;
    if (btn(13)) bits |= BTN.down;
    if (btn(14)) bits |= BTN.left;
    if (btn(15)) bits |= BTN.right;
    if (btn(0)) bits |= BTN.jump;
    if (btn(1) || btn(2)) bits |= BTN.interact;
    if (btn(3)) bits |= BTN.help;
    if (btn(9)) start = true;
  }
  return { bits, start };
}

/**
 * Commandes tactiles (components/TouchControls.tsx) : chaque contrôle déclare les boutons qu'il tient.
 * Un appui bref est mémorisé jusqu'au prochain échantillonnage, comme au clavier.
 */
const touchHeld = new Map<string, number>();
let touchLatched = 0;
export function setTouch(id: string, bits: number) {
  const before = touchHeld.get(id) ?? 0;
  touchLatched |= bits & ~before;
  if (bits) touchHeld.set(id, bits); else touchHeld.delete(id);
}
function touchBits(): number {
  let b = touchLatched;
  touchLatched = 0;
  for (const v of touchHeld.values()) b |= v;
  return b;
}
export function clearTouch() { touchHeld.clear(); touchLatched = 0; }

export class Keyboard {
  private down = new Map<string, number>();
  /** Appuis brefs mémorisés jusqu'au prochain échantillonnage (pas de saut « raté » entre deux pas). */
  private latched = 0;
  enabled = true;
  onPause: (() => void) | null = null;
  private kd = (e: KeyboardEvent) => {
    if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) this.onPause?.(); e.preventDefault(); return; }
    if (!this.enabled) return;
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
    const b = CODE_MAP[e.code] ?? KEY_MAP[e.key.toLowerCase()];
    if (b) { if (!e.repeat) this.latched |= b; this.down.set(e.code || e.key, b); e.preventDefault(); }
  };
  private ku = (e: KeyboardEvent) => { this.down.delete(e.code || e.key); };
  private blur = () => this.down.clear();
  /** Start de la manette : surveillé en continu (y compris en pause, pour la quitter). */
  private padRaf = 0;
  private startWas = false;
  private padLoop = () => {
    const { start } = padBits();
    if (start && !this.startWas) this.onPause?.();
    this.startWas = start;
    this.padRaf = requestAnimationFrame(this.padLoop);
  };
  attach() {
    if (typeof requestAnimationFrame === 'function') this.padRaf = requestAnimationFrame(this.padLoop);
    window.addEventListener('keydown', this.kd);
    window.addEventListener('keyup', this.ku);
    window.addEventListener('blur', this.blur);
  }
  detach() {
    cancelAnimationFrame(this.padRaf);
    window.removeEventListener('keydown', this.kd);
    window.removeEventListener('keyup', this.ku);
    window.removeEventListener('blur', this.blur);
  }
  clear() { this.down.clear(); this.latched = 0; clearTouch(); }
  bits(): number {
    if (!this.enabled) return 0;
    let b = this.latched;
    this.latched = 0;
    for (const v of this.down.values()) b |= v;
    return b | padBits().bits | touchBits();
  }
}
