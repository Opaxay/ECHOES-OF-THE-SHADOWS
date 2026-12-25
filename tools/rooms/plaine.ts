/**
 * PINCEAUX DE LA PLAINE, communs aux trois lieux de l'épisode (principes : src/levels/plaine.ts) : le ciel qui coule vers la lampe, les lointains et leurs colonnes de marcheurs, l'herbe morte et l'herbe verte, les corps à contre-jour.
 */
import type { Pixels, Surface } from '../../src/core/types';
import { corps, type Decoupe, decouper, enMarche, naitre } from '../../src/levels/plaine.corps';
import { ALLONGE, couche, type Foyer, soleil } from '../../src/levels/plaine';
import { type Col, hex, type Painter, ramp, type Rng } from '../paint/kit';
import { CIEL, GENS, GENS_LOIN, Toile } from './dehors';
import { clamp01, fbm, noise, smooth } from './seuil.brushes';

export const MORTE = ramp('3c2430 62403c 8a6048 b48658 d8ae74 f4d8a0'), VERTE = ramp('0c2c3c 124450 1c6460 2c8a70 5cb482 b4e098'), TERRE = ramp('341c2c 542e34 784840 9c6a50 c0926a e2bc8c');
export const BRUME = ramp('3a2450 5c3260 8c4470 bc6476 e4947e f8c49a'), PLAT = ramp('3c1c44 6a2c4c a04a48 d47a42 f0a850 ffd27a fff0b8'), NOIR: Col = hex('120a1e');

// ───────────────────────── LE CIEL ─────────────────────────
/** Un écran de ciel, peint pour un soleil de grosseur `k`. Tout y est étiré vers la lampe : les nuages ne passent pas, ils y vont. */
export function ciel(t: Toile, ox: number, w: number, k: number, graine: number) {
  const s = soleil(k), sx = s.x, sy = s.y;
  for (let y = 0; y < t.h; y++) for (let x = 0; x < w; x++) {
    const dx = x - sx, dy = (y - sy) * 1.18, d = Math.max(1, Math.hypot(dx, dy)), a = Math.atan2(dy, dx), bas = y / 118;
    let v = .03 + bas ** 1.5 * (.34 + .16 * k) + (.62 + .1 * k) * Math.exp(-Math.max(0, d - s.r) / (46 + 70 * k)) - .08 * smooth(150, 300, Math.abs(dx));
    // les nuages : de longues mèches, plus serrées en approchant
    const fil = (r: number) => fbm(Math.cos(a) * 7 + graine * 3.1, Math.sin(a) * 9 + Math.log(r) * .8, 40 + graine, 4) + .22 * fbm(Math.cos(a) * 26, Math.sin(a) * 30 + Math.log(r) * 1.7, 50 + graine, 3), n = fil(d) - .60 - .07 * smooth(s.r * 1.1, s.r * 3, d);
    if (n > 0 && d > s.r) { const pr = Math.exp(-(d - s.r) / (70 + 50 * k)), ventre = fil(Math.max(1, d - 3.2)) - .60 <= .012; v += ventre ? .13 + .16 * pr : -(.09 + Math.min(.1, n * .7)) * (1 - pr); }
    t.ton(ox + x, y, CIEL, clamp01(v), .9);
  }
}

