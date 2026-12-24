/**
 * ATELIER : petites primitives pour sculpter un modèle 32^3 en code.
 * Coordonnées centrées et continues : u, v dans -16..16 (droite, sud), w dans 0..32 (haut). On teste le centre des voxels.
 * Chaque voxel reçoit une matière (rampe de tons) et un ton 0..1 ; `build` ajoute usure des arêtes, creux sombres et grain.
 */
import { VOX, type ItemId, type PropId, type VoxelModel } from '../../core/types';

type Col = [number, number, number];
export const ramp = (s: string): Col[] => s.trim().split(/\s+/).map(h => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]);
export type P3 = [number, number, number];
type Num3 = (u: number, v: number, w: number) => number;
export interface Material { ramp: Col[]; /** amplitude du grain */ grain?: number; /** clarté des arêtes usées */ wear?: number; /** noirceur des creux */ dirt?: number; /** étirement du grain par axe (fil du bois) */ fiber?: P3; emissive?: number }

export const hash3 = (x: number, y: number, z: number, s = 0) => { let h = (x * 374761393 + y * 668265263 + z * 2147483647 + s * 982451653) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 15), 1911520717); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** bruit de valeur lissé 3D, 0..1 */
export function noise3(x: number, y: number, z: number, s = 0) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t: number) => t * t * (3 - 2 * t), a = f(x - X), b = f(y - Y), c = f(z - Z);
  let r = 0; for (let n = 0; n < 8; n++) { const i = n & 1, j = (n >> 1) & 1, k = n >> 2; r += hash3(X + i, Y + j, Z + k, s) * (i ? a : 1 - a) * (j ? b : 1 - b) * (k ? c : 1 - c); }
  return r;
}
const at = (i: number, j: number, k: number) => i + VOX * (j + VOX * k);
const inGrid = (i: number, j: number, k: number) => i >= 0 && j >= 0 && k >= 0 && i < VOX && j < VOX && k < VOX;

export class Sculpt {
  readonly mat = new Uint8Array(VOX ** 3); readonly tone = new Float32Array(VOX ** 3);
  private mats: Material[] = [];
  constructor(readonly id: ItemId | PropId, private seed = 1) {}
  material(rampText: string, o: Omit<Material, 'ramp'> = {}): number { this.mats.push({ ramp: ramp(rampText), ...o }); return this.mats.length; }

