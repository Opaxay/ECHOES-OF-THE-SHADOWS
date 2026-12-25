/** Petits dessins que seul le puits emploie : la vraie échelle, les ombres du passé, la clochette. */
import type { Frame, RGB, Surface } from '../core/types';
import { PUITS_GEO as G } from './puits.room';

interface Point { c: RGB; /** émission */ e?: number; /** normale x */ nx?: number }
/** Image dressée face à nous ; z = 0 en bas. */
export function image(w: number, h: number, peint: (x: number, z: number) => Point | null): Frame {
  const p = () => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), s: Surface = { albedo: p(), geo: p(), mat: p() };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const z = h - 1 - y, q = peint(x, z); if (!q) continue; const i = (y * w + x) * 4;
    s.albedo.data.set([...q.c, 255], i); s.geo.data.set([128 + (q.nx ?? 0) * 100, 128, z, 255], i); s.mat.data.set([(q.e ?? 0) * 255, 0, 0, 255], i);
  }
  return { surface: s, ax: w >> 1, ay: h - 1 };
}

const BOIS: RGB[] = [[56, 32, 46], [92, 54, 54], [133, 80, 64], [172, 116, 76], [208, 156, 100]];
const LARGE = G.ladder.half * 2 + 2, HAUT = G.ladder.z0 + 3;
/** Montants et barreaux au même pas que ce qui reste au mur. */
function bois(x: number, z: number): Point | null {
  const bord = Math.min(x, LARGE - 1 - x), gauche = x < LARGE / 2, rang = (z + 11) % 13;
  if (bord < 3) return { c: BOIS[bord === 0 ? 0 : (gauche ? 3 : 2) - (z % 9 === 0 ? 1 : 0)]!, nx: gauche ? -.5 : .5 };
  return rang < 3 ? { c: BOIS[[1, 3, 4][rang]!]! } : null;
}
const relevees = new Map<number, Frame>();
/** La vraie échelle, dont le pied est à la hauteur z. Relevée dans la galerie, l'arc de pierre cache ce qui dépasse. */
export function echelle(z: number): Frame {
  let f = relevees.get(z); if (f) return f; const { half, top, z: seuil } = G.gallery;
  f = image(LARGE, HAUT, (x, k) => { const u = (x + .5 - LARGE / 2) / half; return z + k > top - half + half * Math.sqrt(Math.max(0, 1 - u * u)) && z + k > seuil ? null : bois(x, k); });
  relevees.set(z, f); return f;
}

/** Une ombre du passé : noire, avec le liseré d'or des souvenirs. */
function souvenir(w: number, h: number, plein: (x: number, z: number) => boolean): Frame {
  const dans = (x: number, z: number) => x >= 0 && z >= 0 && x < w && z < h && plein(x, z);
  return image(w + 2, h + 2, (X, Z) => { const x = X - 1, z = Z - 1; return dans(x, z) ? { c: [8, 6, 20] } : dans(x - 1, z) || dans(x + 1, z) || dans(x, z - 1) || dans(x, z + 1) ? { c: [255, 190, 96], e: .5 } : null; });
}
/** L'échelle d'autrefois : montants d'ombre, barreaux d'un seul trait, pour voir l'enfant passer derrière eux. */
export const ECHELLE_OMBRE = image(LARGE, HAUT, (x, z) => { const m = Math.min(x, LARGE - 1 - x); return m > 0 && m < 3 ? { c: [8, 6, 20] } : m === 0 || m === 3 || (z + 11) % 13 === 1 ? { c: [255, 190, 96], e: .5 } : null; });

/** Un trait à la pierre blanche, tracé d'une main d'enfant, de plus en plus long. */
export const TRAITS = Array.from({ length: 22 }, (_, n) => image(22, 3, (x, z) => (x <= n && Math.abs(z - 1 + Math.sin(x * .32) * .9) < .8 ? { c: [255, 226, 170], e: .7 } : null)));

/** Sous le chien, contre la pierre : de l'humidité, dirait-on. Bords rongés, à peine plus sombre que le mur. */
const PETIT = ['...xxx...', '..xxxxx..', '.xxxxxx..', '.xxxxxxx.', '.xxxxxx..', '..xxxx...', '..xxxxx..', '.xxxxxxx.', '.xxxxxxxx', 'xxxxxxxxx', 'xxxxxxxxx', 'xxxxxxxxx', 'xxxxxxxxx', '.xxxxxxxx', '.xxxxxxxx', 'xxxxxxxxx', 'xxxxxxxxx'];
export const TACHE = image(9, 17, (x, z) => {
  const plein = (i: number, j: number) => PETIT[16 - j]?.[i] === 'x'; if (!plein(x, z)) return null; const bord = !plein(x - 1, z) || !plein(x + 1, z) || !plein(x, z + 1);
  return bord && (x + z) % 2 ? null : { c: bord ? [84, 72, 98] : (x * 3 + z * 5) % 7 ? [66, 55, 82] : [76, 64, 92] };
});

const CUIVRE: Record<string, RGB> = { f: [255, 236, 170], c: [214, 160, 76], d: [128, 78, 52] }, FORME = ['..d..', '.cdd.', '.fcd.', '.fcd.', '..c..'];
export const CLOCHETTE = image(5, 5, (x, z) => { const c = CUIVRE[FORME[z]![x]!]; return c ? { c, e: .3 } : null; });
