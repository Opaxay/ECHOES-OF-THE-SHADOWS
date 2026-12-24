/** Lancer de rayon exact dans une grille de voxels, accéléré par un champ de distance. Commun aux sprites et aux ombres. */
import { VOX, type VoxelModel } from '../../core/types';

const N = VOX, N2 = N * N, fields = new WeakMap<VoxelModel, Uint8Array>();

/** Distance de Tchebychev au voxel plein le plus proche (0 = plein) : dit de combien un rayon peut sauter sans rien rater. */
export function distanceField(m: VoxelModel): Uint8Array {
  let d = fields.get(m); if (d) return d;
  d = new Uint8Array(N * N2);
  for (let n = 0; n < d.length; n++) d[n] = m.voxels[n] ? 0 : N;
  // la distance de Tchebychev est le min, axe par axe, de max(pas, distance) : deux balayages en chanfrein 3x3x3 suffisent
  const relax = (dir: 1 | -1) => {
    const a = dir === 1 ? 0 : N - 1, end = dir === 1 ? N : -1;
    for (let k = a; k !== end; k += dir) for (let j = a; j !== end; j += dir) for (let i = a; i !== end; i += dir) {
      const n = i + N * j + N2 * k; let v = d![n]!; if (!v) continue;
      for (let c = -1; c <= 1; c++) for (let b = -1; b <= 1; b++) for (let e = -1; e <= 1; e++) {
        if ((c * N2 + b * N + e) * dir >= 0) continue;
        const I = i + e, J = j + b, K = k + c; if (I < 0 || J < 0 || K < 0 || I >= N || J >= N || K >= N) continue;
        const q = d![I + N * J + N2 * K]! + 1; if (q < v) v = q;
      }
      d![n] = v;
    }
  };
  relax(1); relax(-1);
  fields.set(m, d); return d;
}

/**
 * Premier voxel plein sur o + t·d, t dans [t0, t1], coordonnées de grille continues. Renvoie t, ou -1.
 * Le segment doit déjà être rogné à la grille.
 */
export function trace(dist: Uint8Array, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, t0: number, t1: number): number {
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
