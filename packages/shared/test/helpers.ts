import { BTN, FLOOR, PLAYER_H, PLAYER_W, World, getEpisode, type EpisodeDef, type PlayerState } from '../src/index';

export const B = BTN;
export function ep1(): EpisodeDef { return getEpisode(1)!; }

export function makeWorld(n: number, zone = 0, ep: EpisodeDef = ep1(), opts: { solo?: boolean } = {}) {
  const w = new World(ep, zone, opts);
  const avatars = ['aya', 'nail', 'lea', 'tom'] as const;
  const ids: string[] = [];
  for (let i = 0; i < n; i++) { w.addPlayer('p' + i, i, avatars[i], 'J' + i); ids.push('p' + i); }
  run(w, 30); // laisser tomber au sol
  return { w, ids, p: (i: number) => w.players.get('p' + i)! };
}

/** Avance N ticks ; `inp` renvoie les bits par joueur pour chaque tick. */
export function run(w: World, ticks: number, inp: (t: number) => Record<string, number> = () => ({})) {
  for (let t = 0; t < ticks; t++) w.step(inp(t));
}

/** Place un joueur, pieds en (x, y). */
export function place(p: PlayerState, x: number, y = FLOOR) {
  p.x = x - PLAYER_W / 2; p.y = y - PLAYER_H; p.vx = 0; p.vy = 0; p.onGround = false;
}

export const feet = (p: PlayerState) => p.y + PLAYER_H;
export const cx = (p: PlayerState) => p.x + PLAYER_W / 2;

/** Front montant : appuie sur `bits` pendant `hold` ticks puis relâche. */
export function press(bits: number, hold = 1) { return (t: number) => (t < hold ? bits : 0); }
