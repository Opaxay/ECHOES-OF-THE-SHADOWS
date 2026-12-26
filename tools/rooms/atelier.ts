/**
 * L'ATELIER : peint public/art/rooms/atelier.{albedo,geo,mat}.png. Cotes : src/levels/atelier.room.ts. `npx tsx tools/rooms/atelier.ts`
 * Un homme soigneux vit ici sans y dormir. Chaque chose est à sa place ; une seule manque, à trois endroits.
 */
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PLAN as P } from '../../src/levels/atelier.room';
import { hex, ramp, saveSurface } from '../paint/kit';
import type { Col, Mat } from '../paint/kit';
import { SALLES } from './frise.pinceaux';
import { Deco, R2, blob, fbm, grain, noise, rng, smooth } from './seuil.brushes';
import type { Tone } from './seuil.brushes';

const Y = P.mur;
const M = {
  // des planches chaulées, il y a longtemps : le bois revient aux joints
  chaux: { ramp: ramp('2c2036 4e3644 785a5c a07e74 c6a690 e4c8a8 f4e0bc'), dither: .35, screen: 1 } as Mat, bois: { ramp: R2.chene, dither: .4 } as Mat, plancher: { ramp: R2.plancher, dither: .35 } as Mat,
  poutre: { ramp: R2.poutre, dither: .45, screen: 1 } as Mat, porte: { ramp: ramp('1a0f1c 34202c 56343a 7a4e44 a07052 c89868'), dither: .4, screen: 1 } as Mat, toit: { ramp: ramp('0c0814 181020 261830 382438 4c3440'), dither: .4 } as Mat,
  fer: { ramp: R2.fer, dither: .3, wet: .25 } as Mat, cuivre: { ramp: R2.cuivre, dither: .3, wet: .45 } as Mat, lin: { ramp: R2.lin, dither: .35 } as Mat, indigo: { ramp: R2.indigo, dither: .35 } as Mat,
  papier: { ramp: R2.papier, dither: .3 } as Mat, paille: { ramp: R2.paille, dither: .35 } as Mat, suie: { ramp: R2.suie, dither: .4 } as Mat, grenat: { ramp: R2.grenat, dither: .35 } as Mat, jour: { ramp: R2.ciel, dither: .35, emit: .9 } as Mat,
};
/** Une laine d'un gris de cendre : elle prend la lampe sans blanchir, et l'oreiller reste ce qu'il y a de plus clair. */
const LAINE: Mat = { ramp: ramp('1c1830 322c48 504864 746a80 9a8e9a bcb0b0'), dither: .35 };
const FUSAIN: Col = hex('2a1e30'), FIL: Col = hex('c83038');
type Pt = readonly [number, number];

// ───────────────────────── MUR ET TOIT ─────────────────────────
function mur(d: Deco) {
  d.face(Y, P.x0, P.x1, 0, 112, M.chaux, (x, z): Tone | null => {
    if (z > P.toit(x)) return null; const w = 14, n = Math.floor((x + 5) / w), u = (x + 5) % w, s = noise(n, 3, 5);
    if (u === 0) return { t: .1 + noise(x, z * .1, 6) * .1 };
    // la chaux tient au milieu du mur, à hauteur de regard ; elle s'en va en bas, où l'on se cogne, et sous les joints
    const use = fbm(x * .07, z * .035, 12 + n) + smooth(26, 4, z) * .3 + (u < 2 || u > w - 2 ? .1 : 0) - (x > 176 && x < 292 && z > 16 ? .22 : 0);
    const nu = use > .72, t = (nu ? .3 : .62) + (s - .5) * .12 + grain(z, x, 30 + n) * (nu ? .8 : .34) + (u === 1 ? .1 : u === w - 1 ? -.1 : 0) - smooth(78, 112, z) * .16 - smooth(10, 0, z) * .16;
    return { t, nx: u === 1 ? -.4 : u === w - 1 ? .4 : (s - .5) * .3, nz: 0 };
  });
  // clous des planches
  for (let n = 2; n < 33; n++) for (const z of [16, 88]) { const x = n * 14 + 2; if (z < P.toit(x)) { d.shade(x, Y - z, .35); d.shade(x, Y - z - 1, 1.2); } }
  d.face(Y + 2, P.x0, P.x1, 0, 7, M.poutre, (x, z) => Math.abs(x - P.porte.x) < P.porte.demi + 5 ? null : { t: .4 + grain(x, z, 66) + (z === 7 ? .24 : 0) - (z === 1 ? .2 : 0) - (x % 113 === 0 ? .3 : 0), nz: z === 7 ? .7 : 0 });
}

