/**
 * DEHORS : la ville, le soleil, la terrasse.
 *  - couches de parallaxe déjà éclairées : dehors.sky / sun_disc / far / mid .png
 *  - décor principal éclairé par le moteur : dehors.{albedo,geo,mat,sun}.png (alpha 0 = on voit les couches)
 * `npx tsx tools/rooms/dehors.ts`
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Pixels } from '../../src/core/types';
import { HORIZON, PLAN as P, RESTES, SOLEIL_DEHORS, SOLEIL_ECRAN as S } from '../../src/levels/dehors.room';
import { hex, ramp, savePng, saveSurface } from '../paint/kit';
import type { Col, Mat, Rng } from '../paint/kit';
import { planche, silhouette } from './dehors.gens';
import { restes } from './dehors.restes';
import { Deco, R2, RAMPS, clamp01, fbm, grain, noise, rng, smooth } from './seuil.brushes';

export { restes };
const OUT = join(dirname(fileURLToPath(import.meta.url)), '../../public/art/rooms');
export const CIEL = ramp('150d32 25144a 431c5c 6e265e a0364f d0503f f07a38 ffa844 ffd070 ffeeb0 fffbe6');
export const VILLE = ramp('140c28 2a1540 4a1f52 74305a a2465a cc6450 ec8a50 ffb566 ffdc94 fff4cc');
export const PLAINE = ramp('2a1440 4c1f4e 7c3050 b04c48 dc7440 f8a04a ffcc70 fff0b4');
export const OMBRE: Col = hex('100a22'), OEIL: Col = hex('62c8d6');

// ───────────────────────── COUCHES PEINTES ─────────────────────────
export const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16 - .5);
/** Toile RGBA en couleurs finales, à palette courte et tramée. */
export class Toile implements Pixels {
  readonly data: Uint8ClampedArray;
  constructor(readonly w: number, readonly h: number) { this.data = new Uint8ClampedArray(w * h * 4); }
  px(x: number, y: number, c: Col, a = 255) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = (y * this.w + x) * 4; this.data[i] = c[0]; this.data[i + 1] = c[1]; this.data[i + 2] = c[2]; this.data[i + 3] = a; }
  ton(x: number, y: number, r: readonly Col[], t: number, d = .7) { x = Math.round(x); y = Math.round(y); const k = r.length - 1; this.px(x, y, r[Math.max(0, Math.min(k, Math.round(t * k + d * BAYER[(y & 3) * 4 + (x & 3)]!)))]!); }
  plein(x: number, y: number) { return x >= 0 && y >= 0 && x < this.w && y < this.h && this.data[((y | 0) * this.w + (x | 0)) * 4 + 3]! > 0; }
  trait(x0: number, y0: number, x1: number, y1: number, c: Col) { const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let i = 0; i <= n; i++) this.px(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, c); }
}

// ───────────────────────── CIEL ET PLAINE ─────────────────────────
function ciel(): Toile {
  const t = new Toile(496, 270), sx = S.x, sy = HORIZON - 8;
  // nuages arrêtés : longues strates, le ventre en feu
  const strate = (x: number, y: number) => { const k = Math.abs(y - HORIZON) / HORIZON, v = fbm(x * .006 + 3, y * .05 + Math.sin(x * .008) * .5, 21, 4) + fbm(x * .02, y * .16, 25, 3) * .28; return v - .66 - Math.abs(k - .5) * .1; };
  for (let y = 0; y < 270; y++) for (let x = 0; x < 496; x++) {
    const d = Math.hypot((x - sx) * .62, (y - sy) * 1.05), haut = y / HORIZON;
    if (y < HORIZON) {
      let v = .02 + haut ** 1.7 * .52 + .62 * Math.exp(-d / 62) - .1 * smooth(120, 330, Math.abs(x - sx));
      const n = strate(x, y); if (n > 0) { const bord = strate(x, y + 2.5) <= .0 || strate(x, y + 1) <= .015, dessus = strate(x, y - 2) <= 0; { const pr = Math.exp(-d / 95); v = bord ? v + .14 + .12 * pr : v - (.1 + Math.min(.12, n * .5)) * (1 - pr * 1.5) + (dessus ? .04 * pr : 0); } }
      t.ton(x, y, CIEL, clamp01(v), .9);
    } else {
      // la plaine : champs morts en éventail, et une route toute droite
      const p = (y - HORIZON + .5) / 62, prof = 1 / (.05 + p), dx = x - sx, gx = dx * prof * .16, log = Math.log(prof) * 3.1, rg = Math.floor(log + Math.sin(gx * .4) * .2), col = Math.floor(gx / 2.6 + noise(rg, 2, 6) * 2.3);
      const id = noise(col * 7.3, rg * 5.1, 44), sens = id > .5, bordC = Math.abs(((gx / 2.6 + noise(rg, 2, 6) * 2.3) % 1 + 1) % 1), haie = bordC < .06 * (1 + prof * .08), bordR = ((log + Math.sin(gx * .4) * .2) % 1 + 1) % 1 < .09;
      const sillon = p < .1 ? 0 : sens ? (((gx * 2.4) % 1 + 1) % 1 < .42 ? -.07 : .02) : (((log * 6) % 1 + 1) % 1 < .4 ? -.05 : .02);
      let v = .8 - p * .4 - .3 * smooth(30, 280, Math.abs(dx)) + .2 * Math.exp(-((dx / (40 + p * 60)) ** 2)) + (id - .5) * .2 + sillon - (haie || bordR ? .16 : 0) + (fbm(x * .06, y * .2, 35) - .5) * .12;
      if (Math.abs(dx - Math.sin(p * 2) * 3) < .8 + p * 6) v = .97 - p * .2 - (Math.abs(dx) > p * 5 ? .1 : 0) + (noise(x * .4, y * .7, 9) - .5) * .12;
      v += .22 * smooth(.16, 0, p); // poussière d'or au ras de l'horizon
      t.ton(x, y, PLAINE, clamp01(v), .6);
    }
  }
  // ce qui reste debout : les poteaux de la route, quelques arbres ; toutes les ombres viennent vers nous
  const R = rng(17), ombre = (x: number, y: number, l: number, k: number) => { for (let q = 1; q < l; q++) { const X = x + (x - sx) / Math.max(4, y - HORIZON) * q * .8, Y = y + q; if (Y < 270) { t.px(X, Y, PLAINE[k > .4 ? 1 : 2]!); if (k > .55) t.px(X + 1, Y, PLAINE[1]!); } } };
  for (let i = 1; i < 9; i++) for (const c of [-1, 1]) { const p = 1 / (9.6 - i) - .1, y = HORIZON + 1 + p * 62, x = sx + c * (2.5 + p * 11) + Math.sin(p * 2) * 3, h = 1.5 + p * 14; if (p > 1) continue; ombre(x, y, 1 + h * .45, .3); t.trait(x, y, x, y - h, CIEL[2]!); if (h > 5) t.px(x + c, y - h, CIEL[2]!); }
  for (let i = 0; i < 30; i++) {
    const p = R() ** 1.6, y = HORIZON + 3 + p * 44, x = sx + R.pick([-1, 1]) * (36 + p * 40 + R() * 200), h = 2 + p * 9, c = CIEL[p > .4 ? 1 : 2]!;
    ombre(x, y, h * 2.6, p); t.trait(x, y, x, y - h, c); if (h > 3) { t.px(x - 1, y - h, c); t.px(x + 1, y - h - 1, c); } if (h > 6) { t.trait(x, y - h * .6, x - 3, y - h, c); t.trait(x, y - h * .5, x + 3, y - h * .9, c); t.px(x - 4, y - h - 1, c); t.px(x + 4, y - h, c); }
  }
  return t;
}
function disque(): Toile {
  const t = new Toile(160, 160), c = 80, r = S.r;
  for (let y = 0; y < 160; y++) for (let x = 0; x < 160; x++) {
    const dx = x - c + .5, dy = y - c + .5, d = Math.hypot(dx, dy), b = BAYER[(y & 3) * 4 + (x & 3)]!;
    // mirage au ras du sol : le bas du disque se défait en tranches
    const bas = y - (HORIZON - S.y + c); if (bas > 0) continue; const tr = bas > -9 && (bas & 3) === 0 ? 5 + bas * .3 : 0;
    if (d < r - tr) {
      // le coeur n'est pas tout à fait rond
      const g = Math.hypot(dx / (1 - clamp01((-dy + 4) / 70) * .5), (dy - 12) * .8), k = g / 40 + b * .3, e = d > r - 1.5 ? 2 : d > r - 5 + b * 2 ? 1 : 0;
      t.px(x, y, e === 2 ? hex('ffb24e') : e === 1 ? hex('ffd673') : k < .75 ? hex('fff6d2') : hex('fff0be'));
    } else if (d < 78) { const a = (1 - (d - r) / (78 - r)) ** 2 * .8; const q = Math.floor(a * 7 + b + .5) / 7; if (q > 0) t.px(x, y, hex('ffc060'), q * 200); }
  }
  return t;
}

