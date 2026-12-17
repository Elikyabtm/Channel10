import { DT, PHYS, PLAYER_H, PLAYER_W } from './constants';
import { BTN, type MoveState, type Rect } from './types';
/** Décalage latéral max (px) pour passer l'arête d'un plafond pendant un saut. */
const CORNER_NUDGE = 10;

export interface SolidRef extends Rect { ref?: string }

/** Géométrie de collision vue par un corps au tick courant. */
export interface Collider {
  solids: SolidRef[];
  /** Plateformes traversables par le bas (incluant les têtes des autres joueurs). */
  platforms: SolidRef[];
  ladders: Rect[];
  /** Callback optionnel (serveur) : pousser une caisse. Renvoie le déplacement accepté. */
  push?: (ref: string, dx: number) => number;
}

export const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

export const contains = (r: Rect, x: number, y: number) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

export const center = (r: Rect) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

export function approach(v: number, target: number, delta: number) {
  return v < target ? Math.min(v + delta, target) : Math.max(v - delta, target);
}

export interface MoveOpts {
  speedFactor?: number;
  jumpFactor?: number;
  w?: number;
  h?: number;
  /** Haut ne fait pas sauter (pendu à la chaîne : Haut sert à y grimper). */
  noUpJump?: boolean;
}

export interface MoveResult { jumped: boolean; landed: boolean; groundRef: string | null; bumpedHead: boolean }

/**
 * Avance un corps contrôlé (joueur) d'un pas fixe. Fonction pure par rapport à `col`,
 * utilisée à l'identique par le serveur (autorité) et le client (prédiction).
 */
