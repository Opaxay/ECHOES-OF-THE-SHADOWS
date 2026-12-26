/** Peintre de LA FENÊTRE. Cotes : src/levels/fenetre.room.ts. Pays et pinceaux : plaine.ts. L'herbe de la plaine se raccorde à elle-même tous les `BANDE.by` px : on y marche sans fin. */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Pixels } from '../../src/core/types';
import { abrite, AXE, BANDE, CADRE, FLAMME, FOULE, LAMPE_FOULE, LARGE, petite, PLACE, PLAINE, porte, SOIR } from '../../src/levels/fenetre.room';
import { type Col, hex, type Mat, Painter, ramp, rng, savePng, saveSurface } from '../paint/kit';
import { Toile } from './dehors';
import { VIVANTS } from '../../src/levels/fenetre.gens';
import { type Charge, corps } from '../../src/levels/plaine.corps';
import { brins, ciel, debout, type Decoupe, decouper, enMarche, herbe, MORTE, naitre, Nuit, VERTE } from './plaine';
import { clamp01, fbm, noise, smooth } from './seuil.brushes';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '../../public/art/rooms');
const PEINT = ramp('2a1424 4a2030 74303a a04a44 c87258 eca884'), BLANC = ramp('3a2a3c 64485a 94707a c4a094 e8ccb0 fff0d0'), PLI = ramp('241a28 463040 6c4a4a 987054 c49a6c e6c794'), SAC = ramp('1c1626 342a3a 54444c 7c6860 a48e78'), CIEL_PEINT = ramp('1a2040 283a64 3c5c88 6488a4 9cb8bc');
const FLEURS: Col[] = [hex('b8d0f0'), hex('e8e4f4'), hex('90a8e0'), hex('e0a8c0')];

/** Un bruit qui se raccorde tous les `by` px : fondu de lui-même sur lui-même. */
const boucle = (y: number, f: (y: number) => number) => { const v = ((y % BANDE.by) + BANDE.by) % BANDE.by, w = v / BANDE.by, a = 1 - w; return .5 + ((f(v) - .5) * a + (f(v - BANDE.by) - .5) * w) / Math.hypot(a, w); };
/** L'éventail : la même pente à toutes les hauteurs, sinon la bande ne se raccorderait pas. */
const pente = (x: number) => (x - AXE) / 520;

/** La plaine nue. Rien n'y pousse, sauf dans la seule ombre. */
function plaine(d: Painter) {
  const R = rng(66), r = PLAINE, vert = new Uint8Array(r.w * r.h); for (let y = 0; y < r.h; y++) for (let x = AXE - 260; x < AXE + 200; x++) vert[y * r.w + x] = abrite(x, y);
  const v = (x: number, y: number) => x >= 0 && y >= 0 && x < r.w && y < r.h && vert[(y | 0) * r.w + (x | 0)]! > 0;
  const pix = (x: number, y: number, m: readonly Col[], t: number, dither: number) => { if (x >= 0 && x < r.w && y >= 0 && y < r.h) d.put(x, y, { ramp: m, dither }, clamp01(t), 0, 1, 0); };
  for (let x = 0; x < r.w; x++) { const p = pente(x); for (let y = 0; y < r.h; y++) {
    const la = v(x, y), meche = boucle(y, q => fbm((x - p * q) * .09, q * .022, 661, 3)) - .5, large = boucle(y, q => fbm(x * .014, q * .02, 662, 3)) - .5; pix(x, y, la ? VERTE : MORTE, (la ? .38 : .60) + meche * .62 + large * .62, .6);
  } }
  // les brins : tirés une fois, posés à chaque passage
  const n = r.w * BANDE.by / 9; for (let i = 0; i < n; i++) {
    const x = R() * r.w, y0 = R() * BANDE.by, l = 2 + Math.round(4 * R()), dir = pente(x) + (R() - .5) * .5, t = R() * .42, touffe = R() < .012;
    for (let k = 0; k < 3; k++) { const y = y0 + k * BANDE.by, la = v(x, y), m = la ? VERTE : MORTE, b = (la ? .36 : .48) + t; pix(Math.round(x), Math.round(y) - 1, m, b - .26, 0); for (let j = 0; j <= l; j++) pix(Math.round(x + dir * j), Math.round(y) + j, m, b + .28 * j / l, .2);
      if (touffe) for (let q = -5; q <= 5; q++) for (let j = 0; j < 7 - Math.abs(q) * .8; j++) pix(Math.round(x + q * (1 + j * .12) + dir * j), Math.round(y) + j, m, b - .22 + j * .08, .3); }
  }
  // les fleurs n'ont tenu que là
  for (let i = 0; i < 900; i++) { const x = AXE - 90 + R() * 160, y0 = R() * r.h, c = R.pick(FLEURS); if (noise(x * .05, (y0 % BANDE.by) * .06, 9) < .5) continue; const y = y0 < 700 ? y0 % BANDE.by : y0; for (let k = 0; k < R.int(1, 4); k++) { const X = Math.round(x + R.range(-5, 5)), Y0 = Math.round(y + R.range(-3, 3)); for (const Y of y0 < 700 ? [Y0, Y0 + BANDE.by] : [Y0]) if (v(X, Y) && v(X + 1, Y + 1) && v(X - 1, Y)) { d.put(X, Y, { ramp: [c], emit: .05 }, 0, 0, 1, 0); d.shade(X, Y + 1, .6); } } }
  return v;
}

