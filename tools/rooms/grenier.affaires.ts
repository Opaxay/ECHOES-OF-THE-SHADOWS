/**
 * Les affaires des gens. Un manteau plié, ce qu'on portait sur la tête, ses souliers, et une chose qui dit de quel quartier on venait.
 * Aucun tas n'est pareil, et tous ont la même taille : 28 px de large, 14 de haut.
 */
import type { Mat, Rng } from '../paint/kit';
import { CHAPEAUX, SOULIERS, PETITS_SOULIERS, cloche, poser } from './dortoir.objets';
import { M, clamp01, fbm, noise, type Pinceau } from './grenier.pinceaux';

export type Quartier = 0 | 1 | 2 | 3;
const DRAPS: readonly Mat[] = [M.laine, M.laineBleue, M.laineRouille, M.feutre, M.lin, M.raie, M.cuir];

/** Un vêtement plié, posé : contour arrondi, plis qui suivent la longueur, un pan qui déborde. */
function plie(d: Pinceau, x: number, y: number, z0: number, rx: number, ry: number, h: number, m: Mat, seed: number, t = .5) {
  const pan = (noise(seed, 1, 5) - .5) * 1.4;
  d.bosse(x - rx - 2, x + rx + 3, y - ry - 1, y + ry + 2, (X, Y) => {
    const u = (X - x) / rx, v = (Y - y) / ry, e = Math.pow(Math.abs(u), 3.2) + Math.pow(Math.abs(v), 2.6) + (noise(X * .3, Y * .4, seed) - .5) * .24; if (e > 1) return null;
    return z0 + h * (1 - .34 * e) + Math.sin(X * .34 + Y * .9 + seed) * .7 - Math.max(0, pan * u) * 1.6;
  }, m, (X, Y, z, face) => t + (fbm(X * .16, Y * .3 + z * .2, seed, 3) - .5) * .34 + (face ? -.1 + (Math.round(z - z0) % 3 === 0 ? -.12 : .04) : .08), { pied: z0 });
}
/** La chose du quartier, à côté : une vitre, un heurtoir, une clochette, un masque. */
function signe(d: Pinceau, x: number, y: number, z0: number, q: Quartier, R: Rng) {
  if (q === 0) d.face(y, x - 4, x + 5, z0, z0 + 10, M.bois, (X, z) => { const b = X === x - 4 || X === x + 4 || z === z0 + 1 || z === z0 + 10 || X === x || z === z0 + 5; return b ? .56 + (z === z0 + 10 ? .2 : 0) : { t: .72 + ((X + z) % 5 === 0 ? .2 : 0), m: M.laineBleue, nz: .3 }; });
  else if (q === 1) d.sprite(x - 4, y, z0, ['.bbbbb.', '.bcccb.', '..bcb..', '.a...a.', 'b.....b', 'b.....c', '.c...c.', '..ccc..'], { a: [M.fer, .4], b: [M.bronze, .5, -.3, .3], c: [M.bronze, .78, .2, .4] });
  else if (q === 2) cloche(d, x, y, z0, 4, 7, M.bronzeNu, { t: .5, seed: R.int(0, 99) });
  else d.sprite(x - 4, y, z0, ['.ccccc.', 'cddddcb', 'c.dd..b', 'cdddccb', 'cd..dcb', '.cddcb.', '..bbb..'], { b: [M.papier, .42, .4], c: [M.papier, .64], d: [M.papier, .86, -.2, .3] });
}
/** Leurs vraies ombres se mêleraient à celles des gens : pour la lampe qui passe, les affaires sont plates. */
export function aplatir(d: Pinceau, x0: number, x1: number, y0: number, y1: number, z: number) { const g = d.s.geo.data; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * d.w + x) * 4 + 2; if (g[i]! > z) g[i] = z; } }
export function affaires(d: Pinceau, x: number, y: number, z0: number, R: Rng, q: Quartier, o: { enfant?: boolean } = {}) {
  const s = R.int(0, 999), k = o.enfant ? .74 : 1, a = R.pick(DRAPS), b = R.pick(DRAPS.filter(m => m !== a)), cote = R.chance(.5) ? 1 : -1;
  plie(d, x, y, z0, 12.5 * k, 4.6, 6 * k, a, s, .48); plie(d, x - cote * 2, y - 1, z0 + 5 * k, 8.4 * k, 3.6, 4 * k, b, s + 3, .56);
  const c = CHAPEAUX[R.int(0, CHAPEAUX.length - 1)]!; poser(d, c, Math.round(x - cote * 2 - c.r[0]!.length / 2), y - 1, Math.round(z0 + 8 * k), { flip: R.chance(.5) });
  const p = o.enfant ? PETITS_SOULIERS : R.pick(SOULIERS); poser(d, p, x + (cote > 0 ? 3 : -3 - p.r[0]!.length), y + 6, z0);
  signe(d, x + (cote > 0 ? -11 : 11), y + 5, z0, q, R);
}
/** Lui : un grand manteau de porteur, sa sangle, ses gros souliers, une corde lovée. Plus long que les autres, et tout seul. */
export function affairesPorteur(d: Pinceau, x: number, y: number) {
  plie(d, x, y, 0, 18, 6, 7, M.cuir, 41, .46); plie(d, x - 3, y - 1, 6, 12, 4.6, 5, M.feutre, 47, .54);
  d.face(y + 4, x - 1, x + 3, 1, 12, M.lin, (X, z) => .5 + (X === x ? .12 : 0) - (z % 4 === 0 ? .14 : 0));
  const c = CHAPEAUX[1]!; poser(d, c, x - 11, y - 1, 11);
  poser(d, { a: M.cuir, b: M.fer, c: 0, r: ['.45554...45554..', '.45665...45665..', '.45665...45665..', '.456665..456665.', '.4566765.4566765', '.1b1b11b.1b1b11b'] }, x + 2, y + 8, 0);
  for (let i = 0; i < 90; i++) { const u = i / 90 * Math.PI * 6, r = 6.4 - i * .012; d.put(x - 14 + Math.cos(u) * r, y + 5 + Math.sin(u) * r * .5 - Math.floor(i / 30) * 1.6, M.paille, clamp01(.5 + Math.sin(u * 3) * .16 + (Math.sin(u) > 0 ? .06 : -.16)), Math.cos(u) * .5, .6, 1 + Math.floor(i / 30) * 1.6); }
}