function charpente(d: Deco) {
  // le toit descend des deux côtés : voliges sombres, et le jour par trois tuiles déplacées
  for (let y = 0; y < Y + 40; y++) for (let x = 0; x < P.w; x++) {
    const z = Y - y, h = x < P.x0 || x >= P.x1 ? 72 : P.toit(x); if (z <= h || (z < 72 && (x < P.x0 || x >= P.x1))) continue;
    const k = z - h, q = Math.floor(k / 9), f = k % 9; d.put(x, y, M.toit, .46 - k * .012 + (fbm(x * .05, y * .2, 8 + q) - .5) * .3 + (f < 1 ? -.28 : f < 2 ? .14 : 0), 0, -.3, Math.min(250, z));
  }
  for (const [x, y, l] of [[60, 34, 7], [71, 27, 4], [212, 8, 9], [350, 13, 6], [392, 30, 5]] as const) for (let i = 0; i < l; i++) d.put(x + i, y - Math.round(i * (x < 100 ? .65 : x > 340 ? -.65 : 0)), M.jour, .5 + (i % 3) * .08, 0, 0, 120);
  // arbalétriers : ils suivent la pente
  const bord = (x: number, z: number) => { const v = z - P.toit(x); return v < -1 || v > 8 ? null : { t: .5 + grain(x, z * 3, 21) * .7 + (v < 1 ? -.24 : v > 7 ? .2 : 0), nz: v > 6 ? .6 : 0 }; };
  d.face(Y + 3, P.x0, 92, 60, 124, M.poutre, bord); d.face(Y + 3, P.x1 - 70, P.x1, 60, 124, M.poutre, bord);
  for (const x of P.poteaux) {
    d.face(Y + 4, x, x + 9, 0, 112, M.poutre, (X, z) => { const e = Math.min(X - x, x + 8 - X); return { t: .5 + grain(z, X, x) + (X === x + 1 ? .18 : 0) - (e === 0 ? .22 : 0), nx: X === x ? -.7 : X === x + 8 ? .7 : 0 }; });
    d.box(x - 2, x + 11, Y, Y + 6, 0, 5, M.poutre, { t: .36 });
    for (const s of [-1, 1]) d.face(Y + 4, x - 26, x + 36, 72, 102, M.poutre, (X, z) => { const u = s < 0 ? x - X : X - x - 8, v = z - 74 - u; return u < 0 || u > 26 || Math.abs(v) > 3.2 ? null : { t: .46 + grain(u, v, x + s) * .6 + (v > 2.4 ? .2 : v < -2.4 ? -.2 : 0), nz: v > 2 ? .5 : 0 }; });
  }
  // l'entrait, et ses crochets
  const E = P.entrait; d.box(P.x0 + 32, P.x1 - 30, Y, Y + 7, E.z0, E.z1, M.poutre, { t: .46, seed: 5, topT: .6 });
  for (const c of [...P.crochets, { x: 196, z: 97 }, { x: 330, z: 97 }]) for (const [i, j] of [[0, 2], [0, 1], [0, 0], [1, -1], [2, 0]] as const) d.put(c.x + i, Y + 7 - c.z - j, M.fer, j === 2 ? .3 : .7, 0, 0, c.z + j);
}