// ───────────────────────── LES LOINTAINS ─────────────────────────
const plate = (c: Toile, x: number, y: number, r: readonly Col[], v: number, d = .6) => c.ton(x, y, r, clamp01(v), d);
/** Quelqu'un de loin : deux ou trois tailles de découpage, dos à nous, et son ombre qui vient. */
export function loinDit(t: Toile, x: number, y: number, h: number, R: Rng, sx: number) {
  const l = h > 13 ? GENS : GENS_LOIN, g = R.pick(l), q = h / g.length, flip = R.chance(.5), w = g[0]!.length;
  const plein = (i: number, j: number) => { const row = g[Math.floor(j / q)]; if (!row) return false; const c = Math.floor(i / q), e = row[flip ? row.length - 1 - c : c]; return e !== undefined && e !== '.'; };
  const W = Math.max(1, Math.round(w * q)), H = Math.round(h), p = (x - sx) / 420;
  for (let j = 0; j < H * 2.4; j++) for (let i = 0; i < W; i++) if (plein(i, H - 1 - j / 2.4)) { const X = Math.round(x - W / 2 + i + p * j), Y = y + 1 + j; if (t.plein(X, Y)) { const o = (Math.round(Y) * t.w + X) * 4; for (let b = 0; b < 3; b++) t.data[o + b] = t.data[o + b]! * [.42, .36, .56][b]!; } }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (plein(i, j)) t.px(x - W / 2 + i, y - H + 1 + j, !plein(i, j - 1) || (!plein(i - 1, j) && x > sx) || (!plein(i + 1, j) && x < sx) ? [226, 128, 62] : NOIR);
}
/** La plaine jusqu'au bout : des plis de plus en plus serrés, et des files de gens qui vont toutes au même endroit. */
export function lointain(t: Toile, ox: number, w: number, sx: number, horizon: number, k: number, R: Rng, graine: number) {
  const N = 5, ligne = (n: number, x: number) => horizon + n * n * 2.1 + (1.2 + n * .7) * Math.sin(x * (.021 - n * .002) + n * 2.3 + graine) + (fbm(x * .03, n, 9 + graine) - .5) * (2 + n);
  for (let n = 0; n < N; n++) {
    for (let x = 0; x < w; x++) { const y0 = Math.round(ligne(n, x)), pr = Math.exp(-Math.abs(x - sx) / (90 + 90 * k)); for (let y = y0; y < t.h; y++) { const q = y - y0, u = (x - sx) / (12 + n * 9 + q * 1.6); plate(t, ox + x, y, PLAT, .46 + .1 * (N - n) / N + .34 * pr - (q < 1 ? -.2 : 0) - Math.min(.26, q * .035) + (((u * 2.2) % 1 + 1) % 1 < .3 ? -.05 : 0) + (fbm(x * .05, y * .3, graine + n) - .5) * .16, .7); } }
    // les files : deux ou trois chemins qui convergent
    for (const c of [-1.9, -.8, -.12, .5, 1.5]) for (let i = 0; i < 9 + n * 2; i++) { const x = sx + c * (26 + n * 34) + R.range(-1, 1) * (5 + n * 9); if (x < 2 || x > w - 3) continue; const y = ligne(n, x) + R() * (2 + n * 2.6) + 1, h = 2 + n * 1.5 + R(), X = ox + Math.round(x); for (let j = 0; j < h; j++) { t.px(X, y - j, NOIR); if (h > 4 && j < h - 2 && j > 0) t.px(X + 1, y - j, NOIR); } t.px(X, y - h, hex('f0a050')); for (let j = 1; j < h * 2; j++) { const Xo = X + (x - sx) / 300 * j; if (t.plein(Xo, y + j)) t.px(Xo, y + j, PLAT[1]!); } }
  }
}
/** Le pli d'avant : des gens qu'on distingue encore. */
export function pres(t: Toile, ox: number, w: number, sx: number, haut: number, k: number, R: Rng, graine: number, gens: readonly (readonly [number, number])[]) {
  const ligne = (x: number) => haut + 4 * Math.sin(x * .013 + graine * 2.1) + 2 * Math.sin(x * .05 + graine);
  for (let x = 0; x < w; x++) { const y0 = Math.round(ligne(x)), pr = Math.exp(-Math.abs(x - sx) / (120 + 80 * k)); for (let y = y0; y < t.h; y++) { const q = y - y0; plate(t, ox + x, y, PLAT, .40 + .34 * pr + (q < 1 ? .26 : 0) - Math.min(.2, q * .02) + (noise(x * .3 + q * (x - sx) * .002, y * .11, graine) - .5) * .22, .7); } }
  for (const [x, h] of gens) loinDit(t, ox + x, Math.round(ligne(x) + 2 + R() * 4), h, R, ox + sx);
}

