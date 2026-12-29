/**
 * LA LOGE : un mur clair et vide, parce que tout s'y joue ; ce qui raconte est rangé sur les côtés.
 * Le sol dit la règle avant tout le reste : la poussière est intacte au fond, et raclée en éventails devant la grille, un par intervalle. Les éventails s'arrêtent net, tous à la même distance.
 */
import { LAMPES_GEO as G } from '../../src/levels/lampes.room';
import { CHAPEAUX, poser } from './dortoir.objets';
import { ramp } from '../paint/kit';
import { M, type Pinceau, clamp01, fbm, fumée, lampe, noise, rng, smooth } from './lampes.pinceaux';

/** le ciel au bout du conduit : on n'en voit que la lueur, en bas */
const NUIT = ramp('05051a 090c2a 10183e 1c2c5a 304a7c 5478a4');
const L = G.loge, W = L.n, N = G.nord, T = G.trappe, X = G.couche.x;
export function loge(d: Pinceau) { mur(d); sol(d); trappe(d); paillasse(d); etabli(d); jarres(d); }

function mur(d: Pinceau) {
  const R = rng(300);
  for (let z = 0; z <= L.h; z++) for (let x = L.x0; x < L.x1; x++) {
    const bord = Math.min(x - L.x0, L.x1 - 1 - x), haut = smooth(104, 172, z + (fbm(x * .03, z * .03, 7) - .5) * 40), taloche = fbm(x * .035 + z * .012, z * .05, 21, 3) - .5;
    const t = .62 + taloche * .26 - haut * .5 - (1 - smooth(0, 60, bord)) * .22 - (z < 3 ? .2 : 0) + (noise(x * .5, z * .5, 6) > .9 ? .05 : 0);
    d.put(x, W - z, M.enduit, t, 0, (noise(x * .1, z * .1, 3) - .5) * .1, z);
  }
  // les bords ont lâché leur enduit : la même pierre que dehors
  for (const [cx, cz, rx, rz] of [[L.x0 + 6, 132, 34, 40], [L.x1 - 4, 120, 40, 52], [L.x0 + 4, 8, 14, 12], [L.x1 - 8, 60, 18, 16]] as const) { const q = (x: number, z: number) => Math.hypot((x - cx) / rx, (z - cz) / rz) + (fbm(x * .1, z * .1, cx) - .5) * .9; d.carve(Math.max(L.x0, cx - rx * 2), W - cz - rz * 2, Math.min(L.x1, cx + rx * 2), W - cz + rz * 2, (x, y) => q(x, W - y) < 1 && W - y >= 0); d.appareil(Math.max(L.x0, cx - rx * 2), Math.min(L.x1, cx + rx * 2), W, 0, L.h, M.mur, rng(cx), { bw: 30, bh: 14, base: .38, inside: (x, z) => q(x, z) < 1 }); }
  d.crack(724, W - 118, 30, .4, R); d.crack(1012, W - 100, 26, -.5, R);
  // une flamme a brûlé là, bas, sans jamais bouger : la suie a monté droit
  fumée(d, G.lampe.x + 2, W, 96, 74, 13, .5, 12);
  for (const x of [L.x0, L.x1 - 1]) for (let z = 0; z <= L.h; z++) d.shade(x, W - z, .4); // angles
}