// ───────────────────────── LA VILLE ─────────────────────────
export interface Quartier { t: Toile; R: Rng; /** x du soleil dans cette couche */ sx: number; /** 0 proche .. 1 noyé dans la brume */ brume: number; ech: number }
/** Lumière reçue : feu près du soleil, prune au loin. */
export const feu = (q: Quartier, x: number, y: number) => { const d = Math.hypot((x - q.sx) * .8, (y - HORIZON) * .7); return .2 + .56 * Math.exp(-d / (150 + q.brume * 60)) + q.brume * .14; };

export function maison(q: Quartier, x: number, yb: number, w: number, h: number, o: { toit?: 'plat' | 'tuile' | 'dome'; foule?: number } = {}) {
  const { t, R } = q, s = R.int(0, 999), y0 = yb - h, cote = x + w / 2 < q.sx ? 1 : -1, ch = R.range(-.07, .07), k = q.ech, mur = (X: number, Y: number) => feu(q, X, Y) + ch;
  for (let y = Math.round(y0); y < yb; y++) for (let i = 0; i < w; i++) {
    const X = x + i, b = cote > 0 ? w - 1 - i : i; // distance au flanc qui voit le soleil
    let v = mur(X, y) + (fbm(X * .16 / k, y * .16 / k, s, 2) - .5) * .16 + (b < 1 ? .3 : b < 1 + 2 * k ? .13 : 0) - (i === (cote > 0 ? 0 : w - 1) ? .14 : 0) - smooth(6 * k, 0, yb - y) * .06;
    if (noise(X * .07 / k, y * .1 / k, s + 5) > .78) v -= .07; t.ton(X, y, VILLE, v, .5);
  }
  const toit = o.toit ?? 'plat', bord = Math.max(1, Math.round(2 * k));
  if (toit === 'plat') for (let i = -1; i <= w; i++) { for (let j = 0; j < bord; j++) t.ton(x + i, y0 - j, VILLE, mur(x + i, y0) + (j === bord - 1 ? .3 : .08), .4); t.ton(x + i, y0 + 1, VILLE, mur(x + i, y0) - .2, .3); }
  if (toit === 'tuile') { const H = Math.round(w * .24 + 2 * k); for (let j = 0; j < H; j++) { const m = Math.round((j / H) * w * .42); for (let i = -2 + m; i < w + 2 - m; i++) t.ton(x + i, y0 - j, VILLE, mur(x + i, y0) - .13 + ((i + (j >> 1)) % 3 === 0 ? -.07 : 0) + (j % 3 === 0 ? -.05 : .03) + (j === H - 1 ? .34 : 0) + ((cote > 0 ? w + 1 - m - i : i + 2 - m) < 2 ? .26 : 0), .4); } }
  if (toit === 'dome') { const r = w * .42, c = x + w / 2 - .5; for (let j = 0; j <= r; j++) for (let i = -Math.ceil(r); i <= r; i++) if (Math.hypot(i, j * 1.06) <= r) t.ton(c + i, y0 - j, VILLE, mur(c + i, y0) - .02 + cote * i / r * .2 + (Math.hypot(i, j * 1.06) > r - 1.2 && cote * i > -r * .3 ? .26 : 0), .5); }
  return { y0, cote, mur };
}
export function baie(q: Quartier, x: number, y: number, w: number, h: number, genre: 0 | 1 | 2 | 3) { // 0 noire, 1 volets, 2 planches, 3 arche vide
  const { t } = q, f = feu(q, x, y); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (genre === 3 && j < w / 2 && Math.hypot(i - (w - 1) / 2, j - w / 2 + .5) > w / 2) continue;
    const e = i === 0 || i === w - 1 || j === 0; t.ton(x + i, y + j, VILLE, genre === 1 ? f - .16 - (i === w >> 1 ? .2 : 0) - (j % 2 ? .03 : 0) : genre === 2 && j % 3 !== 1 ? f - .1 : .07, .3); if (e && genre !== 3) t.ton(x + i, y + j, VILLE, f - .24, .2);
  }
  if (w > 3) { for (let i = -1; i <= w; i++) t.ton(x + i, y + h, VILLE, f + .2, .3); }
}
export function clocher(q: Quartier, x: number, yb: number, w: number, h: number) { // un clocher : la charpente, l'arche, et rien dedans
  const { t } = q, c = maison(q, x, yb, w, h, { toit: 'plat' }), k = w / 16, ar = Math.round(w * .56), ax = x + Math.round((w - ar) / 2), H = Math.round(w * .95), top = c.y0 + Math.round(5 * k);
  for (let j = 0; j < H; j++) for (let i = 0; i < ar; i++) if (j > ar / 2 || Math.hypot(i - (ar - 1) / 2, j - ar / 2) <= ar / 2) { const X = Math.round(ax + i), Y = Math.round(top + j); if (X >= 0 && X < t.w && Y >= 0) t.data[(Y * t.w + X) * 4 + 3] = 0; }
  for (let i = 0; i < ar; i++) t.px(ax + i, top + Math.round(ar * .32), OMBRE); t.trait(ax + ar / 2, top + ar * .32, ax + ar / 2, top + H * .52, OMBRE); // la poutre, un bout de corde
  const H2 = Math.round(w * .5); for (let j = 0; j < H2; j++) { const m = Math.round(j / H2 * w / 2); for (let i = -1 + m; i < w + 1 - m; i++) t.ton(x + i, c.y0 - 2 - j, VILLE, c.mur(x + i, c.y0) - .12 + ((c.cote > 0 ? w - m - i : i + 1 - m) < 2 ? .3 : 0) - (j % 3 === 0 ? .05 : 0), .3); }
  for (const z of [.32, .4]) for (let i = -1; i <= w; i++) t.ton(x + i, c.y0 + h * z, VILLE, c.mur(x + i, c.y0) + (z < .35 ? .2 : -.12), .3);
}
/** Linge oublié entre deux maisons : la lumière passe au travers. */
export function linge(q: Quartier, x0: number, y0: number, x1: number, y1: number, k: number) {
  const { t, R } = q, fl = (x: number) => { const u = (x - x0) / (x1 - x0); return y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * (x1 - x0) * .1; };
  for (let x = x0; x <= x1; x++) t.px(x, fl(x), VILLE[1]!);
  for (let x = x0 + R.int(1, 4); x < x1 - 4 * k;) { const w = Math.round(R.range(3, 7) * k), h = Math.round(R.range(4, 9) * k), f = R.range(.0, .22); for (let i = 0; i < w; i++) for (let j = 1; j <= h - (i % 3 === 0 ? 1 : 0); j++) t.ton(x + i, fl(x + i) + j, VILLE, feu(q, x, y0) + .2 + f - (i === 0 ? .1 : 0) - (i % 3 === 1 ? .05 : 0), .3); x += w + R.int(1, 5); }
}
export function passerelle(q: Quartier, x0: number, x1: number, y: number, k: number) {
  const { t } = q; for (let x = x0; x <= x1; x++) { const a = Math.round(Math.sin((x - x0) / (x1 - x0) * Math.PI) * -2 * k); t.ton(x, y + a, VILLE, feu(q, x, y) + .26, .2); for (let j = 1; j <= 2 * k; j++) t.px(x, y + a + j, VILLE[1]!); if ((x - x0) % Math.round(5 * k) === 0) for (let j = 1; j <= 5 * k; j++) t.px(x, y + a - j, VILLE[1]!); t.px(x, y + a - Math.round(5 * k), VILLE[1]!); }
  for (const s of [0, 1]) for (let j = 0; j < 7 * k; j++) t.px(s ? x1 - j : x0 + j, y + 7 * k - j, VILLE[1]!);
}