// ───────────────────────── LES CORPS ─────────────────────────
export { decouper, enMarche, naitre, type Decoupe };
/** Un corps à contre-jour dans le décor : noir, le bord en feu. `ou` reçoit chaque pixel touché. */
export function debout(p: Painter, d: Decoupe, x: number, y: number) {
  const s = corps(d).surface, ax = d.ax + 14, W = s.albedo.w, H = s.albedo.h, y0 = y - H;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = (j * W + i) * 4; if (!s.albedo.data[o + 3]) continue; const X = x - ax + i, Y = y0 + j; if (X < 0 || Y < 0 || X >= p.w || Y >= p.h) continue; const q = (Y * p.w + X) * 4; for (const c of ['albedo', 'geo', 'mat'] as const) for (let b = 0; b < 4; b++) p.s[c].data[q + b] = s[c].data[o + b]!; const h = H - j; p.s.geo.data[q + 2] = Math.min(255, h); }
  lisere(p, (i, j) => { const o = (j * W + i) * 4; return i >= 0 && j >= 0 && i < W && j < H && s.albedo.data[o + 3]! > 0; }, x - ax, y0, W, H);
}
/** Le fil de feu au bord de ce qui se dresse devant la lampe : franc en haut, plus mince sur les flancs. */
export function lisere(p: Painter, plein: (i: number, j: number) => boolean, x0: number, y0: number, W: number, H: number, force = 1) {
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { if (!plein(i, j)) continue; const haut = !plein(i, j - 1), g = !plein(i - 1, j), d = !plein(i + 1, j); if (!haut && !g && !d) continue; if (j > H - 4) continue; const X = x0 + i, Y = y0 + j, q = haut ? 1 : .62 * (1 - .35 * j / H); if (X < 0 || Y < 0 || X >= p.w || Y >= p.h) continue; const o = (Y * p.w + X) * 4; p.s.albedo.data.set(haut ? [255, 190, 96] : [224, 118, 52], o); p.s.mat.data[o] = 150 * q * force; }
}

// ───────────────────────── LE SOL ─────────────────────────
/** Où la lampe n'arrive pas. */
export class Nuit {
  readonly m: Uint8Array; /** ombre de quelqu'un qui bougera : l'herbe y est verte, mais le jeu posera l'ombre lui-même */ readonly mobile: Uint8Array;
  constructor(readonly w: number, readonly h: number) { this.m = new Uint8Array(w * h); this.mobile = new Uint8Array(w * h); }
  at(x: number, y: number) { x |= 0; y |= 0; return x >= 0 && y >= 0 && x < this.w && y < this.h && this.m[y * this.w + x]! + this.mobile[y * this.w + x]! > 0; }
  /** Couche au sol la découpe de ce qui se dresse en (x, y). `plein(u, z)` : u depuis l'axe, z depuis le sol. */
  couche(f: Foyer, x: number, y: number, h: number, large: number, plein: (u: number, z: number) => boolean, dans?: (x: number, y: number) => boolean, m = this.m) {
    const d = couche(f, x, y, h), n = Math.ceil(h * ALLONGE);
    for (let j = 0; j < n; j++) { const cx = x + d.x * j / n; for (let i = -large; i <= large; i++) { const X = Math.round(cx + i), Y = y + j; if (X < 0 || Y < 0 || X >= this.w || Y >= this.h || (dans && !dans(X, Y))) continue; if (plein(i, j / ALLONGE)) m[Y * this.w + X] = 1; } }
  }
}
export const dedans = (d: Decoupe) => (u: number, z: number) => { const i = d.ax + Math.round(u), j = d.h - 1 - Math.floor(z); return i >= 0 && j >= 0 && i < d.w && j < d.h && d.noir[j * d.w + i] === 1; };