// ───────────────────────── LE SOL ─────────────────────────
function sol(d: Deco) {
  const R = rng(515), path = [[52, 262], [60, 216], [120, 202], [212, 199], [240, 192]] as const;
  const usure = (x: number, y: number) => { // aller, revenir : le bois en a gardé la couleur
    let m = 1e9; for (let i = 1; i < path.length; i++) { const [ax, ay] = path[i - 1]!, [bx, by] = path[i]!, k = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2))); m = Math.min(m, Math.hypot(x - ax - (bx - ax) * k, (y - ay - (by - ay) * k) * 1.5)); }
    return smooth(20, 0, m) * .13 * (.6 + noise(x * .05, y * .1, 7)) - smooth(9, 0, y - Y) * .14 - smooth(40, 0, Math.min(x - P.x0, P.x1 - x)) * .08;
  };
  d.planks(P.x0, P.x1, Y, P.bas, M.plancher, R, usure); d.planks(P.entree.x0, P.entree.x1, P.bas, P.h, M.plancher, R, () => -.02);
  d.stain(214, 236, 30, 9, hex('1c1020'), .22, 4); d.stain(404, 214, 34, 12, hex('1c1020'), .22, 9);
  // à droite il a taillé à même le plancher : la colle a gardé la place d'un grand losange, le couteau ses quatre bords
  const c = { x: 352, y: 212 }, pts: Pt[] = [[c.x, c.y - 26], [c.x + 27, c.y - 7], [c.x, c.y + 24], [c.x - 27, c.y - 7], [c.x, c.y - 26]];
  for (let y = c.y - 26; y < c.y + 24; y++) for (let x = c.x - 27; x < c.x + 27; x++) { const v = y - c.y + 7, demi = 27 * (1 - (v < 0 ? -v / 19 : v / 31)); if (Math.abs(x - c.x) < demi - 1 && noise(x * .16, y * .2, 17) > .3) d.tint(x, y, hex('b39a86'), .1 + noise(x * .1, y * .14, 18) * .12); }
  d.stroke(pts, hex('140a18'), .55, { gap: .16, seed: 5 }); d.stroke(pts.map(([x, y]) => [x + 1, y + 1] as const), hex('c8a07c'), .3, { gap: .3, seed: 8 });
  // chutes : papier de registre, éclats de baguette, bouts de fil
  for (const [x, y, w, s] of [[318, 197, 9, .3], [331, 236, 7, -.4], [384, 233, 11, .2], [396, 196, 6, -.2], [372, 183, 8, .1]] as const) d.flat(1, x, x + w, y - 3, y + 4, M.papier, (X, yy) => Math.abs(yy - y - (X - x - w / 2) * s) < 1.7 - (X - x) / w ? { t: .5 + ((X + yy) % 3 ? .12 : -.16), nz: .9 } : null);
  for (const [x, y, w] of [[338, 243, 13], [408, 226, 10], [326, 186, 8]] as const) for (let i = 0; i < w; i++) { d.put(x + i, y - Math.round(i * .2), M.bois, .72, 0, .8, 1); d.shade(x + i, y + 1 - Math.round(i * .2), .6); }
}

function tapis(d: Deco) {
  const { x: cx, y: cy, rx, ry } = P.tapis, trous = [blob(P.genoux.x - 5, P.genoux.y + 1, 3.6, 2.6, 12, .5), blob(P.genoux.x + 4, P.genoux.y + 2, 3.8, 2.6, 13, .5)];
  d.flat(0, cx - rx - 1, cx + rx + 2, cy - ry - 1, cy + ry + 2, M.lin, (x, y) => {
    const dx = (x - cx) / rx, dy = (y - cy) / ry, r = Math.hypot(dx, dy) + (noise(x * .15, y * .15, 4) - .5) * .04; if (r > 1) return null;
    if (trous.some(t => t(x, y))) return { m: M.plancher, t: .62 + grain(x, y, 9) * .5 - (trous.some(t => t(x, y - 1)) ? 0 : .3) }; // deux genoux, un grand nombre de nuits
    const q = [0, .2, .36, .56, .7, .88, 1.01], n = q.findIndex((_, i) => r < q[i + 1]!), f = (r - q[n]!) / (q[n + 1]! - q[n]!), m = [M.paille, M.indigo, M.lin, M.indigo, M.paille, M.indigo][n]!, tresse = ((Math.atan2(dy, dx) * r * 16 | 0) & 1) * .1;
    return { m, t: (m === M.lin ? .3 : m === M.paille ? .3 : .34) + tresse - (f < .16 ? .18 : 0) + (fbm(x * .1, y * .12, 6) - .5) * .3, nz: f < .3 ? .8 : .97 };
  });
  // le rond de la lampe : toujours posée au même endroit
  const o = P.rond; for (let y = -4; y <= 4; y++) for (let x = -6; x <= 6; x++) { const r = Math.hypot(x / 5.4, y / 3.2); if (Math.abs(r - 1) < .24) d.shade(o.x + x, o.y + y, .5); else if (r < .8) d.shade(o.x + x, o.y + y, .86); }
}

