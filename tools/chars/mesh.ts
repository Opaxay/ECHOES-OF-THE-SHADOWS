/** Maillage de travail : une image d'animation = une soupe de triangles avec matière, normale et coordonnées de texture. */
import { V, Bone, at, dir, add, sub, mul, mad, cross, norm, dot, len, aim, TAU } from './math';
import type { Col } from '../paint/kit';

export interface CMat {
  /** du contour (0) à l'arête la plus claire */
  ramp: readonly Col[];
  /** ton moyen 0..1 et force de l'ombrage de forme */
  base: number; form?: number;
  /** décalage de ton selon les coordonnées de surface (u, v, w) : usure, fissures, trame */
  tex?: (u: number, v: number, w: number) => number;
  /** trou dans la surface (déchirures) */
  cut?: (u: number, v: number, w: number) => boolean;
  emit?: number; wet?: number;
  /** poids au vote des matières : les petits détails doivent survivre à la réduction */
  pri?: number;
  /** avance vers la caméra pour départager les surfaces collées */
  bias?: number;
  /** matière du revers (tissus) */
  back?: CMat;
  /** autre matière par endroits (bronze à nu sous le vert-de-gris) */
  alt?: { mat: CMat; when: (u: number, v: number, w: number) => boolean };
  /** pas de contour autour (flammes) */
  noLine?: boolean;
}

export class Mesh {
  P: number[] = []; N: number[] = []; T: number[] = []; K: number[] = []; I: number[] = []; M: CMat[] = [];
  vert(p: V, n: V, t: V, k = 0) { this.P.push(...p); this.N.push(...n); this.T.push(...t); this.K.push(k); return this.K.length - 1; }
  tri(a: number, b: number, c: number, m: CMat) { this.I.push(a, b, c); this.M.push(m); }