/** L'herbe rase, peignée par mille ans de la même lumière. Morte au soleil, verte et fleurie à l'ombre. `fond(x, y)` rend le ton de la terre là où l'on a marché (0 : pas de chemin). */
export function herbe(p: Painter, r: { x: number; y: number; w: number; h: number }, f: Foyer, haut: (x: number) => number, nuit: Nuit, R: Rng, graine: number, dans: (x: number, y: number) => boolean, chemin: (x: number, y: number) => number) {
  const pix = (x: number, y: number, m: readonly Col[], t: number, d = .5) => { if (x >= r.x && x < r.x + r.w && y < r.y + r.h && y >= haut(x) && dans(x, y)) p.put(x, y, { ramp: m, dither: d }, clamp01(t), 0, 1, 0); };
  for (let x = r.x; x < r.x + r.w; x++) for (let y = haut(x); y < r.y + r.h; y++) {
    if (!dans(x, y)) continue; const prof = clamp01((y - haut(x)) / 190), v = nuit.at(x, y), dir = (x - f.x) / (y - f.y), u = x - dir * (y - haut(x)), meche = fbm(u * .09, y * .022, graine, 3) - .5, large = fbm(x * .016, y * .03, graine + 7, 3) - .5, c = chemin(x, y);
    if (!v && c > 0) pix(x, y, TERRE, (c > 1 ? .34 : .62) + meche * .3 + large * .2 + (noise(x * .5, y * .5, graine) > .82 ? .12 : 0) + (1 - prof) * .1, .7); else pix(x, y, v ? VERTE : MORTE, (v ? .40 : .56) + meche * .62 + large * .5 + (1 - prof) * (v ? .02 : .2), .6);
  }
  const n = r.w * r.h / 9;
  for (let i = 0; i < n; i++) {
    const x = r.x + R() * r.w, y = r.y + R() * r.h, h0 = haut(x | 0); if (y < h0 || !dans(x, y)) continue; const prof = clamp01((y - h0) / 190), v = nuit.at(x, y), c = chemin(x, y); if (!v && c > R() * 1.1) continue;
    const l = 1 + Math.round((1.5 + 3.5 * prof) * (.5 + R())), dir = (x - f.x) / (y - f.y) + (R() - .5) * .5, t = (v ? .36 : .46) + R() * .42 + (1 - prof) * .1, m = v ? VERTE : MORTE;
    pix(Math.round(x), Math.round(y) - 1, m, t - .26, 0); for (let k = 0; k <= l; k++) pix(Math.round(x + dir * k), Math.round(y) + k, m, t + .28 * k / l, .2);
  }
  // les fleurs n'ont tenu qu'à l'ombre, par petites familles
  for (let i = 0; i < r.w * r.h / 420; i++) { const x = r.x + R() * r.w, y = r.y + R() * r.h; if (y < haut(x | 0) + 6 || noise(x * .05, y * .06, graine + 3) < .52) continue; const c = R.pick([hex('b8d0f0'), hex('e8e4f4'), hex('90a8e0'), hex('e0a8c0')]); for (let k = 0; k < R.int(1, 4); k++) { const X = Math.round(x + R.range(-5, 5)), Y = Math.round(y + R.range(-3, 3)); if (nuit.at(X, Y) && nuit.at(X + 1, Y + 1) && nuit.at(X - 1, Y) && dans(X, Y) && Y > haut(X) + 3 && chemin(X, Y) <= 0) { p.put(X, Y, { ramp: [c], emit: .05 }, 0, 0, 1, 0); if (Y < p.h - 1) p.shade(X, Y + 1, .6); } } }
}
/** Le bord de la crête : quelques brins contre le ciel, allumés. */
export function brins(p: Painter, x0: number, x1: number, haut: (x: number) => number, R: Rng) { for (let x = x0; x < x1; x++) { const y = haut(x); if (R.chance(.42)) { const h = R.int(1, 3); for (let k = 1; k <= h; k++) p.put(x, y - k, { ramp: [k === h ? hex('ffd890') : hex('b87848')], emit: k === h ? .5 : .2 }, 0, 0, .9, 0); } p.put(x, y, { ramp: [hex('ffe0a0')], emit: .35 }, 0, 0, 1, 0); } }
export type { Pixels, Surface };
