'use client';
import { useEffect, useRef, useState, type PointerEvent as RPE } from 'react';
import { BTN } from '@channel10/shared';
import { setTouch, clearTouch } from '@/lib/keys';

/** Écran tactile sans souris (téléphone, tablette), ou forcé par ?touch=1. */
export function useTouchDevice(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const forced = new URLSearchParams(window.location.search).get('touch');
    if (forced !== null) { setOn(forced === '1'); return; }
    const mq = window.matchMedia('(pointer: coarse)');
    const upd = () => setOn(mq.matches || navigator.maxTouchPoints > 0 && !window.matchMedia('(pointer: fine)').matches);
    upd();
    mq.addEventListener('change', upd);
    return () => mq.removeEventListener('change', upd);
  }, []);
  return on;
}

const DEAD = 18; // px avant de compter une direction

/** Direction du pouce par rapport au centre : axes cardinaux larges, diagonales étroites (une flèche à la fois pour le piratage). */
function dirBits(dx: number, dy: number): number {
  if (Math.hypot(dx, dy) < DEAD) return 0;
  const a = (Math.atan2(dy, dx) * 180) / Math.PI; // 0 = droite, 90 = bas
  const sector = (lo: number, hi: number) => a >= lo && a < hi;
  if (sector(-30, 30)) return BTN.right;
  if (sector(30, 60)) return BTN.right | BTN.down;
  if (sector(60, 120)) return BTN.down;
  if (sector(120, 150)) return BTN.left | BTN.down;
  if (a >= 150 || a < -150) return BTN.left;
  if (sector(-150, -120)) return BTN.left | BTN.up;
  if (sector(-120, -60)) return BTN.up;
  return BTN.right | BTN.up;
}

function Stick() {
  const base = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });
  const pid = useRef<number | null>(null);
  const move = (e: RPE) => {
    const r = base.current!.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let dx = e.clientX - cx, dy = e.clientY - cy;
    const max = r.width / 2 - 10, d = Math.hypot(dx, dy);
    setTouch('stick', dirBits(dx, dy));
    if (d > max) { dx = (dx / d) * max; dy = (dy / d) * max; }
    setKnob({ x: dx, y: dy, active: true });
  };
  const end = (e: RPE) => {
    if (pid.current !== e.pointerId) return;
    pid.current = null; setTouch('stick', 0); setKnob({ x: 0, y: 0, active: false });
  };
  return (
    <div ref={base} className={`tc-stick${knob.active ? ' on' : ''}`} aria-label="Déplacement (glisser)" role="group"
      onPointerDown={(e) => { if (pid.current !== null) return; pid.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); move(e); }}
      onPointerMove={(e) => { if (pid.current === e.pointerId) move(e); }}
      onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
      <span className="tc-arrow up" aria-hidden /><span className="tc-arrow down" aria-hidden />
      <span className="tc-arrow left" aria-hidden /><span className="tc-arrow right" aria-hidden />
      <span className="tc-knob" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
    </div>
  );
}

function Btn({ id, bit, label, sub, cls }: { id: string; bit: number; label: string; sub: string; cls: string }) {
  const [down, setDown] = useState(false);
  const press = (on: boolean) => { setTouch(id, on ? bit : 0); setDown(on); };
  return (
    <button type="button" className={`tc-btn ${cls}${down ? ' on' : ''}`} aria-label={`${sub} (${label})`}
      onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); press(true); }}
      onPointerUp={() => press(false)} onPointerCancel={() => press(false)} onLostPointerCapture={() => press(false)}
      onContextMenu={(e) => e.preventDefault()}>
      <b>{label}</b><small>{sub}</small>
    </button>
  );
}

/** Commandes à l'écran : stick à gauche ; saut, interagir (E) et entraide (F) à droite. */
export function TouchControls() {
  useEffect(() => () => clearTouch(), []);
  return (
    <div className="touch-controls">
      <Stick />
      <div className="tc-buttons">
        <Btn id="help" bit={BTN.help} label="F" sub="Aider" cls="help" />
        <Btn id="act" bit={BTN.interact} label="E" sub="Agir" cls="act" />
        <Btn id="jump" bit={BTN.jump} label="▲" sub="Saut" cls="jump" />
      </div>
    </div>
  );
}

/** Téléphone tenu en portrait : inviter à le tourner (le jeu est en 16:9). */
export function RotateHint() {
  return (
    <div className="rotate-hint" role="status">
      <svg viewBox="0 0 24 24" width="56" height="56" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="7" y="2" width="10" height="20" rx="2" /><path d="M2 12a10 10 0 0 0 5 8.6M22 12A10 10 0 0 0 17 3.4" /><path d="M17 1v3h3M7 23v-3H4" />
      </svg>
      <p>Tournez votre téléphone pour jouer</p>
    </div>
  );
}