function loin(): Toile {
  const t = new Toile(530, 270), q: Quartier = { t, R: rng(23), sx: S.x + 20, brume: .6, ech: .45 }, R = q.R;
  // l'arrière-gradin est haut sur les bords et s'ouvre au centre comme une salle de théâtre
  for (const cote of [-1, 1] as const) {
    const N = 11;
    for (let n = 0; n < N; n++) {
      const p = n / (N - 1), yb = Math.round(50 + p * 122 + (cote > 0 ? 5 : 0)), ouvert = 62 + (1 - p) ** 1.5 * 150 + (cote > 0 ? 8 : 0); // demi-largeur du vide
      if (n === 3 || n === 6) { const X = cote < 0 ? q.sx - ouvert - (n === 3 ? 34 : 60) : q.sx + ouvert + (n === 3 ? 22 : 58); clocher(q, Math.round(X), yb + 4, 10, 40); }
      const a = cote < 0 ? -8 : q.sx + ouvert, b = cote < 0 ? q.sx - ouvert : 536;
      for (let x = a; x < b;) {
        const w = R.int(8, 17), bordure = cote < 0 ? smooth(40, 0, b - x) : smooth(40, 0, x - a), h = Math.round(R.range(12, 21) * (1 - bordure * .45)); if (R.chance(.05)) { x += R.int(3, 6); continue; }
        maison(q, Math.round(x), yb, w, h, { toit: R.pick(['plat', 'plat', 'plat', 'tuile', 'dome'] as const) });
        for (let i = 2; i < w - 3; i += R.int(3, 5)) if (R.chance(.75)) { const Y = yb - h + 3 + (h > 15 && R.chance(.4) ? 6 : 0); for (let j = 0; j < 3; j++) { t.ton(x + i, Y + j, VILLE, .12, .2); if (w > 11) t.ton(x + i + 1, Y + j, VILLE, .12, .2); } if (n > 1) NOIRES.push([0, Math.round(x + i), Y + 1]); }
        x += w + (R.chance(.2) ? 1 : 0);
      }
      // mur de soutènement du gradin
      for (let x = a; x < b; x++) for (let j = 0; j < 5; j++) { const X = Math.round(x), arc = ((X % 9) + 9) % 9; t.ton(X, yb + j, VILLE, feu(q, X, yb) - .08 + (j === 0 ? .3 : 0) - (arc > 1 && arc < 7 && j > 1 ? .2 : 0), .3); }
    }
  }
  // brume dorée au creux des gradins
  for (let y = 60; y < 270; y++) for (let x = 0; x < 530; x++) { const i = (y * 530 + x) * 4; if (!t.data[i + 3]) continue; const k = .34 * Math.exp(-Math.abs(x - q.sx) / 120) * smooth(60, 170, y); if (((k * 5 + BAYER[(y & 3) * 4 + (x & 3)]! + .5) | 0) > 0) for (let b = 0; b < 3; b++) t.data[i + b] = t.data[i + b]! * .62 + [255, 150, 74][b]! * .38; }
  return t;
}

/** Fenêtres noires où des yeux peuvent s'ouvrir : couche (0 loin, 1 près), puis l'oeil gauche. */
const NOIRES: [number, number, number][] = [];
/** Balcon, là où quelqu'un se tient ; et la corde de la lavandière. */
const BALCON = { x0: 54, x1: 95, y: 146, h: 13 }, CORDE = { x0: 158, x1: 212, y: 140, pied: 168 };
function balcon(q: Quartier, b: typeof BALCON) {
  const { t } = q; for (let x = b.x0; x < b.x1; x++) { if ((x - b.x0) % 4 === 0) for (let j = 1; j < b.h; j++) t.px(x, b.y - j, VILLE[1]!); t.px(x, b.y - b.h + 1, VILLE[1]!); t.ton(x, b.y - b.h, VILLE, feu(q, x, b.y) + .24, .2); t.ton(x, b.y, VILLE, feu(q, x, b.y) + .32, .2); t.ton(x, b.y + 1, VILLE, feu(q, x, b.y) + .04, .2); t.px(x, b.y + 2, VILLE[1]!); }
  for (const x of [b.x0 + 2, b.x1 - 4]) for (let j = 3; j < 6; j++) t.trait(x, b.y + j, x + 5 - j, b.y + j, VILLE[1]!); // les corbeaux
}
/** Une porte à la taille des gens. */
function entree(q: Quartier, x: number, yb: number, w: number, h: number) { const { t } = q; for (let j = 0; j < h; j++) for (let i = -1; i <= w; i++) { const Y = yb - 1 - j, c = i - (w - 1) / 2, haut = j - (h - w / 2), dans = haut <= 0 ? i >= 0 && i < w : Math.hypot(c, haut) <= w / 2; if (dans) t.px(x + i, Y, VILLE[0]!); else if (haut <= 0 || Math.hypot(c, haut) <= w / 2 + 1.3) t.ton(x + i, Y, VILLE, feu(q, x, Y) + .14, .3); } }

/** Le mur devant lequel se tient le père : sans fenêtre, sa tête s'y perdait ; et d'un ton plus clair, comme celui d'à côté. */
function murNu(t: Toile) {
  const sombre = VILLE[3]!, clair = VILLE[4]!;
  for (let y = 134; y < 167; y++) for (let x = 115; x < 155; x++) { const g = fbm(x * .07, y * .09, 77) + BAYER[(y & 3) * 4 + (x & 3)]! * .12; t.px(x, y, g > .4 && y > 135 && x > 116 ? clair : sombre); }
}

