/**
 * LES TOITS : la ruelle à l'ombre, le toit en terrasse, la trouée par où passe tout le soleil, la coursive.
 *  - lointains déjà éclairés : toits.{sky,sun_disc,far,mid,near}.png (tools/rooms/toits.lointain.ts)
 *  - décor éclairé par le moteur : toits.{albedo,geo,mat,sun}.png (alpha 0 = on voit les lointains)
 * `npx tsx tools/rooms/toits.ts`
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Pixels } from '../../src/core/types';
import { BAIES, CORDES, PLAN as P, VOLETS, bord } from '../../src/levels/toits.room';
import { SOLEIL_DEHORS as SOLEIL } from '../../src/levels/dehors.room';
import { hex, ramp, savePng, saveSurface } from '../paint/kit';
import type { Mat, Rng } from '../paint/kit';
import { OMBRE } from './dehors';
import { Deco, R2, RAMPS, fbm, grain, noise, rng, smooth } from './seuil.brushes';
import { ciel, disque, loin, milieu, proche } from './toits.lointain';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '../../public/art/rooms');
const N = P.nord, RU = P.ruelle, T = P.tour, CO = P.coursive, TR = P.trou, EF = P.enFace, V = P.venelle;
const mat = (c: string, o: Partial<Mat> = {}): Mat => ({ ramp: ramp(c), dither: .4, ...o });
const M = {
  tomette: mat('2c1c34 583648 885860 b47e72 d6a68c f0d0b0'), pale: mat('32203a 624050 966468 bc8a78 dcb494 f4dab4'), cuite: mat('28182c 4e2c3e 7c484c a2685a c68c70 e6b890'),
  pave: mat('1c1630 362c48 584a62 7a6878 9e8a8c c8b4a4'), pierre: mat('2a1c36 4c3450 78566a a07a7a c69e88 eccaa4'), moellon: mat('241a36 443450 6a5468 8e7680 b4988e dcc0a2'),
  ocre: mat('38223c 684050 96645c bc8c6c dcb482 f4d8a4'), rose: mat('341f3e 5e3a54 8c5c6c b48482 d6ae98 f0d4b8'), bleu: mat('262044 443c66 6a6488 9088a0 b6aeb4 dcd4c8'), chaux: mat('3a2c4a 6a5668 988088 beA69c dcc8b2 f4e8cc'),
  bois: { ramp: R2.chene, dither: .4 } as Mat, poutre: { ramp: R2.poutre, dither: .4 } as Mat, gris: mat('201a30 3e344a 665662 8e7a78 b49c8a d8c4a4'),
  tuile: { ramp: RAMPS.brique, dither: .4 } as Mat, cuivre: { ramp: R2.cuivre, dither: .3, wet: .4 } as Mat, fer: { ramp: R2.fer, dither: .3 } as Mat, lin: { ramp: R2.lin, dither: .3 } as Mat, grenat: { ramp: R2.grenat, dither: .3 } as Mat,
  indigo: { ramp: R2.indigo, dither: .3 } as Mat, suie: { ramp: R2.suie, dither: .4 } as Mat, paille: { ramp: R2.paille, dither: .3 } as Mat, feuille: mat('14182a 243444 3c5450 607458 94945c c8b870', { dither: .3 }),
  or: { ramp: ramp('b8481f e07a28 ffac3c ffd268 ffeca0'), dither: .5, emit: .92, screen: 1 } as Mat, noir: { ramp: [OMBRE, OMBRE] } as Mat,
};
const mur = (m: Mat): Mat => ({ ...m, screen: 1 });

/** Pavage organique : cellules de Voronoï sur une trame décalée. `e` : distance au joint, `id` : hasard de la dalle, `haut` : bord éclairé. */
function dalles(cw: number, ch: number, jeu: number, R: Rng, plat = cw / ch) {
  const pts = new Map<string, readonly [number, number, number]>(), at = (i: number, j: number) => { const k = `${i},${j}`; let p = pts.get(k); if (!p) { p = [(i + (j & 1) * .5 + .5 + R.range(-jeu, jeu)) * cw, (j + .5 + R.range(-jeu, jeu)) * ch, R()]; pts.set(k, p); } return p; };
  return (x: number, y: number) => {
    const ci = Math.floor(x / cw), cj = Math.floor(y / ch); let a = 1e9, b = 1e9, A = at(ci, cj), B = A;
    for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) { const p = at(i, j), q = Math.hypot(p[0] - x, (p[1] - y) * plat); if (q < a) { b = a; B = A; a = q; A = p; } else if (q < b) { b = q; B = p; } }
    return { e: b - a, id: A[2], haut: B[1] < A[1], dx: (x - A[0]) / cw };
  };
}

// ───────────────────────── SOLS ─────────────────────────
function sols(d: Deco, R: Rng) {
  const tom = dalles(9, 5.2, .05, R, 1.55), pav = dalles(8, 5, .2, R), gros = dalles(26, 13, .28, R, 1.8);
  // le toit : tomettes hexagonales, usées là où l'on passait, rapiécées de dalles claires
  const rapiece = (x: number, y: number) => fbm(x * .013 + 4, y * .02 + 2, 71, 3) > .6;
  for (let y = N - 5; y < P.h; y++) for (let x = RU.x1 - 2; x < P.w; x++) {
    if (x < TR.x1 && y >= TR.y0 || x >= V.x0 && x < V.x1) continue;
    const yy = y + (x > V.x1 ? 3 : 0), us = (fbm(x * .03, y * .045, 13, 3) - .5) * .34 + .1 * smooth(34, 0, Math.abs(y - 232 - Math.sin(x * .02) * 14)); // un chemin poli par les pas
    if (rapiece(x, yy)) { const q = gros(x, yy); let t = .5 + (q.id - .5) * .18 + us + (fbm(x * .14, y * .2, 8) - .5) * .26; if (q.e < 1.7) t = .14; else if (q.e < 3.6) t += q.haut ? .13 : -.1; d.put(x, y, M.pale, t, Math.max(-.3, Math.min(.3, q.dx * .5)), .95, 0); continue; }
    const q = tom(x, yy), m = q.id > .86 ? M.pale : q.id > .56 ? M.tomette : q.id > .3 ? M.cuite : M.tomette, abs = noise(q.id * 977, 3, 6) > .965;
    let t = .52 + (q.id * 7 % 1 - .5) * .22 + us + (fbm(x * .3, y * .4, 5, 2) - .5) * .12; if (abs) t = .34 + (noise(x * .6, y * .6, 3) - .5) * .2 - (q.haut && q.e < 2.5 ? .2 : 0); else if (q.e < 1.25) t = .17; else if (q.e < 2.4) t += q.haut ? .12 : -.08; d.put(x, y, abs ? M.pave : m, t, abs ? 0 : Math.max(-.3, Math.min(.3, q.dx * .5)), .95, 0);
  }
  // la ruelle : pavés ronds, un caniveau au milieu
  for (let y = RU.y - 4; y < P.h; y++) for (let x = 0; x < TR.x0; x++) {
    if (y < RU.y && x < RU.x1) continue; const can = Math.abs(y - 340 - Math.sin(x * .025) * 3), q = pav(x, y + Math.sin(x * .05) * 1.5); let t = .5 + (q.id - .5) * .26 + (fbm(x * .04, y * .07, 23, 3) - .5) * .3 - smooth(6, 0, can) * .2; if (q.e < 1.3) t = .12; else if (q.e < 2.8) t += q.haut ? .16 : -.12;
    d.put(x, y, M.pave, t, Math.max(-.55, Math.min(.55, q.dx * 1.1)), q.haut ? .82 : .95, 0); if (can < 2.5) d.setMat(x, y, { wet: .5 });
  }
  // seuil du passage : trois longues pierres creusées
  for (let y = RU.y - 5; y < RU.y + 5; y++) for (let x = RU.x1; x < TR.x0; x++) { const j = (x - 334) % 29 === 28, creux = smooth(26, 0, Math.abs(x - 376)); d.put(x, y, M.pierre, .6 + creux * .08 + (fbm(x * .16, y * .3, 41) - .5) * .3 + (y === RU.y - 5 ? .18 : y === RU.y + 4 ? -.3 : 0) - (j ? .32 : 0), 0, .94, 0); }
  // rebord sud : au-delà, la nuit d'en bas
  for (let x = 0; x < P.w; x++) if (x < TR.x0 || x >= TR.x1) for (let y = P.sud - 1; y < P.h; y++) { const k = y - P.sud + 1; d.put(x, y, k < 4 ? M.pierre : M.suie, k === 0 ? .8 : k < 4 ? .44 - k * .05 + (noise(x * .2, k, 3) - .5) * .16 - (x % 37 === 0 ? .3 : 0) : .1, 0, k === 0 ? .9 : 0, 0); }
  // salissures, herbes des joints, feuilles sèches poussées par le vent dans les coins
  for (const [x, y, rx, ry, k] of [[420, 210, 40, 12, .3], [560, 330, 46, 18, .3], [610, 214, 30, 9, .25], [380, 280, 34, 8, .25], [120, 356, 60, 10, .35], [300, 322, 40, 9, .3], [640, 366, 40, 8, .3]] as const) d.stain(x, y, rx, ry, hex('2c1c40'), k, x);
  for (let i = 0; i < 70; i++) { const x = R.int(8, 676), y = R.int(N + 6, P.sud - 6); if (x < RU.x1 && y < RU.y + 4 || x > TR.x0 - 4 && x < TR.x1 + 2 && y > TR.y0 - 4) continue; if (i % 3 && !(y < N + 22 || y < RU.y + 14 && x < RU.x1 || x > 344 && x < 356)) continue; d.tuft(x, y, R, R.int(1, 3), R.int(2, 4), i % 4 ? M.paille : M.feuille); }
  for (let i = 0; i < 60; i++) { const c = i % 5, x = [R.int(8, 60), R.int(344, 372), R.int(646, 672), R.int(494, 520), R.int(150, 200)][c]!, y = [R.int(306, 318), R.int(176, 210), R.int(300, 370), R.int(302, 330), R.int(304, 312)][c]!; d.decal(x, y, 0, R.pick([['ab'], ['a', 'b'], ['.a', 'b.']]), { a: [M.paille, .6], b: [M.cuite, .5] }); }
}

