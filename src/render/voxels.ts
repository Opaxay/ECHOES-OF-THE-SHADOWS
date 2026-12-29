import { VOX, type PlacedObject, type VoxelModel } from '../core/types';
import { posedBounds, toGrid, YAW_STEP } from '../art/models/pose';
import { smoothField } from '../art/models/lisse';
import type { GL } from './gl';

/** Côté de l'atlas, en tuiles de VOX voxels : 256 texels, ce que toute carte WebGL2 accepte. En hauteur, il ne prend que ce qu'il faut (4 Mo par double étage). */
const T = 8;
export const ATLAS_TILES = T * T * T;
/** Ajouté au numéro de tuile d'un modèle fin, deux fois plus grand dans les trois sens. */
const FINE = 1024;
/** L'ombre se lit dans le double fin quand il existe : même objet, bords au pixel près. */
export const shadowModel = (m: VoxelModel): VoxelModel => m.fine ?? m;

/** Place de chaque modèle : numéro de sa première tuile. Les grands d'abord, sur les coins pairs ; les petits bouchent les tuiles restantes. */
export function packModels(models: readonly VoxelModel[]): { at: number[]; big: boolean[]; tiles: number; floors: number } {
  const used = new Set<number>(), big = models.map(m => (shadowModel(m).size ?? VOX) > VOX), at: number[] = []; let floors = 0;
  for (const n of models.map((_, i) => i).sort((a, b) => Number(big[b]) - Number(big[a]))) {
    const k = big[n] ? 2 : 1; let p = -1;
    for (let z = 0; z < T && p < 0; z += k) for (let y = 0; y < T && p < 0; y += k) for (let x = 0; x < T && p < 0; x += k) if (!used.has(x + T * (y + T * z))) p = x + T * (y + T * z);
    if (p < 0) throw new Error('trop de modèles voxel');
    for (let c = 0; c < k; c++) for (let b = 0; b < k; b++) for (let a = 0; a < k; a++) used.add(p + a + T * (b + T * c));
    at[n] = p; floors = Math.max(floors, Math.floor(p / (T * T)) + k);
  }
  return { at, big, tiles: used.size, floors };
}

/** Modèles rangés dans une texture 3D : chaque texel porte la distance au voxel plein le plus proche et, tout près, à la surface lissée (src/art/models/lisse.ts). */
export class VoxelAtlas {
  readonly tex: WebGLTexture;
  /** par modèle : le numéro de sa première tuile, à donner au shader */
  readonly tile: number[] = [];
  constructor(gl: GL, models: readonly VoxelModel[]) {
    const { at, big, floors } = packModels(models);
    this.tex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_3D, this.tex);
    gl.texStorage3D(gl.TEXTURE_3D, 1, gl.R8, T * VOX, T * VOX, Math.max(1, floors) * VOX);
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, p, gl.LINEAR); // la surface lissée passe entre les centres ; texelFetch lit le reste sans mélange
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    models.forEach((m, n) => {
      const p = at[n]!, span = big[n] ? 2 * VOX : VOX;
      gl.texSubImage3D(gl.TEXTURE_3D, 0, (p % T) * VOX, (Math.floor(p / T) % T) * VOX, Math.floor(p / (T * T)) * VOX, span, span, span, gl.RED, gl.UNSIGNED_BYTE, smoothField(shadowModel(m)));
      this.tile[n] = p + (big[n] ? FINE : 0);
    });
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  }
}

/** Données d'un objet posé, prêtes pour les uniformes : 3 lignes affines monde → grille, boîte pleine dans la grille. */
export class PosedVoxels {
  readonly r0 = new Float32Array(4); readonly r1 = new Float32Array(4); readonly r2 = new Float32Array(4);
  readonly min = new Float32Array(4); readonly max = new Float32Array(4); // min.w = tuile, max.w = identifiant de pixel
  /** 0 : son ombre va où elle veut ; .5 : pas aux murs ; 1 + h : aux murs, jusqu'à h px */
  auSol = 0;
  /** sphère englobante (monde) et emprise au sol pour l'occlusion de contact */
  cx = 0; cy = 0; cz = 0; rad = 0; foot = 0; low = 0;

  set(o: PlacedObject, m: VoxelModel, tile: number, id: number) {
    const s = m.scale ?? 1, th = o.yaw * YAW_STEP, c = Math.cos(th) / s, n = Math.sin(th) / s, g = toGrid(m, o.flip), M = g.m, p = o.pos;
    // monde → (a, b, c) : a = (dx·cosθ + dy·sinθ)/s, b = (-dx·sinθ + dy·cosθ)/s, c = dz/s ; puis (a,b,c) → grille
    const row = (out: Float32Array, a: number, b: number, w: number, off: number) => {
      out[0] = a * c - b * n; out[1] = a * n + b * c; out[2] = w / s; out[3] = off - out[0]! * p.x - out[1]! * p.y - out[2]! * p.z;
    };
    row(this.r0, M[0]!, M[1]!, M[2]!, g.ox); row(this.r1, M[3]!, M[4]!, M[5]!, g.oy); row(this.r2, M[6]!, M[7]!, M[8]!, g.oz);
    const b = posedBounds(m, o.flip), lo = this.min, hi = this.max;
    for (let i = 0; i < 3; i++) {
      const q = i * 3, off = i === 0 ? g.ox : i === 1 ? g.oy : g.oz; let l = off, h = off;
      const add = (k: number, a0: number, a1: number) => { l += Math.min(k * a0, k * a1); h += Math.max(k * a0, k * a1); };
      add(M[q]!, b.a0, b.a1); add(M[q + 1]!, b.b0, b.b1); add(M[q + 2]!, b.c0, b.c1); lo[i] = l; hi[i] = h;
    }
    lo[3] = tile; hi[3] = id;
    const ma = (b.a0 + b.a1) / 2, mb = (b.b0 + b.b1) / 2, C = c * s * s, S = n * s * s;
    this.cx = p.x + ma * C - mb * S; this.cy = p.y + ma * S + mb * C; this.cz = p.z + s * (b.c0 + b.c1) / 2;
    this.rad = s * Math.hypot(b.a1 - b.a0, b.b1 - b.b0, b.c1 - b.c0) / 2;
    this.foot = s * Math.sqrt(Math.max(1, (b.a1 - b.a0) * (b.b1 - b.b0))) * .56; this.low = p.z + s * b.c0;
  }
}
