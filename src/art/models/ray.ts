/** Lancer de rayon exact dans une grille de voxels, accéléré par un champ de distance. Commun aux sprites et aux ombres. */
import { VOX, type VoxelModel } from '../../core/types';

const fields = new WeakMap<VoxelModel, Uint8Array>();

/** Distance de Tchebychev au voxel plein le plus proche (0 = plein) : dit de combien un rayon peut sauter sans rien rater. */
export function distanceField(m: VoxelModel): Uint8Array {
  let d = fields.get(m); if (d) return d; const N = m.size ?? VOX, P = N + 2, g = new Uint8Array(P * P * P).fill(N); // une marge vide autour : aucun bord à tester
  d = new Uint8Array(N * N * N); const row = (j: number, k: number) => 1 + P * (j + 1 + P * (k + 1));
  for (let k = 0, n = 0; k < N; k++) for (let j = 0; j < N; j++) for (let i = 0, o = row(j, k); i < N; i++, n++, o++) if (m.voxels[n]) g[o] = 0;
  // la distance de Tchebychev est le min, axe par axe, de max(pas, distance) : deux balayages en chanfrein 3x3x3 suffisent
  const before: number[] = []; for (let c = -1; c <= 1; c++) for (let b = -1; b <= 1; b++) for (let e = -1; e <= 1; e++) { const q = e + P * (b + P * c); if (q < 0) before.push(q); }
  for (const dir of [1, -1]) for (let k = 0; k < N; k++) for (let j = 0; j < N; j++) {
    let o = dir > 0 ? row(j, k) : row(N - 1 - j, N - 1 - k) + N - 1;
    for (let i = 0; i < N; i++, o += dir) { let v = g[o]!; if (v < 2) continue; for (let q = 0; q < 13; q++) { const u = g[o + before[q]! * dir]! + 1; if (u < v) v = u; } g[o] = v; }
  }
  for (let k = 0; k < N; k++) for (let j = 0; j < N; j++) { const o = row(j, k); d.set(g.subarray(o, o + N), N * (j + N * k)); }
  fields.set(m, d); return d;
}

/**
 * Premier voxel plein sur o + t·d, t dans [t0, t1], coordonnées de grille continues. Renvoie t, ou -1.
 * Le segment doit déjà être rogné à la grille, dont le côté se lit dans la taille du champ.
 */
export function trace(dist: Uint8Array, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, t0: number, t1: number): number {
  const N = dist.length > VOX ** 3 ? VOX * 2 : VOX, N2 = N * N;
  const ix = dx !== 0 ? 1 / dx : 0, iy = dy !== 0 ? 1 / dy : 0, iz = dz !== 0 ? 1 / dz : 0;
  let t = t0 + 1e-5;
  for (let guard = 0; guard < 200 && t < t1; guard++) {
    const x = ox + dx * t, y = oy + dy * t, z = oz + dz * t;
    const i = x < 0 ? 0 : x >= N ? N - 1 : x | 0, j = y < 0 ? 0 : y >= N ? N - 1 : y | 0, k = z < 0 ? 0 : z >= N ? N - 1 : z | 0;
    const D = dist[i + N * j + N2 * k]!; if (D === 0) return t;
    let q = 1e9, s;
    if (dx > 0) { s = (i + D - ox) * ix; if (s < q) q = s; } else if (dx < 0) { s = (i + 1 - D - ox) * ix; if (s < q) q = s; }
    if (dy > 0) { s = (j + D - oy) * iy; if (s < q) q = s; } else if (dy < 0) { s = (j + 1 - D - oy) * iy; if (s < q) q = s; }
    if (dz > 0) { s = (k + D - oz) * iz; if (s < q) q = s; } else if (dz < 0) { s = (k + 1 - D - oz) * iz; if (s < q) q = s; }
    t = q > t ? q + 1e-5 : t + 1e-4;
  }
  return -1;
}