/** Ce qui se dresse là : du bois peint pour être vu de loin, d'un seul côté. */
function cadre(d: Painter) {
  const { x: X, y: Y, demi: g, h: H, appui: a, haut: t } = CADRE, f = FLAMME.z;
  const put = (u: number, z: number, m: Mat, k: number, nx = 0, nz = .05, y = Y) => { d.put(X + u, y - 1 - z, m, clamp01(k), nx, nz, z); };
  /** ce que la flamme lèche : l'arête tournée vers elle */
  const feu = (u: number, z: number) => Math.exp(-Math.hypot(u, z - f) / 30);
  // derrière : deux planches de contreplaqué, le haut encore bleu d'un vieux ciel peint
  const planche = (u0: number, u1: number, h: number, penche: number, s: number) => { for (let z = 0; z < h; z++) for (let u = u0; u < u1; u++) {
    const e = u + Math.round(penche * z), q = u - u0, veine = noise(u * .11, z * .9 + 6 * noise(u * .03, z * .02, s), s) - .5, bleu = z > h * .52 + 36 * (fbm(u * .12, z * .05, s + 2) - .5) && noise(u * .4, z * .4, s + 5) > .24, chant = q === 0 || u === u1 - 1 || z === h - 1; if (z === h - 1 && noise(u * .6, 1, s) > .7) continue;
    put(e, z, bleu ? { ramp: CIEL_PEINT, dither: .6 } : { ramp: PLI, dither: .6 }, chant ? .8 : bleu ? .46 + (fbm(u * .06, z * .1, s + 3) - .5) * .9 : .42 + veine * .5 + (z % 31 < 2 ? -.2 : 0), q === 0 ? -.5 : u === u1 - 1 ? .5 : 0, z === h - 1 ? .7 : 0, Y - 9); } };
  planche(-62, -27, 78, .05, 11); planche(23, 60, 64, -.03, 12);
  const bois = (u: number, z: number, s: number) => (noise(u * .5, z * .09, s) - .5) * .5, ecaille = (u: number, z: number) => fbm(u * .16, z * .12, 21, 3) > .60;
  for (let z = 0; z < H; z++) for (let u = -g - 3; u <= g + 3; u++) {
    const A = Math.abs(u), s = Math.sign(u), mont = A <= g && A > g - 7, lint = z >= H - 10 && A <= g + 1, corni = z >= H - 3, trav = z >= t && z < t + 4 && A < g - 6, petits = z >= t + 4 && z < H - 10 && A < g - 6 && (A < 2 || z === t + 16 || z === t + 15), panneau = z >= 5 && z < a - 4 && A < g - 6, seuil = z >= a - 4 && z < a; if (!(mont || lint || corni || trav || petits || panneau || seuil)) continue;
    const k = feu(u, z), chaud = (n: number) => .55 * n * k, brut = ecaille(u, z), m = (r: readonly Col[], e = 0): Mat => ({ ramp: brut ? PLI : r, dither: .45, emit: e });
    if (corni) put(u, z, m(BLANC), .78 + bois(u, z, 3), 0, z === H - 1 ? .8 : 0);
    else if (seuil) put(u, z, m(BLANC, chaud(z === a - 1 ? 1.4 : .3)), z === a - 1 ? .95 : .48 + bois(z, u, 4), 0, z === a - 1 ? .85 : 0);
    else if (lint) put(u, z, m(PEINT, chaud(z === H - 10 ? 1 : 0)), (z === H - 10 ? .72 : .46) + bois(z, u, 5) - (z === H - 4 ? .2 : 0), 0, z === H - 10 ? -.6 : 0);
    else if (mont) { const dedans = A === g - 6, dehors = A === g; put(u, z, m(PEINT, chaud(dedans && z >= a ? 1.6 : .15)), (dedans ? .82 : dehors ? .3 : .48) + bois(u, z, 6) - (A === g - 3 ? .16 : 0), dedans ? -s * .8 : dehors ? s * .6 : 0); }
    else if (trav) put(u, z, m(BLANC, chaud(z === t ? 1.6 : .2)), (z === t ? .9 : .52) + bois(z, u, 7), 0, z === t ? -.7 : z === t + 3 ? .6 : 0);
    else if (petits) put(u, z, m(BLANC, chaud(.9)), .56 + bois(u, z, 8));
    else { const bordure = z < 8 || z > a - 8 || A > g - 10, faux = z === 8 || z === a - 8 || A === g - 10; put(u, z, { ramp: PEINT, dither: .5 }, faux ? .18 : bordure ? .46 + bois(u, z, 9) : .34 + bois(u + 200, z, 10)); }
  }
  // deux sacs de sable tiennent les pieds, comme au théâtre
  for (const s of [-1, 1]) for (let z = 0; z < 10; z++) for (let u = -9; u <= 9; u++) { const q = Math.hypot(u / 9.5, (z - 3) / 7); if (q < 1) put(s * (g + 6) + u, z, { ramp: SAC, dither: .5 }, .5 + (z - 4) * .05 - q * .18 + (noise(u * .4, z * .5, 14) - .5) * .4, u / 11, .3 + z * .05, Y + 3); }
}