function milieu(): Toile {
  const t = new Toile(628, 270), q: Quartier = { t, R: rng(41), sx: S.x + 72, brume: .08, ech: 1 }, R = q.R;
  const toits: { x: number; w: number; y0: number; yb: number; cote: number; r: number }[] = []; let numero = 0;
  /** les gens d'ici font 27 px : une fenêtre en fait 11, une porte 25. Plus haut dans la ville, tout rapetisse. */
  const rang = (cote: 1 | -1, yb: number, bout: number, hs: [number, number], ws: [number, number], pres: boolean) => {
    numero++; const a = cote < 0 ? -10 : bout, b = cote < 0 ? bout : 640, fw = pres ? 7 : 5, fh = pres ? 10 : 7;
    for (let x = a; x < b;) {
      const w = Math.min(R.int(ws[0], ws[1]), Math.max(18, b - x)), bord = cote < 0 ? smooth(70, 0, b - x - w) : smooth(70, 0, x - a), h = Math.round(R.int(hs[0], hs[1]) * (1 - bord * .3));
      const m = maison(q, Math.round(x), yb, w, h, { toit: R.pick(['plat', 'plat', 'tuile', 'plat', 'dome'] as const) }), X = Math.round(x); toits.push({ x: X, w, y0: m.y0, yb, cote, r: numero });
      const Y = m.y0 + R.int(6, 8), n = Math.max(1, Math.floor((w - 6) / (fw + R.int(5, 7)))), pas = (w - n * fw) / (n + 1);
      for (let i = 0; i < n; i++) { const g = R.pick([0, 0, 1, 2] as const), fx = Math.round(X + pas + i * (fw + pas)); baie(q, fx, Y, fw, fh, g); if (g === 0) NOIRES.push([1, fx + (pres ? 2 : 1), Y + (pres ? 4 : 3)]); }
      if (w > 24 && h > (pres ? 44 : 30)) entree(q, X + R.int(5, w - (pres ? 18 : 13)), yb, pres ? 12 : 8, pres ? 25 : 17);
      x += w + (R.chance(.3) ? 1 : 0);
    }
    for (let x = Math.round(a); x < b; x++) for (let j = 0; j < 9; j++) { const arc = ((x % 17) + 17) % 17; t.ton(x, yb + j, VILLE, feu(q, x, yb) - .06 + (j === 0 ? .32 : j === 1 ? .1 : 0) - (arc > 2 && arc < 14 && j > 2 + Math.abs(arc - 8) * .3 ? .24 : 0), .3); }
  };
  /** Une maison voulue, là où quelqu'un se tient : son mur est ce qui le fait voir. */
  const voulue = (x: number, yb: number, w: number, h: number, fenetres: readonly number[], fy = 8) => { const m = maison(q, x, yb, w, h, { toit: 'plat' }); for (const i of fenetres) { baie(q, x + i, Math.round(m.y0) + fy, 7, 10, 0); NOIRES.push([1, x + i + 2, Math.round(m.y0) + fy + 4]); } };
  // ouest : quatre gradins ; est : la même main qui se referme
  clocher(q, 44, 92, 19, 72); rang(-1, 78, 78, [34, 50], [22, 36], false); rang(-1, 122, 126, [42, 54], [26, 40], false); rang(-1, 168, 168, [48, 60], [34, 48], true);
  voulue(50, 168, 49, 62, [5, 37], 10); entree(q, BALCON.x0 + 12, BALCON.y, 12, 25); balcon(q, BALCON); voulue(158, 172, 55, 47, [8, 40], 6); rang(-1, 216, 156, [48, 56], [36, 54], true); voulue(156, 216, 62, 47, [10, 42]);
  murNu(t);
  for (const x of [CORDE.x0, CORDE.x1]) { t.trait(x, CORDE.pied, x, CORDE.y - 1, VILLE[0]!); t.trait(x - 2, CORDE.y, x + 2, CORDE.y, VILLE[0]!); t.trait(x + 1, CORDE.pied, x + 1, CORDE.y + 1, VILLE[6]!); } for (let x = CORDE.x0; x <= CORDE.x1; x++) t.px(x, CORDE.y + Math.sin((x - CORDE.x0) / (CORDE.x1 - CORDE.x0) * Math.PI) * 1.4, VILLE[1]!);
  numero = 10; clocher(q, 582, 84, 21, 74); rang(1, 84, 566, [36, 52], [22, 36], false); rang(1, 126, 526, [40, 54], [26, 40], false); rang(1, 172, 490, [48, 58], [34, 48], true); rang(1, 220, 440, [48, 56], [36, 54], true);
  voulue(486, 220, 43, 52, [7, 28]);
  // cordes à linge et passerelles : toujours d'une maison à une autre
  let n = 0; for (const a of toits) for (const b of toits) {
    if (b.r !== a.r + 1 || b.cote !== a.cote) continue; const c = a.cote < 0 ? 1 : -1, ax = c > 0 ? a.x + a.w - 1 : a.x, bx = c > 0 ? b.x + 3 : b.x + b.w - 4, l = (bx - ax) * c;
    if (l < 22 || l > 46 || (n++ % 3)) continue; const by = b.y0 - 1, ay = Math.max(a.y0 + 6, Math.min(a.yb - 8, by - l * .28)); if (by - ay > l * .55) continue;
    if (c > 0) linge(q, ax, ay, bx, by, 1); else linge(q, bx, by, ax, ay, 1);
  }
  // une passerelle enjambe chaque toit plus bas que ses deux voisins
  for (let i = 1; i < toits.length - 1; i++) { const a = toits[i - 1]!, b = toits[i]!, c = toits[i + 1]!, y = Math.max(a.y0, c.y0) + 5; if (a.r === b.r && c.r === b.r && b.y0 > y + 5 && b.w < 44) passerelle(q, a.x + a.w - 2, c.x + 2, y, 1); }
  return t;
}

// ───────────────────────── LA TERRASSE (éclairée par le moteur) ─────────────────────────
const N = P.nord;
const M = {
  dalle: { ramp: ramp('2c2038 503a54 7c5e72 a5807e c8a490 e8ccac'), dither: .4 } as Mat,
  pierre: { ramp: ramp('2a1c36 4c3450 78566a a07a7a c69e88 eccaa4'), dither: .4 } as Mat,
  crepi: { ramp: R2.platre, dither: .35, screen: 1 } as Mat,
  bois: { ramp: R2.chene, dither: .4 } as Mat, poutre: { ramp: R2.poutre, dither: .4 } as Mat,
  tuile: { ramp: RAMPS.brique, dither: .4 } as Mat, cuivre: { ramp: R2.cuivre, dither: .3, wet: .4 } as Mat,
  fer: { ramp: R2.fer, dither: .3 } as Mat, lin: { ramp: R2.lin, dither: .3 } as Mat, grenat: { ramp: R2.grenat, dither: .3 } as Mat, indigo: { ramp: R2.indigo, dither: .3 } as Mat,
  suie: { ramp: R2.suie, dither: .4 } as Mat, terre: { ramp: RAMPS.terre, dither: .3 } as Mat, ombre: { ramp: [OMBRE, OMBRE], screen: 1 } as Mat,
};
const dansBreche = (x: number) => P.breches.some(b => x >= b.x0 && x < b.x1);
const dansFacade = (x: number) => x >= P.facade.x0 && x < P.facade.x1;
/** Balustre tourné : demi-largeur selon la hauteur. */
const PROFIL = [2.4, 2.4, 1.4, 1.2, 1.7, 2.3, 2.6, 2.3, 1.6, 1.2, 1.2, 1.6, 2.4];
const PAS = 9, DES = 72; // un dé de pierre tous les 72 px, balustres entre
/** Silhouette du parapet dans son plan : sert au dessin ET à l'ombre qu'il jette. */
function parapet(x: number, z: number): 'de' | 'main' | 'balustre' | null {
  if (x < P.x0 || x >= P.escalier.x0 || dansFacade(x) || z < 0 || z > 19) return null;
  if (dansBreche(x)) { const b = P.breches.find(q => x >= q.x0 && x < q.x1)!, e = Math.min(x - b.x0, b.x1 - 1 - x), ruine = 9 - e * .8 + (noise(x * .5, 0, 4) - .5) * 5; return z < ruine ? 'de' : null; }
  const u = ((x - 28) % DES + DES) % DES; if (u < 12) return 'de'; if (z > P.parapet.z) return null; if (z > 13) return 'main'; if (z <= 0) return null;
  const c = ((u - 12) % PAS) - PAS / 2 + .5; return Math.abs(c) <= PROFIL[Math.min(12, Math.floor(z))]! ? 'balustre' : null;
}

