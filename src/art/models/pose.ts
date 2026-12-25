/**
 * POSE D'UN OBJET VOXEL : la convention unique partagée par les ombres CPU, les sprites et le rendu GPU.
 *
 * Repère local, en voxels : u = i-16 (droite), v = j-16 (sud), w = k (haut) ; 32 au lieu de 16 pour un modèle fin (`size` 64). [u0,u1]x[v0,v1]x[w0,w1] = boîte occupée.
 *   flip 0 (debout)   : (a, b, c) = ( u,             v, w      )
 *   flip 1 (à l'envers) : (a, b, c) = (-u,             v, w1 - w )    demi-tour autour de l'axe nord-sud
 *   flip 2 (couché)   : (a, b, c) = ( w - (w0+w1)/2, v, u1 - u )    quart de tour : le haut part vers +x, centré sur pos
 * Puis yaw θ = yaw·22,5°, horaire vu de dessus (y va vers le bas de l'écran), et mise à l'échelle :
 *   x = pos.x + scale·(a·cosθ - b·sinθ)
 *   y = pos.y + scale·(a·sinθ + b·cosθ)
 *   z = pos.z + scale·c
 */
import { VOX, type Flip, type VoxelModel } from '../../core/types';

export interface Bounds { u0: number; u1: number; v0: number; v1: number; w0: number; w1: number }
export const YAW_STEP = Math.PI / 8;

const cache = new WeakMap<VoxelModel, Bounds>();
/** Boîte occupée, en coordonnées locales continues. */
export function voxelBounds(m: VoxelModel): Bounds {
  let b = cache.get(m); if (b) return b;
  const N = m.size ?? VOX, C = N / 2; b = { u0: N, u1: -N, v0: N, v1: -N, w0: N, w1: 0 };
  for (let k = 0, n = 0; k < N; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++, n++) if (m.voxels[n]) {
    b.u0 = Math.min(b.u0, i - C); b.u1 = Math.max(b.u1, i - C + 1);
    b.v0 = Math.min(b.v0, j - C); b.v1 = Math.max(b.v1, j - C + 1);
    b.w0 = Math.min(b.w0, k); b.w1 = Math.max(b.w1, k + 1);
  }
  cache.set(m, b); return b;
}

/** Boîte occupée une fois l'objet basculé, avant yaw et échelle : [a0,a1]x[b0,b1]x[c0,c1]. */
export function posedBounds(m: VoxelModel, flip: Flip) {
  const { u0, u1, v0, v1, w0, w1 } = voxelBounds(m), h = (w1 - w0) / 2;
  if (flip === 1) return { a0: -u1, a1: -u0, b0: v0, b1: v1, c0: 0, c1: w1 - w0 };
  if (flip === 2) return { a0: -h, a1: h, b0: v0, b1: v1, c0: 0, c1: u1 - u0 };
  return { a0: u0, a1: u1, b0: v0, b1: v1, c0: w0, c1: w1 };
}

/** Application affine « point (a,b,c) basculé » vers « indices continus (i,j,k) dans la grille » : i = o + M·(a,b,c). */
export interface ToGrid { ox: number; oy: number; oz: number; m: readonly number[] }
export function toGrid(m: VoxelModel, flip: Flip): ToGrid {
  const { u1, w0, w1 } = voxelBounds(m), C = (m.size ?? VOX) / 2;
  if (flip === 1) return { ox: C, oy: C, oz: w1, m: [-1, 0, 0, 0, 1, 0, 0, 0, -1] };
  if (flip === 2) return { ox: u1 + C, oy: C, oz: (w0 + w1) / 2, m: [0, 0, -1, 0, 1, 0, 1, 0, 0] };
  return { ox: C, oy: C, oz: 0, m: [1, 0, 0, 0, 1, 0, 0, 0, 1] };
}
