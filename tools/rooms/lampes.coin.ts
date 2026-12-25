/**
 * LE COIN : la chambre du petit, quelques heures plus tard. L'image vient du dortoir (tools/rooms/dortoir.ts, à lancer AVANT) : c'est la même pièce, pas une copie de mémoire.
 * Le lit est à l'envers, basculé vers nous comme un couvercle : on voit enfin le dessous, et la dalle qui manque là où il se tenait.
 * Le jour qui tombe du soupirail (masque `sun`) éclaire les planches ; tout le reste se devine.
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LAMPES_GEO as G, LAMPES_SPRITES, SOLEIL_COIN as T } from '../../src/levels/lampes.room';
import { JOUR, PLAN as P } from '../../src/levels/dortoir.room';
import type { Pixels } from '../../src/core/types';
import { loadPng } from '../paint/kit';
import { patchwork } from './dortoir.nef';
import { M, Pinceau, clamp01, fbm, noise, rng, smooth } from './lampes.pinceaux';

const C = G.coin, X = (x: number) => x + C.dx, Y = (y: number) => y + C.dy, L = G.litRenverse;
const ART = join(dirname(fileURLToPath(import.meta.url)), '../../public/art/rooms');
type Trait = readonly (readonly [number, number])[];
const rond = (x: number, y: number, r: number, n = 8): Trait => Array.from({ length: n + 1 }, (_, i) => [x + Math.cos(i / n * Math.PI * 2) * r, y + Math.sin(i / n * Math.PI * 2) * r] as const);

/** Ce qu'il a gravé, à plat ventre sous son lit, sans lumière : une salle pleine, un oiseau, des enfants qui rient, un homme avec une lampe. (u, v) : du coin haut gauche des planches. */
const DESSINS: readonly Trait[] = [
  // la salle : un rideau ouvert sur une scène vide, des têtes en rangs
  [[2, 23], [2, 3], [22, 2], [23, 23], [2, 23]], [[8, 3], [7, 9], [18, 9], [17, 2]],
  ...[[6, 13], [12.5, 13], [19, 13], [5, 18.5], [12, 18.5], [19, 18.5]].map(([x, y]) => rond(x!, y!, 1.6, 6)),
  // l'oiseau
  [[26, 7], [30, 2], [32, 6], [36, 1], [40, 5]], [[32, 6], [33, 9], [35, 8]],
  // les enfants, bras en l'air
  ...[[29, 13], [38, 13]].flatMap(([x, y]): Trait[] => [rond(x!, y!, 1.6, 6), [[x!, y! + 2], [x!, y! + 7]], [[x!, y! + 7], [x! - 2, y! + 10]], [[x!, y! + 7], [x! + 2, y! + 10]], [[x! - 4, y!], [x!, y! + 4], [x! + 4, y!]]]),
  // l'homme et sa lampe, plus grands que tout ; il a repassé ces traits-là bien des fois
  rond(48, 5, 2.6, 8), [[48, 8], [44, 23], [53, 23], [48, 8]], [[48, 11], [55, 10]], [[55, 10], [55, 13]], rond(55, 16, 2, 6), [[59, 16], [61, 16]], [[58, 20], [59, 21]], [[58, 12], [60, 11]],
];