/** Le même endroit, le soir. Autour de lui l'herbe est morte ; elle n'est restée verte que derrière le dessin. */
function soir(d: Painter) {
  const nuit = new Nuit(LARGE.w, LARGE.h), S = SOIR, R = rng(67), haut = (x: number) => Math.round(S.y + S.crete + 2.6 * Math.sin((x - S.x) * .019 + 1) + 1.4 * Math.sin((x - S.x) * .05)); for (let y = CADRE.y; y < S.h; y++) for (let x = CADRE.x - 90; x < CADRE.x + 60; x++) if (petite(x, y)) nuit.m[y * LARGE.w + x] = 1;
  // l'herbe couchée là où quelqu'un est resté
  const reste = (x: number, y: number) => { const a = Math.hypot((x - PLACE.x) / 26, (y - PLACE.y) / 10) + (fbm(x * .12, y * .16, 31) - .5) * .7; return a < 1 ? .8 : 0; };
  herbe(d, { x: S.x, y: S.y, w: S.w, h: S.h }, { x: CADRE.x, y: S.crete - 60 }, haut, nuit, R, 670, () => true, reste); brins(d, S.x, S.x + S.w, haut, R); for (let x = S.x; x < S.x + S.w; x++) for (let y = haut(x) - 4; y <= haut(x); y++) if (d.s.albedo.data[(y * d.w + x) * 4 + 3]) d.setMat(x, y, { emit: 0 });
  d.contact(CADRE.x - CADRE.demi - 8, CADRE.x + CADRE.demi + 9, CADRE.y, 5, .45); cadre(d);
}