/** La venelle entre les deux toits : un vide, et il doit en avoir l'air de loin, sinon on croit pouvoir le sauter. Des planches l'enjambent, claires, en plein soleil : le seul passage est la seule chose qu'on y voie. */
function venelle(d: Deco) {
  const { y0, y1 } = V.pont, mi = (V.x0 + V.x1) / 2; for (let y = N - 5; y < TR.y0; y++) for (let x = V.x0; x < V.x1; x++) {
    const u = Math.abs(x - mi + .5) / 10, jour = smooth(40, -8, y - N) * (1 - u * .55), brique = (y % 6 === 0 || (x + (y / 6 | 0) * 5) % 11 === 0) && u > .55; d.put(x, y, jour > .6 ? M.cuite : M.moellon, .04 + jour * .44 - (brique ? .12 : 0) - (y > y1 && y < y1 + 22 ? .04 : 0) + (noise(x * .4, y * .2, 6) - .5) * .1, 0, .4, 0);
  }
  for (const s of [0, 1]) for (let y = N - 4; y < TR.y0; y++) for (let i = 0; i < 3; i++) d.put(s ? V.x1 + i : V.x0 - 1 - i, y, M.pierre, .72 - i * .06 - (i === 0 ? s ? -.1 : .12 : 0) - ((y + s * 9) % 26 === 0 ? .3 : 0) + (noise(i, y * .3, 3) - .5) * .2, 0, .94, 0);
  // six planches épaisses, blanchies par le soleil et les pas, posées à la va-vite
  let sd = 0; for (let y = y0; y < y1;) { const h = 5 + (sd % 2), g = -7 - (sd * 5) % 4, dr = 7 + (sd * 7) % 5, t0 = .74 + ((sd * 3) % 4 - 1.5) * .05; sd++; for (let j = 0; j < h; j++, y++) for (let x = V.x0 + g; x < V.x1 + dr; x++) d.put(x, y - 2, sd % 3 === 0 ? M.pale : M.gris, t0 + grain(x, j, sd + 40) + (j === 0 ? .2 : j === h - 1 ? -.5 : 0) - ((x === V.x0 + g + 2 || x === V.x1 + dr - 3) && j === 2 ? .4 : 0), 0, .96, 2); }
  for (let x = V.x0; x < V.x1; x++) for (let k = 0; k < 5; k++) d.shade(x, y1 - 1 + k, .4 + k * .1);
}
/** Un tapis mis à sécher : le seul endroit du toit où les pas ne s'entendent plus. */
function tapis(d: Deco) {
  const { x0, x1, y0, y1 } = P.tapis, cx = (x0 + x1 - 1) / 2, cy = (y0 + y1 - 1) / 2; for (let y = y0; y < y1; y++) for (let x = x0 - 2; x < x1 + 2; x++) {
    const fr = x < x0 || x >= x1; if (fr) { if ((y + (x & 1)) % 2 === 0) d.put(x, y, M.lin, .6, 0, .95, 1); continue; }
    const e = Math.min(x - x0, x1 - 1 - x, (y - y0) * 1.4, (y1 - 1 - y) * 1.4), u = Math.abs(x - cx), v = Math.abs(y - cy) * 1.7, los = (u + v) % 13, pli = Math.sin(x * .24 + y * .1) * .05; const m = e < 2 ? M.indigo : e < 4 ? M.paille : u + v < 9 ? M.paille : los < 3 ? M.lin : los < 6 ? M.indigo : M.grenat;
    d.put(x, y, m, .56 + pli + ((x + y) & 1 ? .04 : -.04) - (y === y1 - 1 ? .24 : 0) + (y === y0 ? .1 : 0) + (fbm(x * .1, y * .1, 9) - .5) * .24, pli * 2, .94, 1);
  }
}

/** Le vide de la rue tombée : sous nos pieds, une autre façade s'enfonce dans le noir. */
function vide(d: Deco) {
  for (let y = TR.y0; y < P.h; y++) for (let x = TR.x0; x < TR.x1; x++) {
    const k = y - TR.y0, row = k / 8 | 0, j = k % 8 === 0 || (x + (row & 1) * 9 + row * 5) % 18 === 0, noirci = smooth(0, 74, k); let t = (j ? .16 : .44 + (noise(row, (x + (row & 1) * 9 + row * 5) / 18 | 0, 5) - .5) * .2 + (fbm(x * .16, y * .16, 6) - .5) * .24) * (1 - noirci * .82) + (k === 0 ? .3 : k === 1 ? .14 : 0);
    let m: Mat = M.moellon; const f = Math.abs(x - 455) <= 8 && k > 22 && k < 48; if (f) { const u = Math.abs(x - 455), cadre = u === 8 || k === 23 || k === 47; m = cadre ? M.poutre : M.suie; t = cadre ? .4 : (k % 4 === 0 ? .06 : .3) - (u === 0 ? .2 : 0); } d.put(x, y, m, t, 0, k === 0 ? .8 : 0, 0);
  }
  for (const x of [TR.x0 - 1, TR.x0 - 2, TR.x1, TR.x1 + 1]) for (let y = TR.y0; y < P.sud; y++) { const e = x === TR.x0 - 1 || x === TR.x1; d.put(x, y, M.pierre, (e ? .3 : .74) + (noise(x, y * .3, 3) - .5) * .3 - (y % 23 === 0 ? .3 : 0), e ? .5 : 0, .8, 0); }
}
/** La passerelle qui menait tout droit à l'autre toit : il en reste deux moignons et une moitié qui pend. */
function passerelleTombee(d: Deco) {
  const long = (x0: number, x1: number, y: number, pente: number, sd: number, casse: 1 | -1, m: Mat = M.gris) => { for (let x = x0; x < x1; x++) { const bout = casse > 0 ? x1 - x : x - x0 + 1, loin = casse > 0 ? x - x0 : x1 - x, chute = Math.round(Math.max(0, loin - 14) * pente); for (let j = 0; j < 5; j++) { if (bout < 7 && noise(j * 1.9, sd, 7) * 8 > bout) continue; d.put(x, y + j + chute, m, .62 + grain(x, j, sd) + (j === 0 ? .16 : j === 4 ? -.34 : 0) + (bout < 6 ? .2 : 0) - chute * .012, 0, .9, 3); } d.shade(x, y + 5 + chute, .5); } };
  // l'eau, le vent, des mains : les planches ont cédé au milieu
  long(TR.x0 - 9, TR.x0 + 26, 334, .16, 3, 1); long(TR.x0 - 7, TR.x0 + 17, 340, .1, 5, 1, M.bois); long(TR.x0 - 9, TR.x0 + 33, 346, .3, 8, 1); long(TR.x0 - 8, TR.x0 + 11, 352, 0, 11, 1);
  long(TR.x1 - 15, TR.x1 + 10, 335, .2, 14, -1); long(TR.x1 - 27, TR.x1 + 8, 341, .34, 17, -1); long(TR.x1 - 9, TR.x1 + 10, 347, 0, 21, -1, M.bois); long(TR.x1 - 19, TR.x1 + 9, 353, .3, 24, -1);
  // les mains courantes pendent de chaque bord
  const cor = (x0: number, y0: number, dx: number, l: number) => { for (let i = 0; i <= l; i++) { const u = i / l; d.put(x0 + Math.round(dx * Math.sin(u * 1.5)), y0 + i, M.paille, .62 - u * .3 + (i % 3 === 0 ? .12 : 0), 0, .3, 5); if (i === l) for (let k = -1; k <= 1; k++) d.put(x0 + Math.round(dx) + k, y0 + i + 1, M.paille, .4, 0, .3, 5); } };
  for (const [x, dx, l] of [[TR.x0 - 4, 11, 30], [TR.x1 + 4, -12, 26]] as const) for (const y of [333, 359]) { d.under(x - 2, x + 3, y - 3, y + 1, .5, 3); d.box(x - 1, x + 2, y - 2, y, 0, 19, M.poutre, { t: .54, vert: true }); cor(x, y - 17, dx, l - (y > 340 ? 7 : 0)); }
}

