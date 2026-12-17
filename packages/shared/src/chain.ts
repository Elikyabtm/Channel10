import { DT } from './constants';
import { sweepX, sweepY } from './physics';
import { BTN, type Rect } from './types';

/**
 * Chaîne de forçats (épisode 3) : contrainte de longueur entre deux corps voisins.
 * Fonction pure, utilisée à l'identique par le serveur (tous les maillons) et par la prédiction
 * du client (seul son propre personnage est recopié).
 *
 * Règles :
 * - chaîne détendue : aucun effet ; tendue : on ne peut plus s'éloigner ;
 * - un corps posé (sol, échelle) retient un corps en l'air : il pend au bout de la chaîne et se balance ;
 * - deux corps posés : celui qui tire traîne l'autre (le boulet se traîne facilement) ;
 * - pendu, Haut raccourcit la chaîne (on grimpe), Bas la rallonge (on descend en rappel).
 */
export const CHAIN = {
  /** Longueur maximale (px, entre les centres des corps). */
  length: 180,
  /** Longueur minimale en grimpant. */
  min: 46,
  /** Vitesse de montée / descente le long de la chaîne (px/s). */
  climb: 140,
  /** Retour à la longueur maximale quand personne ne pend (px/s). */
  relax: 220,
  /** Au-delà de `snap` × longueur (réapparition, téléportation) : on recolle le corps libre à côté de l'autre. */
  snap: 2.6,
  /** Itérations de résolution (chaîne de 4). */
  iterations: 6,
};

export interface ChainNode {
  id: string;
  kind: 'player' | 'ball';
  x: number; y: number; w: number; h: number;
  vx: number; vy: number;
  /** Posé : au sol, sur une échelle (retient les autres). */
  anchored: boolean;
  /** Touches du tick (joueurs) : Haut / Bas pour grimper le long de la chaîne. */
  bits?: number;
  /** Géométrie qui bloque ce corps. */
  solids: Rect[];
  /** Immobile pour le solveur (prédiction client : les autres joueurs viennent du serveur). */
  fixed?: boolean;
}
export interface ChainLink { a: string; b: string; len: number }

const cx = (n: ChainNode) => n.x + n.w / 2;
const cy = (n: ChainNode) => n.y + (n.kind === 'player' ? n.h * 0.55 : n.h / 2);

/** `x` pend nettement sous `ref`. */
const below = (x: ChainNode, ref: ChainNode) => cy(x) > cy(ref) + 20;

/**
 * Part de la correction prise par `n` (face à `o`).
 * - un corps en l'air SOUS un corps posé pend : le corps posé le retient (0) ;
 * - un corps en l'air au-dessus ou au niveau (saut) garde son élan et entraîne le corps posé ;
 * - deux corps posés : celui qui tire traîne l'autre, le boulet se traîne facilement.
 */
function weight(n: ChainNode, o: ChainNode, lift: boolean): number {
  if (n.fixed) return 0;
  if (o.fixed) return 1;
  if (!n.anchored || lift) return o.anchored && !below(n, o) ? 0.35 : 1;
  if (!o.anchored) return below(o, n) ? 0 : n.kind === 'ball' ? 1 : 0.65;
  if (n.kind === 'ball') return 1;
  return o.kind === 'ball' ? 0.15 : 0.5;
}

function moveBy(n: ChainNode, dx: number, dy: number) {
  if (dx) n.x += sweepX(n, dx, n.solids);
  if (dy) n.y += sweepY(n, dy, n.solids);
}

/** Qui pend dans ce maillon : le corps libre, tendu, nettement sous un corps posé. */
function hanger(link: ChainLink, a: ChainNode, b: ChainNode): ChainNode | null {
  const d = Math.hypot(cx(b) - cx(a), cy(b) - cy(a));
  if (d < link.len - 3) return null;
  if (a.anchored && !b.anchored && cy(b) > cy(a) + 20) return b;
  if (b.anchored && !a.anchored && cy(a) > cy(b) + 20) return a;
  return null;
}

export function chainStep(nodes: Map<string, ChainNode>, links: ChainLink[], maxLen = CHAIN.length): { hanging: Set<string> } {
  // longueur : on grimpe / descend en pendant, sinon la chaîne se redéroule
  for (const l of links) {
    const a = nodes.get(l.a), b = nodes.get(l.b);
    if (!a || !b) continue;
    const h = hanger(l, a, b);
    const bits = h?.bits ?? 0;
    if (h && h.kind === 'player' && bits & BTN.up) l.len = Math.max(CHAIN.min, l.len - CHAIN.climb * DT);
    else if (h && h.kind === 'player' && bits & BTN.down) l.len = Math.min(maxLen, l.len + CHAIN.climb * DT);
    else if (!h) l.len = Math.min(maxLen, l.len + CHAIN.relax * DT);
  }
  for (let it = 0; it < CHAIN.iterations; it++) {
    for (const l of links) {
      const a = nodes.get(l.a), b = nodes.get(l.b);
      if (!a || !b) continue;
      let dx = cx(b) - cx(a), dy = cy(b) - cy(a);
      const d = Math.hypot(dx, dy);
      if (d <= l.len || d === 0) continue;
      if (d > maxLen * CHAIN.snap) {
        // trop loin (réapparition) : on recolle le corps libre (ou le boulet) à côté de l'autre
        const m = b.kind === 'ball' || !b.anchored ? b : a.kind === 'ball' || !a.anchored ? a : b;
        const o = m === b ? a : b;
        if (m.fixed) continue;
        m.x = cx(o) - m.w / 2 + (m === b ? 30 : -30); m.y = o.y + o.h - m.h; m.vx = 0; m.vy = 0;
        continue;
      }
      const nx = dx / d, ny = dy / d;
      // deux corps posés : si l'écart vertical dépasse la chaîne, le plus bas est soulevé
      const both = a.anchored && b.anchored;
      const liftB = both && dy > l.len * 0.9, liftA = both && -dy > l.len * 0.9;
      const wa = weight(a, b, liftA) * (liftB ? 0 : 1), wb = weight(b, a, liftB) * (liftA ? 0 : 1);
      const sum = wa + wb;
      if (sum <= 0) continue;
      const ex = d - l.len;
      // un corps posé non soulevé ne bouge qu'horizontalement (il glisse au sol)
      const xOnlyA = a.anchored && !liftA, xOnlyB = b.anchored && !liftB;
      if (wa) moveBy(a, nx * ex * wa / sum, xOnlyA ? 0 : ny * ex * wa / sum);
      if (wb) moveBy(b, -nx * ex * wb / sum, xOnlyB ? 0 : -ny * ex * wb / sum);
      // vitesse : on supprime la composante qui écarte les deux corps (le reste fait balancer)
      dx = cx(b) - cx(a); dy = cy(b) - cy(a);
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel > 0) {
        if (wa) { a.vx += nx * rel * wa / sum; if (!xOnlyA) a.vy += ny * rel * wa / sum; }
        if (wb) { b.vx -= nx * rel * wb / sum; if (!xOnlyB) b.vy -= ny * rel * wb / sum; }
      }
    }
  }
  const hanging = new Set<string>();
  for (const l of links) {
    const a = nodes.get(l.a), b = nodes.get(l.b);
    if (!a || !b) continue;
    const h = hanger(l, a, b);
    if (h) hanging.add(h.id);
  }
  return { hanging };
}
