/**
 * La bande du bas. À gauche, le puits le soir de la chute ; à droite, le puits tel qu'on le retrouve ; entre les deux, un mur presque noir
 * où quatre endroits affleurent. Chacun est peint en plein jour : c'est la flaque de lumière du niveau qui le montre, et le noir qui le reprend.
 */
import { PLAN } from '../../src/levels/frise.room';
import { PUITS_GEO } from '../../src/levels/puits.room';
import type { Surface } from '../../src/core/types';
import { rng } from '../paint/kit';
import { Courses, E, R2, T, fbm, melange, noise, ramp, salle, smooth } from './frise.pinceaux';
import type { Bande, Col, Mat, Tone } from './frise.pinceaux';
import { paves } from './frise.sol';
import { grain } from './seuil.brushes';

const Y = PLAN.bas, N = PLAN.nuit, A = N.x0 - 44, B = PLAN.retour.x0 + PLAN.retour.dx + 14, D = N.pas / 2;
const pierres = new Courses(rng(131), B - A + 20, 200, z => 16 - 8 * smooth(20, 210, z));
const mur = (x: number, z: number): Tone => { const k = pierres.at(x - A, z, .5, .85); return { m: melange('nu', T.puits, T.lavoir, x, Y - z, .5 + .5 * Math.sin(x * .011), { wet: z < 12 + 8 * fbm(x * .04, 1, 6) ? .4 : .05 }), t: Math.max(0, k.t - smooth(110, 190, z) * .5), nx: k.nx, nz: k.nz }; };
/** Le bord d'un tableau : mangé par les pierres, assise par assise. */
const dedans = (x: number, z: number, c: number, large = 66) => { const r = Math.floor(z / 13); return Math.abs(x - c) < large + (noise(r * 1.9, c, 3) - .5) * 26 + (noise(x * .3, z * .3, 9) - .5) * 5; };