// ───────────────────────── MURS ─────────────────────────
const VERDI = mat('10222e 1e3c4a 34606a 5a8a88 8cb4a4 c4d8bc'), ARDOISE = mat('1a1a30 2c3448 48566a 6e8088 9caca4 ccd4c0');
type Appareil = 'crepi' | 'moellon' | 'colombage';
/** Un pan de mur plein sud. */
function pan(d: Deco, y: number, x0: number, x1: number, z0: number, z1: number, m: Mat, sd: number, o: { ap?: Appareil; chaine?: boolean; k?: number } = {}) {
  const k = o.k ?? 1, ap = o.ap ?? 'crepi', pierre = dalles(15, 8, .22, rng(sd), 1.5);
  d.face(y, x0, x1, z0, z1, mur(m), (x, z) => {
    const q = Math.min(x - x0, x1 - 1 - x), ch = o.chaine && q < 7 + ((z / 9 | 0) & 1) * 4; if (ch) { const j = z % 9 === 0 || q === 6 + ((z / 9 | 0) & 1) * 4; return { m: mur(M.moellon), t: (j ? .26 : .54 + noise(z / 9 | 0, sd, 3) * .14 + (fbm(x * .2, z * .2, sd) - .5) * .3) * k + (z % 9 === 8 ? .1 : 0), nx: x === x1 - 1 ? .7 : x === x0 ? -.7 : 0 }; }
    if (ap === 'moellon') { const c = pierre(x, z); return { m: mur(M.moellon), t: (c.e < 1.6 ? .18 : .5 + (c.id - .5) * .26 + (c.e < 3 ? (c.haut ? -.1 : .1) : 0) + (fbm(x * .2, z * .2, sd) - .5) * .24 - smooth(20, 0, z) * .1) * k, nx: Math.max(-.4, Math.min(.4, c.dx * .8)), nz: 0 }; }
    const trou = fbm(x * .05, z * .06, sd + 3); if (trou > .69) { const row = z / 5 | 0, j = z % 5 === 0 || (x + (row & 1) * 5) % 10 === 0; return { m: mur(M.tuile), t: (j ? .2 : .48 + noise(row, x / 10 | 0, 3) * .2 - (trou < .705 ? .2 : 0)) * k }; }
    const coule = noise(x * .35, sd, 7) * smooth(z1 - 44, z1, z) * .16; return { t: (.56 + (fbm(x * .025, z * .03, sd) - .5) * .46 + (fbm(x * .3, z * .4, sd + 1, 2) - .5) * .1 - smooth(18, 0, z - z0) * .14 - coule + (trou > .675 ? .12 : 0)) * k, nx: (fbm((x - 1) * .1, z * .1, 4) - fbm((x + 1) * .1, z * .1, 4)) * 1.4 };
  });
  if (ap === 'colombage') {
    const pos = (x: number, z: number) => { const l = 34, u = ((x - x0 - 2) % l + l) % l, b = Math.floor((x - x0 - 2) / l), v = (z - z0) / (z1 - z0); if (z - z0 < 5 || z1 - z < 5 || Math.abs(z - (z0 + z1) / 2) < 2.2) return 1; if (u < 4) return 2; const dia = (b & 1 ? u - 4 : l - u) / (l - 4), h = v < .5 ? v * 2 : v * 2 - 1; return (b % 3 !== 1) && Math.abs(dia - h) < .085 && v < .5 ? 3 : 0; };
    d.face(y + .5, x0, x1, z0, z1, mur(M.poutre), (x, z) => { const p = pos(x, z); if (!p) { const o1 = pos(x, z + 1); return o1 ? { m: mur(m), t: .3 } : null; } return { t: .46 + (p === 1 ? grain(x, z, sd) : grain(z, x, sd)) + (!pos(x, z + 1) ? .2 : 0) - (!pos(x, z - 1) ? .16 : 0), nz: !pos(x, z + 1) ? .4 : 0 }; });
  }
}
/** Tuiles canal en pente vers nous, de la rive (y0, z0) au faîte (y1, z1). */
function toiture(d: Deco, x0: number, x1: number, y0: number, z0: number, y1: number, z1: number, sd: number, o: { m?: Mat; k?: number; croupe?: number } = {}) {
  const n = Math.round(y0 - z0 - (y1 - z1)), k = o.k ?? 1; for (let j = 0; j <= n; j++) { const v = j / n, z = z0 + (z1 - z0) * v, wy = y0 + (y1 - y0) * v, m0 = Math.round((o.croupe ?? 0) * v); for (let x = x0 - 3 + m0; x < x1 + 3 - m0; x++) {
    const rg = j / 6 | 0, r = j % 6, q = ((x + (rg & 1) * 3) % 7 + 7) % 7, id = noise((x + (rg & 1) * 3) / 7 | 0, rg, sd), mou = fbm(x * .05, j * .09, sd + 2) > .64; const manque = id > .93 && j > 4 && j < n - 6;
    d.put(x, Math.round(wy - z), manque ? M.poutre : mou ? M.feuille : o.m ?? M.tuile, (manque ? .2 + (r === 0 ? .1 : 0) : .48 + (id - .5) * .34 - (r === 5 ? .22 : 0) + (r === 0 ? .15 : 0) - (q === 0 ? .22 : q === 3 ? .12 : 0) + (j >= n - 1 ? .24 : 0) - (mou ? .1 : 0)) * k, (q - 3) * .14, .5, z); } }
}
function cheminee(d: Deco, x: number, y: number, z: number, w: number, h: number, o: { k?: number; pots?: number; m?: Mat } = {}) {
  const k = o.k ?? 1; d.face(y, x, x + w, z, z + h, o.m ?? M.tuile, (X, Z) => { const row = (Z - z) / 4 | 0, j = (Z - z) % 4 === 0 || (X - x + (row & 1) * 3) % 6 === 0, cou = Z > z + h - 4; return { t: ((cou ? .6 : j ? .24 : .48 + (noise(row, X / 6 | 0, 5) - .5) * .24) - (X - x < 2 ? .1 : 0)) * k, nx: X === x ? -.6 : X === x + w - 1 ? .6 : 0 }; });
  d.flat(z + h, x - 1, x + w + 1, y - 5, y + 1, M.pierre, () => .62 * k); const n = o.pots ?? 2; for (let i = 0; i < n; i++) d.lathe(x + Math.round((i + .5) * w / n), y - 2, z + h, [2, 2, 2, 1, 2], M.cuite, { t: .5 * k, k: .5, open: M.suie });
}
/** Volets clos. Les fentes restent noires ici : la lampe qui s'éteint derrière est jouée par le niveau. */
function volets(d: Deco, y: number, x0: number, x1: number, z0: number, z1: number, m: Mat, sd: number, o: { ouvert?: boolean } = {}) {
  d.face(y, x0 - 3, x1 + 3, z0 - 3, z1 + 4, mur(M.pierre), (x, z) => x >= x0 && x < x1 && z > z0 && z <= z1 ? null : .6 + (noise(x * .3, z * .3, sd) - .5) * .22 + (z === z1 + 4 ? .14 : 0) - (z > z1 && x % 9 === 0 ? .24 : 0));
  d.face(y, x0, x1, z0, z1, mur(m), (x, z) => { const w = x1 - x0, u = x - x0, mi = w >> 1, v = u < mi ? u : u - mi, l = z - z0; if (u === mi || u === mi - 1) return .12; const cadre = v === 0 || v === mi - 1 || v === mi - 2 || l < 4 || z > z1 - 3 || Math.abs(l - (z1 - z0) * .5) < 1.5; return { t: cadre ? .56 + grain(z, x, sd) * .8 + (v === 0 ? .12 : 0) : l % 4 === 0 ? .06 : .4 + (l % 4 === 3 ? .18 : 0) + (noise(x * .2, z * .6, sd) - .5) * .16, nz: !cadre && l % 4 === 3 ? .5 : 0 }; });
  // l'appui reçoit les ombres comme le mur : sinon celle qui passe devant s'y fait couper la tête
  d.box(x0 - 5, x1 + 5, y, y + 3, z0 - 6, z0 - 3, mur(M.pierre), { t: .56 }); for (const x of [x0 - 1, x1]) for (const z of [z0 + 6, z1 - 6]) d.put(x, y - z, M.fer, .5, 0, .2, z);
}
const VOILE = ramp('8e3a20 b85428 dc7632 f0953e ffb454');
/** Fenêtre ouverte, traversée par le soleil : un rectangle d'or. Volets rabattus, appui, et ce qu'on y pose. */
function baie(d: Deco, y: number, x0: number, x1: number, z0: number, z1: number, sd: number, volet: Mat | null, pose: 0 | 1 | 2 | 3) {
  d.face(y + .2, x0 - 2, x1 + 2, z0 - 1, z1 + 3, M.poutre, (x, z) => x >= x0 && x < x1 && z > z0 && z <= z1 ? null : { t: .4 + (z === z1 + 3 ? .2 : 0) + grain(x, z, sd) });
  // ce qu'on voit au travers : le ciel d'en face, un rideau, une lampe éteinte au plafond, une étagère
  const w = x1 - x0, h = z1 - z0, g = sd % 4; d.face(y + .2, x0, x1, z0, z1, M.or, (x, z) => {
    const u = (x - x0 + .5) / w, v = (z - z0) / h, bordure = Math.min(x - x0, x1 - 1 - x, z1 - z); let t = .56 + .4 * v - Math.abs(u - .5) * .2 - (bordure < 1 ? .3 : bordure < 2 ? .1 : 0) + (noise(x * .2, z * .12, sd) - .5) * .12;
    if (g === 0 || g === 2) { const l = (g === 0 ? .26 : .2) + (1 - v) * (1 - v) * .12 - Math.exp(-(((v - .42) / .1) ** 2)) * .1, cote = u < .5 ? u : 1 - u; if (cote < l) return { m: { ...M.or, ramp: VOILE, emit: .8 }, t: .5 + .3 * v + ((x + (z >> 3)) % 4 === 0 ? -.2 : 0) + (cote > l - .05 ? -.16 : 0) }; }
    if (g === 1 && v > .7) { const f = 1 - Math.abs(((u * 4) % 1) - .5) * .5; if (v > .72 + (1 - f) * .22) return { m: { ...M.or, ramp: VOILE, emit: .8 }, t: .56 + ((x * 3) % 5 === 0 ? -.16 : 0) - (v < .76 ? .14 : 0) }; }
    if (g === 3) { const c = Math.abs(x - x0 - w * .72), q = z1 - z; if (q < 5 && c < .6 || q >= 5 && q < 9 && c < 1.2 + (q - 5) * .7) return { m: M.poutre, t: .16 }; }
    return t;
  });
  if (volet) for (const s of [0, 1]) { const w = 7, a = s ? x1 + 2 : x0 - 2 - w; d.face(y + .6, a, a + w, z0, z1 + 1, volet, (x, z) => { const u = x - a, l = z - z0; return { t: u === 0 || u === w - 1 || l < 2 || z > z1 - 1 ? .54 + (u === (s ? 0 : w - 1) ? .1 : 0) : l % 3 === 0 ? .16 : .42, nx: s ? .3 : -.3 }; }); }
  d.box(x0 - 3, x1 + 3, y, y + 3, z0 - 4, z0 - 1, M.pierre, { t: .58 });
  if (pose === 1) for (const x of [x0 + 2, x1 - 5]) { d.lathe(x + 1, y + 2, z0 - 1, [1, 2, 2], M.cuite, { t: .5, open: M.suie }); for (let i = 0; i < 5; i++) d.put(x + (i % 3), y + 2 - (z0 + 3 + i), i > 3 ? M.grenat : M.feuille, .5 + i * .06, 0, .3, z0 + 3 + i); }
  if (pose === 2) for (let x = x0 + 1; x < x0 + 12; x++) for (let z = 0; z < 11 - ((x * 7) % 3); z++) d.put(x, y + 4 - (z0 - 2 - z + 3), M.indigo, .56 + ((x + (z >> 2)) % 4 === 0 ? -.16 : 0) + (z % 5 === 2 ? .16 : 0), 0, 0, Math.max(0, z0 + 1 - z));
  if (pose === 3) { d.lathe(x1 - 4, y + 2, z0 - 1, [2, 3, 3, 2, 1, 1, 2], M.cuite, { t: .54, open: M.suie }); }
}
/** Une porte dans son arc. */
function porte(d: Deco, y: number, x0: number, x1: number, h: number, m: Mat, sd: number) {
  const c = (x0 + x1 - 1) / 2, arc = (x: number, r: number) => Math.max(0, Math.abs(x - c) - r) * .75;
  d.face(y + .2, x0 - 7, x1 + 7, 0, h + 8, mur(M.pierre), (x, z) => { const inn = x >= x0 && x < x1 && z <= h - arc(x, 9); if (inn || z > h + 7 - arc(x, 14) * .8) return null; const v = z > h - 4 ? (x - x0) % 8 : z % 10; return { t: .62 + (fbm(x * .2, z * .2, sd) - .5) * .3 - (v === 0 ? .28 : 0) + (z > h + 6 - arc(x, 14) * .8 ? .14 : 0) }; });
  d.face(y + .2, x0, x1, 0, h, mur(m), (x, z) => { const u = x - x0, top = h - arc(x, 9); if (z > top) return null; const pl = u % 7, tr = Math.abs(z - 14) < 3 || Math.abs(z - 44) < 3; if (z > top - 2 || u === 0 || u === x1 - x0 - 1) return { t: .16 }; return { t: (tr ? .62 + grain(x, z, sd) : .5 + grain(z, x, sd + (u / 7 | 0))) - (pl === 0 && !tr ? .26 : 0) + (pl === 1 && !tr ? .08 : 0) - (tr && (z === 12 || z === 42) ? .24 : 0) - (tr && pl === 3 && (z === 14 || z === 44) ? .4 : 0) - smooth(8, 0, z) * .2, nz: tr && (z === 16 || z === 46) ? .4 : 0 }; });
  d.box(x0 - 6, x1 + 6, y, y + 5, 0, 3, M.pierre, { t: .62 }); d.lathe(x1 - 6, y + 1, 27, [1, 2, 2, 1], M.fer, { t: .6 });
}

