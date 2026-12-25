/**
 * LES CIELS du rond. `npx tsx tools/rooms/rond.ciel.ts` écrit public/art/rooms/rond.{ciel,nuages}.png (des valeurs et non des couleurs).
 * ciel, 320 × 320 :
 * R = clarté de la grande traînée, G = sa teinte (0 rose, 1 bleu), tout autour du pôle ; B = le soir d'or, dans le coin de 160 × 160.
 * nuages, 320 × 640, les nuages du premier matin, les hauts puis les bas : R = matière, G = ce qu'éclaire un soleil venu de la droite, B = la même, quand il est passé en haut (en face de sa tache, voir `Etat.soleil`).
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
/** Épaisseur des nuages, 0..1. En haut une nappe pommelée, en rangs ; plus bas, quelques masses qui passent. */
function haut(x: number, y: number): number {
  const a = .5, u = x * Math.cos(a) + y * Math.sin(a), v = -x * Math.sin(a) + y * Math.cos(a), wx = (fbm(x * .02, y * .02, 101, 3) - .5) * 34, wy = (fbm(x * .02 + 40, y * .02, 102, 3) - .5) * 34;
  // des rangs courbes, coupés en flocons ; la nappe s'effiloche vers le haut à droite
  const nappe = smooth(.4, .66, fbm((u + wx) * .011 + 5, (v + wy) * .017 + 2, 103, 4) + .1 - (x - y) * .0009), rang = .5 + .5 * Math.sin((v + wy * .8) * .52), floc = fbm((u + wx) * .13, (v + wy) * .2, 104, 3);
  return clamp(smooth(.42, .72, nappe * (.42 + .3 * rang + .62 * (floc - .2))) * nappe * smooth(.55, .8, nappe));
}
function bas(x: number, y: number): number {
  const wx = (fbm(x * .03, y * .03, 111, 4) - .5) * 40, wy = (fbm(x * .03 + 9, y * .03 + 30, 112, 4) - .5) * 40, X = x + wx, Y = y + wy; let d = 0;
  for (const [cx, cy, rx, ry, a] of [[-92, 62, 66, 21, -.38], [-20, 104, 58, 17, -.3], [82, -68, 50, 13, -.42], [-128, -20, 40, 14, -.35], [120, 60, 46, 12, -.3], [16, -128, 60, 14, -.4]] as const) { const p = X - cx, q = Y - cy, u = p * Math.cos(a) + q * Math.sin(a), v = -p * Math.sin(a) + q * Math.cos(a); d = Math.max(d, 1 - Math.hypot(u / rx, v / ry)); }
  return clamp(smooth(.02, .4, d + (fbm(x * .06, y * .075, 113, 5) - .5) * .95 * smooth(-.3, .15, d)));
}
/** Ce qu'il reste de lumière à un endroit quand le soleil vient de `a` : elle se perd dans l'épaisseur qu'elle traverse. */
function traverse(f: Float32Array, x: number, y: number, a: number, k: number): number { let s = 0; for (let q = 1.5; q < 15; q += 1.5) { const X = Math.round(x + Math.cos(a) * q), Y = Math.round(y + Math.sin(a) * q); if (X >= 0 && Y >= 0 && X < S && Y < S) s += f[Y * S + X]!; } return Math.exp(-s * k); }
/** Les miettes de moins de `n` pixels s'en vont : un nuage est une masse, pas du bruit. */
function epurer(d: Float32Array, seuil: number, n: number) {
  const vu = new Uint8Array(S * S); for (let i = 0; i < S * S; i++) { if (vu[i] || d[i]! < seuil) continue; const l = [i]; vu[i] = 1; for (let q = 0; q < l.length; q++) { const k = l[q]!, x = k % S; for (const [v, ok] of [[k - 1, x > 0], [k + 1, x < S - 1], [k - S, k >= S], [k + S, k < S * (S - 1)]] as const) if (ok && !vu[v] && d[v]! >= seuil) { vu[v] = 1; l.push(v); } } if (l.length < n) for (const k of l) d[k] = 0; }
}
function nuages(): Pixels {
  const im: Pixels = { w: S, h: S * 2, data: new Uint8ClampedArray(S * S * 8).fill(255) };
  [[haut, .55], [bas, .34]].forEach((c, n) => { const [f, k] = c as [typeof haut, number], d = new Float32Array(S * S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) d[y * S + x] = f(x - 160, y - 160); epurer(d, .3, 60);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const q = ((n * S + y) * S + x) * 4, e = d[y * S + x]!; im.data[q] = e * 255; im.data[q + 1] = traverse(d, x, y, 2.75 - Math.PI, k) * 255; im.data[q + 2] = traverse(d, x, y, 1.7 - Math.PI, k) * 255; } });
  return im;
}
if (process.argv[1]?.endsWith('rond.ciel.ts')) {
  const im: Pixels = { w: S, h: S, data: new Uint8ClampedArray(S * S * 4).fill(255) };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const k = (y * S + x) * 4, [c, t] = nuit(x - 160, y - 160); im.data[k] = c * 255; im.data[k + 1] = t * 255; im.data[k + 2] = x < 160 && y < 160 ? or(x, y) * 255 : 0; }
  savePng(im, 'public/art/rooms/rond.ciel.png'); savePng(nuages(), 'public/art/rooms/rond.nuages.png');
}