  /** Surface de révolution (déformable) autour de l'axe z de l'os. prof = [rayon, hauteur]. */
  lathe(b: Bone, prof: [number, number][], m: CMat, o: { seg?: number; sx?: number; sy?: number; warp?: (a: number, i: number, p: V) => V; tone?: (i: number) => number } = {}) {
    const seg = o.seg ?? 20, sx = o.sx ?? 1, sy = o.sy ?? 1, base = this.K.length, pts: V[][] = [];
    prof.forEach(([r, z], i) => { const row: V[] = []; for (let j = 0; j <= seg; j++) { const a = j / seg * TAU; let p: V = [Math.sin(a) * r * sx, Math.cos(a) * r * sy, z]; if (o.warp) p = o.warp(a, i, p); row.push(at(b, p)); } pts.push(row); });
    this.grid(pts, m, (i, j) => [j / seg * TAU, prof[i]![1], prof[i]![0]], o.tone ? i => o.tone!(i) : undefined); return base;
  }
  /** Nappe de points [ligne][colonne] ; normales lissées. */
  grid(pts: V[][], m: CMat, uv: (i: number, j: number) => V, tone?: (i: number, j: number) => number) {
    const R = pts.length, C = pts[0]!.length, base = this.K.length;
    for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) {
      const du = sub(pts[i]![Math.min(C - 1, j + 1)]!, pts[i]![Math.max(0, j - 1)]!), dv = sub(pts[Math.min(R - 1, i + 1)]![j]!, pts[Math.max(0, i - 1)]![j]!);
      this.vert(pts[i]![j]!, norm(cross(dv, du)), uv(i, j), tone ? tone(i, j) : 0);
    }
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < C - 1; j++) { const a = base + i * C + j; this.tri(a, a + 1, a + C, m); this.tri(a + 1, a + C + 1, a + C, m); }
  }
  ell(b: Bone, c: V, r: V, m: CMat, seg = 14) {
    const pts: V[][] = [], uv: V[][] = [];
    for (let i = 0; i <= seg / 2; i++) { const e = i / (seg / 2) * Math.PI, row: V[] = [], t: V[] = []; for (let j = 0; j <= seg; j++) { const a = j / seg * TAU, q: V = [c[0] + Math.sin(a) * Math.sin(e) * r[0], c[1] + Math.cos(a) * Math.sin(e) * r[1], c[2] + Math.cos(e) * r[2]]; row.push(at(b, q)); t.push(q); } pts.push(row); uv.push(t); }
    const k = this.K.length; this.grid(pts, m, (i, j) => uv[i]![j]!);
    // normales exactes : la nappe dégénère aux pôles
    for (let i = 0, q = k; i < pts.length; i++) for (let j = 0; j <= seg; j++, q++) { const u = uv[i]![j]!, n = norm(dir(b, [(u[0] - c[0]) / r[0] ** 2, (u[1] - c[1]) / r[1] ** 2, (u[2] - c[2]) / r[2] ** 2])); this.N[q * 3] = n[0]; this.N[q * 3 + 1] = n[1]; this.N[q * 3 + 2] = n[2]; }
  }
  /** Segment effilé à bouts ronds. bulge renfle le milieu (muscle, drapé). */
  limb(a: V, c: V, ra: number, rc: number, m: CMat, o: { ref?: V; bulge?: number; flat?: number; seg?: number; u0?: number; rough?: (z: number, a: number) => number } = {}) {
    const L = len(sub(c, a)), b = aim(a, c, o.ref ?? [0, 1, 0]), prof: [number, number][] = [], K = 4;
    for (let i = 0; i <= K; i++) { const e = (1 - i / K) * Math.PI / 2; prof.push([Math.cos(e) * ra, -Math.sin(e) * ra * .8]); }
    const S = o.rough ? Math.max(4, Math.round(L / 2)) : 4;
    for (let i = 1; i < S; i++) { const t = i / S; prof.push([ra + (rc - ra) * t + (o.bulge ?? 0) * Math.sin(t * Math.PI), L * t]); }
    for (let i = 0; i <= K; i++) { const e = i / K * Math.PI / 2; prof.push([Math.cos(e) * rc, L + Math.sin(e) * rc * .8]); }
    const u0 = o.u0 ?? 0; this.lathe(b, prof, m, { seg: o.seg ?? 12, sx: o.flat ?? 1, warp: o.rough ? (an, i, p) => { const k = 1 + o.rough!(prof[i]![1] + u0, an); return [p[0] * k, p[1] * k, p[2]]; } : undefined });
    return b;
  }
  tube(p: V[], r: number | ((t: number) => number), m: CMat, seg = 6) {
    const rows: V[][] = p.map((q, i) => { const d = norm(sub(p[Math.min(p.length - 1, i + 1)]!, p[Math.max(0, i - 1)]!)), b = aim(q, add(q, d), Math.abs(d[2]) > .9 ? [0, 1, 0] : [0, 0, 1]), R = typeof r === 'number' ? r : r(i / (p.length - 1)); return Array.from({ length: seg + 1 }, (_, j) => { const a = j / seg * TAU; return add(q, add(mul(b.x, Math.sin(a) * R), mul(b.y, Math.cos(a) * R))); }); });
    this.grid(rows, m, (i, j) => [j / seg, i, 0]);
  }
  /** Pavé à faces franches, éventuellement effilé vers le haut. */
  box(b: Bone, c: V, h: V, m: CMat, taper = 1) {
    const q = (x: number, y: number, z: number): V => { const k = z > 0 ? taper : 1; return at(b, [c[0] + x * h[0] * k, c[1] + y * h[1] * k, c[2] + z * h[2]]); };
    const face = (a: V, e: V, f: V, g: V, u: V[]) => { let n = norm(cross(sub(e, a), sub(g, a))); const mid = mul(add(add(a, e), add(f, g)), .25); if (dot(n, sub(mid, at(b, c))) < 0) n = mul(n, -1); const i = this.vert(a, n, u[0]!), j = this.vert(e, n, u[1]!), k = this.vert(f, n, u[2]!), l = this.vert(g, n, u[3]!); this.tri(i, j, k, m); this.tri(i, k, l, m); };
    const S: [V, V, V, V][] = [[[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]], [[-1, -1, -1], [-1, 1, -1], [-1, 1, 1], [-1, -1, 1]], [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1]]];
    for (const f of S) { const p = f.map(v => q(...v)), u = f.map(v => [c[0] + v[0] * h[0], c[1] + v[1] * h[1], c[2] + v[2] * h[2]] as V); face(p[0]!, p[1]!, p[2]!, p[3]!, u); }
  }
}
export { mad };
