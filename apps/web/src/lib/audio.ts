'use client';
import { getSettings } from './profile';

/** Sons synthétisés (WebAudio) : aucun fichier audio n'est fourni dans le pack. */
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
function ac() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    try { ctx = new AudioContext(); master = ctx.createGain(); master.connect(ctx.destination); } catch { return null; }
  }
  if (ctx.state === 'suspended') void ctx.resume();
  master!.gain.value = getSettings().volume;
  return ctx;
}
function tone(freq: number, dur: number, type: OscillatorType = 'square', vol = 0.15, slide = 0) {
  const c = ac(); if (!c || !master || !getSettings().sfx) return;
  const o = c.createOscillator(); const g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, c.currentTime);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), c.currentTime + dur);
  g.gain.setValueAtTime(vol, c.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
  o.connect(g); g.connect(master); o.start(); o.stop(c.currentTime + dur);
}
function noise(dur: number, vol = 0.12, hp = 800) {
  const c = ac(); if (!c || !master || !getSettings().sfx) return;
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
  const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = c.createBufferSource(); s.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
  const g = c.createGain(); g.gain.value = vol;
  s.connect(f); f.connect(g); g.connect(master); s.start();
}
export const sfx = {
  jump: () => tone(420, 0.12, 'square', 0.08, 300),
  land: () => noise(0.06, 0.05, 1500),
  hurt: () => tone(220, 0.25, 'sawtooth', 0.12, -120),
  down: () => tone(300, 0.6, 'triangle', 0.15, -220),
  revive: () => { tone(520, 0.12, 'triangle', 0.12); setTimeout(() => tone(780, 0.2, 'triangle', 0.12), 100); },
  lever: () => { noise(0.08, 0.1, 400); tone(180, 0.1, 'square', 0.06); },
  plate: () => tone(240, 0.08, 'square', 0.06),
  gate: () => noise(0.4, 0.08, 200),
  checkpoint: () => { [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.18, 'triangle', 0.1), i * 90)); },
  stomp: () => tone(160, 0.15, 'square', 0.12, -80),
  crack: () => noise(0.12, 0.12, 2500),
  break: () => noise(0.35, 0.18, 1200),
  pickup: () => tone(660, 0.08, 'triangle', 0.1),
  lit: () => noise(0.5, 0.1, 300),
  boost: () => tone(300, 0.25, 'square', 0.1, 600),
  zone: () => { [392, 523, 659].forEach((f, i) => setTimeout(() => tone(f, 0.15, 'square', 0.07), i * 80)); },
  victory: () => { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.12), i * 140)); },
  click: () => tone(880, 0.04, 'square', 0.05),
  chase: () => tone(110, 0.8, 'sawtooth', 0.12, -40),
  freeze: () => tone(1200, 0.2, 'sine', 0.06, -600),
  // épisode 2 (infiltration)
  spotted: () => { tone(880, 0.09, 'square', 0.08); setTimeout(() => tone(1175, 0.12, 'square', 0.08), 90); },
  alarm: () => { for (let i = 0; i < 4; i++) setTimeout(() => tone(i % 2 ? 660 : 880, 0.22, 'sawtooth', 0.1), i * 230); },
  key: () => tone(1320, 0.04, 'square', 0.05),
  error: () => tone(160, 0.22, 'sawtooth', 0.1, -60),
  hacked: () => { [659, 988, 1319].forEach((f, i) => setTimeout(() => tone(f, 0.1, 'square', 0.07), i * 60)); },
  laser: () => tone(1800, 0.2, 'sawtooth', 0.08, -1400),
  vent: () => noise(0.25, 0.08, 600),
  bark: () => { tone(260, 0.07, 'square', 0.1, -80); setTimeout(() => tone(240, 0.08, 'square', 0.1, -90), 120); },
  deposit: () => { tone(988, 0.06, 'triangle', 0.1); setTimeout(() => tone(1319, 0.12, 'triangle', 0.1), 70); },
};