function ruelle(d: Deco, R: Rng) {
  const y = RU.y, mi = RU.mitoyen, [p0, p1] = P.portes, [v0, v1] = P.volets;
  // première maison : pierre en bas, colombage en haut, l'étage avance un peu
  pan(d, y, 0, mi, 0, 78, M.ocre, 21, { ap: 'moellon' }); d.box(0, mi + 2, y - 2, y + 3, 77, 84, M.poutre, { t: .46 }); pan(d, y + 2, 0, mi, 84, RU.z, M.ocre, 22, { ap: 'colombage' });
  for (let x = 10; x < mi; x += 21) d.box(x, x + 5, y, y + 5, 72, 77, M.poutre, { t: .42 });
  // seconde : crépi, chaînes d'angle, un balcon de bois
  pan(d, y, mi, RU.x1, 0, RU.z, M.rose, 34, { chaine: true }); d.crack(330, y - 118, 60, -.25, R); d.crack(206, y - 60, 44, .2, R);
  porte(d, y, p0!.x0, p0!.x1, p0!.z1, M.bois, 5); porte(d, y, p1!.x0, p1!.x1, p1!.z1, VERDI, 8);
  volets(d, y, v0!.x0, v0!.x1, v0!.z0, v0!.z1, M.bois, 6); volets(d, y, v1!.x0, v1!.x1, v1!.z0, v1!.z1, VERDI, 9);
  volets(d, y + 3, 38, 60, 98, 124, M.bois, 11); volets(d, y + 3, 108, 130, 98, 124, M.bois, 13); volets(d, y, 296, 316, 92, 120, VERDI, 15); volets(d, y, 186, 204, 92, 120, VERDI, 17);
  // le balcon : plus une plante vivante, une couverture oubliée
  const b0 = 216, b1 = 282, bz = 84; volets(d, y, 236, 262, bz + 2, bz + 34, VERDI, 19); d.box(b0, b1, y, y + 13, bz - 4, bz, M.poutre, { t: .44 }); for (const x of [b0 + 4, b1 - 8]) for (let i = 0; i < 11; i++) d.box(x, x + 4, y, y + 11 - i, bz - 5 - i, bz - 4 - i, M.poutre, { t: .36 });
  for (let x = b0; x < b1; x++) { const pt = (x - b0) % 5 < 2, ang = x < b0 + 3 || x >= b1 - 3; for (let z = bz; z < bz + 20; z++) if (z > bz + 17 || pt || ang) d.put(x, y + 13 - z, M.bois, (z > bz + 17 ? .62 + (z === bz + 19 ? .16 : 0) : .44 - ((x - b0) % 5 === 1 ? .14 : 0)) + grain(z, x, 3) * .6, 0, z === bz + 19 ? .7 : 0, z); }
  for (let x = 246; x < 268; x++) for (let k = 0; k < 24 - ((x * 5) % 4 === 0 ? 1 : 0); k++) d.put(x, y + 14 - (bz + 21 - k), k % 7 === 5 ? M.lin : k > 19 ? M.indigo : M.grenat, .5 + ((x + (k >> 2)) % 6 < 2 ? -.12 : .06) + (k < 2 ? .16 : 0), 0, k < 2 ? .7 : 0, bz + 21 - k);
  for (const x of [222, 230, 274]) { d.lathe(x, y + 10, bz, [2, 3, 3], M.cuite, { t: .5, open: M.suie }); for (let i = 0; i < 9; i++) d.put(x + Math.round(Math.sin(i * 1.3 + x) * i * .28), y + 10 - (bz + 3 + i), M.paille, .3 + i * .03, 0, .2, bz + 3 + i); }
  // descente de gouttière, entre les deux ; elle prend les ombres, elle aussi
  for (let z = 4; z < RU.z; z++) for (let i = 0; i < 4; i++) d.put(mi - 2 + i, y + 3 - z, mur(M.fer), [.4, .66, .5, .26][i]! - (z % 34 < 2 ? .2 : 0) + (z % 34 === 2 ? .14 : 0), [-.7, -.2, .3, .8][i]!, 0, z);
  // l'enseigne : un poisson de bois, au bout de son fer
  for (let i = 0; i < 20; i++) d.put(148 + i, y + 8 - 84, M.fer, .5, 0, .5, 84); for (let i = 0; i < 9; i++) d.put(148 + i, y + 8 - 75 - i, M.fer, .4, 0, 0, 75 + i); for (const x of [153, 164]) for (let k = 0; k < 4; k++) d.put(x, y + 8 - 83 + k, M.fer, .4, 0, 0, 83 - k);
  d.sprite(149, y + 8, 69, ['....bbbbbb.......', '..bbbBbbbbbb...bb', '.bbbbBbBbBbbb.bb.', 'bkbbBbBbBbbbbbb..', 'bbbbBbbBbBbbbbb..', '.bbbbBbBbBbbb.bb.', '..bbbBbbbbbb...bb', '....bbbbbb.......'], { b: [M.gris, .68], B: [M.gris, .4], k: [M.suie, .2] });
  // une lanterne de rue, morte
  for (let i = 0; i < 12; i++) d.put(198 + i, y + 7 - 66, M.fer, .5, 0, .4, 66); d.sprite(206, y + 8, 49, ['...f...', '..fff..', '.fffff.', '.fkkkf.', '.fkkkf.', '.fkkkf.', '.fkkkf.', '.fffff.', '...f...'], { f: [M.fer, .68], k: [M.suie, .26] });
  // toits, cheminées
  d.box(-4, mi + 4, y - 2, y + 6, RU.z - 4, RU.z, M.poutre, { t: .4 }); d.box(mi - 4, RU.x1 + 5, y - 2, y + 5, RU.z - 4, RU.z, M.poutre, { t: .42 }); for (let x = 6; x < RU.x1; x += 13) d.box(x, x + 4, y, y + 5, RU.z - 9, RU.z - 4, M.poutre, { t: .38 });
  toiture(d, -4, mi + 3, y + 7, RU.z, RU.faite.y, RU.faite.z + 6, 51); toiture(d, mi, RU.x1 + 4, y + 6, RU.z, RU.faite.y, RU.faite.z - 4, 53, { m: M.cuite });
  cheminee(d, 30, RU.faite.y - 1, RU.faite.z + 2, 15, 24); cheminee(d, 206, RU.faite.y - 1, RU.faite.z - 6, 18, 30, { pots: 3 }); cheminee(d, 306, RU.faite.y + 6, RU.faite.z - 12, 11, 20, { pots: 1 });
  // au pied des murs : ce qu'on a rentré trop vite
  d.under(150, 168, y + 1, y + 9, .5, 4); d.lathe(159, y + 6, 0, [6, 7, 7, 8, 8, 8, 8, 8, 8, 8, 8, 7, 7, 6], M.bois, { t: .5, k: .42, open: M.suie, bands: [2, 11], stave: 7 });
  d.box(320, 338, y + 1, y + 8, 0, 11, M.gris, { t: .46 }); d.box(322, 336, y + 1, y + 7, 11, 20, M.bois, { t: .5 });
  // marches qui arrivent de la terrasse
  for (let x = 0; x < 30; x++) { const n = 2 - (x / 10 | 0), u = x % 10; for (let yy = y + 1; yy < P.sud - 1; yy++) d.put(x, yy, M.pierre, .6 + n * .05 + (u === 9 ? .22 : u > 7 ? .1 : u === 0 ? -.4 : u < 3 ? -.12 : 0) + (fbm(x * .2, yy * .2, 6) - .5) * .24 - ((yy + n * 13) % 29 === 0 ? .24 : 0), u === 0 ? -.5 : 0, .92, 0); }
  d.contact(0, RU.x1, y, 8, .45);
}
// ───────────────────────── EN FACE ─────────────────────────
function enFace(d: Deco) {
  const a = EF.a, b = EF.b, za = N - a.top, zb = N - b.top, k = .92;
  pan(d, N, a.x0, a.x1, 0, za, M.ocre, 61, { k }); pan(d, N, b.x0, b.x1, 0, zb, M.bleu, 67, { k, chaine: true }); d.box(b.x0, b.x1, N, N + 1, 38, 41, M.pierre, { t: .5 });
  toiture(d, a.x0 + 2, a.x1, N + 2, za, N - 6, za + 6, 71, { k: .92 }); toiture(d, b.x0, b.x1, N + 2, zb, N - 8, zb + 9, 73, { k: .92, m: M.cuite, croupe: 9 });
  cheminee(d, 380, N - 4, za + 3, 10, 15, { k: .9 }); cheminee(d, 446, N - 4, za + 2, 12, 21, { k: .9 }); cheminee(d, 504, N - 5, zb + 4, 12, 20, { k: .9, pots: 3 }); cheminee(d, 574, N - 5, zb + 3, 10, 14, { k: .9, pots: 1 });
  // un pigeonnier entre les deux cheminées, vide
  d.box(530, 552, N - 5, N - 3, zb + 5, zb + 25, M.gris, { t: .44 }); for (let j = 0; j < 7; j++) d.face(N - 2 + j * .01, 528 + j * 2, 554 - j * 2, zb + 25 + j, zb + 26 + j, M.tuile, x => .46 + (x % 5 === 0 ? -.16 : 0) + (j === 6 ? .2 : 0)); for (const [x, z] of [[534, 10], [540, 10], [546, 10], [537, 17], [543, 17]] as const) d.sprite(x - 1, N - 2.5, zb + z, ['kk', 'kk', 'kk'], { k: [M.suie, .1] });
  BAIES.forEach((f, i) => { if (f.mur === 'en_face') baie(d, N, f.x0, f.x1, f.z0, f.z1, 80 + i, VOLETS.includes(i) ? null : i < 3 ? VERDI : ARDOISE, ([1, 2, 3, 0, 1, 2, 3, 1] as const)[i]!); });
  // la corde entre les deux toits, au-dessus de la ruelle étroite
  corde(d, N + 1, a.x1 - 6, za - 4, b.x0 + 5, zb - 26, 4); linges(d, N + 1, 464, 486, () => 43, [[466, 'chaussette'], [472, 'chemisette']]);
  // le rebord du toit : une assise basse, rompue devant la trouée
  for (let x = RU.x1; x < T.x0; x++) {
    const breche = x >= 596, r = breche ? (noise(x * .35, 2, 9) - .35) * 5 : 5, h = Math.max(0, Math.round(r)); if (!h) continue; const j = (x + 7) % 25 === 0;
    for (let z = 1; z <= h; z++) d.put(x, N + 1 - z, M.pierre, .42 + (fbm(x * .18, z * .3, 14) - .5) * .3 - (j ? .24 : 0) - (z === 1 ? .14 : 0), 0, 0, z); for (let yy = N - 4; yy <= N; yy++) d.put(x, yy - h, M.pierre, .7 + (fbm(x * .15, yy * .3, 15) - .5) * .3 - (j ? .24 : 0) - (yy === N - 4 ? .1 : 0), 0, .95, h);
  }
  d.contact(RU.x1, T.x0, N + 1, 6, .5);
}