export function stepPlayerMovement(s: MoveState, bits: number, col: Collider, opts: MoveOpts = {}): MoveResult {
  const w = opts.w ?? PLAYER_W;
  const h = opts.h ?? PLAYER_H;
  const sf = opts.speedFactor ?? 1;
  const jf = opts.jumpFactor ?? 1;
  const left = (bits & BTN.left) !== 0;
  const right = (bits & BTN.right) !== 0;
  const up = (bits & BTN.up) !== 0;
  const down = (bits & BTN.down) !== 0;
  // prise d'échelle : tout le corps compte (une sonde de 8 px au centre ratait l'échelle quand le
  // personnage, visuellement dessus, s'arrêtait sur son bord ; Haut le faisait alors sauter)
  const body0 = { x: s.x + 2, y: s.y, w: w - 4, h: h + 2 };
  const onLadder = col.ladders.some((l) => overlaps(body0, l));
  // Haut (Z/W/↑) sert aussi de saut hors des échelles
  const jumpish = (b: number) => (b & BTN.jump) !== 0 || ((b & BTN.up) !== 0 && !onLadder && !opts.noUpJump);
  const jump = jumpish(bits);
  const jumpPressed = jump && !jumpish(s.prevBits);
  const res: MoveResult = { jumped: false, landed: false, groundRef: null, bumpedHead: false };

  const dir = (right ? 1 : 0) - (left ? 1 : 0);
  if (dir !== 0) s.facing = dir as 1 | -1;

  // --- Échelles
  const body = { x: s.x, y: s.y, w, h };
  const ladder = col.ladders.find((l) => overlaps(body0, l));
  if (ladder && !s.climbing && (up || (down && (!s.onGround || ladder.y >= s.y + h - 6)))) {
    s.climbing = true;
    // on s'aligne sur l'échelle (sauf si un mur l'empêche)
    const cx = ladder.x + ladder.w / 2 - w / 2;
    if (!col.solids.some((b) => overlaps({ x: cx, y: s.y, w, h }, b))) s.x = cx;
  }
  if (!ladder) s.climbing = false;

  if (jumpPressed) s.jumpBuffer = PHYS.jumpBufferTicks;
  else if (s.jumpBuffer > 0) s.jumpBuffer--;

  if (s.climbing && ladder) {
    s.vx = dir * PHYS.climbSpeed * 0.6;
    s.vy = ((down ? 1 : 0) - (up ? 1 : 0)) * PHYS.climbSpeed;
    // ne pas grimper au-dessus du sommet de l'échelle : on y reste posé
    if (s.y + h + s.vy * DT < ladder.y && s.vy < 0) s.vy = (ladder.y - (s.y + h)) / DT;
    if (s.jumpBuffer > 0) {
      s.climbing = false;
      s.jumpBuffer = 0;
      s.vy = -PHYS.jumpVel * 0.8 * jf;
      res.jumped = true;
    }
  } else {
    const target = dir * PHYS.runSpeed * sf;
    const accel = s.onGround ? (dir !== 0 ? PHYS.groundAccel : PHYS.groundDecel) : PHYS.airAccel;
    s.vx = approach(s.vx, target, accel * DT);

    if (s.jumpBuffer > 0 && (s.onGround || s.coyote > 0)) {
      s.vy = -PHYS.jumpVel * jf;
      s.jumpBuffer = 0;
      s.coyote = 0;
      s.onGround = false;
      s.noCut = false;
      res.jumped = true;
    }
    if (s.vy >= 0) s.noCut = false;
    const g = s.vy < 0 && !jump && !s.noCut ? PHYS.gravity * PHYS.jumpCutGravity : PHYS.gravity;
    s.vy = Math.min(s.vy + g * DT, PHYS.maxFall);
  }

  // --- Axe X
  const dx = s.vx * DT;
  s.x += dx;
  for (const r of col.solids) {
    body.x = s.x; body.y = s.y;
    if (!overlaps(body, r)) continue;
    if (r.ref && col.push && s.onGround && Math.abs(dx) > 0) {
      const want = dx > 0 ? s.x + w - r.x : s.x - (r.x + r.w);
      const moved = col.push(r.ref, want);
      r.x += moved;
      body.x = s.x;
      if (!overlaps(body, r)) { s.vx = Math.sign(s.vx) * Math.min(Math.abs(s.vx), PHYS.pushSpeed); continue; }
    }
    if (dx > 0) s.x = r.x - w;
    else if (dx < 0) s.x = r.x + r.w;
    else {
      // chevauchement sans mouvement horizontal (porte qui se ferme…) : sortir par le côté le plus proche
      const cx = s.x + w / 2;
      s.x = cx < r.x + r.w / 2 ? r.x - w : r.x + r.w;
    }
    s.vx = 0;
  }

  // --- Axe Y
  const wasOnGround = s.onGround;
  const prevBottom = s.y + h;
  s.y += s.vy * DT;
  // correction de coin : un saut qui accroche l'arête d'un plafond de quelques pixels glisse
  // sur le côté au lieu de s'arrêter net (jamais sous un vrai plafond : décalage borné)
  if (s.vy < 0) {
    const hits = (x: number) => col.solids.some((r) => overlaps({ x, y: s.y, w, h }, r));
    if (hits(s.x)) {
      outer: for (let off = 1; off <= CORNER_NUDGE; off++) {
        for (const side of [-1, 1]) {
          if (!hits(s.x + side * off)) { s.x += side * off; break outer; }
        }
      }
    }
  }
  s.onGround = false;
  body.x = s.x;
  for (const r of col.solids) {
    body.y = s.y;
    if (!overlaps(body, r)) continue;
    if (s.vy > 0 || (s.vy === 0 && s.y + h / 2 < r.y + r.h / 2)) {
      s.y = r.y - h;
      if (!wasOnGround && s.vy > 200) res.landed = true;
      s.vy = 0;
      s.onGround = true;
      res.groundRef = r.ref ?? null;
    } else {
      s.y = r.y + r.h;
      if (s.vy < 0) { s.vy = 0; res.bumpedHead = true; }
    }
  }
  // plateformes traversables (descente volontaire : bas + saut)
  const dropThrough = down && jump;
  if (s.vy >= 0 && !dropThrough && !s.climbing) {
    for (const r of col.platforms) {
      const bottom = s.y + h;
      if (s.x + w <= r.x || s.x >= r.x + r.w) continue;
      if (prevBottom <= r.y + 0.5 && bottom >= r.y) {
        s.y = r.y - h;
        if (!wasOnGround && s.vy > 200) res.landed = true;
        s.vy = 0;
        s.onGround = true;
        res.groundRef = r.ref ?? null;
      }
    }
  }
  // posé en haut d'une échelle : rester au sommet
  if (s.climbing && ladder && Math.abs(s.y + h - ladder.y) < 1) { s.onGround = true; }
  // tapis roulant : entraîne ce qui est posé dessus (sans traverser les murs)
  if (s.onGround && !s.climbing && res.groundRef?.startsWith('belt:')) {
    const v = Number(res.groundRef.slice(5)) * DT;
    s.x += sweepX({ x: s.x, y: s.y, w, h }, v, col.solids);
  }

  if (s.onGround) s.coyote = PHYS.coyoteTicks;
  else if (s.coyote > 0) s.coyote--;
  if (wasOnGround && !s.onGround && s.vy < 0) s.coyote = 0;

  s.prevBits = bits;
  return res;
}

