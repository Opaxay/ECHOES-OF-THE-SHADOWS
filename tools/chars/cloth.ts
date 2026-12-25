/**
 * Tissu par positions (PBD à petits pas). Simulé dans le repère du personnage qui avance :
 * marcher = recevoir un vent contraire et un sol qui défile sous la traîne.
 */
import { V, clamp } from './math';

/** Corps qui repousse le tissu : capsule de rayon ra -> rb. */
export interface Capsule { a: V; b: V; ra: number; rb: number }
export interface ClothEnv {
  gravity: number; drag: number;
  /** vitesse de l'air au point donné */
  wind: (p: V, t: number) => V;
  /** vitesse du sol sous la traîne */
  ground: V; floor?: number; friction?: number;
  /** adhérence au corps 0..1 : empêche le drap de glisser d'un dos à l'horizontale */
  grip?: number;
}

export class Cloth {
  readonly n: number; p: Float64Array; q: Float64Array; v: Float64Array; inv: Float64Array;
  // liens à plat (a, b, longueur, raideur) : la boucle chaude tourne des millions de fois
  private la: Int32Array; private lb: Int32Array; private ll: Float64Array; private lk: Float64Array;
  /** cols x rows points ; rest(i ligne, j colonne) = position initiale, len = longueurs au repos */
  constructor(readonly rows: number, readonly cols: number, init: (i: number, j: number) => V, o: { width: (i: number) => number; height: (j: number) => number; stiff?: number; bend?: number; thick?: number; /** taillé sur mesure : les longueurs au repos sont celles de départ */ own?: boolean }) {
    this.n = rows * cols; this.p = new Float64Array(this.n * 3); this.q = new Float64Array(this.n * 3); this.v = new Float64Array(this.n * 3); this.inv = new Float64Array(this.n).fill(1);
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const c = init(i, j), k = this.id(i, j) * 3; this.p[k] = c[0]; this.p[k + 1] = c[1]; this.p[k + 2] = c[2]; }
    const L: [number, number, number, number][] = [];
    const link = (i: number, j: number, i2: number, j2: number, l: number, k: number) => { if (i2 < rows && j2 >= 0 && j2 < cols) L.push([this.id(i, j) * 3, this.id(i2, j2) * 3, l, k]); };
    const s = o.stiff ?? 1, bd = o.bend ?? .12;
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const w = o.width(i), h = o.height(j), d = Math.hypot(w, h);
      link(i, j, i, j + 1, w, s); link(i, j, i + 1, j, h, s); link(i, j, i + 1, j + 1, d, s * .25); link(i, j, i + 1, j - 1, d, s * .25);
      link(i, j, i + 2, j, h * 2, bd); link(i, j, i, j + 2, w * 2, bd);
    }
    if (o.own) for (const l of L) l[2] = Math.hypot(this.p[l[1]]! - this.p[l[0]]!, this.p[l[1] + 1]! - this.p[l[0] + 1]!, this.p[l[1] + 2]! - this.p[l[0] + 2]!);
    this.la = Int32Array.from(L, l => l[0]); this.lb = Int32Array.from(L, l => l[1]); this.ll = Float64Array.from(L, l => l[2]); this.lk = Float64Array.from(L, l => l[3]);
  }
  id(i: number, j: number) { return i * this.cols + j; }
  get(i: number, j: number): V { const k = this.id(i, j) * 3; return [this.p[k]!, this.p[k + 1]!, this.p[k + 2]!]; }
  pin(i: number, j: number, c: V) { const e = this.id(i, j), k = e * 3; this.inv[e] = 0; this.p[k] = c[0]; this.p[k + 1] = c[1]; this.p[k + 2] = c[2]; this.v[k] = this.v[k + 1] = this.v[k + 2] = 0; }
  free(i: number, j: number) { this.inv[this.id(i, j)] = 1; }
  rowsOf(): V[][] { return Array.from({ length: this.rows }, (_, i) => Array.from({ length: this.cols }, (_, j) => this.get(i, j))); }

  step(dt: number, t: number, env: ClothEnv, caps: Capsule[]) {
    const { p, q, v, inv, rows, cols } = this, g = env.gravity, floor = env.floor ?? 0, fr = env.friction ?? .5, grip = env.grip ?? 0;
    q.set(p);
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const e = this.id(i, j), k = e * 3; if (!inv[e]) continue;
      // portance : l'air ne pousse que selon la normale, c'est ce qui fait onduler
      const u0 = this.id(i, Math.max(0, j - 1)) * 3, u1 = this.id(i, Math.min(cols - 1, j + 1)) * 3, w0 = this.id(Math.max(0, i - 1), j) * 3, w1 = this.id(Math.min(rows - 1, i + 1), j) * 3;
      const ax = q[u1]! - q[u0]!, ay = q[u1 + 1]! - q[u0 + 1]!, az = q[u1 + 2]! - q[u0 + 2]!, bx = q[w1]! - q[w0]!, by = q[w1 + 1]! - q[w0 + 1]!, bz = q[w1 + 2]! - q[w0 + 2]!;
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
      const W = env.wind([q[k]!, q[k + 1]!, q[k + 2]!], t), rx = W[0] - v[k]!, ry = W[1] - v[k + 1]!, rz = W[2] - v[k + 2]!, f = (rx * nx + ry * ny + rz * nz) * env.drag, s = env.drag * .22;
      v[k] = v[k]! + (nx * f + rx * s) * dt; v[k + 1] = v[k + 1]! + (ny * f + ry * s) * dt; v[k + 2] = v[k + 2]! + (nz * f + rz * s - g) * dt;
      p[k] = p[k]! + v[k]! * dt; p[k + 1] = p[k + 1]! + v[k + 1]! * dt; p[k + 2] = p[k + 2]! + v[k + 2]! * dt;
    }
    const { la, lb, ll, lk } = this, nl = la.length, cp = Float64Array.from(caps.flatMap(c => { const e = [c.b[0] - c.a[0], c.b[1] - c.a[1], c.b[2] - c.a[2]]; return [...c.a, ...e, 1 / (e[0]! ** 2 + e[1]! ** 2 + e[2]! ** 2 + 1e-6), c.ra, c.rb - c.ra, Math.max(c.ra, c.rb)]; }));
    for (let it = 0; it < 4; it++) {
      for (let c = 0; c < nl; c++) {
        const a = la[c]!, b = lb[c]!, wa = inv[a / 3]!, wb = inv[b / 3]!, w = wa + wb; if (w === 0) continue;
        const dx = p[b]! - p[a]!, dy = p[b + 1]! - p[a + 1]!, dz = p[b + 2]! - p[a + 2]!, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, l = ll[c]!;
        // un tissu résiste à l'étirement, presque pas au plissement
        const k = (d > l ? lk[c]! : lk[c]! * .35) * (d - l) / d / w, ka = k * wa, kb = k * wb;
        p[a] = p[a]! + dx * ka; p[a + 1] = p[a + 1]! + dy * ka; p[a + 2] = p[a + 2]! + dz * ka; p[b] = p[b]! - dx * kb; p[b + 1] = p[b + 1]! - dy * kb; p[b + 2] = p[b + 2]! - dz * kb;
      }
      if (it & 1) for (let e = 0; e < this.n; e++) {
        if (!inv[e]) continue; const k = e * 3; let x = p[k]!, y = p[k + 1]!, z = p[k + 2]!;
        for (let c = 0; c < cp.length; c += 10) {
          const px = x - cp[c]!, py = y - cp[c + 1]!, pz = z - cp[c + 2]!, ex = cp[c + 3]!, ey = cp[c + 4]!, ez = cp[c + 5]!;
          let s = (px * ex + py * ey + pz * ez) * cp[c + 6]!; s = s < 0 ? 0 : s > 1 ? 1 : s;
          const dx = px - ex * s, dy = py - ey * s, dz = pz - ez * s, d2 = dx * dx + dy * dy + dz * dz, R = cp[c + 9]!; if (d2 > R * R) continue;
          const d = Math.sqrt(d2) || 1e-6, r = cp[c + 7]! + cp[c + 8]! * s; if (d < r) { const m = (r - d) / d; x += dx * m; y += dy * m; z += dz * m; if (grip) { x += (q[k]! - x) * grip; y += (q[k + 1]! - y) * grip; z += (q[k + 2]! - z) * grip; } }
        }
        if (z < floor) { z = floor; x += (q[k]! + env.ground[0] * dt - x) * fr; y += (q[k + 1]! + env.ground[1] * dt - y) * fr; }
        p[k] = x; p[k + 1] = y; p[k + 2] = z;
      }
    }
    for (let k = 0; k < p.length; k++) v[k] = clamp((p[k]! - q[k]!) / dt, -400, 400) * .999;
  }
}
/** Air périodique : une boucle d'animation doit retomber exactement sur ses pieds. */
export const breeze = (base: V, gust: number, period: number, seed = 0) => (p: V, t: number): V => {
  const w = t / period * Math.PI * 2, a = Math.sin(w + p[2] * .16 + p[0] * .1 + seed), b = Math.sin(2 * w - p[2] * .27 + p[1] * .2 + seed * 1.7), c = Math.sin(3 * w + p[0] * .35 - p[2] * .2 + seed * 2.3);
  return [base[0] + gust * (a * .6 + c * .4), base[1] + gust * (b * .6 - a * .25), base[2] + gust * (.35 * b + .3 * c)];
};
