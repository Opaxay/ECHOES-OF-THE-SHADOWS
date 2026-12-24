import { VOX, type PlacedObject, type VoxelModel } from '../core/types';
import { posedBounds, toGrid, YAW_STEP } from '../art/models/pose';
import { distanceField } from '../art/models/ray';
import type { GL } from './gl';

const TX = 4, TY = 4, TZ = 2; // 32 modèles au plus, texture 128x128x64 (sous le minimum garanti de 256)

/** Modèles rangés dans une texture 3D : chaque texel porte la distance au voxel plein le plus proche (0 = plein). */
export class VoxelAtlas {
  readonly tex: WebGLTexture;
  constructor(gl: GL, models: readonly VoxelModel[]) {
    if (models.length > TX * TY * TZ) throw new Error('trop de modèles voxel');
    this.tex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_3D, this.tex);
    gl.texStorage3D(gl.TEXTURE_3D, 1, gl.R8, TX * VOX, TY * VOX, TZ * VOX);
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, p, gl.NEAREST);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    models.forEach((m, n) => gl.texSubImage3D(gl.TEXTURE_3D, 0, (n % TX) * VOX, (Math.floor(n / TX) % TY) * VOX, Math.floor(n / (TX * TY)) * VOX, VOX, VOX, VOX, gl.RED, gl.UNSIGNED_BYTE, distanceField(m)));
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  }
}

/** Données d'un objet posé, prêtes pour les uniformes : 3 lignes affines monde → grille, boîte pleine dans la grille. */
export class PosedVoxels {
  readonly r0 = new Float32Array(4); readonly r1 = new Float32Array(4); readonly r2 = new Float32Array(4);
  readonly min = new Float32Array(4); readonly max = new Float32Array(4); // min.w = tuile, max.w = identifiant de pixel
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