/** L'arbre mort : une suite de segments, dessinés et projetés. */
interface Seg { x0: number; z0: number; x1: number; z1: number; r0: number; r1: number }
const ARBRE: Seg[] = (() => {
  const R = rng(77), l: Seg[] = []; const pousse = (x: number, z: number, a: number, len: number, r: number, n: number) => {
    let X = x, Z = z, A = a; const k = 4; for (let i = 0; i < k; i++) { const nx = X + Math.cos(A) * len / k, nz = Z + Math.sin(A) * len / k, r1 = r * (1 - .13 * (i + 1)); l.push({ x0: X, z0: Z, x1: nx, z1: nz, r0: r * (1 - .13 * i), r1 }); X = nx; Z = nz; A += R.range(-.26, .26); }
    if (n > 0) { const f = n > 3 ? 2 : R.int(2, 3); for (let i = 0; i < f; i++) pousse(X, Z, A + (i - (f - 1) / 2) * R.range(.6, .95) + R.range(-.15, .15), len * R.range(.6, .8), r * .56, n - 1); }
  };
  pousse(P.arbre.x, -1, 1.72, 48, 6.5, 4); return l;
})();
const surSeg = (s: Seg, x: number, z: number) => { const dx = s.x1 - s.x0, dz = s.z1 - s.z0, L = dx * dx + dz * dz || 1, t = clamp01(((x - s.x0) * dx + (z - s.z0) * dz) / L), r = Math.max(.55, s.r0 + (s.r1 - s.r0) * t); return Math.hypot(x - s.x0 - dx * t, z - s.z0 - dz * t) <= r ? { t, cote: (x - s.x0 - dx * t) / r } : null; };

/** Dallage irrégulier : cellules de Voronoï aplaties, joints herbus. Rien à voir avec l'appareil des murs. */
export function dallage(d: Deco, R: Rng, N: number = P.nord, sud: number = P.sud, W: number = P.w) {
  const cw = 21, ch = 11, pts = new Map<string, readonly [number, number, number]>();
  const at = (i: number, j: number) => { const k = `${i},${j}`; let p = pts.get(k); if (!p) { p = [(i + (j & 1) * .5 + R.range(.1, .9)) * cw, N + (j + R.range(.15, .85)) * ch, R()]; pts.set(k, p); } return p; };
  for (let y = N; y < sud; y++) for (let x = 0; x < W; x++) {
    const ci = Math.floor(x / cw), cj = Math.floor((y - N) / ch); let a = 1e9, b = 1e9, A = at(ci, cj), B = A;
    for (let j = cj - 2; j <= cj + 2; j++) for (let i = ci - 2; i <= ci + 2; i++) { const p = at(i, j), q = Math.hypot(p[0] - x, (p[1] - y) * 1.75) + (noise(x * .3, y * .3, 3) - .5) * 1.6; if (q < a) { b = a; B = A; a = q; A = p; } else if (q < b) { b = q; B = p; } }
    const e = b - a, haut = B[1] < A[1], w = [M.dalle, M.dalle, M.pierre][Math.floor(A[2] * 3)]!;
    let t = .5 + (A[2] * 7 % 1 - .5) * .2 + (fbm(x * .12, y * .2, 8) - .5) * .3, nx = 0; if (e < 1.7) t = .16; else if (e < 3.6) { t += haut ? .14 : -.1; nx = Math.max(-.4, Math.min(.4, (x - A[0]) / cw * .8)); }
    d.put(x, y, w, t, nx, .95, 0);
  }
}
function sol(d: Deco, R: Rng) {
  dallage(d, R);
  for (const [x, y, rx, ry] of [[240, 226, 40, 8], [520, 240, 50, 9], [716, 236, 40, 10], [980, 228, 30, 8]] as const) d.stain(x, y, rx, ry, hex('3a2444'), .35, x);
  d.contact(P.facade.x0, P.facade.x1, N, 6, .5); d.contact(0, P.x0, N, 6, .5);
  // rebord sud : la terrasse surplombe la rue ; tout le reste est noir
  for (let x = 0; x < P.w; x++) for (let y = P.sud - 4; y < P.h; y++) { const k = y - P.sud + 4, j = ((x + (k > 7 ? 13 : 0)) % 27) === 0; d.put(x, y, k < 5 ? M.pierre : M.suie, k === 0 ? .82 : k < 5 ? .46 - (k === 4 ? .22 : 0) + (noise(x * .2, k, 3) - .5) * .16 - (x % 41 === 0 ? .3 : 0) : .16 - k * .006 - (j ? .08 : 0) + (noise(x * .2, y * .4, 5) - .5) * .1, 0, k === 0 ? .9 : 0, 0); }
  // le seuil d'où l'on sort
  const s = P.seuil; for (let y = P.sud - 12; y < P.h; y++) for (let x = s.x0 - 8; x < s.x1 + 8; x++) { const jamb = x < s.x0 || x >= s.x1; if (jamb && y >= P.sud - 4) d.put(x, y, M.poutre, .5 + grain(y, x, 9) - (x === s.x0 - 1 || x === s.x1 ? .25 : 0) + (y === P.sud - 4 ? .2 : 0), 0, .4, 0); else if (!jamb) { const c = smooth(22, 0, Math.abs(x - 96)); d.put(x, y, y > P.sud + 2 ? M.bois : M.dalle, y > P.sud + 2 ? .4 - (y - P.sud) * .03 + grain(x, y, 4) : .62 + c * .12 + (fbm(x * .12, y * .2, 8) - .5) * .3 - (y === P.sud - 12 || y === P.sud + 2 ? .3 : 0) - (x === s.x0 || x === s.x1 - 1 ? .2 : 0), 0, .96, 0); } }
  // marches qui descendent vers l'est : chaque giron est 5 px plus bas, donc plus bas à l'écran
  const e = P.escalier; for (let x = e.x0; x < e.x1; x++) {
    const n = Math.floor((x - e.x0) / 10) + 1, u = (x - e.x0) % 10, bas = n * 5;
    for (let y = N; y < P.h; y++) {
      const yy = y - bas, k = yy - P.sud + 4;
      if (yy < N) d.put(x, y, M.pierre, .34 - n * .03 - ((N - yy) % 9 === 0 || (x + ((N - yy) / 9 | 0) * 7) % 16 === 0 ? .2 : 0) + (fbm(x * .2, y * .2, 7) - .5) * .3, 0, 0, 0);
      else if (k >= 0) d.put(x, y, k < 5 ? M.pierre : M.suie, k === 0 ? .8 - n * .07 : k < 5 ? .4 - n * .04 : .1, 0, k === 0 ? .9 : 0, 0);
      else d.put(x, y, M.pierre, .72 - n * .06 + (u > 7 ? .2 : 0) - (u < 2 ? .5 : u < 4 ? .14 : 0) + (fbm(x * .2, y * .2, 6) - .5) * .22, u < 2 ? -.5 : 0, .93, 0);
    }
  }
  for (let i = 0; i < 46; i++) { const x = R.int(P.x0, P.escalier.x0 - 6), y = R.chance(.6) ? N + R.int(1, 5) : R.int(N + 8, P.sud - 8); if (!dansFacade(x) || y > N + 6) d.tuft(x, y, R, R.int(2, 4), R.int(2, 4), { ramp: R2.paille }); }
  for (let i = 0; i < 26; i++) { const x = R.int(P.arbre.x - 80, P.arbre.x + 70), y = R.int(N + 8, P.sud - 8); d.decal(x, y, 0, R.pick([['ab'], ['a', 'b'], ['.a', 'b.']]), { a: [M.grenat, .7], b: [M.grenat, .45] }); }
}

