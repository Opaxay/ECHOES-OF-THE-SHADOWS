/**
 * LES DEUX CIELS du rond. `npx tsx tools/rooms/rond.ciel.ts` écrit public/art/rooms/rond.ciel.png (320 × 320, des valeurs et non des couleurs) :
 * R = clarté de la grande traînée, G = sa teinte (0 rose, 1 bleu), tout autour du pôle ; B = le soir d'or, dans le coin de 160 × 160.
 */
import { fbm, noise, savePng } from '../paint/kit';
import type { Pixels } from '../../src/core/types';

const S = 320, clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** La traînée : une rivière de lumière en travers du ciel, un coeur plus chaud, et des veines de poussière noire qui la fendent. */
function nuit(x: number, y: number): [number, number] {
  const a = -.72, u = x * Math.cos(a) + y * Math.sin(a), v0 = -x * Math.sin(a) + y * Math.cos(a), v = v0 - 26 + 9 * Math.sin(u * .019 + .6) + (fbm(u * .02 + 7, v0 * .02, 3, 3) - .5) * 26;
  const nu = fbm(x * .035 + 11, y * .035 + 5, 8, 5), fin = fbm(x * .11 + 3, y * .11, 21, 4), l = 25 + 9 * Math.exp(-(((u - 14) / 46) ** 2)), band = Math.exp(-((v / l) ** 2)), coeur = Math.exp(-((v / 13) ** 2) - (((u - 14) / 58) ** 2));
  // la poussière : un bras principal au milieu, des filaments qui s'en échappent
  const veine = fbm(u * .028 + 31, v * .07 + 9, 44, 5), bras = Math.exp(-(((v + 3 + 7 * Math.sin(u * .045 + 1)) / 6.5) ** 2)) * smooth(-95, -20, u) * 1.05, fil = smooth(.53, .7, veine) * Math.exp(-((v / 24) ** 2)) * 1.1;
  let c = band * (.3 + .52 * nu) + coeur * .55 + (fin - .5) * .34 * band + .1 * smooth(.45, .75, fbm(x * .018, y * .018 + 20, 60, 4)); c *= 1 - clamp(bras * (.35 + .9 * fbm(u * .06, v * .09, 71, 3)) + fil) * .86;
  const teinte = clamp(.62 - coeur * .9 - band * .2 + (fbm(x * .024 + 50, y * .024, 90, 3) - .5) * 1.5);
  return [clamp(c * .92), teinte];
}
/** Le soir d'or, arrêté : de longues strates de nuages, le ventre en feu, plus clair du côté du soleil (le bas). */
function or(x: number, y: number): number {
  const X = x - 80, Y = y - 80, w = Y * .94 - X * .3, u = X * .94 + Y * .3; let v = .6 + w * .0052;
  const strate = (q: number) => fbm(u * .018 + 4, q * .085 + Math.sin(u * .03) * .4, 21, 4) + (fbm(u * .06, q * .24, 25, 3) - .5) * .34 - .56, n = strate(w);
  if (n > 0) { const feu = strate(w + 2.4) <= .015, dos = strate(w - 2) <= 0; v += feu ? .24 : dos ? -.1 : -.2 - Math.min(.12, n * .7); }
  return clamp(v + (noise(u * .03, w * .2, 5) - .5) * .05);
}
if (process.argv[1]?.endsWith('rond.ciel.ts')) {
  const im: Pixels = { w: S, h: S, data: new Uint8ClampedArray(S * S * 4).fill(255) };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const k = (y * S + x) * 4, [c, t] = nuit(x - 160, y - 160); im.data[k] = c * 255; im.data[k + 1] = t * 255; im.data[k + 2] = x < 160 && y < 160 ? or(x, y) * 255 : 0; }
  savePng(im, process.argv[2] ?? 'public/art/rooms/rond.ciel.png');
}