/** Le sol raclé : autour de chaque homme du premier rang, un éventail. < 1 : une main passe là. */
const raclé = (x: number, y: number) => Math.min(...G.bras.map(b => Math.hypot(x - b, (y - N) * 1.02) / (G.portee + (noise(b * .37, 1, 5) - .5) * 5)));
function sol(d: Pinceau) {
  const R = rng(88);
  for (let y = W, row = 0; y < N - 5; row++) { const h = y + 24 > N - 5 ? N - 5 - y : R.int(15, 22); for (let x = L.x0 - R.int(0, 40); x < L.x1;) { const w = R.int(30, 58); d.pierre(x, y, w, h, M.sol, .42, R, (a) => a >= L.x0 && a < L.x1); x += w; } y += h; }
  for (let y = W; y < N - 5; y++) for (let x = L.x0; x < L.x1; x++) {
    const q = raclé(x, y);
    if (q > 1) { // poussière : épaisse, mate, elle mange les joints ; un bourrelet là où les doigts l'ont poussée
      const b = 1 - smooth(1, 1.07, q), e = .55 + .3 * fbm(x * .03, y * .06, 4) - .3 * (1 - smooth(0, 26, y - W)); d.tint(x, y, M.cendre.ramp[b > .3 ? 6 : 5]!, clamp01(e + b * .4)); const i = (y * d.w + x) * 4, g = d.s.geo.data; g[i] = 128 + (g[i]! - 128) * .15; g[i + 1] = b > .3 ? 218 : 254;  d.setMat(x, y, { wet: 0 });
    } else { d.shade(x, y, .7 + .1 * q); d.setMat(x, y, { wet: .34 }); if (q > .955) d.shade(x, y, .6); }
  }
  // les traces de doigts : quatre arcs à la fois, longs, toujours les mêmes ; plus près des barreaux tout est poli, on ne voit plus rien
  for (const b of G.bras) for (let n = 0; n < 4; n++) {
    const r0 = [38, 26, 32, 18][n]! + R.range(-2, 2), a0 = R.range(.45, 1.1), a1 = a0 + R.range(1, 1.5); for (let f = 0; f < 4; f++) for (let a = a0 + f * .05; a < a1 - f * .04; a += .8 / r0) {
      const r = r0 + f * 2.6, x = b + Math.cos(a) * r, y = N - Math.sin(a) * r, k = Math.sin(Math.min(1, (a - a0) / (a1 - a0)) * Math.PI); if (y > N - 7 || x < L.x0 + 2 || x > L.x1 - 3 || noise(a * 7, r, b) < .2) continue; d.tint(x, y, M.sol.ramp[6]!, .2 + k * .3); if (n < 2) d.shade(x, y + 1, .86);
    }
  }
  d.contact(L.x0, L.x1, W, 9, .42);
}