/** Les pas d'un enfant, noirs, depuis notre porte jusqu'à celle du voisin, puis vers l'escalier. */
export const PAS_ENFANT: readonly (readonly [number, number])[] = [[96, 246], [140, 238], [204, 234], [268, 229], [322, 221], [350, 219], [392, 226], [470, 238], [548, 232], [604, 217], [622, 212], [646, 218], [704, 234], [800, 238], [900, 236], [1004, 230]];
function pas(d: Deco) {
  let reste = 0, pied = 1; const noir = hex('120a18'), plante = ['xx.xxx', 'xx.xxx'].flatMap((r, v) => [...r].flatMap((c, u) => c === '.' ? [] : [[u, v, u === 5 ? .65 : .9]] as const));
  for (let i = 1; i < PAS_ENFANT.length; i++) {
    const [ax, ay] = PAS_ENFANT[i - 1]!, [bx, by] = PAS_ENFANT[i]!, L = Math.hypot(bx - ax, by - ay); let q = reste;
    for (; q < L; q += 13) { const x = Math.round(ax + (bx - ax) * q / L), y = Math.round(ay + (by - ay) * q / L + pied * 3), k = .85 - .35 * clamp01((x - 640) / 380); for (const [u, v, f] of plante) d.tint(x + u, y + v, noir, k * f); pied = -pied; }
    reste = q - L;
  }
  const main = ['k.k.k', 'kkkkk', '.kkkk', '.kkk.'], m = (x: number, y: number, k: number, flip = false) => main.forEach((r, j) => { for (let i = 0; i < 5; i++) if (r[flip ? 4 - i : i] === 'k') d.tint(x + i, y + j, noir, k); });
  // au seuil : il est resté là longtemps
  m(80, 249, .8); m(88, 247, .85, true); m(97, 250, .8); m(106, 248, .85, true); m(101, 246, .6); m(84, 252, .6, true);
  // et à la porte d'en face
  for (const [x, z, k] of [[612, 26, .85], [622, 24, .85], [617, 18, .7], [627, 17, .6], [608, 13, .5]] as const) m(x, N - z, k, x % 2 === 0);
}

/** Notre porte, ouverte vers la maison et vue par la tranche : deux ferrures la ceignent, un anneau pend. C'est à elle qu'il frappe. */
function battant(d: Deco) {
  const b = P.battant, L = b.x1 - b.x0, bout = b.y0 + 46;
  const pose = (x: number, y: number, z: number, m: Mat, t: number, nx = 0, nz = 0) => d.put(x, y - z, m, t, nx, nz, z);
  for (let y = b.y0 - b.z1; y < P.h; y++) for (let u = 0; u < L; u++) {
    const dessus = y + b.z1 < bout, z = dessus ? b.z1 : bout - y, k = b.y0 - y, fer = [51, 13].find(h => k <= h && k > h - 4), t = [.92, .76, .78, .5, .74, .4][u]!, n = u === 0 ? -.6 : u === L - 1 ? .6 : 0;
    if (fer !== undefined) pose(b.x0 + u, y + z, z, M.fer, (k === fer ? .95 : k === fer - 3 ? .3 : .62) - u * .06, n, .5); else pose(b.x0 + u, y + z, z, M.bois, t + grain(y, u, 21) * .9 - (fer === undefined && [51, 13].some(h => k === h - 4) ? .3 : 0), n, .5);
  }
  for (const h of [51, 13]) for (let k = 0; k < 4; k++) pose(b.x1, b.y0, h - k, M.fer, k === 0 ? .7 : .4, .5);
  for (const [i, k] of [[0, 0], [-1, 0], [-2, 1], [-3, 2], [-3, 3], [-2, 4], [-1, 4], [0, 3]] as const) pose(b.x0 - 1 + i, b.y0, 33 - k, M.fer, k < 2 ? .95 : .7);
}

export function balustrade(d: Deco, R: Rng) {
  const ep = P.parapet.ep;
  for (let x = P.x0; x < P.escalier.x0; x++) {
    for (let z = 1; z <= 20; z++) {
      const k = parapet(x, z - .5); if (!k) continue;
      const u = ((x - 28) % DES + DES) % DES, c = ((u - 12) % PAS) - PAS / 2 + .5, breche = dansBreche(x);
      const t = .36 + (fbm(x * .18, z * .25, 14) - .5) * .34 - (k === 'balustre' ? Math.abs(c) * .05 + (c > 0 ? -.03 : .03) : 0) - (k === 'main' && z === 14 ? .24 : 0) - (k === 'de' && !breche && (u === 0 || u === 11) ? .2 : 0) + (k === 'de' && !breche && z === 16 ? -.16 : 0) - (z < 2 ? .2 : 0);
      d.put(x, N - z, M.pierre, t, k === 'balustre' ? c / 3.4 : k === 'de' && u === 0 ? -.5 : k === 'de' && u === 11 ? .5 : 0, 0, z);
    }
    // le dessus attrape tout le soleil
    if (!dansFacade(x) && !dansBreche(x)) { const u = ((x - 28) % DES + DES) % DES, de = u < 12, z = de ? 19 : P.parapet.z; for (let y = N - ep; y < N; y++) d.put(x, y - z, M.pierre, .72 + (fbm(x * .15, y * .3, 15) - .5) * .3 - (y === N - ep ? .1 : 0), 0, .95, z); }
  }
  for (const b of P.breches) for (let i = 0; i < 15; i++) { const x = R.int(b.x0 + 2, b.x1 - 10), y = N + R.int(1, 10) - (i % 3 === 0 ? 4 : 0), w = R.int(3, 9), h = R.int(2, 5); if (RESTES.some(r => Math.abs(r.x + 3 - x - w / 2) < 18)) continue; d.box(x, x + w, y - R.int(2, 4), y, 0, h, M.pierre, { t: .52, seed: i }); }
}

