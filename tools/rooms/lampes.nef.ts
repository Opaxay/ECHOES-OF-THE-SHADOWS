/** L'allée au pied du grand mur : dallage poli par les pas, entrée de l'ouest, piliers de part et d'autre de la grille, seuil. */
import { LAMPES_GEO as G } from '../../src/levels/lampes.room';
import { M, type Pinceau, clamp01, fbm, noise, rng, smooth } from './lampes.pinceaux';

const N = G.nord, S = G.sud;
export function allee(d: Pinceau) {
  const R = rng(512);
  // grandes dalles ; un chemin clair là où l'on marche depuis toujours
  for (let y = N; y < S + 6;) { const h = y + 26 > S ? S + 6 - y : R.int(15, 21); for (let x = -R.int(0, 50); x < 1120;) { const w = R.int(40, 74); d.pierre(x, y, w, h, M.allee, .4, R, (X, Y) => X >= 0 && X < 1112 && Y < S + 6, (X, Y) => (1 - smooth(4, 20, Math.abs(Y - (N + 32) - Math.sin(X * .013) * 5))) * (.55 + .45 * noise(X * .02, Y * .06, 3))); x += w; } y += h; }
  // bord sud : une marche, puis plus rien
  for (let x = 0; x < 1112; x++) for (let k = 0; k < 10; k++) d.put(x, S + 6 + k, M.taille, .34 - k * .034 + (noise(x * .2, k, 3) - .5) * .1, 0, k === 0 ? .7 : 0, 0);
  // ombre de contact sous la banquette et les planches
  d.under(G.banquette.x0, G.banquette.x1, N + 4, G.banquette.y1, .42, 7); d.under(590, 640, N - 2, N + 4, .4, 8);
}
/** Pilier carré, appareillé, avec sa plinthe ; il monte dans le noir. */
export function pilier(d: Pinceau, x0: number, x1: number, y: number, seed: number) {
  const R = rng(seed); d.appareil(x0, x1, y, 0, 255, M.taille, R, { bw: x1 - x0 + 6, bh: 21, base: .46, noir: 236 });
  for (let z = 0; z <= 255; z++) for (const [i, k] of [[0, .72], [1, 1.12], [x1 - x0 - 2, .84], [x1 - x0 - 1, .62]] as const) d.shade(x0 + i, y - z, k);
  for (const [z0, z1, e] of [[0, 14, 3], [14, 17, 2]] as const) for (let z = z0; z < z1; z++) for (let x = x0 - e; x < x1 + e; x++) d.put(x, y + e - z, M.taille, .5 + (z === z1 - 1 ? .22 : 0) - (z === z0 ? .2 : 0) + (noise(x * .15, z * .3, seed) - .5) * .18 - (x > x1 + e - 3 ? .12 : 0), x === x0 - e ? -.7 : x === x1 + e - 1 ? .7 : 0, z === z1 - 1 ? .48 : 0, z);
}
export function entree(d: Pinceau) {
  // le bout ouest : on arrive par la tranche du mur ; un jambage épais, une ferrure
  pilier(d, 8, G.entree.x1, N + 10, 61);
  for (let x = 0; x < 8; x++) for (let y = 0; y < S + 6; y++) { d.carve(x, y, x + 1, y + 1); d.put(x, y, M.nuit, .1, 0, 0, 0); }
  for (const z of [70, 146]) for (let x = 6; x < 48; x++) for (let k = 0; k < 6; k++) d.put(x, N + 11 - z - k, M.terni, .5 + (k === 5 ? .24 : 0) - (k === 0 ? .24 : 0) + (noise(x * .3, k, z) - .5) * .2, x > 45 ? .6 : 0, k > 3 ? .4 : k < 2 ? -.4 : 0, z + k);
}
/** Le seuil de la grille : une dalle rainurée. Au droit du barreau manquant, elle est creusée par des pieds bien plus petits que les autres. */
export function seuil(d: Pinceau) {
  const { x0, x1 } = G.loge, t = G.grille.trou, c = (t.x0 + t.x1) / 2;
  for (let x = x0; x < x1; x++) for (let y = N - 6; y < N + 7; y++) { const use = clamp01(1 - Math.abs(x - c) / 15), rail = y > N - 3 && y < N + 3; d.put(x, y, rail ? M.fer : M.taille, (rail ? .4 + (y === N - 2 ? .25 : y === N + 2 ? -.2 : 0) : .56 + (y === N + 6 ? -.24 : y === N - 6 ? .1 : 0)) + use * .16 + (fbm(x * .09, y * .3, 4) - .5) * .2 - (x % 47 === 0 ? .2 : 0), 0, .95, 0); }
}