// ───────────────────────── CORDES ET LINGE ─────────────────────────
const flechi = (x: number, x0: number, z0: number, x1: number, z1: number, s: number) => { const u = (x - x0) / (x1 - x0); return z0 + (z1 - z0) * u - Math.sin(u * Math.PI) * s; };
function corde(d: Deco, y: number, x0: number, z0: number, x1: number, z1: number, s: number) { for (let x = x0; x <= x1; x++) { const z = Math.round(flechi(x, x0, z0, x1, z1, s)); d.put(x, y - z, M.paille, .5 + (x % 3 === 0 ? .14 : 0), 0, .5, z); } }
/** Une corde nue, bien tendue, où il ne reste que des pinces : claire dessus, sombre dessous, pour qu'on la voie sur les tuiles en plein soleil. */
function nue(d: Deco, y: number, x0: number, x1: number, z: number, R: Rng) {
  corde(d, y, x0, z, x1, z, .8); for (let x = x0; x <= x1; x++) { const q = Math.round(flechi(x, x0, z, x1, z, .8)); d.put(x, y - q, M.lin, .84 - (x % 4 === 0 ? .2 : 0), 0, .8, q); d.put(x, y - q + 1, M.poutre, .16, 0, 0, q - 1); }
  for (let x = x0 + R.int(5, 9); x < x1 - 4; x += R.int(7, 17)) { const q = Math.round(flechi(x, x0, z, x1, z, .8)); for (let k = -1; k < 4; k++) d.put(x, y - q + k, M.bois, k < 0 ? .95 : .78 - k * .1, 0, .3, q - k); d.put(x + 1, y - q + 1, M.poutre, .1, 0, 0, q - 1); d.put(x + 1, y - q + 2, M.poutre, .1, 0, 0, q - 2); }
}
/** À contre-jour, le tissu devient une lanterne : la face visible n'a pas de soleil direct, elle luit d'elle-même. */
const jour = (c: string, emit = .82): Mat => ({ ramp: ramp(c), dither: .3, emit });
const L = { drap: jour('74404c a8604c d8905c f4c080 ffe4ae'), bleu: jour('242046 40406c 6a6484 a0888e d8b49c'), rouge: jour('5a1a30 a02e38 dc5438 ff8a50'), vert: jour('1c2c38 34504c 688058 b0a860 e4cc7c'), ocre: jour('5c3034 98543c cc8444 f4b65c') };
const COUPES: Record<string, { m: Mat; t: number; r: readonly string[] }> = {
  chemise: { m: L.drap, t: .7, r: ['..xxx..xxx..', '.xxxxxxxxxx.', 'xxxxxxxxxxxx', 'xxxxxxxxxxxx', 'xx.xxxxxx.xx', 'xx.xxxxxx.xx', 'ox.xxxoxx.xo', '...xxxxxx...', '...xxxoxx...', '...xxxxxx...', '...xxxoxx...', '...xxxxxx...', '...xxxxxx...', '....xxxx....'] },
  chemisette: { m: L.bleu, t: .7, r: ['..xx.xx..', '.xxxxxxx.', 'xxxxxxxxx', 'ox.xxx.xo', '...xxx...', '..xxxxx..', '..xxxxx..', '..xxxxx..', '..ooooo..'] },
  chaussette: { m: L.rouge, t: .7, r: ['xxx', 'ooo', 'xxx', 'xxx', 'xxxx', '.xxxx', '..xxx'] },
  robe: { m: L.rouge, t: .62, r: ['..xx..xx..', '..xxxxxx..', '.xxxxxxxx.', '.oxxxxxxo.', '..xxxxxx..', '..oooooo..', '..xxxxxx..', '.xxxxxxxx.', '.xxxxxxxx.', '.xxxoxxxx.', 'xxxxxoxxxx', 'xxxoxxxxxx', 'xxxxxxoxxx', 'xxxxxxxxxx', 'xoxxxxxxox', 'oooooooooo'] },
  pantalon: { m: L.bleu, t: .55, r: ['xxxxxxxxx', 'ooooooooo', 'xxxxxxxxx', 'xxxxxxxxx', 'xxxx.xxxx', 'xxxx.xxxx', 'xxxx.xxxx', 'xxxx.xxxx', 'xxxx.xxxx', 'xxox.xxxx', 'xxxx.xxxx', 'xxxx.xoxx', 'xxxx.xxxx', 'xxxx.xxxx', 'oooo.oooo'] },
  torchon: { m: L.ocre, t: .7, r: ['xxxxxxxxxx', 'xxxxxxxxxx', 'oooooooooo', 'xxxxxxxxxx', 'xxxxxxxxxx', 'xxxxxxxxxx', 'xxxxxxxxxx', 'oooooooooo', 'xxxxxxxxxx', 'x.x.x.x.x.'] },
  langes: { m: L.drap, t: .6, r: ['xxxxxxxx', 'xxxxxxxx', 'xxxxxxxx', 'xxxxxxxx', 'xxxxxxxx', 'xxxxxxxx', 'xxxxxxxx', 'xxxxxx..'] },
  tablier: { m: L.vert, t: .62, r: ['x........x', '.x..xx..x.', '..xxxxxx..', '..xxxxxx..', '.xxxxxxxx.', '.ooooooooo', '.xxxxxxxx.', '.xxoooxxx.', '.xxoxoxxx.', '.xxoooxxx.', '.xxxxxxxx.', '.xxxxxxxx.', '..xxxxxx..'] },
};
function linges(d: Deco, y: number, x0: number, x1: number, fl: (x: number) => number, l: readonly (readonly [number, string])[]) {
  for (const [x, nom] of l) { if (x < x0 - 2 || x > x1 + 2) continue; const c = COUPES[nom]!, w = c.r[0]!.length, z = Math.round(fl(x + (w >> 1))) - 1; c.r.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] !== '.') d.put(x + i, y - z + j, c.m, c.t - (r[i] === 'o' ? .24 : 0) - ((i * 2 + (j >> 1) + x) % 7 === 0 ? .1 : 0) - j / c.r.length * .1, 0, 0, z - j); }); for (const i of [1, w - 2]) for (let k = -1; k < 2; k++) d.put(x + i, y - z + k, M.bois, .6 - k * .1, 0, .2, z - k); }
}
function piquet(d: Deco, x: number, y: number, h: number) { d.under(x - 3, x + 4, y - 3, y + 2, .5, 3); d.box(x - 1, x + 2, y - 2, y, 0, h, M.poutre, { t: .52, vert: true }); d.box(x - 5, x + 6, y - 2, y, h - 7, h - 4, M.poutre, { t: .56 }); for (let i = 0; i < 5; i++) d.box(x - 3 + (i & 1), x + 4 - (i & 1), y - 1, y + 1, i, i + 1, M.gris, { t: .4 }); }
function cordes(d: Deco, R: Rng) {
  const c = P.corde, z = c.z;
  CORDES.forEach((r, i) => {
    const x1 = Math.round(bord(r.y)) + 1, m = r.mat; piquet(d, m, r.y, z + 9); nue(d, r.y - 1, m, x1, z + 1, R);
    // plus loin vers l'ouest, la même corde porte encore la lessive de quelqu'un
    const fin = [500, 498, 498][i]!; piquet(d, fin, r.y, z + 5); corde(d, r.y - 1, fin, z, m, z + 1, 5);
  });
  const fl = (i: number, a: number) => (x: number) => flechi(x, a, z, CORDES[i]!.mat, z + 1, 5);
  linges(d, CORDES[0]!.y - 1, 500, 586, fl(0, 500), [[529, 'chemisette'], [543, 'robe']]);
  linges(d, CORDES[1]!.y - 1, 498, 577, fl(1, 498), [[505, 'tablier'], [520, 'pantalon'], [534, 'chemisette'], [558, 'torchon']]);
  linges(d, CORDES[2]!.y - 1, 498, 568, fl(2, 498), [[506, 'langes'], [517, 'chemise'], [545, 'chaussette'], [551, 'chaussette']]);
  // la potence du passage : un fer mince, scellé dans la dernière maison, sur son arc. On marche derrière : une poutre cachait le visage
  const g = P.potence, fer = (x: number, z: number, t: number, nz = 0) => d.put(x, g.y - z, M.fer, t, 0, nz, z);
  for (let a = 0; a <= 40; a++) { const u = a / 40 * Math.PI / 2; fer(RU.x1 + Math.round(17 * Math.sin(u)), g.z - Math.round(17 * Math.cos(u)), .5); }
  for (let x = RU.x1; x < g.x + 5; x++) { fer(x, g.z, .36); fer(x, g.z + 1, .72, .8); } for (const [x, z] of [[5, 2], [6, 3], [6, 4], [5, 5], [4, 5], [3, 4]] as const) fer(g.x + x, g.z + z, .6); d.put(g.x, g.y - g.z + 1, M.fer, .7, 0, 0, g.z);
  // le mât du passage et sa corde nue
  const q = P.corde0; piquet(d, P.passage.mat, q.y, z + 11); nue(d, q.y - 1, RU.x1 - 1, P.passage.mat, z + 1, R); d.put(RU.x1 - 1, q.y - z - 1, M.fer, .7, 0, 0, z + 1);
}