/** La cour : le mur rose, son porche, la corde et un drap. */
function cour(d: Bande, c: number, src: Surface) {
  d.colle(src, 78, 90, 172, 158, c - 84, Y - 158, { ecran: true, ok: (x, y, p) => p.z > 0 && dedans(x - 78 + c - 84, 248 - y, c, 72) });
  eteint(d, c); const drap: Mat = { ramp: R2.lin, dither: .35, screen: 1 }, x0 = c + 14, w = 46;
  const corde = (x: number) => 86 - 5 * Math.sin((x - c + 74) / 148 * Math.PI); for (let x = c - 74; x < c + 74; x++) if (dedans(x, 84, c, 72)) d.put(x, Y - Math.round(corde(x)), E.terre, .55, 0, 0, 86);
  d.face(Y, x0, x0 + w, 20, 90, drap, (x, z) => { const u = x - x0, h = corde(x), bas = 25 + 3 * Math.sin(u * .19) + 2 * Math.sin(u * .5); if (z > h || z < bas) return null; const pli = Math.sin(u * .42 + z * .02) * .5 + Math.sin(u * .9 + 2) * .22; return { t: .66 + pli * .2 - (z < bas + 2 ? .12 : 0) + (z > h - 2 ? .14 : 0) + (fbm(u * .1, z * .06, 4) - .5) * .12 - (u === 0 || u === w - 1 ? .16 : 0), nx: Math.cos(u * .42 + z * .02) * .4 }; });
  for (const u of [2, 15, 30, 43]) d.box(x0 + u, x0 + u + 2, Y, Y + 2, Math.round(corde(x0 + u)) - 3, Math.round(corde(x0 + u)) + 2, E.bois, { t: .7 });
}
/** Rien ne brille ici sans qu'on l'éclaire : les fenêtres allumées de la rue redeviennent des vitres. */
function eteint(d: Bande, c: number) {
  const m = d.s.mat.data, a = d.s.albedo.data; for (let y = Y - 196; y < Y; y++) for (let x = Math.round(c - D); x < c + D; x++) { const i = (y * d.w + x) * 4; if (m[i]! > 40) { const k = (a[i]! + a[i + 1]!) / 510; d.couleur(x, y, [38 + 46 * k, 34 + 52 * k, 62 + 56 * k].map(Math.round) as Col); } m[i] = 0; }
}
/** La chambre des lampes : ses arcs de clochettes, et dessous un soubassement de chaux. C'est là-dessus que se lisent l'homme et l'enfant : une niche avale les ombres. */
function lampes(d: Bande, c: number, src: Surface) {
  d.colle(src, 236, 146, 172, 149, c - 86, Y - 149, { ecran: true, ok: (x, y, p) => p.a > 0 && dedans(x - 236 + c - 86, 295 - y, c, 72) }); eteint(d, c);
  d.face(Y, c - 92, c + 92, 0, 76, E.platre, (x, z) => {
    if (!dedans(x, z, c, 74) || z > 74) return null; if (z > 69) return { m: E.pierre, t: (z === 74 ? .86 : z === 70 ? .24 : .62) + grain(x, z, 21) - ((x - c + 200) % 31 === 0 ? .3 : 0), nz: z === 74 ? .8 : 0 };
    const sale = smooth(16, 0, z + 5 * fbm(x * .09, 2, 8)), coule = Math.max(0, noise(x * .21, 4, 12) - .62) * smooth(30, 69, z); return { t: .6 + (fbm(x * .05, z * .06, 14) - .5) * .3 + grain(x, z, 22) - sale * .28 - coule * .7 - (z === 69 ? .3 : 0) };
  });
}
/** La salle : le grand rideau, ses embrasses, et le bord de la scène. */
function theatre(d: Bande, c: number) {
  const velours: Mat = { ramp: ramp('1c0820 380f2c 5e1a34 8a2a3a b04640 d27652'), dither: .3, screen: 1 }, or: Mat = { ramp: R2.cuivre, dither: .3, screen: 1 }, toile: Mat = { ramp: R2.lin, dither: .35, screen: 1 };
  d.face(Y, c - 92, c + 92, 0, 170, velours, (x, z) => {
    if (!dedans(x, z, c, 76)) return null; const u = x - c, s = Math.sign(u) || 1, a = Math.abs(u), ouvert = z > 128 ? 0 : 24 * smooth(128, 56, z) + 6 * smooth(60, 0, z);
    if (z < 15) { const l = (x + (z > 7 ? 9 : 0)) % 23 === 0 || z === 7; return { m: E.bois, t: (l ? .16 : .5) + grain(x, z, 12) + (z === 14 ? .3 : 0) + (z === 13 ? .12 : 0), nz: z === 14 ? .8 : 0 }; }
    // entre les pans, le grand drap où l'on jouait
    if (a < ouvert) return { m: toile, t: .56 + (fbm(x * .06, z * .05, 9) - .5) * .16 - smooth(7, 0, ouvert - a) * .34 - smooth(70, 124, z) * .3 }; const f = (a - ouvert) * (1 + .26 * smooth(128, 40, z)) * .4, pli = Math.sin(f + s * .6), t = .5 + pli * .28 + Math.sin(f * 2.3) * .06 - (a < ouvert + 2 ? .2 : 0) - smooth(120, 168, z) * .3;
    if (z < 22) return { m: or, t: .5 + pli * .24 + ((x + z) % 3 === 0 ? -.2 : 0) }; if (z > 128) { const g = Math.sin(u * .21), feston = 134 + 9 * Math.abs(g); return z < feston ? { t: t - .24, nx: Math.cos(f) * .4 } : { m: z < feston + 3 ? or : velours, t: z < feston + 3 ? .7 + ((x & 1) ? .12 : 0) : .52 + Math.sin(z * .55 + Math.abs(g) * 5) * .2 - smooth(140, 170, z) * .3 }; }
    return { t, nx: Math.cos(f) * s * .5 };
  });
}
/** L'atelier : des planches, le patron d'un grand cerf-volant, un lit de camp contre le mur. */
function atelier(d: Bande, c: number) {
  d.face(Y, c - 90, c + 90, 0, 164, E.bois, (x, z) => {
    if (!dedans(x, z, c, 74)) return null; const n = Math.floor(z / 12), f = z % 12, b = (x + n * 61) % 83; if (f === 0 || b === 0) return { t: .08 };
    return { t: .5 + (noise(n, Math.floor((x + n * 61) / 83), 5) - .5) * .22 + grain(x, z, 60 + n) + (f === 11 ? .14 : 0) - (f === 1 ? .12 : 0) - (Math.abs(b - 3) < 1 && f === 6 ? .4 : 0) - smooth(110, 164, z) * .3 };
  });
  // le cerf-volant : le papier tendu sur la moitié des baguettes, pas plus
  const K = { x: c - 6, z: 92 }, h = 40, l = 27; const toile: Mat = { ramp: ramp('4a3a52 7a6474 a88f8c cdb59c ead6b4'), dither: .3, screen: 1 };
  d.face(Y, K.x - l, K.x + l, K.z - h, K.z + 26, toile, (x, z) => { const v = z - K.z, demi = v > 0 ? l * (1 - v / 26) : l * (1 + v / h), u = x - K.x; if (Math.abs(u) > demi || (u > 2 && v < 6)) return null; return { t: .62 + (fbm(x * .14, z * .14, 5) - .5) * .28 - (Math.abs(u) < 1 || Math.abs(v) < 1 ? .3 : 0) - (Math.abs(Math.abs(u) - demi) < 1.2 ? .22 : 0) + (u < 0 ? .06 : -.05) }; });
  const trait = (a: readonly [number, number], b: readonly [number, number]) => d.stroke([[K.x + a[0], Y - K.z - a[1]], [K.x + b[0], Y - K.z - b[1]]], [214, 158, 104], .95, { gap: 0, seed: 3 }); trait([0, 26], [0, -h]); trait([-l, 0], [l, 0]); trait([0, 26], [l, 0]); trait([l, 0], [0, -h]);
  // le lit de camp : la toile tendue sur deux X, l'oreiller, une couverture tirée et jamais défaite
  const x0 = c - 44, x1 = c + 48, pied = (x: number) => { for (let q = 0; q < 17; q++) for (const s of [-1, 1]) for (let e = 0; e < 2; e++) d.put(x + s * (q - 8) + e, Y + 3 - q, E.bois, s > 0 ? .72 - e * .2 : .42, 0, 0, q); };
  pied(x0 + 12); pied(x1 - 14);
  d.face(Y + 3, x0, x1, 15, 31, { ramp: R2.lin, dither: .35, screen: 1 }, (x, z) => {
    const u = x1 - 1 - x, creux = Math.round(2 * Math.sin(u / (x1 - x0) * Math.PI)), v = z - 16 + (u > 20 ? 0 : creux); if (v < 3) return { m: E.bois, t: v < 1 ? .3 : .66 };
    if (u < 21) return z > 29 - Math.abs(u - 10) * .16 ? null : { t: .74 + (z > 26 ? .14 : 0) - (z < 21 ? .2 : 0) - (u > 18 ? .24 : 0) };
    if (z > 26 - creux * .5) return null; const tombe = v < 7; const raie = [2, 3, 6].includes((x - x0) % 11); return { m: { ramp: raie ? R2.indigo : ramp('1c1830 322c48 504864 746a80 9a8e9a bcb0b0'), dither: .3, screen: 1 }, t: (tombe ? .36 : .58) - (raie ? .2 : 0) + (z > 24 - creux * .5 ? .18 : 0) - (u < 23 ? .2 : 0) };
  });
}
/** Le sol du noir : les mêmes pavés sourds d'un bout à l'autre. */
function rue(d: Bande) { const m: Mat = { ramp: T.bleu, dither: .3, wet: .25 }; for (let y = Y; y < PLAN.h; y++) for (let x = A; x < B; x++) { const k = paves(x, y - Y, m); d.put(x, y, m, k.t * .8 * (1 - smooth(20, 74, y - Y) * .6), 0, .95, 0); } }