// ───────────────────────── LE LIT ─────────────────────────
/** Un lit de camp tiré au carré. Personne ne l'a jamais défait ; l'oreiller, pourtant, garde un creux trop petit pour lui. */
function lit(d: Deco) {
  const l = P.lit, xo = l.x1 - 17; d.under(l.x0, l.x1, l.y0 + 2, l.y1, .3, 5);
  for (const x of [l.x0 + 9, l.x1 - 10]) for (const [y, k] of [[l.y0 + 2, .5], [l.y1 - 1, 1]] as const) for (let q = 0; q < l.z; q++) for (const s of [-1, 1]) for (let e = 0; e < 2; e++) d.put(x + s * Math.round((q - 5.5) * .8) + e, y - q, M.bois, (s > 0 ? .7 : .46) * k - e * .16, s * .5, .1, q + 1);
  const raie = (u: number) => { const q = ((u % 11) + 11) % 11; return q === 2 || q === 3 || q === 6; };
  d.flat(l.z + 1, l.x0, l.x1, l.y0, l.y1, M.lin, (x, y) => {
    const v = (y - l.y0) / (l.y1 - l.y0), oreiller = x >= xo, creux = smooth(1, .1, Math.hypot((x - l.x1 + 9) / 6, (y - l.y0 - 8) / 5)), forme = smooth(1, .2, Math.hypot((x - 244) / 20, (y - l.y0 - 8) / 6));
    if (oreiller) return { t: .56 - creux * .34 + (y > l.y0 + 8 && creux > .1 ? creux * .24 : 0) - (x === xo ? .5 : x === xo + 1 ? .2 : 0) - (y === l.y0 || x === l.x1 - 1 ? .2 : 0), nx: (x - l.x1 + 9) / 9 * creux * .9, nz: .85 };
    if (x > xo - 6) return { t: .4 - (x === xo - 6 ? .3 : 0) + (fbm(x * .3, y * .2, 3) - .5) * .2, nz: .9 }; // le drap rabattu
    return { m: raie(x + Math.round(v * 2)) ? M.indigo : LAINE, t: (raie(x + Math.round(v * 2)) ? .24 : .46) - forme * .1 + (fbm(x * .12, y * .2, 61) - .5) * .24 + (y === l.y1 - 1 ? .12 : 0) - (y === l.y0 ? .2 : 0), nz: .92, nx: (x - 244) / 40 * forme };
  });
  // la couverture est bordée ; dessous on voit le longeron, et la toile qui creuse sous personne
  d.face(l.y1, l.x0, l.x1, l.z - 6, l.z + 1, M.lin, (x, z) => {
    const u = (x - l.x0) / (l.x1 - l.x0), bas = l.z - 2 - Math.round(Math.sin(u * Math.PI) * 1.4); if (z > l.z - 1 && z < l.z + 1 && x < xo) return { m: raie(x + 2) ? M.indigo : LAINE, t: raie(x + 2) ? .24 : .44 };
    if (z === l.z + 1) return x >= xo ? { t: .78 } : { m: raie(x + 2) ? M.indigo : LAINE, t: raie(x + 2) ? .36 : .66, nz: .6 }; if (z >= l.z - 2) return { m: M.bois, t: z === l.z - 1 ? .74 : .5, nz: z === l.z - 1 ? .5 : 0 }; return z >= bas - 1 && u > .06 && u < .94 ? { m: M.lin, t: .34 } : null;
  });
  // l'oreiller fait une bosse au-dessus de la toile
  d.face(l.y1 - 3, xo + 1, l.x1 - 1, l.z + 1, l.z + 5, M.lin, (x, z) => { const u = (x - xo - 8.5) / 8; return z - l.z - 1 > 4.4 * Math.sqrt(Math.max(0, 1 - u * u)) - Math.max(0, 1 - Math.abs(u + .1) * 3) * 1.6 ? null : { t: .58 - (z === l.z + 2 ? .16 : 0) - Math.abs(u) * .16, nx: u * .6, nz: .5 }; });
}

