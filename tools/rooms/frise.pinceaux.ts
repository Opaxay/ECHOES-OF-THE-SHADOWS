/**
 * Pinceaux de la frise : recopier de vrais morceaux des lieux déjà peints, et faire glisser une matière dans la suivante.
 * Tout est sur un seul plan, comme un bas-relief : `z` se lit au-dessus du pied du mur.
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Pixels, Surface } from '../../src/core/types';
import { hex, loadPng, ramp } from '../paint/kit';
import type { Col, Mat } from '../paint/kit';
import { Deco, R2, clamp01, fbm, noise, smooth } from './seuil.brushes';
import type { Tone } from './seuil.brushes';
import { C, Courses } from './puits';

export { C, Courses, Deco, R2, clamp01, fbm, hex, noise, ramp, smooth };
export type { Col, Mat, Tone };
export const SALLES = join(dirname(fileURLToPath(import.meta.url)), '../../public/art/rooms');
export const salle = (nom: string): Surface => ({ albedo: loadPng(join(SALLES, `${nom}.albedo.png`)), geo: loadPng(join(SALLES, `${nom}.geo.png`)), mat: loadPng(join(SALLES, `${nom}.mat.png`)) });

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Tramage : vrai pour une part k des pixels, en motif régulier. */
export const trame = (x: number, y: number, k: number) => k > (BAYER[(y & 3) * 4 + (x & 3)]! + .5) / 16;

export interface Pixel { r: number; g: number; b: number; a: number; z: number; ecran: number }
export class Bande extends Deco {
  /** Recopie tels quels des pixels d'un lieu : couleur, relief, matière. `ok` reçoit le pixel source et ses coordonnées là-bas. */
  colle(src: Surface, sx: number, sy: number, w: number, h: number, dx: number, dy: number, o: { miroir?: boolean; ok?: (x: number, y: number, p: Pixel) => boolean; ecran?: boolean } = {}) {
    const A = src.albedo.w, canaux: [Pixels, Pixels][] = [[src.albedo, this.s.albedo], [src.geo, this.s.geo], [src.mat, this.s.mat]];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const x = sx + (o.miroir ? w - 1 - i : i), y = sy + j, X = dx + i, Y = dy + j; if (x < 0 || y < 0 || x >= A || y >= src.albedo.h || X < 0 || Y < 0 || X >= this.w || Y >= this.h) continue;
      const a = (y * A + x) * 4, b = (Y * this.w + X) * 4, c = src.albedo.data; if (!c[a + 3]) continue;
      if (o.ok && !o.ok(x, y, { r: c[a]!, g: c[a + 1]!, b: c[a + 2]!, a: c[a + 3]!, z: src.geo.data[a + 2]!, ecran: src.mat.data[a + 2]! })) continue;
      for (const [s, d] of canaux) for (let q = 0; q < 4; q++) d.data[b + q] = s.data[a + q]!;
      if (o.miroir) this.s.geo.data[b] = 256 - this.s.geo.data[b]!; if (o.ecran) this.s.mat.data[b + 2] = 255;
    }
  }
  /** Clarté du pixel déjà peint, 0..1. */
  clarte(x: number, y: number) { const i = (y * this.w + x) * 4, a = this.s.albedo.data; return (a[i]! * .3 + a[i + 1]! * .55 + a[i + 2]! * .15) / 255; }
  couleur(x: number, y: number, c: Col) { const i = (y * this.w + x) * 4; this.s.albedo.data.set(c, i); }
  /** Rend au noir, par paliers tramés : jamais de voile gris. */
  nuit(x0: number, x1: number, y0: number, y1: number, k: (x: number, y: number) => number) {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const v = clamp01(k(x, y)) * 6, q = (Math.floor(v) + (trame(x, y, v % 1) ? 1 : 0)) / 6; if (q < 1) this.shade(x, y, q); }
  }
}

/** Rampe entre deux rampes, sept tons. `k` tramé par le peintre : les deux pierres se mêlent grain par grain. */
const NIVEAUX = 8, melees = new Map<string, Mat>();
const ton = (r: readonly Col[], i: number): Col => { const u = i / 6 * (r.length - 1), a = r[Math.floor(u)]!, b = r[Math.ceil(u)]!, f = u % 1; return [0, 1, 2].map(j => a[j]! + (b[j]! - a[j]!) * f) as Col; };
export function melange(nom: string, a: readonly Col[], b: readonly Col[], x: number, y: number, k: number, o: Partial<Mat> = {}): Mat {
  const v = clamp01(k) * NIVEAUX, n = Math.floor(v) + (trame(x, y, v % 1) ? 1 : 0), cle = `${nom}${n}${o.wet ?? 0}`; let m = melees.get(cle);
  if (!m) { m = { ramp: Array.from({ length: 7 }, (_, i) => { const p = ton(a, i), q = ton(b, i); return [0, 1, 2].map(j => Math.round(p[j]! + (q[j]! - p[j]!) * n / NIVEAUX)) as Col; }), dither: .3, screen: 1, ...o }; melees.set(cle, m); }
  return m;
}

/** Rampes des lieux traversés, celles de leurs peintres. */
export const T = {
  puits: C.mur, hautPuits: C.haut,
  gradins: ramp('261c38 443350 6b4f69 967387 bd9890 dcc0a0 f2e2bc'),
  lavoir: ramp('17172f 252543 383857 4f4f6c 696982 86869a a6a3aa c8c0b6'),
  taille: ramp('1b1c36 2d3050 454a68 606680 7f8696 a2a6a8 c4c3b6 e4dcc6'),
  enduit: ramp('2b2844 443f5c 5f5a76 7b768e 9791a2 b1abb1 c9c2ba e0d7c4'),
  platre: R2.platre, dalle: C.dalle, vase: C.vase,
  pave: ramp('231a34 3c2c48 5e4660 84627a a98489 cfaa98 ecd0ac'),
  bleu: ramp('1c1e38 2d3350 444c68 5d677c 7a8590 9aa3a0 bcbfb0 dcd6c0'),
  vert: ramp('1a213a 29364e 3f5163 576c76 75898a 96a49b b9beab dad7bd'),
  chaude: ramp('1e1c37 312f4f 4a4966 65647b 84848f a2a19f c2bdad e2d7be'),
  noir: ramp('030209 06040f 0a0716 0e0b1f 14102a 1b1636'),
} as const;
export const E = {
  bois: { ramp: R2.chene, dither: .35, screen: 1 } as Mat, poutre: { ramp: R2.poutre, dither: .4, screen: 1 } as Mat, platre: { ramp: R2.platre, dither: .4, screen: 1 } as Mat,
  pierre: { ramp: T.gradins, dither: .35, screen: 1 } as Mat, fer: { ramp: R2.fer, dither: .3, wet: .2, screen: 1 } as Mat, suie: { ramp: R2.suie, dither: .4, screen: 1 } as Mat,
  tuile: { ramp: ramp('24142e 3c2140 5c3150 844a5c aa6a68 cc9080'), dither: .35 } as Mat, jour: { ramp: R2.ciel, dither: .35, emit: .9 } as Mat, noir: { ramp: T.noir, dither: .4, screen: 1 } as Mat,
  mousse: { ramp: ramp('12283a 1c4448 2f6650 4c7a4c 7e9450'), dither: .2 } as Mat, terre: { ramp: ramp('2a1a2e 4a2e40 7a4a4a a87058 cc9870'), dither: .3 } as Mat, grenat: { ramp: R2.grenat, dither: .3 } as Mat,
};
export const CRAIE: Col = hex('e6dcd0'), ENCRE: Col = hex('0c0816');