  /** Remplit la boîte là où f renvoie un ton (>= 0). f renvoie -1 pour laisser tel quel, -2 pour creuser. */
  fill(lo: P3, hi: P3, m: number, f: Num3) {
    for (let k = Math.max(0, Math.floor(lo[2])); k < Math.min(VOX, Math.ceil(hi[2])); k++)
      for (let j = Math.max(0, Math.floor(lo[1] + 16)); j < Math.min(VOX, Math.ceil(hi[1] + 16)); j++)
        for (let i = Math.max(0, Math.floor(lo[0] + 16)); i < Math.min(VOX, Math.ceil(hi[0] + 16)); i++) {
          const t = f(i - 15.5, j - 15.5, k + .5), n = at(i, j, k); if (t >= 0) { this.mat[n] = m; this.tone[n] = t; } else if (t === -2) this.mat[n] = 0;
        }
    return this;
  }
  box(lo: P3, hi: P3, m: number, t = .5) { return this.fill(lo, hi, m, (u, v, w) => u > lo[0] && u < hi[0] && v > lo[1] && v < hi[1] && w > lo[2] && w < hi[2] ? t : -1); }
  ball(c: P3, r: number, m: number, t: number | Num3 = .5) { return this.ellipsoid(c, [r, r, r], m, t); }
  ellipsoid(c: P3, r: P3, m: number, t: number | Num3 = .5) {
    return this.fill([c[0] - r[0], c[1] - r[1], c[2] - r[2]], [c[0] + r[0], c[1] + r[1], c[2] + r[2]], m,
      (u, v, w) => ((u - c[0]) / r[0]) ** 2 + ((v - c[1]) / r[1]) ** 2 + ((w - c[2]) / r[2]) ** 2 <= 1 ? (typeof t === 'number' ? t : t(u, v, w)) : -1);
  }
  /** Solide de révolution d'axe vertical : R(w) rayon extérieur, r(w) rayon creux. */
  lathe(cx: number, cy: number, w0: number, w1: number, R: (w: number) => number, m: number, t: number | Num3 = .5, r: (w: number) => number = () => -1) {
    return this.fill([-16, -16, w0], [16, 16, w1], m, (u, v, w) => { const d = Math.hypot(u - cx, v - cy); return d <= R(w) && d > r(w) ? (typeof t === 'number' ? t : t(u, v, w)) : -1; });
  }
  /** Tube le long d'une ligne brisée ; rayon interpolé de r0 à r1. */
  tube(pts: P3[], r0: number, m: number, t = .5, r1 = r0) {
    const total = pts.length - 1;
    for (let s = 0; s < total; s++) {
      const a = pts[s]!, b = pts[s + 1]!, d: P3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1, R = Math.max(r0, r1);
      this.fill([Math.min(a[0], b[0]) - R, Math.min(a[1], b[1]) - R, Math.min(a[2], b[2]) - R], [Math.max(a[0], b[0]) + R, Math.max(a[1], b[1]) + R, Math.max(a[2], b[2]) + R], m, (u, v, w) => {
        const q = Math.max(0, Math.min(1, ((u - a[0]) * d[0] + (v - a[1]) * d[1] + (w - a[2]) * d[2]) / L2)), r = r0 + (r1 - r0) * (s + q) / total;
        return Math.hypot(u - a[0] - d[0] * q, v - a[1] - d[1] * q, w - a[2] - d[2] * q) <= r ? t : -1;
      });
    }
    return this;
  }
  /** Repeint les voxels existants : f renvoie [matière, ton], un ton, ou null. */
  paint(f: (u: number, v: number, w: number, m: number, t: number) => [number, number] | number | null) {
    for (let k = 0, n = 0; k < VOX; k++) for (let j = 0; j < VOX; j++) for (let i = 0; i < VOX; i++, n++) if (this.mat[n]) {
      const r = f(i - 15.5, j - 15.5, k + .5, this.mat[n]!, this.tone[n]!); if (r === null) continue;
      if (typeof r === 'number') this.tone[n] = r; else { this.mat[n] = r[0]; this.tone[n] = r[1]; }
    }
    return this;
  }
  /** Enlève la matière là où f est vrai (trous, déchirures). */
  carve(f: (u: number, v: number, w: number, m: number) => boolean) {
    for (let k = 0, n = 0; k < VOX; k++) for (let j = 0; j < VOX; j++) for (let i = 0; i < VOX; i++, n++) if (this.mat[n] && f(i - 15.5, j - 15.5, k + .5, this.mat[n]!)) this.mat[n] = 0;
    return this;
  }
  /** Ajoute un voxel dans la matière de son voisin le plus proche. */
  graft(i: number, j: number, k: number) {
    let from = -1, near = 9;
    for (let c = -1; c <= 1; c++) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const d = Math.abs(a) + Math.abs(b) + Math.abs(c); if (d < near && this.solid(i + a, j + b, k + c)) { near = d; from = at(i + a, j + b, k + c); } }
    if (from >= 0) { this.mat[at(i, j, k)] = this.mat[from]!; this.tone[at(i, j, k)] = this.tone[from]!; }
  }
  solid(i: number, j: number, k: number) { return inGrid(i, j, k) && this.mat[at(i, j, k)]! > 0; }

  build(): VoxelModel {
    const voxels = new Uint8Array(VOX ** 3), palette: Col[] = [[0, 0, 0]], emissive: Record<number, number> = {}, index = new Map<string, number>();
    for (let k = 0, n = 0; k < VOX; k++) for (let j = 0; j < VOX; j++) for (let i = 0; i < VOX; i++, n++) {
      const id = this.mat[n]!; if (!id) continue;
      const m = this.mats[id - 1]!; let full = 0;
      for (let c = -2; c <= 2; c++) for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if ((a || b || c) && this.solid(i + a, j + b, k + c)) full++;
      const curve = (.58 - full / 124) * 1.1, f = m.fiber ?? [.45, .45, .45];
      let t = this.tone[n]! + (curve > 0 ? curve * (m.wear ?? .35) : curve * (m.dirt ?? .7));
      t += (noise3(i * f[0], j * f[1], k * f[2], this.seed) - .5) * (m.grain ?? .3) + (hash3(i, j, k, this.seed) > .95 ? -(m.grain ?? .3) * .4 : 0);
      const q = Math.max(0, Math.min(m.ramp.length - 1, Math.round(t * (m.ramp.length - 1)))), key = `${id}:${q}`;
      let p = index.get(key); if (!p) { p = palette.push(m.ramp[q]!) - 1; index.set(key, p); if (m.emissive) emissive[p] = m.emissive; }
      voxels[n] = p;
    }
    return { id: this.id, voxels, palette, ...(Object.keys(emissive).length ? { emissive } : {}) };
  }
}