function chevet(d: Deco) {
  const c = P.caisse; d.under(c.x0, c.x1, c.y0, c.y1, .35, 3); d.box(c.x0, c.x1, c.y0, c.y1, 0, c.z, M.bois, { t: .42, topT: .62 });
  for (const z of [4, 8]) for (let x = c.x0 + 1; x < c.x1 - 1; x++) d.shade(x, c.y1 - z, .55);
  // le bol, et la cuillère debout dedans
  d.lathe(c.x0 + 6, c.y0 + 6, c.z, [2, 3, 4], M.lin, { t: .62, k: .5, open: M.suie }); for (let k = 0; k < 7; k++) d.put(c.x0 + 8 + (k >> 1), c.y0 + 5 - c.z - 3 - k, M.cuivre, k > 5 ? .8 : .56, .3, 0, c.z + 3 + k);
  d.flat(c.z + 1, c.x0 + 10, c.x1 - 1, c.y0 + 5, c.y1 - 1, M.lin, (x, y) => ({ t: .7 - (y === c.y1 - 2 ? .2 : 0) - (x === c.x0 + 10 ? .15 : 0) })); // un linge plié
}

// ───────────────────────── LA PORTE DU FOND ─────────────────────────
function porte(d: Deco) {
  const p = P.porte, x0 = p.x - p.demi, x1 = p.x + p.demi;
  d.face(Y + 1, x0, x1, 0, p.z, M.porte, (x, z) => {
    const u = (x - x0) % 8, barre = Math.abs(z - 12) < 3 || Math.abs(z - 48) < 3, diag = !barre && z > 14 && z < 46 && Math.abs((z - 14) / 32 * (p.demi * 2 - 6) - (x - x0 - 3)) < 2.6;
    if (barre || diag) return { t: .62 + grain(x, z, 45) * .5 + (z === 14 || z === 50 ? .16 : z === 10 || z === 46 ? -.24 : 0) - (barre && (x - x0) % 8 === 4 && (z === 12 || z === 48) ? .4 : 0), nz: z === 14 || z === 50 ? .5 : 0 };
    return { t: .44 + (noise((x - x0) >> 3, 2, 9) - .5) * .16 + grain(z, x, 46) - (u === 0 ? .26 : 0) + (u === 1 ? .12 : 0) - (z < 4 ? .16 : 0) };
  });
  d.sprite(x0 + 3, Y + 1, 28, ['ff.', 'f.f', 'f.f', 'fff'], { f: [M.fer, .7] });
  for (const x of [x0 - 5, x1]) d.box(x, x + 5, Y, Y + 3, 0, p.z + 5, M.poutre, { t: .5, vert: true });
  d.box(x0 - 7, x1 + 7, Y, Y + 4, p.z, p.z + 7, M.poutre, { t: .54 }); d.box(x0 - 3, x1 + 3, Y, Y + 5, 0, 2, M.poutre, { t: .4, topT: .56 });
}

