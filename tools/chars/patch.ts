/** CALQUES : ne livrer d'une image que ce qu'un ajout y change. Le jeu la recompose au chargement, au pixel près (src/art/chars.ts). */
import type { Frame } from '../../src/core/types';
import { makeSurface } from '../paint/kit';
import { trim } from './pixel';

const CH = ['albedo', 'geo', 'mat'] as const;
/** Pixels de `full` qui diffèrent de `bare`. L'ajout ne doit rien effacer : il couvre, c'est tout. */
export function patch(bare: Frame, full: Frame): Frame {
  const { w, h } = full.surface.albedo, b = bare.surface, s = makeSurface(w, h), dx = bare.ax - full.ax, dy = bare.ay - full.ay;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4; if (!full.surface.albedo.data[i + 3]) continue; const X = x + dx, Y = y + dy, o = X >= 0 && Y >= 0 && X < b.albedo.w && Y < b.albedo.h ? (Y * b.albedo.w + X) * 4 : -1;
    if (o >= 0 && CH.every(c => [0, 1, 2, 3].every(k => b[c].data[o + k] === full.surface[c].data[i + k]))) continue;
    for (const c of CH) s[c].data.set(full.surface[c].data.subarray(i, i + 4), i);
  }
  let lost = 0; for (let y = 0; y < b.albedo.h; y++) for (let x = 0; x < b.albedo.w; x++) { if (!b.albedo.data[(y * b.albedo.w + x) * 4 + 3]) continue; const X = x - dx, Y = y - dy; if (X < 0 || Y < 0 || X >= w || Y >= h || !full.surface.albedo.data[(Y * w + X) * 4 + 3]) lost++; }
  if (lost) throw new Error(`calque impossible : ${lost} pixels effacés`);
  return trim({ surface: s, ax: full.ax, ay: full.ay });
}
