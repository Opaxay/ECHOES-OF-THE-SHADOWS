/**
 * PLUME DU CARNET. Un croquis est une suite de points d'encre dans l'ordre où la main les a posés : on peut donc le
 * regarder se dessiner, et le redessiner à peine autrement pour que le trait vive.
 *
 * Deux matières seulement : l'encre pour l'ombre, la sanguine pour la lumière.
 */
import { clamp, hash, noise, rng } from './gfx';
import { curve, oval } from './lettering';

export type Pt = [number, number];
export { oval };
/** tons : 0 encre noire, 1 encre, 2 encre maigre, 3 reprise pâle ; 4 sanguine, 5 sanguine légère */
export type Tone = 0 | 1 | 2 | 3 | 4 | 5;
export const PAGE_W = 178, PAGE_H = 216;

export interface Drawing { x: Uint8Array; y: Uint8Array; tone: Uint8Array; n: number }
export interface PenOpts { w?: number; tone?: Tone; /** tremblement en px */ j?: number; /** 0..1 : le trait lâche par endroits */ dry?: number; /** pointes fines aux deux bouts */ taper?: boolean; straight?: boolean }

export const cross = (poly: Pt[], y: number) => { const xs: number[] = []; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i]!, b = poly[j]!; if (a[1] > y !== b[1] > y) xs.push((b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]); } return xs.sort((a, b) => a - b); };
export const inPoly = (poly: Pt[], x: number, y: number) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i]!, b = poly[j]!; if (a[1] > y !== b[1] > y && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
export const soft = (p: Pt[], n = 6) => curve(p, n);
/** contour fermé et souple */
export const blob = (p: Pt[], n = 6) => curve([...p, p[0]!], n);
export const rect = (x0: number, y0: number, x1: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

export class Ink {
  private xs: number[] = []; private ys: number[] = []; private ts: number[] = [];
  private seq = 0; private readonly R: () => number;
  private masks: { poly: Pt[]; out: boolean }[] = [];
  /** `life` 0, 1, 2 : trois mains presque semblables, montrées tour à tour */
  constructor(readonly seed: number, readonly life = 0) { this.R = rng(seed * 977 + 13); }
  rand(lo = 0, hi = 1) { return lo + (hi - lo) * this.R(); }

  private put(x: number, y: number, t: Tone) {
    x = Math.round(x); y = Math.round(y); for (const m of this.masks) if (inPoly(m.poly, x, y) === m.out) return;
    this.point(x, y, t);
  }
  /** Un point d'encre arrive sur le papier. Une autre feuille (cite.ts) le reçoit à sa façon. */
  protected point(x: number, y: number, t: Tone) { if (x < 1 || y < 1 || x >= PAGE_W - 1 || y >= PAGE_H - 1) return; this.xs.push(x); this.ys.push(y); this.ts.push(t); }
  /** Tout ce que dessine `f` reste dans la forme (ou en dehors, si `out`) : ce qui est devant cache ce qui est derrière. */
  clip(poly: Pt[], f: () => void, out = false) { this.masks.push({ poly, out }); f(); this.masks.pop(); return this; }
  outside(polys: Pt[][], f: () => void) { for (const p of polys) this.masks.push({ poly: p, out: true }); f(); this.masks.length -= polys.length; return this; }

  /** Trait de plume le long d'une courbe. */
  pen(pts: Pt[], o: PenOpts = {}) {
    const p = o.straight || pts.length === 2 ? pts : curve(pts, 8), w = o.w ?? 1, j = o.j ?? .7, tone = o.tone ?? 1, s = ++this.seq * 7.3 + this.seed * 31, live = this.life * .34;
    let total = 0; for (let i = 1; i < p.length; i++) total += Math.hypot(p[i]![0] - p[i - 1]![0], p[i]![1] - p[i - 1]![1]);
    let run = 0, last = -9999;
    for (let i = 1; i < p.length; i++) {
      const [ax, ay] = p[i - 1]!, [bx, by] = p[i]!, l = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(l / .7));
      for (let k = i === 1 ? 0 : 1; k <= n; k++) {
        const d = run + l * k / n, t = k / n, u = total ? d / total : 0;
        const X = ax + (bx - ax) * t + (noise(d * .11 + live, s, 3) - .5) * 2 * j + (noise(d * .4 + live, s, 9) - .5) * j * .8, Y = ay + (by - ay) * t + (noise(d * .11 + live, s + 50, 3) - .5) * 2 * j + (noise(d * .4 + live, s + 50, 9) - .5) * j * .8;
        if (o.dry && noise(d * .16, s, 21) < o.dry) continue;
        const press = w * (.72 + noise(d * .07, s, 5) * .6) * (o.taper === false ? 1 : clamp(Math.min(u, 1 - u) * 7 + .35)), key = Math.round(X) * 4096 + Math.round(Y); if (press < 1.35 && key === last) continue; last = key;
        this.nib(X, Y, press, tone);
      }
      run += l;
    }
    return this;
  }
  line(x0: number, y0: number, x1: number, y1: number, o: PenOpts = {}) { return this.pen([[x0, y0], [x1, y1]], o); }
  /** Contour d'une forme fermée. */
  edge(poly: Pt[], o: PenOpts = {}) { return this.pen([...poly, poly[0]!], { straight: true, taper: false, ...o }); }
  protected nib(x: number, y: number, w: number, t: Tone) {
    if (w < 1.35) { this.put(x, y, t); return; }
    if (w < 2.2) { this.put(x, y, t); this.put(x + 1, y, t); this.put(x, y + 1, t); if (w > 1.8) this.put(x + 1, y + 1, t); return; }
    const r = w / 2, k = Math.ceil(r); for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) if (i * i + j * j <= r * r + .3) this.put(x + i, y + j, t);
  }

  /** Hachures dans une forme : angle en degrés, écart en px. Les bouts débordent ou s'arrêtent court, comme à la main. */
  hatch(poly: Pt[], angle: number, gap: number, o: PenOpts & { rag?: number; keep?: number } = {}) {
    const a = angle * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), rot = poly.map(([x, y]): Pt => [x * c + y * s, -x * s + y * c]), ys = rot.map(p => p[1]), y1 = Math.max(...ys), rag = o.rag ?? 2;
    for (let y = Math.min(...ys) + gap * .5; y < y1; y += gap * (.8 + this.rand(0, .45))) {
      const xs = cross(rot, y); for (let i = 0; i + 1 < xs.length; i += 2) {
        if (o.keep !== undefined && this.R() > o.keep) continue;
        const x0 = xs[i]! + this.rand(-rag * .3, rag), x1 = xs[i + 1]! - this.rand(-rag * .3, rag), dy = this.rand(-.6, .6); if (x1 - x0 < 1.5) continue;
        this.pen([[x0 * c - y * s, x0 * s + y * c], [x1 * c - (y + dy) * s, x1 * s + (y + dy) * c]], { j: .35, tone: 2, ...o });
      }
    }
    return this;
  }
  /** Aplat d'encre, rempli en gribouillant : bords vivants, quelques manques. */
  fill(poly: Pt[], o: { tone?: Tone; holes?: number; rough?: number } = {}) {
    const ys = poly.map(p => p[1]), rough = o.rough ?? .8, live = this.life * .3, s = ++this.seq; let dir = 1;
    for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) {
      const wob = (noise(y * .35 + live, s, 4) - .5) * 2 * rough, xs = cross(poly, y + .5); if (xs.length < 2) continue;
      const row: number[] = []; for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]! + wob); x < Math.round(xs[i + 1]! + (noise(y * .35 + live, s + 9, 4) - .5) * 2 * rough); x++) row.push(x);
      if (dir < 0) row.reverse(); dir = -dir;
      for (const x of row) if (!o.holes || noise(x * .22 + y * .22, (x - y) * .5, 31 + s) > o.holes) this.put(x, y, o.tone ?? 0);
    }
    return this;
  }
  /** Sanguine : la craie n'accroche que le grain du papier. */
  chalk(poly: Pt[], k = .6, tone: Tone = 4) {
    const ys = poly.map(p => p[1]); for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) { const xs = cross(poly, y + .5); for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]!); x < xs[i + 1]!; x++) if (hash(x, y, 71) * .55 + noise(x * .5 + y * .5, y * .9 - x * .3, 5) * .6 < k * .95) this.put(x, y, tone); }
    return this;
  }
  /** Points frottés autour d'un centre : halo d'une flamme. */
  glow(x: number, y: number, r: number, k = .5) { for (let i = 0; i < r * r * k; i++) { const a = this.rand(0, 6.283), d = r * this.R() ** .75; if (hash(Math.round(x + Math.cos(a) * d), Math.round(y + Math.sin(a) * d), 71) < .6) this.put(x + Math.cos(a) * d, y + Math.sin(a) * d, d < r * .45 ? 4 : 5); } return this; }
  /** Tache : la plume est restée posée trop longtemps. */
  blot(x: number, y: number, r: number) {
    this.fill(blob(Array.from({ length: 9 }, (_, i): Pt => { const a = i / 9 * 6.283, k = r * this.rand(.7, 1.25); return [x + Math.cos(a) * k, y + Math.sin(a) * k]; })), { rough: .3 });
    for (let i = 0; i < r * 1.6; i++) { const a = this.rand(0, 6.283), d = r * this.rand(1.5, 3.4); this.nib(x + Math.cos(a) * d, y + Math.sin(a) * d, this.rand(.8, 2.2), 0); }
    return this;
  }
  /** Rature : on a recommencé. */
  scrub(x0: number, y0: number, x1: number, y1: number, n = 6, o: PenOpts = {}) { const p: Pt[] = []; for (let i = 0; i <= n; i++) p.push([x0 + (x1 - x0) * i / n + this.rand(-1, 1), i % 2 ? y1 : y0]); return this.pen(p, { j: 1.1, ...o }); }
  spots(x: number, y: number, w: number, h: number, n: number, t: Tone = 1) { for (let i = 0; i < n; i++) this.nib(x + this.rand(0, w), y + this.rand(0, h), this.rand(.6, 1.7), t); return this; }

  done(): Drawing { return { x: Uint8Array.from(this.xs), y: Uint8Array.from(this.ys), tone: Uint8Array.from(this.ts), n: this.xs.length }; }
}