// ───────────────────────── À GAUCHE : CE QUI ATTEND ─────────────────────────
/** Neuf petites lampes éteintes, chacune son étiquette. Et la patère où pend, plus clair que le mur, le contour d'un manteau. */
function gauche(d: Deco) {
  const lampe = ['..c..', '.c.c.', '.c.c.', 'ccccc', 'cvwvc', 'cvwvc', 'cvwvc', 'ccccc'], L = { c: [M.cuivre, .3], v: [M.suie, .75], w: [M.indigo, .55] } as const;
  for (const [z, xs] of [[36, [31, 41, 51, 61, 71, 81, 91]], [58, [53, 63, 83, 93]]] as const) {
    d.box(xs[0]! - 4, 102, Y, Y + 4, z - 3, z, M.bois, { t: .46, topT: .6 }); for (const x of [xs[0]! + 3, 94]) d.face(Y + 3, x, x + 2, z - 8, z - 3, M.fer, () => .5);
    for (const x of xs) { d.sprite(x - 2, Y + 3, z, lampe, L); d.put(x + 1, Y + 4 - z + 1, M.fer, .3, 0, 0, z - 1); d.sprite(x, Y + 5, z - 6, ['pp', 'pp', '.p'], { p: [M.papier, .6] }); }
  }
  // sous la tablette : les registres d'avant, dos à dos, et la jarre d'huile
  d.under(28, 94, Y, Y + 12, .4, 4); let x = 60; [5, 4, 6, 4, 5, 6].forEach((w, i) => { const h = 14 + (i * 5) % 6; d.box(x, x + w, Y + 1, Y + 10, 0, h, i % 2 ? M.indigo : M.grenat, { t: .34 + (i % 3) * .05, topT: .5 }); d.face(Y + 10, x, x + w, h - 5, h - 3, M.papier, () => .4); x += w; });
  d.lathe(40, Y + 8, 0, [6, 7, 8, 9, 9, 9, 8, 7, 5, 4, 4, 5], M.cuivre, { t: .34, k: .42, open: M.suie, seed: 4 });
}