function facades(d: Deco, R: Rng) {
  const mur = (x0: number, x1: number, h: number, sd: number, ok: (x: number, z: number) => boolean = () => true) => d.face(N, x0, x1, 0, h, M.crepi, (x, z) => {
    if (!ok(x, z)) return null; const q = Math.min(x - x0, x1 - 1 - x), chaine = q < 7 + ((z / 9 | 0) & 1) * 4;
    if (chaine && (x0 > 0 || x > 23)) { const jt = z % 9 === 0 || q === 6 + ((z / 9 | 0) & 1) * 4; return { m: { ...M.pierre, screen: 1 }, t: (jt ? .26 : .56 + noise(z / 9 | 0, sd, 3) * .14 + (fbm(x * .2, z * .2, sd) - .5) * .3) + (z % 9 === 8 ? .1 : 0), nx: x === x1 - 1 ? .7 : x === x0 ? -.7 : 0 }; }
    const brique = fbm(x * .05, z * .06, sd + 3) > .69 && !(x > 636 && z < 62); // l'enduit est resté là où des gens se tiennent : des briques leur barreraient le visage
     if (brique) { const row = z / 5 | 0, j = z % 5 === 0 || (x + (row & 1) * 5) % 10 === 0; return { m: { ...M.tuile, screen: 1 }, t: j ? .2 : .5 + noise(row, x / 10 | 0, 3) * .2 }; }
    return { t: .56 + (fbm(x * .025, z * .03, sd) - .5) * .5 + (fbm(x * .3, z * .4, sd + 1, 2) - .5) * .1 - smooth(18, 0, z) * .14, nx: (fbm((x - 1) * .1, z * .1, 4) - fbm((x + 1) * .1, z * .1, 4)) * 1.4 };
  });
  // le pilier du voisin, à l'ouest
  mur(0, P.x0, 206, 61); d.crack(16, 40, 60, .2, R);
  // la maison d'en face
  const f = P.facade, H = 146, p = f.porte; mur(f.x0, f.x1, H, 83); d.crack(664, N - 140, 70, -.25, R);
  // toit : rive, tuiles qui remontent vers le fond
  d.box(f.x0 - 5, f.x1 + 5, N - 2, N + 5, H - 5, H, M.poutre, { t: .42 });
  for (let j = 0; j < 40; j++) for (let x = f.x0 - 6 + (j >> 2); x < f.x1 + 6 - (j >> 2); x++) { const q = (x + (j / 6 | 0) * 3) % 7, r = j % 6; d.put(x, N + 4 - H - j, M.tuile, .5 + (noise(x / 7 | 0, j / 6 | 0, 9) - .5) * .3 - (r === 5 ? .22 : 0) + (r === 0 ? .14 : 0) - (q === 0 ? .2 : q === 3 ? .1 : 0) + (j === 39 ? .3 : 0), (q - 3) * .14, .75, H + j * .8); }
  for (let x = f.x0 + 6; x < f.x1; x += 15) d.box(x, x + 5, N, N + 5, H - 12, H - 5, M.poutre, { t: .4 });
  // porte close : clouée de l'extérieur
  d.face(N, p.x0 - 6, p.x1 + 6, 0, p.z1 + 7, { ...M.pierre, screen: 1 }, (x, z) => { const inn = x >= p.x0 && x < p.x1 && z <= p.z1 - Math.max(0, Math.abs(x - (p.x0 + p.x1) / 2 + .5) - 12) * .7; if (inn) return null; if (z > p.z1 + 6 - Math.max(0, Math.abs(x - 620.5) - 16) * .5) return null; return { t: .62 + (fbm(x * .2, z * .2, 12) - .5) * .3 - ((z > p.z1 - 2 ? (x - 602) % 9 : z % 11) === 0 ? .26 : 0) }; });
  d.face(N, p.x0, p.x1, 0, p.z1, { ...M.bois, screen: 1 }, (x, z) => { const u = x - p.x0, top = p.z1 - Math.max(0, Math.abs(x - 620.5) - 12) * .7; if (z > top) return null; const pl = u % 8; return { t: .58 + grain(z, x, 30 + (u / 8 | 0)) - (pl === 0 ? .28 : 0) + (pl === 1 ? .1 : 0) - (z > top - 2 || u === 0 || u === 37 ? .3 : 0) - ((z === 12 || z === 50) && pl === 4 ? .4 : 0) }; });
  for (const [c, s] of [[34, .12], [52, -.08]] as const) d.face(N + 1, p.x0 - 5, p.x1 + 5, 20, 62, { ...M.bois, screen: 1 }, (x, z) => { const v = z - c - (x - 620) * s; return Math.abs(v) > 3.2 ? null : { t: (Math.abs(x - p.x0 + 2) < 1 || Math.abs(x - p.x1 - 1) < 1) && Math.abs(v) < 1 ? .05 : .62 + grain(x, v, c) + (v > 2.2 ? .16 : v < -2.2 ? -.26 : 0) }; });
  // fenêtres
  const volet = (x0: number, z0: number, w: number, h: number, ouvert: boolean) => { d.face(N, x0 - 3, x0 + w + 3, z0 - 3, z0 + h + 4, { ...M.pierre, screen: 1 }, (x, z) => x >= x0 && x < x0 + w && z > z0 && z <= z0 + h ? null : .66 + (noise(x * .3, z * .3, 6) - .5) * .2); d.face(N, x0, x0 + w, z0, z0 + h, { ...M.bois, screen: 1 }, (x, z) => { const u = x - x0; if (ouvert && u > w / 2) return { m: { ...M.suie, screen: 1 }, t: .1 }; return { t: .5 + grain(z, x, 7) * .8 - (u === (w >> 1) || u === 0 ? .3 : 0) - (z % 4 === 0 ? .14 : 0) }; }); d.box(x0 - 5, x0 + w + 5, N, N + 3, z0 - 5, z0 - 2, M.pierre, { t: .6 }); };
  volet(566, 88, 20, 28, false); volet(612, 92, 18, 26, true); volet(662, 88, 20, 28, false); volet(12, 104, 18, 30, false);
  // la potence et sa lanterne morte
  for (let i = 0; i < 12; i++) { d.put(650 + i, N + 2 - 78, M.fer, .5, 0, .4, 78); if (i < 7) d.put(650 + i, N + 2 - 70 - i, M.fer, .4, 0, 0, 70 + i); } d.sprite(657, N + 3, 60, ['..f..', '.fff.', 'fkkkf', 'fkkkf', 'fkkkf', 'fkkkf', '.fff.'], { f: [M.fer, .7], k: [M.suie, .3] });
}

function arbre(d: Deco) {
  const y = P.arbre.y; d.under(P.arbre.x - 9, P.arbre.x + 9, y - 3, y + 3, .5, 5);
  for (const s of ARBRE) for (let z = Math.floor(Math.min(s.z0, s.z1) - s.r0 - 1); z <= Math.max(s.z0, s.z1) + s.r0 + 1; z++) for (let x = Math.floor(Math.min(s.x0, s.x1) - s.r0 - 1); x <= Math.max(s.x0, s.x1) + s.r0 + 1; x++) { const q = surSeg(s, x, z); if (q && z > 0 && z < 205) d.put(x, y - z, M.poutre, .42 + q.cote * -.16 + grain(z, x, 3) * .9, q.cote * .8, .1, Math.min(z, 250)); }
  for (const [dx, r] of [[-9, 5], [-5, 7], [4, 8], [9, 5]] as const) for (let i = 0; i < r; i++) d.put(P.arbre.x + dx + Math.sign(dx) * i, y + (i >> 1) - 1, M.poutre, .4, 0, .5, 1);
  // on y a noué des rubans et pendu des lampes, une par absent
  const bouts = ARBRE.filter(s => s.r1 < 1.6 && s.z1 > 60 && s.z1 < 150); bouts.forEach((s, i) => { if (i % 13 === 0) { const l = 6 + (i * 5) % 11; for (let k = 0; k < l; k++) d.put(Math.round(s.x1), y - Math.round(s.z1) + k, M.fer, .4, 0, 0, Math.round(s.z1) - k); d.lathe(Math.round(s.x1), y, Math.round(s.z1) - l - 6, [2, 2, 1, 2, 2, 1], M.fer, { t: .5, k: .4 }); } else if (i % 11 === 3) { const m = i % 2 ? M.grenat : M.lin; for (let k = 0; k < 9; k++) { d.put(Math.round(s.x1 + Math.sin(k * .5) * 1.2), y - Math.round(s.z1) + k, m, .66 - k * .02, 0, 0, Math.round(s.z1) - k); if (k < 6) d.put(Math.round(s.x1 + Math.sin(k * .5) * 1.2) + 1, y - Math.round(s.z1) + k, m, .46, 0, 0, Math.round(s.z1) - k); } } });
  // à la branche la plus basse du couchant, un crochet sans lampe, et son ruban
  const b = ARBRE.reduce((m, q) => q.x1 < m.x1 ? q : m), cx = Math.round(b.x1) + 3, cz = Math.round(b.z1), pt = (x: number, k: number, m: Mat, t: number) => { d.put(cx + x, y - cz + k, m, t, 0, 0, cz - k); };
  for (let k = 0; k < 11; k++) pt(0, k, M.fer, .62); for (const [x, k] of [[-1, 11], [-2, 12], [-2, 13], [-1, 14], [0, 14], [1, 13]] as const) pt(x, k, M.fer, .8);
  for (const [x, k, t] of [[-1, 2, .6], [0, 2, .8], [1, 2, .7], [-1, 3, .5], [1, 3, .75], [2, 4, .7], [2, 5, .62], [3, 6, .6], [3, 7, .5], [-2, 4, .55], [-2, 5, .5], [-3, 6, .45]] as const) pt(x, k, M.grenat, t);
}