// ───────────────────────── LA TROUÉE, LA TOUR, LA COURSIVE ─────────────────────────
function trouee(d: Deco) { // la passerelle encore debout où un couvreur a laissé son échelle
  const e = P.echelle, y = e.y, g = P.trouee; for (let x = g.x0 - 4; x < g.x1 + 2; x++) { const z = e.z - Math.round(Math.sin((x - g.x0) / (g.x1 - g.x0) * Math.PI) * 1.4) , j = x % 6 === 0; for (let yy = y - 4; yy < y + 4; yy++) d.put(x, yy - z, M.bois, (j ? .2 : .6) + grain(yy, x / 6 | 0, 7) + (yy === y - 4 ? .1 : 0), 0, .9, z); for (let k = 1; k <= 3; k++) d.put(x, y + 4 - z + k - 1, M.poutre, (j ? .2 : .42) - k * .06, 0, 0, z - k); }
  for (const s of [-3, 4]) { for (let x = g.x0; x <= g.x1; x += 15) for (let k = 0; k < 13; k++) d.put(x, y + s - e.z - k, M.poutre, .46, 0, .2, e.z + k); for (let x = g.x0; x <= g.x1; x++) { const u = ((x - g.x0) % 15) / 15; d.put(x, Math.round(y + s - e.z - 12 + Math.sin(u * Math.PI) * 2), M.paille, .5, 0, .6, e.z + 12); } }
  for (const s of [0, 1]) for (let k = 0; k < 15; k++) d.put(s ? g.x1 - 2 - k : g.x0 + 1 + k, y + 5 - e.z + 17 - k, M.poutre, .4, 0, 0, Math.max(0, e.z - 17 + k));
}
function tour(d: Deco) {
  const t = T, z0 = CO.z, p = t.porte, y = t.y; pan(d, y, t.x0, t.x1, z0 - 2, y, M.moellon, 91, { ap: 'moellon' });
  // une chaîne d'angle, une corniche, le départ d'un clocheton hors de l'image
  d.face(y + .2, t.x0, t.x0 + 9, z0, y, mur(M.pierre), (x, z) => { const l = 6 + ((z / 8 | 0) & 1) * 3; return x - t.x0 >= l ? null : { t: .6 + (noise(z / 8 | 0, 4, 3) - .5) * .2 - (z % 8 === 0 || x - t.x0 === l - 1 ? .3 : 0) + (z % 8 === 7 ? .1 : 0), nx: x === t.x0 ? -.6 : 0 }; }); d.box(t.x0 - 2, t.x1 + 2, y, y + 2, 147, 150, M.pierre, { t: .6 });
  // la porte est ouverte : au bout du couloir, le soleil
  const c = (p.x0 + p.x1 - 1) / 2, arc = (x: number, r: number) => Math.max(0, Math.abs(x - c) - r) * .8; d.face(y + .4, p.x0 - 5, p.x1 + 5, z0, p.z1 + 6, mur(M.pierre), (x, z) => x >= p.x0 && x < p.x1 && z <= p.z1 - arc(x, 6) || z > p.z1 + 5 - arc(x, 10) * .8 ? null : .66 + (fbm(x * .2, z * .2, 3) - .5) * .3 - ((z > p.z1 - 3 ? (x - p.x0) % 7 : z % 9) === 0 ? .28 : 0));
  // il est au fond du passage, pas dans le plan du mur : celui qui sort y entre pour de bon, et le linteau passe devant lui
  const creux = 16, vide = (x: number, z: number) => x >= p.x0 && x < p.x1 && z > z0 && z <= p.z1 - arc(x, 6); d.carve(p.x0, Math.floor(y - p.z1), p.x1, y - z0 + 1, (x, Y) => vide(x, Math.ceil(y + .4 - Y - .999)));
  d.face(y + .4 - creux, p.x0, p.x1, z0 - creux, p.z1 - creux, M.suie, (x, q) => { const z = q + creux; if (!vide(x, z)) return null; const u = Math.abs(x - c) / 7.5, v = (z - z0) / 30; if (u < 1 && v < 1 && (v < .75 || Math.hypot(u, (v - .75) * 4) < 1)) return { m: M.or, t: .56 + v * .4 - u * .3 }; return { t: .34 - Math.abs(x - c) * .02 + (Math.abs(x - c) < 9 ? .12 : 0) }; });
  // le battant, à demi rabattu : trois planches, deux pentures, et le chant du dessus que le soleil frise. Il est assez large pour qu'on s'y perche
  const b = t.battant, large = p.x0 - b.x0; for (let i = 0; i <= large; i++) { const x = p.x0 - i, Y = y + 3 + Math.round(i * .4); for (let z = z0; z < b.z; z++) { const fer = z === b.z - 7 || z === z0 + 7; d.put(x, Y - z, fer && i < large - 1 ? M.fer : M.bois, fer && i < large - 1 ? .34 : .17 + grain(z, i >> 2, 5) - (i % 4 === 3 ? .1 : 0) + (i === large ? .45 : 0) - (z === b.z - 1 ? .16 : 0), .3, 0, z); } d.put(x, Y - b.z, M.bois, .86 - (i % 4 === 3 ? .1 : 0), 0, .9, b.z); }
  baie(d, y, t.baie.x0, t.baie.x1, t.baie.z0, t.baie.z1, 97, M.bois, 1);
}
function coursive(d: Deco, R: Rng) {
  const z = CO.z, ep = 4; let sd = 0;
  // platelage : des planches en travers, de longueurs inégales, quelques-unes neuves
  for (let y = CO.y0; y < CO.y1;) { const h = R.int(4, 6), dx = R.int(-1, 2), t0 = .5 + R.range(-.1, .12), m = R.chance(.16) ? M.bois : M.gris; sd++; for (let j = 0; j < h && y < CO.y1; j++, y++) { const a = Math.round(bord(y)); for (let x = a - (j ? dx : dx); x < a + CO.large; x++) d.put(x, y - z, m, t0 + grain(x, j, sd) + (j === 0 ? .1 : j === h - 1 ? -.34 : 0) - (x === a - dx ? .14 : 0) - ((x - a === 3 || x - a === CO.large - 5) && j === 1 ? .36 : 0) + .1 * smooth(12, 0, Math.abs(x - a - 14)), 0, .96, z); } }
  const a1 = Math.round(bord(CO.y1)); d.face(CO.y1, a1 - 1, a1 + CO.large, z - ep, z, M.poutre, (x, q) => .5 + grain(x, q, 4) + (q === z ? .16 : 0));
  // paliers, bouts d'échelle sciés net, poteaux
  P.paliers.forEach(i => { // des lattes espacées : on voit au travers celui qui passe dessous
    const c = CORDES[i]!, y = c.y, ax = Math.round(c.axe), x1 = Math.round(bord(y)) + 2; for (let yy = y - P.palier; yy < y; yy++) for (let x = ax - 14; x < x1; x++) { const u = (x - ax + 14) % 6; if (u > 3 && yy > y - P.palier + 1 && yy < y - 2) continue; d.put(x, yy - z, M.gris, .54 + grain(yy, x / 6 | 0, 11 + i) - (u === 3 ? .16 : u > 3 ? .24 : 0) + (yy === y - P.palier ? .1 : 0) - (yy === y - 1 ? .06 : 0), 0, .96, z); } d.face(y, ax - 14, x1, z - 3, z, M.poutre, (x, q) => .52 + grain(x, q, 5) + (q === z ? .16 : 0) - (x === ax - 14 ? .1 : 0));
    for (const s of [-1, 1]) for (let q = P.scie; q <= z + 15; q++) for (let k = -1; k <= 1; k++) { const x = ax + s * (q > z + 9 ? 9 + (q - z - 9 >> 1) : 9) + k; d.put(x, y + 2 - q, M.bois, q <= P.scie + 1 ? .98 : .6 + grain(q, x, 3) + (k === -1 ? .12 : k === 1 ? -.16 : 0) + (q === z + 15 ? .2 : 0), k * .4, q === z + 15 ? .7 : 0, q); }
    for (const q of [68, 80]) for (let x = ax - 8; x <= ax + 8; x++) for (let k = 0; k < 3; k++) d.put(x, y + 2 - q - k + 1, M.bois, [.36, .56, .74][k]! + grain(x, q, 2), 0, [0, .2, .6][k]!, q + k - 1);
  });
  for (const { y } of CORDES) {
    const px = Math.round(bord(y)); d.under(px - 3, px + 4, y - 3, y + 2, .5, 3); d.box(px - 1, px + 3, y - 3, y, 0, z - 3, M.poutre, { t: .46, vert: true }); for (let k = 0; k < 13; k++) for (let w = 0; w < 2; w++) d.put(px - 2 - k + w, y + 1 - (z - 16 + k), M.poutre, .44 + (w ? -.1 : .06), 0, .2, z - 16 + k);
  }
  // garde-corps côté vide, ouvert devant chaque palier ; il en manque un morceau
  const haut = P.paliers.map(i => CORDES[i]!), ouvert = (y: number) => haut.some(c => y > c.y - P.palier - 3 && y < c.y + 1) || y > 306 && y < 330; for (let y = CO.y0 + 2; y < CO.y1; y++) { const x = Math.round(bord(y)); if (!ouvert(y)) { const lz = z + 14; d.put(x, y - lz, M.bois, .7, 0, .7, lz); d.put(x + 1, y - lz, M.bois, .46, .5, .4, lz); if (y % 3) d.put(x, y - lz + 7, M.bois, .46, 0, .3, lz - 7); } if (y % 17 === 0 && !ouvert(y) || haut.some(c => y === c.y + 1 || y === c.y - P.palier - 3)) for (let k = 0; k < 16; k++) for (let i = 0; i < 2; i++) d.put(x + i, y - z - k, M.poutre, .54 - i * .16 + (k === 15 ? .2 : 0), i ? .4 : -.4, k === 15 ? .8 : 0, z + k); }
  // sous la coursive : des échelles sciées en bûchettes, rangées bout vers nous (couchées, elles passaient pour des marches), et la scie
  d.under(660, 700, 380, 393, .5, 4); const RONDIN = ['.oooo.', 'ollllo', 'olrrlo', 'olrllo', 'ollllo', '.oooo.'];
  [[664, 0, 5], [667, 5, 4], [670, 10, 3]].forEach(([x0, q, n], r) => { for (let i = 0; i < n!; i++) RONDIN.forEach((l, j) => { [...l].forEach((c, k) => { if (c !== '.') d.put(x0! + i * 6 + k, 390 - q! - 5 + j, c === 'l' ? M.paille : M.bois, (c === 'o' ? .26 : c === 'r' ? .62 : .8) - (i * 7 + r * 5) % 3 * .07, 0, j === 0 ? .5 : .15, q! + 5 - j); }); }); });
  d.sprite(672, 391, 16, ['...........bb.', 'ffffffffffbbbb', '.fffffffffb..b', '..f.f.f.f.bbbb'], { f: [M.fer, .8], b: [M.bois, .66] });
  for (let i = 0; i < 40; i++) d.put(R.int(660, 700), R.int(385, 393), M.paille, R.range(.5, .9), 0, .95, 0);
}
/** Le toit voisin, à hauteur de coursive : trois chaises tournées vers le soleil, un repas, une lessive en plein jour. */
function voisin(d: Deco, R: Rng) {
  const z = P.voisin.z, y1 = P.voisin.y, x0 = (y: number) => Math.round(bord(y)) + CO.large, sol = dalles(17, 9, .3, R, 1.7);
  for (let y = T.y; y < y1; y++) for (let x = x0(y); x < P.w; x++) { const q = sol(x, y); let t = .52 + (q.id - .5) * .16 + (fbm(x * .05, y * .07, 33, 3) - .5) * .36; if (q.e < 1.4) t = .2; else if (q.e < 2.8) t += q.haut ? .1 : -.08; d.put(x, y - z, M.chaux, t, 0, .95, z); }
  // muret mitoyen, qui file le long de la coursive ; muret nord sur le vide
  for (let y = T.y; y < y1; y++) { const x = x0(y); for (let i = 0; i < 5; i++) d.put(x + i, y - z - 8, M.pierre, .68 - (i === 4 ? .2 : 0) + (i === 0 ? .1 : 0) - (y % 21 === 0 ? .26 : 0) + (noise(i, y * .3, 4) - .5) * .2, 0, .95, z + 8); for (let q = 1; q < 8; q++) d.put(x + 5, y - z - q, M.chaux, .3, .8, 0, z + q); }
  for (let x = T.x1; x < P.w; x++) { for (let q = 1; q <= 9; q++) d.put(x, T.y + 3 - z - q, M.chaux, .44 + (fbm(x * .2, q * .3, 8) - .5) * .2, 0, 0, z + q); for (let y = T.y - 2; y <= T.y + 2; y++) d.put(x, y + 1 - z - 9, M.pierre, .72 - (x % 19 === 0 ? .24 : 0) + (noise(x * .3, y, 4) - .5) * .2, 0, .95, z + 9); }
  // façade sud
  const xs = x0(y1); pan(d, y1, xs, P.w, 0, z, M.ocre, 95, { chaine: true }); d.box(xs - 1, P.w, y1 - 4, y1 + 2, z + 1, z + 5, M.pierre, { t: .56 }); volets(d, y1, 734, 758, 44, 78, M.bois, 23); d.contact(xs - 28, P.w, y1, 6, .45);
  // chaises : dossier vers nous, on ne voit que leur attente
  const ch = (x: number, y: number, h: number, m: Mat) => { d.under(x - 5, x + 6, y - 5, y + 1, .55, 3); for (const s of [-1, 1]) { d.box(x + s * 5 - 1, x + s * 5 + 1, y - 1, y, z, z + h, m, { t: .52, vert: true }); d.box(x + s * 5 - 1, x + s * 5 + 1, y - 9, y - 8, z, z + 9, m, { t: .4, vert: true }); } d.box(x - 5, x + 6, y - 9, y, z + 8, z + 10, m, { t: .5 }); for (const q of [h - 3, h - 8]) d.box(x - 4, x + 5, y - 1, y, z + q, z + q + 2, m, { t: .58 }); };
  ch(778, 196, 23, M.bois); ch(794, 199, 22, M.gris); ch(766, 204, 16, M.bois);
  for (let j = 0; j < 13; j++) for (let i = 0; i < 9; i++) d.put(790 + i, 199 - z - 21 + j + (i > 6 ? 1 : 0), M.grenat, .58 - (i % 4 === 0 ? .16 : 0), 0, .1, z + 21 - j); // un châle resté sur le dossier
  // la table basse, la nappe, trois bols
  d.under(772, 798, 226, 238, .5, 4); d.box(772, 798, 226, 238, z + 7, z + 9, M.bois, { t: .5 }); for (const x of [774, 794]) d.box(x, x + 2, 237, 238, z, z + 7, M.bois, { t: .4, vert: true }); for (const [x, y] of [[778, 230], [786, 234], [792, 229]] as const) d.lathe(x, y, z + 9, [1, 2, 3], M.cuite, { t: .6, open: M.suie }); 
  // jarres et potager mort contre le muret
  for (const [x, y, r] of [[744, 178, 5], [732, 186, 4], [746, 262, 5]] as const) { d.under(x - r, x + r, y - 3, y + 2, .5, 3); d.lathe(x, y, z, [r - 2, r - 1, r, r, r, r, r - 1, r - 2, r - 2, r - 1], M.cuite, { t: .5, open: M.suie, bands: [6] }); }
  for (let i = 0; i < 4; i++) { const y = 286 + i * 20, x = x0(y) + 9; d.box(x, x + 13, y - 7, y, z, z + 6, M.bois, { t: .44 }); d.flat(z + 6, x + 1, x + 12, y - 6, y - 1, M.suie, () => .3); for (let k = 0; k < 4; k++) { const h = R.int(6, 15), bx = x + 2 + k * 3; for (let q = 0; q < h; q++) d.put(bx + Math.round(Math.sin(q * .4 + k) * 1.2), y - 3 - z - 6 - q, q % 5 === 4 ? M.paille : M.feuille, .3 + q / h * .34, 0, .3, z + 6 + q); } }
  // la lessive du toit, en plein soleil
  const ly = 262, a = 758; d.box(a, a + 2, ly - 1, ly, z, z + 48, M.poutre, { t: .5, vert: true }); const fl = (x: number) => flechi(x, a, z + 46, 822, z + 46, 7); corde(d, ly - 1, a, z + 46, 822, z + 46, 7); linges(d, ly - 1, a, 822, fl, [[763, 'chemise'], [779, 'robe'], [792, 'torchon']]);
  const lz = 318; d.box(746, 748, lz - 1, lz, z, z + 44, M.poutre, { t: .5, vert: true }); const f2 = (x: number) => flechi(x, 746, z + 42, 830, z + 42, 6); corde(d, lz - 1, 746, z + 42, 830, z + 42, 6); linges(d, lz - 1, 746, 830, f2, [[752, 'langes'], [763, 'langes'], [774, 'pantalon'], [788, 'chemise']]);
}