export function nuit(d: Bande, puits: Surface) {
  // tout ce que personne n'a peint est de la nuit
  d.face(Y, 0, PLAN.w, 0, 292, E.noir, (x, z) => ({ t: .12 + (fbm(x * .05, z * .05, 3) - .5) * .2 })); for (let y = Y; y < PLAN.h; y++) for (let x = 0; x < PLAN.w; x++) d.put(x, y, E.noir, .1, 0, 1, 0);
  d.face(Y, A, B, 0, 196, E.pierre, mur); rue(d);
  const [a, b, c, e] = N.x; cour(d, a, salle('cour')); lampes(d, b, salle('lampes')); theatre(d, c); atelier(d, e); d.contact(A, B, Y, 7, .55);
  d.nuit(A, B, Y - 196, PLAN.h, x => smooth(A - 4, A + 44, x) * (1 - smooth(B - 90, B - 8, x))); // le puits s'arrondit et fond au noir de chaque côté : ce mur-ci en sort de même
  for (const p of [PLAN.chute, PLAN.retour]) d.colle(puits, p.x0, 0, p.x1 - p.x0, 270, p.x0 + p.dx, p.dy, { ok: x => p === PLAN.retour ? x >= PLAN.vue.retour[0]! : x < 734 });
  // ce soir-là, le dernier barreau tient encore : le moignon qu'on connaît n'est pas peint, c'est `barreau` qui le laissera (src/levels/frise.dessins.ts)
  const L = PUITS_GEO.ladder, W = PUITS_GEO.wallY - L.z0; d.colle(puits, L.x + 20, W - 6, 14, 11, L.x - 9 + PLAN.chute.dx, W - 6 + PLAN.chute.dy);
  // celui qui descend passe devant l'appui, l'encadrement et l'échelle : son ombre s'y lit d'un seul tenant, comme sur le mur
  const q = PLAN.chute, G = PUITS_GEO.gallery; for (let z = L.z0 - 6; z < G.top + 10; z++) for (let x = G.x - G.half - 10; x < G.x + G.half + 10; x++) d.setMat(x + q.dx, Y - 1 - z, { screen: 1 });
  // le petit corps n'est pas encore des os : la dalle est nue
  const vide = (x: number, y: number) => ((x - 189) / 24) ** 2 + ((y - 210) / 12) ** 2 + (noise(x * .3, y * .3, 4) - .5) * .5 < 1;
  d.colle(puits, 163 + 70, 198, 52, 25, q.dx + 163, q.dy + 198, { ok: (x, y, p) => p.z < 3 && vide(x - 70, y) });
}