/** La trappe à huile : on hissait les jarres par là. Deux crochets au mur, deux longues marques d'usure sous eux : quelque chose de droit s'y appuyait. */
function trappe(d: Pinceau) {
  const c = G.crochets, x0 = T.x - T.half, x1 = T.x + T.half;
  for (const s of [-1, 1]) for (let z = 2; z < c.z; z++) for (let i = -2; i <= 2; i++) { const x = T.x + s * (c.half - 2) + i, k = noise(i * .6 + s, z * .16, 7); if (k > .3) d.tint(x, W - z, Math.abs(i) < 2 ? M.enduit.ramp[7]! : M.enduit.ramp[2]!, (Math.abs(i) < 2 ? .5 : .3) * k * (.5 + .5 * smooth(0, 40, z))); }
  for (let z = T.z0; z < T.z1; z++) for (let x = x0; x < x1; x++) { const u = (x - T.x) / T.half, v = (z - T.z0) / (T.z1 - T.z0); d.put(x, W - z, { ramp: NUIT, dither: .5, emit: .5 * (1 - v) }, .1 + (1 - v) ** 1.5 * .8 - u * u * .1, -u * .6, 0, z); if (z < T.z0 + 9) d.put(x, W - z, M.taille, .7 - (z - T.z0) * .05, 0, .48, z); }
  const b = (a0: number, a1: number, z0: number, z1: number, t: number, seed: number) => { for (let z = z0; z < z1; z++) for (let x = a0; x < a1; x++) d.put(x, W + 1 - z, M.bois, t + (noise(z1 - z0 > a1 - a0 ? x * .8 : x * .08, z1 - z0 > a1 - a0 ? z * .08 : z * .8, seed) - .5) * .3 + (z === z1 - 1 ? .2 : 0) - (z === z0 ? .22 : 0), x === a0 ? -.6 : x === a1 - 1 ? .6 : 0, z === z1 - 1 ? .48 : 0, z); };
  b(x0 - 5, x0, T.z0 - 2, T.z1, .56, 1); b(x1, x1 + 5, T.z0 - 2, T.z1, .46, 2); b(x0 - 8, x1 + 8, T.z1, T.z1 + 6, .6, 3); b(x0 - 7, x1 + 7, T.z0 - 6, T.z0 - 1, .62, 4);
  // la corde a cassé : elle est par terre, au pied du mur, et plus rien ne pend. Ce chemin-là est mort, on le voit d'un coup d'oeil
  const cy = W + 9, cx = T.x + 21; for (const [r, z, t] of [[8, 0, .56], [6.4, 1, .66], [4.6, 2, .74]] as const) d.fil(Array.from({ length: 15 }, (_, k) => { const a = k / 14 * Math.PI * 2; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r * .5, z] as [number, number, number]; }), M.lin, t);
  d.fil([[cx - 8, cy, 0], [cx - 14, cy + 2, 0], [cx - 18, cy - 1, 0], [cx - 23, cy + 1, 0]], M.lin, .62); d.fil([[cx - 23, cy + 1, 0], [cx - 26, cy - 1, 0]], M.lin, .8); d.fil([[cx - 23, cy + 1, 0], [cx - 25, cy + 3, 0]], M.lin, .74);
  for (const s of [-1, 1]) for (const [i, k, t] of [[0, 0, .6], [0, 1, .7], [0, 2, .7], [0, 3, .8], [s, 0, .5], [2 * s, 0, .5], [2 * s, 1, .6], [2 * s, 2, .8]] as const) for (let e = 0; e < 2; e++) d.put(T.x + s * c.half + i + e * s, W + 2 - (c.z + k), M.fer, t - e * .2, i * .2, .2, c.z + k);
}
/** Un matelas de paille à même le sol, le creux d'un corps, une couverture pliée au pied. L'ombre du mur y est couchée. */
function paillasse(d: Pinceau) {
  const x0 = X - 31, x1 = X + 31, y0 = W + 2, y1 = W + 20;
  d.under(x0, x1, y0, y1, .5, 5);
  d.bosse(x0, x1, y0, y1, (x, y) => { const u = Math.min(x - x0, x1 - 1 - x) / 4, v = Math.min(y - y0, y1 - 1 - y) / 4, e = Math.min(1, u, v); if (e < 0) return null; const creux = Math.exp(-(((x - X) / 21) ** 4) - (((y - (y0 + 8)) / 6) ** 2)); return 2 + 4 * Math.sqrt(Math.max(0, e)) - creux * 2.6 + (x > x1 - 15 ? 2.4 * Math.max(0, 1 - Math.abs(y - y0 - 8) / 8) : 0); },
    (x) => x > x1 - 15 ? M.lin : M.raie, (x, y, _z, face) => (face ? .34 : .52) + (x > x1 - 15 ? .08 : (Math.floor((x - x0) / 5) % 2 ? -.16 : .02)) + (fbm(x * .2, y * .3, 3) - .5) * .2);
  d.bosse(x0 + 1, x0 + 15, y0 + 1, y1 - 1, (x, y) => 9 - (x - x0 - 8) ** 2 * .04 - ((y - y0 - 8) ** 2) * .02, M.laineBleue, (x, y, z, face) => (face ? .36 + (z % 3 === 0 ? -.16 : .06) : .56) + (y % 7 === 0 ? .1 : 0) + (noise(x * .5, y * .5, 2) - .5) * .14);
}
/** L'établi : il a été interrompu. Des lampes ouvertes attendent leur mèche. */
function etabli(d: Pinceau) {
  const e = G.etabli, R = rng(5150), y = e.y1;
  d.under(e.x0, e.x1, e.y0 + 4, y + 1, .4, 7);
  for (const x of [e.x0 + 2, e.x1 - 9]) d.box(x, x + 7, e.y0, y - 1, 0, e.h - 4, M.bois, { t: .4, seed: x });
  d.box(e.x0 + 8, e.x1 - 8, e.y0 + 6, y - 4, 5, 7, M.boisGris, { t: .3, seed: 8 });
  d.box(e.x0, e.x1, e.y0, y, e.h - 4, e.h, M.bois, { t: .54, seed: 21 });
  for (const [x, r, nu] of [[686, 5, 1], [700, 5, 1], [713, 4, 1], [752, 5, 0]] as const) lampe(d, x, y - 6, e.h, r, R, { nu: !!nu, poli: 1 });
  // sous la table, deux corbeilles d'éteignoirs qui ne serviront pas
  for (const x of [692, 712, 731]) lampe(d, x, y - 8, 7, R.pick([4, 5]), R, { poli: .7 });
  // un écheveau de mèche, son bout encore pincé dans une petite mâchoire
  d.sprite(724, y - 5, e.h, ['..cdc..', '.cdedc.', '.dcdcd.', '.cdcdc.', '.dcdcd.', 'bbbbbbb'], { b: [M.bois, .4], c: [M.lin, .5, -.2, .2], d: [M.lin, .74, 0, .3], e: [M.lin, .9, 0, .48] });
  d.fil([[731, y - 5, e.h + 2], [736, y - 3, e.h + 1], [741, y - 5, e.h + 1], [745, y - 5, e.h + 4]], M.lin, .7);
  // au mur : une tringle, des mèches neuves par bottes de cinq ; la dernière botte n'est pas finie
  for (let x = 682; x < 742; x++) for (let k = 0; k < 2; k++) d.put(x, W + 2 - 66 - k, M.bois, .7 - (1 - k) * .3, 0, k ? .48 : -.2, 66 + k);
  for (let q = 0; q < 5; q++) for (let n = 0; n < (q === 4 ? 2 : 5); n++) { const x = 685 + q * 11 + n * 2 - (q === 4 ? 1 : 0), l = 17 + (noise(q, n, 3) * 4 | 0); for (let k = 0; k < l; k++) d.put(x + (k > l - 4 && n % 2 ? 1 : 0), W + 3 - 66 + k, M.lin, .78 - k * .012 - (n % 2) * .14 - (k === 1 ? .2 : 0), n % 2 ? .5 : -.4, 0, 66 - k); }
  // sa patère : un chapeau de ville, qu'il n'a pas repris
  d.put(753, W + 1 - 74, M.fer, .7, 0, .4, 74); poser(d, CHAPEAUX[1]!, 746, W + 2, 65);
}
function jarres(d: Pinceau) {
  for (const [n, j] of G.jarres.entries()) {
    d.under(j.x - j.r, j.x + j.r, j.y - 8, j.y + 9, .4, 7);
    const prof = Array.from({ length: j.h }, (_, k) => { const v = k / (j.h - 1); return j.r * (v < .62 ? .62 + .38 * Math.sin((v / .62) * Math.PI / 2) : v < .88 ? 1 - ((v - .62) / .26) ** 2 * .46 : .54 + (v > .94 ? .1 : 0)); });
    d.lathe(j.x, j.y, 0, prof, M.huile, { t: .54, k: .42, seed: 40 + n, open: n ? false : M.suie, bands: [Math.round(j.h * .6), Math.round(j.h * .3)] });
    // coulure d'huile
    for (let k = 0; k < j.h * .7; k++) { const x = j.x + (n ? -5 : 6) + Math.round((noise(k * .12, n, 2) - .5) * 3); for (let i = 0; i < 3; i++) d.shade(x + i, j.y + j.r * .36 - (j.h - 3 - k), i === 0 ? 1.3 : .74); }
  }
  // un entonnoir et deux mesures de bronze, à leur clou, de la plus grande à la plus petite
  const R = rng(9); for (const [x, z, r] of [[1006, 70, 5], [1022, 68, 4], [1036, 70, 3]] as const) { d.put(x, W + 1 - z - 14, M.fer, .7, 0, .4, z + 14); lampe(d, x, W + 1, z, r, R, { poli: 1 }); }
}
