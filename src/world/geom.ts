/** Géométrie au sol : tout est pur et déterministe, partagé par le héros, les veilleurs et le placement. */
import type { Rect, Vec2 } from '../core/types';

export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);
export const smooth = (t: number) => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };
/** Rapprochement exponentiel indépendant du pas de temps. rate = vitesse en 1/s. */
export const damp = (a: number, b: number, rate: number, dt: number) => b + (a - b) * Math.exp(-rate * dt);
export const toward = (a: number, b: number, step: number) => (a < b ? Math.min(b, a + step) : Math.max(b, a - step));
export const inRect = (r: Rect, x: number, y: number, pad = 0) => x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
export const rectPoly = (x: number, y: number, w: number, h: number): Vec2[] => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];

export function inPoly(p: Vec2[], x: number, y: number): boolean {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i]!, b = p[j]!;
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}

/** Point du bord le plus proche. */
export function nearestOnPoly(p: Vec2[], x: number, y: number): { x: number; y: number; d: number } {
  let bx = 0, by = 0, bd = Infinity;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[j]!, b = p[i]!, ex = b.x - a.x, ey = b.y - a.y, l2 = ex * ex + ey * ey || 1e-9;
    const t = clamp(((x - a.x) * ex + (y - a.y) * ey) / l2, 0, 1), qx = a.x + ex * t, qy = a.y + ey * t, d = Math.hypot(x - qx, y - qy);
    if (d < bd) { bd = d; bx = qx; by = qy; }
  }
  return { x: bx, y: by, d: bd };
}

/** Distance signée au polygone : négative à l'intérieur. */
export const polyDist = (p: Vec2[], x: number, y: number) => { const d = nearestOnPoly(p, x, y).d; return inPoly(p, x, y) ? -d : d; };

/** Repousse un cercle hors des polygones ; plusieurs passes pour les coins. Glisse naturellement le long des bords. `court` : distance qui suffit pour ce polygone-là, si elle est plus petite que le rayon. */
export function pushOut(pos: Vec2, rayon: number, polys: readonly Vec2[][], circles: readonly { x: number; y: number; r: number }[] = [], court?: (p: Vec2[]) => number): Vec2 {
  let { x, y } = pos;
  for (let pass = 0; pass < 5; pass++) {
    let moved = false;
    for (const p of polys) {
      const r = court ? Math.min(rayon, court(p)) : rayon, q = nearestOnPoly(p, x, y), inside = inPoly(p, x, y);
      if (!inside && q.d >= r) continue;
      if (q.d < 1e-6) { // pile sur le bord : on sort par la normale du centre
        const c = p.reduce((s, v) => ({ x: s.x + v.x / p.length, y: s.y + v.y / p.length }), { x: 0, y: 0 }), l = Math.hypot(x - c.x, y - c.y) || 1;
        x += ((x - c.x) / l) * r; y += ((y - c.y) / l) * r;
      } else {
        const k = inside ? -(q.d + r) / q.d : (r - q.d) / q.d;
        const nx = x - q.x, ny = y - q.y; x += nx * k; y += ny * k;
      }
      moved = true;
    }
    for (const c of circles) {
      const dx = x - c.x, dy = y - c.y, d = Math.hypot(dx, dy), m = rayon + c.r;
      if (d >= m) continue;
      if (d < 1e-6) y += m; else { x += (dx / d) * (m - d); y += (dy / d) * (m - d); }
      moved = true;
    }
    if (!moved) return { x, y };
  }
  return circles.length ? pushOut({ x, y }, rayon, polys, [], court) : { x, y }; // coincé entre un objet et un mur : le mur a toujours le dernier mot
}

export function segCrossesPoly(a: Vec2, b: Vec2, p: Vec2[]): boolean {
  if (inPoly(p, a.x, a.y) || inPoly(p, b.x, b.y)) return true;
  const o = (p1: Vec2, q: Vec2, r: Vec2) => (q.x - p1.x) * (r.y - p1.y) - (q.y - p1.y) * (r.x - p1.x);
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const c = p[j]!, d = p[i]!;
    if (o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0) return true;
  }
  return false;
}

/** Hasard à graine : la simulation se rejoue à l'identique. */
export class Rand {
  constructor(private a = 1) {}
  next() { this.a = (this.a + 0x6d2b79f5) | 0; let t = Math.imul(this.a ^ (this.a >>> 15), 1 | this.a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  range(lo: number, hi: number) { return lo + (hi - lo) * this.next(); }
  chance(p: number) { return this.next() < p; }
}