// ───────────────────────── À DROITE : L'ÉTABLI ─────────────────────────
/** Le patron : le petit, dont il a fait le tour au fusain avant de le rendre ; et le même, deux fois plus grand. */
function patron(d: Deco) {
  const c = P.patron, W = 27, H = 28; d.face(Y + 1, c.x - W, c.x + W, c.z - H, c.z + H, { ...M.papier, screen: 1 }, (x, z) => {
    const e = Math.min(x - c.x + W, c.x + W - 1 - x, z - c.z + H - 1, c.z + H - z), coin = (x - c.x + W) + (c.z + H - z) < 7; if (coin) return null;
    return { t: .5 + (fbm(x * .09, z * .09, 31) - .5) * .3 + ((x - c.x + W) % 18 === 0 || (z - c.z + H) % 18 === 0 ? -.14 : 0) - (e === 0 ? .14 : 0) + ((x - c.x + W) + (c.z + H - z) < 9 ? .24 : 0) };
  });
  const los = (l: number, haut: number, bas: number, k: number, o: { gap?: number; wide?: boolean }) => { const q: Pt[] = [[c.x, Y + 1 - c.z - haut - 3], [c.x + l, Y - 2 - c.z], [c.x, Y - 2 - c.z + bas], [c.x - l, Y - 2 - c.z], [c.x, Y + 1 - c.z - haut - 3]]; d.stroke(q, FUSAIN, k, { ...o, seed: l }); return q; };
  los(20, 20, 20, .8, { gap: .1, wide: true }); d.stroke([[c.x, Y - 2 - c.z - 20], [c.x, Y - 2 - c.z + 20]], FUSAIN, .5, { gap: .2 }); d.stroke([[c.x - 20, Y - 2 - c.z], [c.x + 20, Y - 2 - c.z]], FUSAIN, .5, { gap: .2 });
  // la place du petit : le papier n'a pas jauni dessous
  for (let z = -10; z <= 10; z++) for (let x = -10; x <= 10; x++) if (Math.abs(x) / 9.5 + Math.abs(z) / 10 < 1) d.tint(c.x + x, Y - 2 - c.z + z, hex('fff6dc'), .55); los(10, 10, 10, .9, {});
  for (const [a, b] of [[5, 5], [-5, 5]] as const) d.stroke([[c.x + a, Y - 2 - c.z - b], [c.x + a * 2, Y - 2 - c.z - b * 2]], FUSAIN, .34, { gap: .3 }); // les rayons du report
  for (const [x, z] of [[-W + 7, H - 2], [W - 2, H - 2], [-W + 1, -H + 2], [W - 2, -H + 2]] as const) d.put(c.x + x, Y - c.z - z, M.fer, .8, 0, 0, c.z + z);
}
/** La patère vide : le mur est resté clair là où pendait un manteau. */
function patere(d: Deco) {
  const x0 = 321, z1 = 76; d.put(x0, Y - z1 - 2, M.fer, .8, 0, .4, z1 + 2); d.put(x0, Y - z1 - 1, M.fer, .5, 0, 0, z1 + 1); d.put(x0 + 1, Y - z1 - 1, M.fer, .3, 0, 0, z1 + 1);
  for (let z = 28; z <= z1; z++) { const h = z1 - z, w = h < 3 ? 1.5 + h : h < 9 ? 4.5 + (h - 3) * .7 : 8.6 + Math.min(1.6, (h - 9) * .05) + (noise(0, z * .3, 6) - .5); for (let x = -12; x <= 12; x++) if (Math.abs(x + .5) < w && (Math.abs(x + .5) < w - 1.2 || (x + z) & 1)) d.tint(x0 + x, Y - z, hex('f0d8b4'), .34); }
}
function etabli(d: Deco) {
  const e = P.etabli, z = e.z; d.under(e.x0, e.x1, e.y0, e.y1, .4, 5);
  for (const x of [e.x0 + 4, e.x1 - 10]) d.box(x, x + 6, e.y1 - 6, e.y1 - 1, 0, z - 4, M.bois, { t: .42, vert: true }); d.box(e.x0 + 6, e.x1 - 6, e.y0, e.y1 - 5, 0, z - 4, M.suie, { t: .3 });
  d.box(e.x0 + 14, e.x1 - 14, e.y1 - 8, e.y1 - 5, 5, 8, M.bois, { t: .36 });
  // dessous : des baguettes en fagot, une caisse de registres dont les pages ont servi
  for (let i = 0; i < 6; i++) d.face(e.y1 - 7, 334, 384, 9 + i, 10 + i, M.bois, (x, q) => (x + i * 5) % 50 < 3 ? null : { t: .5 + (i % 3) * .12 + grain(x, q, i) * .4 });
  d.box(394, 424, e.y1 - 12, e.y1 - 4, 0, 13, M.bois, { t: .36 }); for (let i = 0; i < 5; i++) d.box(396 + i * 5, 400 + i * 5, e.y1 - 11, e.y1 - 5, 11, 16 + (i * 3) % 4, i % 2 ? M.grenat : M.papier, { t: .4 });
  d.box(e.x0, e.x1, e.y0, e.y1, z - 4, z, M.bois, { t: .5, topT: .62, seed: 77 });
  const T = e.y1 - 6; // sur le plateau, rangé du plus grand au plus petit
  d.flat(z + 1, 322, 342, e.y0 + 5, e.y1 - 3, M.papier, (x, y) => ({ t: .56 + ((y - e.y0) % 3 === 0 && x > 324 && x < 339 && noise(x * .5, y, 2) > .3 ? -.24 : 0) + (x === 322 || y === e.y1 - 4 ? -.12 : 0) })); // un registre, une page découpée
  d.flat(z + 1, 332, 342, e.y0 + 5, e.y0 + 12, M.bois, (x, y) => .56 + grain(x, y, 78));
  d.sprite(347, T + 2, z, ['s...s', 's...s', '.s.s.', '..s..', '.f.f.', 'f.f.f', '.f.f.'], { s: [M.fer, .8], f: [M.suie, .8] });
  d.lathe(362, T, z, [4, 5, 5, 5, 4, 4, 5], M.lin, { t: .5, k: .5, open: M.paille }); for (let k = 0; k < 8; k++) d.put(363 + (k >> 1), T - z - 6 - k, M.bois, k < 2 ? .3 : .66, .3, 0, z + 6 + k); // la colle, son pinceau
  d.sprite(373, T + 3, z, ['.kk.', 'kkkk', 'kkkk'], { k: [M.suie, .5] }); for (const x of [381, 384, 386]) d.put(x, T + 3 - z, M.suie, .3, 0, .4, z + 1); // fusains
  // le râtelier : quatre chevilles, trois bobines ; à la quatrième, un bout de fil rouge
  d.box(392, 432, e.y0 + 1, e.y0 + 5, z, z + 3, M.bois, { t: .54, topT: .7 });
  [M.indigo, M.lin, null, M.paille].forEach((m, i) => { const x = 398 + i * 9, y = e.y0 + 3; for (let q = 3; q < 13; q++) d.put(x, y - z - q, M.bois, .66, 0, 0, z + q); if (m) d.lathe(x, y, z + 3, [3, 2, 3, 3, 3, 2, 3], m, { t: .5, k: .4, bands: [0, 6] }); });
  d.stroke([[416, e.y0 + 3 - z - 8], [418, e.y0 + 3 - z - 6], [417, e.y0 + 3 - z - 3], [419, e.y0 + 6 - z]], FIL, .85);
  // un tabouret, poussé dessous : il n'a pas servi beaucoup non plus
  d.under(420, 436, 172, 180, .4, 3); for (const x of [421, 432]) d.box(x, x + 3, 176, 179, 0, 11, M.bois, { t: .4, vert: true }); d.lathe(428, 175, 11, [9, 9], M.bois, { t: .56, k: .42 });
}
function lucarne(d: Deco) {
  const j = P.jour; d.box(j.x0 - 3, j.x1 + 3, Y, Y + 3, j.z0 - 3, j.z1 + 3, M.poutre, { t: .5 }); d.carve(j.x0, Y - j.z1, j.x1, Y - j.z0);
  d.face(Y, j.x0, j.x1, j.z0, j.z1, M.jour, (x, z) => x - j.x0 === 9 || z - j.z0 === 12 ? { m: M.poutre, t: .16 } : { t: .42 + (z - j.z0) * .012 + (fbm(x * .2, z * .1, 4) - .5) * .26 });
}