/** Corps passif soumis à la gravité (caisses, ennemis). */
export interface Body extends Rect { vx: number; vy: number; onGround?: boolean }

export function stepBody(b: Body, solids: Rect[], platforms: Rect[] = [], friction = 2400): { hitWall: boolean } {
  let hitWall = false;
  if (b.onGround) b.vx = approach(b.vx, 0, friction * DT);
  b.vy = Math.min(b.vy + PHYS.gravity * DT, PHYS.maxFall);
  b.x += b.vx * DT;
  for (const r of solids) {
    if (r === b || !overlaps(b, r)) continue;
    if (b.vx > 0) b.x = r.x - b.w; else if (b.vx < 0) b.x = r.x + r.w;
    b.vx = 0; hitWall = true;
  }
  const prevBottom = b.y + b.h;
  b.y += b.vy * DT;
  b.onGround = false;
  for (const r of solids) {
    if (r === b || !overlaps(b, r)) continue;
    if (b.vy >= 0) { b.y = r.y - b.h; b.onGround = true; } else b.y = r.y + r.h;
    b.vy = 0;
  }
  if (b.vy >= 0) {
    for (const r of platforms) {
      if (b.x + b.w <= r.x || b.x >= r.x + r.w) continue;
      if (prevBottom <= r.y + 0.5 && b.y + b.h >= r.y) { b.y = r.y - b.h; b.vy = 0; b.onGround = true; }
    }
  }
  return { hitWall };
}

/** Tente de déplacer un rectangle verticalement de dy sans pénétrer les solides. */
export function sweepY(r: Rect, dy: number, solids: Rect[]): number {
  const test = { ...r, y: r.y + dy };
  let moved = dy;
  for (const s of solids) {
    if (s === r || !overlaps(test, s)) continue;
    if (dy > 0) moved = Math.min(moved, s.y - (r.y + r.h));
    else moved = Math.max(moved, s.y + s.h - r.y);
  }
  if (Math.sign(moved) !== Math.sign(dy)) return 0;
  return moved;
}

/** Tente de déplacer un rectangle horizontalement de dx sans pénétrer les solides. */
export function sweepX(r: Rect, dx: number, solids: Rect[]): number {
  const test = { ...r, x: r.x + dx };
  let moved = dx;
  for (const s of solids) {
    if (s === r || !overlaps(test, s)) continue;
    if (dx > 0) moved = Math.min(moved, s.x - (r.x + r.w));
    else moved = Math.max(moved, s.x + s.w - r.x);
  }
  if (Math.sign(moved) !== Math.sign(dx)) return 0;
  return moved;
}