/** Ceux qui marchent. `VIVANTS` (fenetre.gens.ts) sont de ceux-là, à leur place : le lieu les fait bouger, on ne les peint pas. */
interface Marcheur { x: number; y: number; s: number; forme: number; face: 1 | -1; charge?: Charge; c: Decoupe }
export function gens(R: ReturnType<typeof rng>): Marcheur[] {
  const F = FOULE, l: Marcheur[] = [], CHARGES = ['ballot', 'baton', 'valise', 'matelas', 'cage', 'chaise'] as const;
  for (let i = 0; i < 900 && l.length < 58; i++) {
    const q = R() ** 1.25, y = F.y + F.crete + 5 + q * 168, x = F.x + 12 + R() * (F.w - 24), s = .26 + .98 * q, e = 15 + 34 * q; if (l.some(g => Math.hypot(g.x - x, (g.y - y) * 2.1) < e)) continue; const face = R.chance(.5) ? 1 : -1, forme = R.int(10, 19), charge = s > .75 && R.chance(.3) ? R.pick(CHARGES) : undefined;
    l.push({ x: Math.round(x), y: Math.round(y), s, forme, face, charge, c: enMarche(decouper(naitre('voisin', forme, 1.25 * s, 'ecoute', 0, { facing: face })), { talon: face, charge }) });
  }
  return l;
}
/** Rien que son relief : l'ombre qu'il fait à la lampe. */
function dresse(d: Painter, c: Decoupe, x: number, y: number) { const { surface: { albedo: a, geo: q }, ax } = corps(c); for (let j = 0; j < a.h; j++) for (let i = 0; i < a.w; i++) { const X = x - ax + i, Y = y - a.h + j, o = (j * a.w + i) * 4; if (a.data[o + 3] && X >= 0 && X < d.w && Y >= 0 && Y < d.h) d.s.geo.data[(Y * d.w + X) * 4 + 2] = q.data[o + 2]!; } }
/** Tous, de dos. L'herbe est verte sous leurs ombres d'avant : elles n'avaient jamais bougé. */
function foule(d: Painter) {
  const F = FOULE, R = rng(68), l = gens(R), nuit = new Nuit(LARGE.w, LARGE.h), haut = (x: number) => Math.round(F.y + F.crete + 3 * Math.sin((x - F.x) * .014) + 1.6 * Math.sin((x - F.x) * .041 + 2));
  for (const g of l) for (let z = 0; z < g.c.h; z += .5) for (let u = -g.c.ax; u < g.c.w - g.c.ax; u += .5) {
    if (!g.c.noir[(g.c.h - 1 - (z | 0)) * g.c.w + Math.min(g.c.w - 1, Math.max(0, Math.round(g.c.ax + u)))]) continue;
    const p = porte(LAMPE_FOULE, g.x + u, g.y, z), X = Math.round(p.x), Y = Math.round(p.y); if (X >= F.x && X < F.x + F.w && Y < F.y + F.h && Y >= F.y) nuit.m[Y * LARGE.w + X] = 1;
  }
  herbe(d, { x: F.x, y: F.y, w: F.w, h: F.h }, { x: LAMPE_FOULE.x, y: LAMPE_FOULE.y }, haut, nuit, R, 680, () => true, () => 0); brins(d, F.x, F.x + F.w, haut, R);
  for (const g of l.sort((a, b) => a.y - b.y)) if (VIVANTS.some(v => v.x === g.x && v.y === g.y)) dresse(d, g.c, g.x, g.y); else debout(d, g.c, g.x, g.y);
}

/** Le soir : du bleu, du violet, une dernière braise à l'horizon. Aucune étoile. */
function cielDuSoir(): Toile {
  const t = new Toile(480, 270), N = ramp('0e0b22 14112e 1c173c 2a1f4c 3e2a5a 583860 744a62 8c5c62');
  for (let y = 0; y < 270; y++) for (let x = 0; x < 480; x++) { const h = clamp01(y / 122), long = fbm(x * .006 + 3 * noise(x * .004, y * .02, 4), y * .05, 71, 4) - .5, bas = smooth(.35, 1, h); t.ton(x, y, N, clamp01(.04 + .52 * h ** 1.7 + long * (.10 + .42 * bas) + .12 * bas * Math.exp(-(((x - 240) / 170) ** 2))), .9); } return t;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const t0 = Date.now(), d = new Painter(LARGE.w, LARGE.h), v = plaine(d); soir(d); foule(d);
  const m: Pixels = { w: LARGE.w, h: LARGE.h, data: new Uint8ClampedArray(LARGE.w * LARGE.h * 4) }; for (let i = 0; i < LARGE.w * LARGE.h; i++) { const x = i % LARGE.w, y = Math.floor(i / LARGE.w); m.data[i * 4 + 3] = 255; if (x < PLAINE.w && !v(x, y)) m.data[i * 4] = 255; }
  saveSurface(d.s, join(OUT, 'fenetre')); savePng(m, join(OUT, 'fenetre.sun.png')); const c = new Toile(480, 270); ciel(c, 0, 480, .86, 9); savePng(c, join(OUT, 'fenetre.ciel.png')); savePng(cielDuSoir(), join(OUT, 'fenetre.soir.png')); console.log(`fenetre : ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
