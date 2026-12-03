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
  attach() {
    window.addEventListener('keydown', this.kd);
    window.addEventListener('keyup', this.ku);
    window.addEventListener('blur', this.blur);
  }
  detach() {
    window.removeEventListener('keydown', this.kd);
    window.removeEventListener('keyup', this.ku);
    window.removeEventListener('blur', this.blur);
  }
  clear() { this.down.clear(); this.latched = 0; }
  bits(): number {
    if (!this.enabled) return 0;
    let b = this.latched;
    this.latched = 0;
    for (const v of this.down.values()) b |= v;
    return b;
  }
}