/** La même pièce, au pixel près : on reprend l'image du dortoir, et on n'y change que ce qui a bougé. */
export function coin(d: Pinceau) {
  const calques = (['albedo', 'geo', 'mat'] as const).map(k => [k, loadPng(join(ART, `dortoir.${k}.png`))] as const), l = P.petitLit;
  const copie = (x: number, y: number, sx: number, sy = y) => { for (const [k, img] of calques) { const i = (Y(y) * d.w + X(x)) * 4, j = (sy * img.w + sx) * 4; for (let c = 0; c < 4; c++) d.s[k].data[i + c] = img.data[j + c]!; } };
  for (let y = C.y0 - C.dy; y < Math.min(C.y0 + C.h - C.dy, calques[0]![1].h); y++) for (let x = 0; x < C.w; x++) copie(x, y, x);
  // le petit lit n'est plus contre le mur : un morceau de mur et de sol pris à côté
  for (let y = l.y0 - l.chevet - 8; y < l.y1 + 4; y++) for (let x = l.x0 - 2; x < l.x1 + 2; x++) copie(x, y, x + 66);
  trou(d); litRenverse(d); couverture(d);
}
/** Là où le lit se tenait : une dalle manque. */
function trou(d: Pinceau) {
  const t = G.passage; for (let y = t.y0; y < t.y1; y++) for (let x = t.x0; x < t.x1; x++) { const n = y - t.y0, ébrèche = noise(x * .4, y * .4, 6) > .78 && Math.min(x - t.x0, t.x1 - 1 - x, n) < 2; if (ébrèche) continue; d.carve(x, y, x + 1, y + 1); d.put(x, y, n < 9 ? M.taille : M.nuit, n < 9 ? .42 - n * .045 - (x - t.x0 < 2 ? .1 : 0) : .16, 0, n < 9 ? 0 : 1, 0); }
  for (let x = t.x0 - 1; x <= t.x1; x++) { d.shade(x, t.y0 - 1, 1.25); d.shade(x, t.y1, 1.3); }
  for (const x of [t.x0 + 7, t.x1 - 9]) for (let k = 0; k < 9; k++) d.put(x, t.y0 + 1 + k, M.bois, .6 - k * .05, -.4, .3, 0); // les montants d'une échelle, tout en haut
}
function litRenverse(d: Pinceau) {
  const { x0, x1, y0, y1, h } = L, R = rng(56), l = x1 - x0, p = y1 - y0;
  d.under(x0, x1, y0 + 4, y1 + 1, .4, 7);
  // le cadre, puis cinq planches brutes, jamais rabotées de ce côté
  d.face(y1, x0, x1, 0, h, M.bois, (x, z) => ({ t: .44 + (noise(x * .07, z * .7, 3) - .5) * .3 + (z === h ? .2 : 0) - (z < 3 ? .2 : 0), nx: x === x0 ? -.6 : x === x1 - 1 ? .6 : 0, nz: z === h ? .48 : 0 }));
  d.flat(h, x0, x1, y0, y1, M.bois, (x, y) => { const u = x - x0, v = y - y0, cadre = Math.min(u, l - 1 - u, v, p - 1 - v) < 2, k = Math.floor((v - 2) / 5), f = (v - 2) - k * 5; if (cadre) return { t: .62 + (v === p - 1 ? .12 : 0) - (v === 0 || u === 0 ? .16 : 0) + (noise(x * .1, y * .5, 9) - .5) * .2, nz: .95 }; return { t: f === 0 ? .12 : .42 + (noise(k * 3.3, 1, 7) - .5) * .12 + (noise(x * .06, y * .8 + k * 5, 4) - .5) * .2 + (f === 1 ? .06 : 0), nx: 0, nz: f === 0 ? .7 : .97 }; });
  // les pieds en l'air
  for (const [px, py, q] of [[x0 + 1, y0 + 2, 9], [x1 - 6, y0 + 2, 8], [x0 + 1, y1 - 4, 9], [x1 - 6, y1 - 4, 4]] as const) d.box(px, px + 5, py - 1, py + 4, h, h + q, M.bois, { t: .5, seed: px + py, vert: true });
  // la gravure : le bois frais dessous, et l'ombre du sillon
  const ox = x0 + 1, oy = y0 - h; for (const [n, tr] of DESSINS.entries()) for (let q = 1; q < tr.length; q++) { const [ax, ay] = tr[q - 1]!, [bx, by] = tr[q]!, m = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay)))); for (let i = 0; i <= m; i++) { const x = Math.round(ox + ax + (bx - ax) * i / m), y = Math.round(oy + ay + (by - ay) * i / m), g = noise(x * .7, y * .7, n); if (g < .06) continue; d.tint(x, y, M.bois.ramp[7]!, (n > DESSINS.length - 9 ? .95 : .62) * (.7 + .3 * g)); d.shade(x, y + 1, .8); } }
  for (let k = 0; k < 26; k++) { const x = x0 + R.int(-6, l + 8), y = y1 + R.int(2, 9); d.tint(x, y, M.paille.ramp[6]!, .6); } // les copeaux y sont encore
}
/** Sa couverture, faite de bouts de toutes les leurs, tombée en tas. */
function couverture(d: Pinceau) {
  const x0 = L.x1 + 5, y0 = L.y0 - 2, z = (x: number, y: number) => { const q = Math.hypot((x - x0 - 17) / 18, (y - y0 - 11) / 11) + (fbm(x * .11, y * .14, 3) - .5) * .9; return q > 1 ? null : 1 + 7 * Math.sqrt(1 - q) * (.45 + fbm(x * .16 + y * .1, y * .1, 6)); };
  for (let x = x0 - 4; x < x0 + 40; x++) for (let y = y0; y < y0 + 26; y++) if (z(x, y) === null && z(x - 1, y - 2) !== null) d.shade(x, y, .55);
  d.bosse(x0 - 4, x0 + 40, y0 - 2, y0 + 26, z, (x, y) => patchwork(x - x0 + y * .4, (y - y0) * 1.1 - (x - x0) * .3).m, (x, y, h, face) => patchwork(x - x0 + y * .4, (y - y0) * 1.1 - (x - x0) * .3).t - (face ? .16 : 0) + (h - 4) * .02, { mou: .8 });
}
const TRAME = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);
/** Le jour : une tache coupée de barreaux, projetée sur ce qu'elle rencontre. */
export function jour(d: Pinceau): Pixels {
  const s: Pixels = { w: d.w, h: d.h, data: new Uint8ClampedArray(d.w * d.h * 4) }, kx = JOUR.x / JOUR.z, ky = -JOUR.y / JOUR.z;
  for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) {
    const i = (y * d.w + x) * 4, z = d.zAt(x, y); let k = 0; s.data[i + 3] = 255;
    if (x >= C.x0 && z < 60) { const fx = x - kx * z, fy = y + z + ky * z, q = fx + (fy - T.y) * .35, u = (q - T.x) / (T.w / 2), v = (fy - T.y) / (T.h / 2), barre = T.barres.some(b => Math.abs(q - b) < 2.6) || Math.abs(fy - T.y - 24) < 1.6; k = barre ? 0 : (1 - smooth(.9, 1.04, Math.abs(u) + (noise(x * .2, y * .2, 5) - .5) * .1)) * (1 - smooth(.86, 1.06, Math.abs(v))); }
    k *= 1 - .5 * smooth(L.x1 + 6, T.x + T.w / 2, x - kx * z); const q4 = Math.floor(k * 5 + TRAME[(y & 3) * 4 + (x & 3)]!) / 5; s.data[i] = s.data[i + 1] = s.data[i + 2] = clamp01(q4) * 255;
  }
  return s;
}
/** Une latte détachée, avec un seul dessin. Le niveau la pose, et quelqu'un l'emporte. */
export function latte() {
  const s = LAMPES_SPRITES.latte, d = new Pinceau(s.w, s.h); const R = rng(3);
  for (let j = 0; j < 7; j++) for (let i = 0; i < 18; i++) if (!((i === 0 && j % 3 === 0) || (i === 17 && j % 2))) d.put(1 + i, s.ay - 6 + j, M.bois, .46 + (noise(i * .1, j * .9, 3) - .5) * .24 + (j === 0 ? -.2 : j === 6 ? .16 : 0), 0, .95, 1);
  for (const [x, y] of [[4, 3], [5, 2], [6, 2], [7, 3], [8, 4], [9, 3], [10, 2], [11, 1], [12, 2], [13, 3], [8, 5], [9, 5]] as const) d.tint(1 + x, s.ay - 6 + y, M.paille.ramp[7]!, .95); void R;
  return d.s;
}
