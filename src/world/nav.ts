/** Chemins sur grille (A* puis lissage). Sert aux veilleurs, et au robot de test pour marcher comme un joueur. */
import type { Vec2 } from '../core/types';
import { inPoly, polyDist } from './geom';

export interface NavOpts {
  w: number; h: number; solids: readonly Vec2[][]; voids: readonly Vec2[][];
  /** rayon du marcheur */ r: number;
  /** coût d'une case de vide ; Infinity = interdit */ voidCost: number;
  /** cases de vide rendues praticables (ombre crue) */ open?: (x: number, y: number) => boolean;
  circles?: readonly { x: number; y: number; r: number }[];
}
const S = 6;

export class Nav {
  readonly gw: number; readonly gh: number;
  private cost: Float32Array;
  constructor(readonly o: NavOpts) {
    this.gw = Math.ceil(o.w / S); this.gh = Math.ceil(o.h / S); this.cost = new Float32Array(this.gw * this.gh).fill(1);
    const paint = (polys: readonly Vec2[][], r: number, v: number, skip?: (x: number, y: number) => boolean) => {
      for (const p of polys) {
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const q of p) { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }
        for (let j = Math.max(0, Math.floor((y0 - r) / S)); j <= Math.min(this.gh - 1, (y1 + r) / S); j++) for (let i = Math.max(0, Math.floor((x0 - r) / S)); i <= Math.min(this.gw - 1, (x1 + r) / S); i++) {
          const x = (i + .5) * S, y = (j + .5) * S;
          if (skip?.(x, y)) continue;
          if (v === Infinity ? polyDist(p, x, y) < r : inPoly(p, x, y)) this.cost[j * this.gw + i] = Math.max(this.cost[j * this.gw + i]!, v);
        }
      }
    };
    paint(o.voids, o.voidCost === Infinity ? o.r : 0, o.voidCost, o.open);
    paint(o.solids, o.r, Infinity);
    for (const c of o.circles ?? []) { const r = c.r + o.r; for (let j = Math.max(0, Math.floor((c.y - r) / S)); j <= Math.min(this.gh - 1, (c.y + r) / S); j++) for (let i = Math.max(0, Math.floor((c.x - r) / S)); i <= Math.min(this.gw - 1, (c.x + r) / S); i++) if (Math.hypot((i + .5) * S - c.x, (j + .5) * S - c.y) < r) this.cost[j * this.gw + i] = Infinity; }
  }
  private at(x: number, y: number) { const i = Math.floor(x / S), j = Math.floor(y / S); return i < 0 || j < 0 || i >= this.gw || j >= this.gh ? Infinity : this.cost[j * this.gw + i]!; }
  free(x: number, y: number) { return this.at(x, y) !== Infinity; }

  /** Case libre la plus proche (l'arrivée est souvent contre un mur). */
  private near(p: Vec2): number {
    const ci = Math.min(this.gw - 1, Math.max(0, Math.floor(p.x / S))), cj = Math.min(this.gh - 1, Math.max(0, Math.floor(p.y / S)));
    let best = -1, bd = Infinity;
    for (let R = 0; R < 24 && (best < 0 || R * S < bd + S); R++) for (let j = cj - R; j <= cj + R; j++) for (let i = ci - R; i <= ci + R; i++) {
      if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== R || i < 0 || j < 0 || i >= this.gw || j >= this.gh || this.cost[j * this.gw + i] === Infinity) continue;
      const d = Math.hypot((i + .5) * S - p.x, (j + .5) * S - p.y); if (d < bd) { bd = d; best = j * this.gw + i; }
    }
    return best;
  }
  /** Ligne droite sans quitter le même type de sol. */
  clear(a: Vec2, b: Vec2) {
    const d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.ceil(d / 3), lim = Math.max(1, this.at(a.x, a.y) === Infinity ? 1 : this.at(a.x, a.y));
    for (let i = 1; i <= n; i++) if (this.at(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n) > lim) return false;
    return true;
  }
  /** Suite de points à rejoindre, arrivée comprise ; null si c'est inaccessible. */
  path(from: Vec2, to: Vec2): Vec2[] | null {
    if (this.free(to.x, to.y) && this.free(from.x, from.y) && this.clear(from, to)) return [{ ...to }];
    const s = this.near(from), g = this.near(to); if (s < 0 || g < 0) return null;
    const W = this.gw, n = W * this.gh, G = new Float32Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), done = new Uint8Array(n);
    const gx = g % W, gy = (g / W) | 0, H = (i: number) => { const dx = Math.abs((i % W) - gx), dy = Math.abs(((i / W) | 0) - gy); return Math.max(dx, dy) + .414 * Math.min(dx, dy); };
    const heap: [number, number][] = [[H(s), s]]; G[s] = 0;
    const push = (e: [number, number]) => { heap.push(e); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p]![0] <= heap[i]![0]) break; [heap[p], heap[i]] = [heap[i]!, heap[p]!]; i = p; } };
    const pop = () => { const t = heap[0]!, l = heap.pop()!; if (heap.length) { heap[0] = l; let i = 0; for (;;) { let m = i; const a = 2 * i + 1; for (const c of [a, a + 1]) if (c < heap.length && heap[c]![0] < heap[m]![0]) m = c; if (m === i) break; [heap[m], heap[i]] = [heap[i]!, heap[m]!]; i = m; } } return t; };
    while (heap.length) {
      const c = pop()[1]; if (done[c]) continue; done[c] = 1; if (c === g) break;
      const ci = c % W, cj = (c / W) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= W || j >= this.gh) continue;
        const k = j * W + i, v = this.cost[k]!; if (v === Infinity || done[k]) continue;
        if (di && dj && (this.cost[cj * W + i] === Infinity || this.cost[j * W + ci] === Infinity)) continue; // pas de coin rogné
        const q = G[c]! + v * (di && dj ? 1.414 : 1); if (q < G[k]!) { G[k] = q; prev[k] = c; push([q + H(k), k]); }
      }
    }
    if (!done[g]) return null;
    const cells: Vec2[] = []; for (let c = g; c !== -1; c = prev[c]!) cells.push({ x: ((c % W) + .5) * S, y: (((c / W) | 0) + .5) * S });
    cells.reverse(); if (this.free(to.x, to.y)) cells.push({ ...to });
    const out: Vec2[] = []; let a: Vec2 = this.free(from.x, from.y) ? from : cells[0]!, i = 0;
    while (i < cells.length) { let k = i; for (let q = cells.length - 1; q > i; q--) if (this.clear(a, cells[q]!)) { k = q; break; } a = cells[k]!; out.push(a); i = k + 1; }
    return out;
  }
}