/** Le devant de la scène : la coupe du plancher, et l'ouverture par où l'on entre. */
function coupe(d: Deco) {
  for (let y = P.bas; y < P.h; y++) for (let x = 0; x < P.w; x++) { if (x >= P.entree.x0 && x < P.entree.x1) continue; const k = y - P.bas; d.put(x, y, k < 4 ? M.bois : M.suie, k < 4 ? .5 + grain(x, k, 72) + (k === 0 ? .2 : k === 3 ? -.3 : 0) : .1 + (fbm(x * .1, y * .1, 90) - .5) * .16, 0, k === 0 ? .7 : .1, 1); }
  for (let y = 40; y < P.h; y++) for (const [x0, x1, lip] of [[0, P.x0, P.x0 - 1], [P.x1, P.w, P.x1]] as const) for (let x = x0; x < x1; x++) if (Y - y < 72) d.put(x, y, M.suie, x === lip ? .7 : .2 + (fbm(x * .2, y * .12, 91) - .5) * .3 - ((x + 3) % 9 === 0 ? .12 : 0), 0, .2, 1);
  for (const [x0, x1] of [[P.entree.x0 - 6, P.entree.x0], [P.entree.x1, P.entree.x1 + 6]] as const) d.box(x0, x1, P.bas - 3, P.h, 0, 6, M.poutre, { t: .42, topT: .5, vert: true });
}

export function peindre(): Deco {
  const d = new Deco(P.w, P.h); sol(d); tapis(d); mur(d); charpente(d); porte(d); lucarne(d); patron(d); patere(d); gauche(d); etabli(d); lit(d); chevet(d); d.contact(P.x0, P.x1, Y + 3, 7, .6); coupe(d); return d;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) saveSurface(peindre().s, join(SALLES, 'atelier'));