/** Tournesols secs, plantés en caisses contre le rebord : ils regardent tous le soleil. Bancs, cages, pots du bord ouest. */
function vie(d: Deco, R: Rng) {
  const caisse = (x0: number, x1: number, y: number, h: number) => { d.under(x0, x1, y - 6, y, .5, 3); d.box(x0, x1, y - 8, y, 0, 7, M.bois, { t: .44 }); d.flat(7, x0 + 1, x1 - 1, y - 7, y - 1, M.suie, (x, yy) => .3 + (noise(x * .7, yy, 3) - .5) * .3); for (let x = x0 + 3; x < x1 - 2; x += R.int(5, 8)) { const H = h + R.int(-5, 5), inc = R.range(-.12, .12); for (let q = 0; q < H; q++) d.put(x + inc * q, y - 4 - 7 - q, M.paille, .34 + q / H * .2, 0, .2, 7 + q); for (const s of [-1, 1]) for (let i = 1; i < 4; i++) d.put(x + s * i + inc * H * .5, y - 4 - 7 - (H * .5 | 0) + (i >> 1), M.feuille, .4, 0, .4, 7 + (H * .5 | 0)); const cx = Math.round(x + inc * H), z = 7 + H; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const q = Math.hypot(i, j); if (q < 3.5) d.put(cx + i, y - 4 - z - j, q > 2.3 ? M.paille : M.poutre, q > 2.3 ? .44 + (j > 0 ? .3 : 0) + ((i + j) & 1 ? .1 : 0) : .3, i * .2, q > 2.3 && j > 1 ? .8 : .1, z + j); } } };
  caisse(376, 392, N + 12, 15); caisse(420, 434, N + 12, 13); caisse(556, 569, N + 12, 11);
  // contre le mur de la dernière maison, au bout du toit : un banc, des pots, une cage à lapins vide
  d.under(342, 354, 214, 262, .5, 4); d.box(342, 353, 214, 262, 9, 12, M.gris, { t: .52 }); for (const y of [218, 260]) d.box(343, 352, y - 2, y, 0, 9, M.poutre, { t: .4 }); d.box(343, 351, 226, 240, 12, 15, M.indigo, { t: .5 });
  for (const [x, y, r] of [[347, 200, 5], [349, 188, 4], [348, 276, 5]] as const) { d.under(x - r, x + r, y - 3, y + 2, .5, 3); d.lathe(x, y, 0, [r - 1, r, r, r + 1, r + 1], M.cuite, { t: .52, open: M.suie }); for (let k = 0; k < 7; k++) for (let q = 0; q < 6 + (k * 3) % 6; q++) d.put(x + Math.round((k - 3) * q * .16), y - 5 - q, q > 5 ? M.paille : M.feuille, .32 + q * .05, (k - 3) * .2, .3, 5 + q); }
}