const DRAP = '7c3c44 b4604c e0945c f8c884 ffe6b0';
/** Le linge du voisin : dedans, une chemise trop petite. */
function lessive(d: Deco) {
  // à contre-jour, le tissu devient une lanterne : la face visible n'a pas de soleil direct, elle luit d'elle-même
  const tr = (c: string): Mat => ({ ramp: ramp(c), dither: .3, emit: .85 });
  const y = N + 3, x0 = 452, x1 = 549, z = 88; d.box(x0 - 2, x0 + 1, y - 3, y, 0, z + 5, M.poutre, { t: .5, vert: true });
  const fl = (x: number) => Math.round(z - Math.sin((x - x0) / (x1 - x0) * Math.PI) * 7); for (let x = x0; x < x1; x++) d.put(x, y - fl(x), M.lin, .4, 0, 0, fl(x));
  const pend = (x: number, rows: readonly string[], m: Mat, t: number) => rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] !== '.') { const Z = fl(x + (r.length >> 1)) - 1 - j; d.put(x + i, y - Z, m, t - (r[i] === 'o' ? .2 : 0) + ((i + (j >> 2)) % 4 === 0 ? -.08 : 0), 0, 0, Z); } });
  const drap = Array.from({ length: 22 }, (_, j) => (j === 21 ? 'x.xxx.xxxxx.xxxx' : 'xxxxxxxxxxxxxxxx'));
  pend(460, drap, tr(DRAP), .72); pend(484, ['xxxx..xxxx', 'xxxxxxxxxx', 'xxxxxxxxxx', 'oxxxxxxxxo', '.oxxxxxxo.', '..xxxxxx..', '..xxxxxx..', '..xxxxxx..', '..xxxxxx..', '..xxxxxx..', '..xxxxxx..', '..oooooo..'], tr('2a2444 4a3c64 7a5878 a87a80'), .6);
  pend(501, ['xx.xx', 'xxxxx', 'oxxxo', '.xxx.', '.xxx.', '.ooo.'], tr('6a1c30 b03038 e8583c ff8a50'), .7); pend(514, drap.slice(4).map(r => r.slice(0, 13)), tr(DRAP), .62); pend(533, ['xxxxxx', 'xxxxxx', 'xx..xx', 'xx..xx', 'xx..xx', 'xx..xx', 'xx..xx', 'xx..xx'], tr('3c2030 6c3c38 a05c40 d08850'), .5);
}

/** Contre-jour : tout bord supérieur ou tourné vers le soleil, devant le vide, accroche un liseré. On lui donne une normale vers le ciel. */
function lisere(d: Deco): Set<number> {
  const bords = new Set<number>(), g = d.s.geo.data, a = d.s.albedo.data; for (let y = 1; y < P.sud - 4; y++) for (let x = 1; x < d.w - 1; x++) {
    const i = y * d.w + x; if (!a[i * 4 + 3] || d.zAt(x, y) < 1 || g[i * 4 + 1]! > 230) continue; const w = d.wyAt(x, y), loin = (X: number, Y: number) => !a[(Y * d.w + X) * 4 + 3] || d.wyAt(X, Y) < w - 3;
    if (loin(x, y - 1) || (loin(x + 1, y) && (y & 3))) bords.add(i);
  }
  for (const i of bords) { g[i * 4] = 128; g[i * 4 + 1] = 250; } return bords;
}

/** Le soleil rase le sol : chaque pixel remonte son rayon jusqu'aux silhouettes qui le coupent. R = lumière directe. */
function masque(d: Deco, bords: Set<number>): Pixels {
  const out: Pixels = { w: d.w, h: d.h, data: new Uint8ClampedArray(d.w * d.h * 4) }, s = SOLEIL_DEHORS;
  // le soleil est si bas que la terrasse ne reçoit que les neuf premiers px de haut : on y couche quelqu'un en entier
  const qui = RESTES.map(r => r.g ? silhouette(r.g, r.h!) : null);
  const plan = (y: number, x: number, wy: number, z: number, ok: (x: number, z: number) => boolean) => { const t = (wy - y) / -s.y; return t > 0 && ok(x + s.x * t, z + s.z * t); };
  const ombre = (x: number, y: number, z: number) => {
    if (y <= N - P.parapet.ep) return false;
    if (plan(N - 2, x, y, z, (a, b) => dansFacade(a) || a < P.x0 || (y > N + 1 && parapet(a, b) !== null))) return true;
    if (plan(P.arbre.y, x, y, z, (a, b) => ARBRE.some(q => surSeg(q, a, b)))) return true;
    if (plan(N + 2, x, y, z, a => a > 449 && a < 453)) return true;
    return RESTES.some((r, n) => plan(r.y, x, y, z, (a, b) => qui[n] ? qui[n]!(a - r.x, b * r.h! / 9) : a > r.x + r.de && a < r.x + r.a && b < 12));
  };
  for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) { const i = (y * d.w + x) * 4; out.data[i + 3] = 255; if (!d.s.albedo.data[i + 3] || y >= P.sud + 2) continue; const z = d.zAt(x, y); if (bords.has(y * d.w + x)) { out.data[i] = 255; continue; } let n = 0; for (const [a, b] of [[-.3, -.3], [.3, -.3], [-.3, .3], [.3, .3]] as const) if (!ombre(x + a, d.wyAt(x, y) + b, z)) n++; const e = P.escalier; out.data[i] = 255 * n / 4 * (x > e.x0 ? Math.max(0, 1 - (x - e.x0) / 36) : 1); }
  return out;
}

export function terrasse(): Deco { const d = new Deco(P.w, P.h); sol(d, rng(31)); balustrade(d, rng(8)); facades(d, rng(19)); pas(d); battant(d); lessive(d); arbre(d); restes(d); return d; }

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  savePng(ciel(), join(OUT, 'dehors.sky.png')); savePng(disque(), join(OUT, 'dehors.sun_disc.png')); const couches = [loin(), milieu()] as const; savePng(couches[0], join(OUT, 'dehors.far.png')); savePng(couches[1], join(OUT, 'dehors.mid.png')); savePng(planche(), join(OUT, 'dehors.gens.png'));
  // les maisons peintes après ont pu murer une fenêtre : on ne garde que celles qui sont restées noires
  const noir = (c: number, x: number, y: number) => { const t = couches[c]!, i = (y * t.w + x) * 4; return x >= 0 && x < t.w && t.data[i + 3]! > 0 && t.data[i]! <= VILLE[1]![0]; };
  const yeux = NOIRES.filter(([c, x, y], n) => c ? noir(1, x, y) && noir(1, x + 2, y) : n % 3 === 0 && noir(0, x, y));
  writeFileSync(join(OUT, '../../../src/levels/dehors.yeux.ts'), `/** Fenêtres noires de la ville : couche (0 loin, 1 près), puis le pixel de l'oeil gauche. Écrit par tools/rooms/dehors.ts, ne pas retoucher à la main. */\nexport const YEUX: readonly (readonly [number, number, number])[] = ${JSON.stringify(yeux)};\n`);
  const d = terrasse(), bords = lisere(d); saveSurface(d.s, join(OUT, 'dehors')); savePng(masque(d, bords), join(OUT, 'dehors.sun.png'));
}