// ───────────────────────── SOLEIL ─────────────────────────
/** Contre-jour : tout bord supérieur ou tourné vers le soleil, devant plus lointain que lui, accroche un liseré. On lui donne une normale vers le ciel. */
function lisere(d: Deco): Set<number> {
  const bords = new Set<number>(), g = d.s.geo.data, a = d.s.albedo.data, em = d.s.mat.data; for (let y = 1; y < P.sud; y++) for (let x = 1; x < d.w - 1; x++) {
    const i = y * d.w + x; if (!a[i * 4 + 3] || d.zAt(x, y) < 2 || g[i * 4 + 1]! > 230 || em[i * 4]! > 100) continue; const w = d.wyAt(x, y), loin = (X: number, Y: number) => !a[(Y * d.w + X) * 4 + 3] || d.wyAt(X, Y) < w - 4;
    if (loin(x, y - 1) || (loin(x + 1, y) && (y & 3))) bords.add(i);
  }
  for (const i of bords) { g[i * 4] = 128; g[i * 4 + 1] = 250; } return bords;
}
/** Le soleil rase le sol : chaque pixel remonte son rayon jusqu'aux silhouettes qui le coupent. R = lumière directe. */
function masque(d: Deco, bords: Set<number>): Pixels {
  const out: Pixels = { w: d.w, h: d.h, data: new Uint8ClampedArray(d.w * d.h * 4) }, kx = SOLEIL.x / -SOLEIL.y, kz = SOLEIL.z / -SOLEIL.y, plein = (x: number, r: number) => { x = Math.round(x); r = Math.round(r); return x >= 0 && x < d.w && r >= 0 && r < d.h && d.s.albedo.data[(r * d.w + x) * 4 + 3]! > 0; };
  type Ecran = readonly [number, (x: number, z: number) => boolean];
  const zv = P.voisin.z, vrai = EF.vrai, e = P.echelle, p = T.porte, axe = (p.x0 + p.x1 - 1) / 2, bois = (x0: number, x1: number, z1: number, z0 = 0) => (x: number, z: number) => x >= x0 && x <= x1 && z >= z0 && z <= z1, ecrans: Ecran[] = [
    // la silhouette des maisons d'en face est celle qu'on voit, à sa vraie distance
    // ; entre les deux, la brèche est un peu plus large qu'elle n'en a l'air : son rai de soleil tombe juste sur les planches de la venelle
    [vrai, (x, z) => x < P.trouee.x0 && x > 345 && (x < EF.a.x1 || x >= EF.b.x0 + 27) && plein(x, vrai - z) && vrai - z < N - 4],
    [RU.y, bois(-99, RU.x1, RU.z)], [RU.faite.y, bois(-99, RU.mitoyen, RU.faite.z + 6)], [RU.faite.y, bois(RU.mitoyen, RU.x1 + 3, RU.faite.z - 4)],
    [T.y, (x, z) => x >= T.x0 && x < T.x1 && !(x >= p.x0 && x < p.x1 && z > CO.z && z < p.z1 - Math.max(0, Math.abs(x - axe) - 6) * .8) || x >= T.x1 && z < P.voisin.z + 9 || x >= T.x0 && z < CO.z],
    [e.y, (x, z) => x > P.trouee.x0 - 4 && x < P.trouee.x1 && z > e.z - 3 && z < e.z],
    // l'échelle : couchée sur le sol, étirée quatre fois
    [e.y, (x, z) => { const u = Math.abs(x - e.x), v = z - e.z; return v >= 0 && v < e.h && u < e.demi && (u > 7.2 || (v + 6) % 12 < 1.7 || (v + 6) % 12 > 10.3); }],
    [N - 2, bois(RU.x1, 596, 5)], [P.voisin.y, bois(Math.round(bord(P.voisin.y)) + CO.large, P.w, P.voisin.z + 5)],
    ...CORDES.flatMap(c => [[c.y - 1, bois(c.mat - 1, c.mat + 2, P.corde.z + 9)], [c.y - 1, bois(Math.round(bord(c.y)) - 1, Math.round(bord(c.y)) + 3, CO.z)], [c.y, (x: number, z: number) => Math.abs(z - P.corde.z - 1) < .6 && x > c.mat && x < bord(c.y)]] as Ecran[]),
    [P.potence.y, bois(RU.x1, P.potence.x + 5, P.potence.z + 2, P.potence.z)],
    [P.corde0.y - 1, bois(P.passage.mat - 1, P.passage.mat + 2, P.corde.z + 11)],
    [N + 8, (x, z) => [[376, 392], [420, 434], [556, 569]].some(([a, b]) => x >= a! && x < b! && (z < 7 || z < 24 && (x - a!) % 6 < 1.2 || z > 18 && z < 25 && (x - a! + 3) % 6 < 4.5))],
    [262, bois(342, 353, 12)], [200, bois(342, 352, 12)], [276, bois(343, 353, 12)],
    [196, (x, z) => z > zv && [[778, 23], [794, 22], [766, 16]].some(([c, h]) => Math.abs(x - c!) < 6 && z < zv + h! && (Math.abs(x - c!) > 4 || z > zv + h! - 10 || z > zv + 8 && z < zv + 11))], [238, bois(772, 798, zv + 12, zv + 7)],
  ];
  // le linge laisse passer un peu de jour, coloré ; ici, une demi-lumière
  const linge: Ecran[] = CORDES.map(c => [c.y - 1, (x, z) => x > 498 && x < c.mat && z > P.corde.z - 21 && z < P.corde.z - 4 && plein(x, c.y - 1 - z) && d.s.mat.data[(Math.round(c.y - 1 - z) * d.w + Math.round(x)) * 4]! > 100] as Ecran);
  const paliers = P.paliers.map(i => CORDES[i]!).map(c => ({ x0: Math.round(c.axe) - 14, y0: c.y - P.palier, y1: c.y }));
  const lum = (x: number, y: number, z: number) => {
    for (const [Y, ok] of ecrans) { const t = y - Y; if (t > .6 && ok(x + kx * t, z + kz * t)) return 0; }
    if (z < CO.z - 1) { const t = (CO.z - z) / kz, X = x + kx * t, Y = y - t; if (Y > CO.y0 && Y < CO.y1 && X >= bord(Y) - 1) return 0; if (paliers.some(p2 => X >= p2.x0 && X < bord(Y) && Y >= p2.y0 && Y < p2.y1 && (X - p2.x0) % 6 < 4)) return 0; }
    let v = 1; for (const [Y, ok] of linge) { const t = y - Y; if (t > .6 && ok(x + kx * t, z + kz * t)) v *= .4; } return v;
  };
  for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) {
    const i = (y * d.w + x) * 4; out.data[i + 3] = 255; if (!d.s.albedo.data[i + 3]) continue; const z = d.zAt(x, y), wy = d.wyAt(x, y), trou = x >= TR.x0 && x < TR.x1 && y > TR.y0 + 1 || x >= V.x0 && x < V.x1 && y >= N && y < TR.y0 && z < 1;
    if (bords.has(y * d.w + x)) { out.data[i] = x < RU.x1 && y > 160 || trou ? 0 : 255; continue; } if (trou || Math.abs(wy - N) < 3 && z > 0 && x < T.x0 && y < N - 6) continue; // en face, on ne voit que des murs à l'ombre
    if (d.s.geo.data[i + 1]! < 150 && wy > 0) continue; // face au sud : jamais éclairée
    let n = 0; for (const [a, b] of [[-.3, -.3], [.3, -.3], [-.3, .3], [.3, .3]] as const) n += lum(x + a, wy + b, z); out.data[i] = 255 * n / 4;
  }
  return out;
}

export function toits(): Deco { const d = new Deco(P.w, P.h); sols(d, rng(31)); vide(d); venelle(d); tapis(d); ruelle(d, rng(19)); enFace(d); trouee(d); tour(d); voisin(d, rng(57)); coursive(d, rng(45)); passerelleTombee(d); cordes(d, rng(83)); vie(d, rng(66)); return d; }

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!process.argv.includes('--decor')) { savePng(ciel(), join(OUT, 'toits.sky.png')); savePng(disque(), join(OUT, 'toits.sun_disc.png')); savePng(loin(), join(OUT, 'toits.far.png')); savePng(milieu(), join(OUT, 'toits.mid.png')); savePng(proche(), join(OUT, 'toits.near.png')); }
  const d = toits(), bords = lisere(d); saveSurface(d.s, join(OUT, 'toits')); savePng(masque(d, bords), join(OUT, 'toits.sun.png'));
}
