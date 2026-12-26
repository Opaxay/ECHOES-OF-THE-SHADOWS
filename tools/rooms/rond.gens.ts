/**
 * CEUX QUI SONT VENUS, accoudés au bord du ciel : l'atelier. Les personnes, et la commande qui les cuit, sont dans rond.monde.ts.
 * Chacun est sculpté en entier (manteau, col, avant-bras, mains, cloche ôtée, visage), puis cuit en pixels dans son sens et à sa taille : rien n'est tourné en jeu.
 * Repère d'une personne : x vers la droite de l'image, y vers le ciel, z vers nous ; 1 = hauteur de sa tête ; y = 0 est l'arête de la margelle.
 * Canaux : R = liseré des étoiles (4 bits) et plans du corps dans l'ombre (4 bits), G = clarté du matin, B = matière × 8, A = 255 derrière la margelle, 192 devant ; 254 ou 193 là où est la bouche.
 */
import { noise } from '../paint/kit';
import type { Pixels } from '../../src/core/types';

export type V = [number, number, number];
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const norm = (v: V): V => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const ell = (x: number, y: number, z: number, rx: number, ry: number, rz: number) => { const k = Math.sqrt((x / rx) ** 2 + (y / ry) ** 2 + (z / rz) ** 2), g = Math.sqrt((x / (rx * rx)) ** 2 + (y / (ry * ry)) ** 2 + (z / (rz * rz)) ** 2); return g < 1e-6 ? -Math.min(rx, ry, rz) : k * (k - 1) / g; };
const cap = (x: number, y: number, z: number, a: V, b: V, ra: number, rb: number) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], h = clamp(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz)); return Math.sqrt((x - a[0] - dx * h) ** 2 + (y - a[1] - dy * h) ** 2 + (z - a[2] - dz * h) ** 2) - ra - (rb - ra) * h; };
const uni = (a: number, b: number, k: number) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k * .25; };
const sub = (a: number, b: number, k: number) => -uni(-a, b, k);

/** Matières, dans l'ordre des rampes de rond.toile.ts (MAT). */
export const Q = { peau: 1, cheveu: 2, clair: 3, cape: 4, bande: 5, cloche: 6, creux: 7, oeil: 8, cil: 9, manche: 10 } as const;

/** Un visage : quelques grandes masses. 1 partout = quelqu'un d'ordinaire. */
export interface Visage {
  large: number; crane: number; machoire: number; menton: number; creux: number; arcade: number; nez: number; nezLong: number; nezLarge: number; levre: number; bouche: number; oreilles: number;
  coupe: 'nu' | 'ras' | 'court' | 'recul' | 'couronne' | 'raie' | 'boucles' | 'noue'; longs: number; epais: number; meche: number; cote: 1 | -1; blanc: boolean; barbe: number; graine: number;
  /** ton des cheveux et de la peau : 1 = châtain, clair */ fonce: number; hale: number;
  /** paupières : 1 ouvertes (jamais tout à fait), 0 closes ; lueur dans l'oeil gauche, dans l'oeil droit */ oeil: number; lueur: [boolean, boolean];
  /** le cou tombe droit dans le col au lieu de partir vers l'arrière : quand la tête et les épaules ne regardent pas du même côté */ droit?: boolean;
}
export const VISAGE: Visage = { large: 1, crane: 1, machoire: 1, menton: 1, creux: .3, arcade: 1, nez: 1, nezLong: 1, nezLarge: 1, levre: 1, bouche: 1, oreilles: .5, coupe: 'court', longs: 0, epais: .6, meche: 0, cote: 1, blanc: false, barbe: 0, graine: 1, fonce: 1, hale: 1, oeil: .6, lueur: [false, true] };
export interface Cloche { p: V; /** axe, de la lèvre vers l'anse */ axe: V; h: number; felee?: boolean }
export interface Bras { e: V; c: V; m: V; /** où vont les doigts */ d: V }
/** Une pose. Tête : place, puis tourné de côté, penché vers nous, incliné sur l'épaule. */
export interface Pose { tete: V; lacet: number; tangage: number; roulis: number; /** épaules : largeur, hauteur, inclinaison, tour du buste */ ep: number; haut: number; penche: number; tour: number; g: Bras | null; d: Bras | null; cloche: Cloche | null; /** la cloche est encore sur sa tête */ coiffe?: boolean | 'fele' }
export interface Gens { v: Visage; p: Pose; /** quelqu'un qu'on tient devant soi : où est la margelle pour lui, et sa taille */ avec?: { v: Visage; p: Pose; ou: V; ech: number } }

/** distance, matière, et ton propre de la matière à cet endroit (mèches, filets, usure) */
interface Touche { d: number; q: number; t: number; /** c'est celui qu'on tient */ k?: boolean }
interface Axes { x: V; y: V; z: V }
const axes = (lacet: number, tangage: number, roulis: number): Axes => {
  const cy = Math.cos(lacet), sy = Math.sin(lacet), cp = Math.cos(tangage), sp = Math.sin(tangage), cr = Math.cos(roulis), sr = Math.sin(roulis);
  const f = (a: V): V => { const x0 = a[0] * cy + a[2] * sy, z0 = -a[0] * sy + a[2] * cy, y1 = a[1] * cp - z0 * sp, z1 = a[1] * sp + z0 * cp; return [x0 * cr - y1 * sr, x0 * sr + y1 * cr, z1]; };
  return { x: f([1, 0, 0]), y: f([0, 1, 0]), z: f([0, 0, 1]) };
};

// ───────────────────────── VISAGE ─────────────────────────
function tete(t: Visage, x: number, y: number, z: number, o: Touche) {
  const X = Math.abs(x), w = t.large, j = t.machoire;
  let d = ell(x, y - .15, z + .09, .34 * w, .355 * t.crane, .41);
  d = uni(d, ell(x, y + .02, z - .06, .285 * w, .27, .27), .1); d = uni(d, ell(x, y + .2, z - .05, .215 * j, .27, .235), .1); d = uni(d, ell(X - .105 * j, y + .33, z, .1 * j, .08, .15), .12);
  d = uni(d, ell(x, y + .425 * t.menton, z - .2, .075 * (.6 + .4 * j), .055, .065), .1); d = uni(d, ell(X - .19 * w, y + .06, z - .2, .07, .045, .06), .09);
  if (t.creux > 0) d = sub(d, ell(X - .215 * j, y + .2, z - .22, .07, .11, .075 * t.creux + .004), .09);
  d = uni(d, cap(X, y, z, [.05, .118, .295], [.2 * w, .1, .22], .032 * t.arcade, .02), .06); d = sub(d, ell(X - .135, y - .03, z - .36, .1, .062, .095), .05);
  const nz = .385 + .05 * t.nez, by = -.11 * t.nezLong; d = uni(d, cap(x, y, z, [0, .09, .3], [0, by, nz], .026, .044 * t.nezLarge), .035); d = uni(d, ell(X - .042 * t.nezLarge, y - by + .004, z - nz + .055, .03 * t.nezLarge, .026, .035), .02);
  const my = -.235, mw = .1 * t.bouche; d = uni(d, ell(x, y - my, z - .235, .12, .075, .065), .08); d = uni(d, cap(X, y, z, [0, my + .02, .305], [mw * .8, my + .012, .27], .016 * t.levre, .006), .014); d = uni(d, cap(X, y, z, [0, my - .034, .3], [mw * .7, my - .02, .27], .022 * t.levre, .006), .016); d = sub(d, cap(X, y, z, [0, my - .004, .325], [mw, my + .004, .285], .009, .006), .012);
  d = uni(d, ell(X - .335 * w, y, z + .07, .035 + .03 * t.oreilles, .095, .06), .03); d = uni(d, cap(x, y, z, [0, -.25, -.13], t.droit ? [0, -.6, -.14] : [0, -.8, -.4], .16 * (.6 + .4 * j), t.droit ? .15 : .2), .08);
  let q: number = Q.peau;
  // la paupière tombe sur le globe : une petite voûte, puis une fente
  const g = ell(X - .135, y - .03, z - .215, .062, .055, .062); d = uni(d, g, .012);
  const c = cheveux(t, x, y, z); if (c < d) { d = c; q = t.blanc ? Q.clair : Q.cheveu; } if (t.barbe > 0) { const b = barbe(t, x, y, z); if (b < d) { d = b; q = t.blanc ? Q.clair : Q.cheveu; } }
  if (d < o.d) { o.d = d; o.q = q; o.t = q === Q.peau ? t.hale : t.fonce * (.55 + .9 * noise(Math.atan2(x, z + .09) * 7 + t.graine, y * 2.2 + z * 1.5, t.graine)); }
}
function cheveux(t: Visage, x: number, y: number, z: number): number {
  const w = t.large, e = t.epais, a = Math.atan2(x, z + .09), n = noise(a * 5 + 9 * t.graine, y * 1.5, t.graine) - .5, coque = ell(x, y - .157, z + .095, (.342 + .03 * e) * w, (.358 + .032 * e) * t.crane, .412 + .03 * e) + n * .02;
  const front = (b: number) => { const k = smooth(-.12, .22, z); return b * k + (-.12 - .1 * t.longs) * (1 - k); }; let d = 9;
  switch (t.coupe) {
    case 'nu': return 9;
    case 'ras': d = Math.max(coque + .012, front(.27 + .05 * n) - y); break;
    case 'court': d = Math.max(coque, front(.24 - .16 * smooth(-.2, .35, n) - .03 * Math.cos(a * 3 + t.graine)) - y); break;
    case 'recul': d = Math.max(coque, front(.35 - .14 * Math.abs(Math.sin(a * 1.4))) - y); break;
    case 'couronne': d = Math.max(coque, y - .15 - .05 * n, z * .5 - .02); break;
    case 'raie': d = Math.max(coque - .008, front(.3 - .2 * smooth(-.05, .3, x * t.cote)) - y); break;
    case 'boucles': d = Math.max(coque - .035 + .05 * noise(x * 8 + 3, y * 8 + z * 6, t.graine), front(.23 + .06 * n) - y); break;
    case 'noue': d = Math.min(Math.max(coque, front(.3) - y), ell(x + .06 * t.cote, y - .47 * t.crane, z + .25, .14, .12, .13)); break;
  }
  if (t.longs > 0) for (const s of [-1, 1]) for (let k = 0; k < 2; k++) d = uni(d, cap(x, y, z, [s * .3 * w, .2, -.02 - .12 * k], [s * (.3 + .03 * k + .03 * Math.sin(t.graine + s)) * w, -.1 - .5 * t.longs + .1 * noise(k * 3.3 + s, 1.5, t.graine), .06 - .16 * k], .075 + .02 * e, .03), .06);
  if (t.meche) d = Math.min(d, cap(x, y, z, [t.cote * .12, .34, .26], [t.cote * (.02 + .12 * t.meche), .1, .36], .04, .012));
  return d;
}
function barbe(t: Visage, x: number, y: number, z: number): number {
  const X = Math.abs(x), l = t.barbe, n = noise(x * 9, y * 6 + z * 5, t.graine + 5) - .5; let d = Math.min(ell(x, y + .3 + .08 * l, z - .1, .25 * t.machoire + .02 * l, .16 + .14 * l, .24 + .03 * l), ell(X - .235 * t.machoire, y + .14, z - .04, .05, .19, .15)) + n * .05;
  d = Math.max(d, y + .13 + (z - .1) * .35 - .06 * smooth(.12, .25, X)); return Math.min(d, cap(X, y, z, [.012, -.175, .345], [.11, -.25, .28], .03, .016) + n * .01);
}

// ───────────────────────── CORPS ─────────────────────────
/** Le profil de leurs cloches, lèvre, gorge, ventre, épaule, calotte (voir tools/chars/veilleur.ts). */
const PROFIL = [[0, .6], [.05, .61], [.12, .53], [.24, .47], [.42, .43], [.56, .4], [.6, .33], [.66, .345], [.8, .31], [.92, .2], [.98, .04]] as const;
const rayon = (h: number) => { for (let i = 1; i < PROFIL.length; i++) { const a = PROFIL[i - 1]!, b = PROFIL[i]!; if (h <= b[0]) return a[1] + (b[1] - a[1]) * Math.max(0, (h - a[0]) / (b[0] - a[0])); } return 0; };
function cloche(c: Cloche, x: number, y: number, z: number, o: Touche) {
  const A = norm(c.axe), X = (x - c.p[0]) / c.h, Y = (y - c.p[1]) / c.h, Z = (z - c.p[2]) / c.h, h = X * A[0] + Y * A[1] + Z * A[2], rx = X - A[0] * h, ry = Y - A[1] * h, rz = Z - A[2] * h, r = Math.sqrt(rx * rx + ry * ry + rz * rz), R = rayon(clamp(h, 0, .98));
  let d = Math.max((r - R) * .8, -h, h - .985), q: number = Q.cloche; const vide = Math.max((r - R + .07) * .8, h - .82); if (-vide > d) { d = -vide; q = Q.creux; }
  // l'anse
  const an = Math.sqrt((Math.sqrt(rx * rx + ry * ry + (h - 1.02) ** 2 + 1e-9) - .1) ** 2 + rz * rz) - .035; if (an < d) { d = an; q = Q.cloche; }
  if (c.felee && q === Q.cloche && h < .75) { const u = rx * 1 + .03 * Math.sin(h * 21) + .05 * Math.sin(h * 9) - .04; if (Math.abs(u) < .035 && rz > 0) q = Q.creux; }
  d *= c.h; if (d < o.d) { o.d = d; o.q = q; o.t = q === Q.creux ? 1 : (.8 + .4 * noise(Math.atan2(rx, rz) * 3, h * 4, 3)) * (Math.abs(h - .6) < .025 || Math.abs(h - .1) < .025 ? .6 : h < .05 ? 1.25 : 1); }
}
function corps(p: Pose, gr: number, x: number, y: number, z: number, o: Touche) {
  // le buste tourne autour du cou
  const ct = Math.cos(p.tour), st = Math.sin(p.tour), x1 = x * ct - (z + .35) * st, z1 = x * st + (z + .35) * ct - .35, cp = Math.cos(p.penche), sp = Math.sin(p.penche), X = x1 * cp + (y - p.haut) * sp, Y = (y - p.haut) * cp - x1 * sp, e = p.ep, Ax = Math.abs(X);
  let d = ell(X, Y + .5, z1 + .42, .74 * e, .8, .42); d = uni(d, cap(Ax, Y, z1, [0, .16, -.34], [.62 * e, -.06, -.36], .2, .24), .28); d = uni(d, ell(Ax - .66 * e, Y + .42, z1 + .28, .24, .5, .3), .2);
  // le manteau tombe du cou en longs plis
  const r = Math.hypot(X, Y - .5), a = Math.atan2(X, .5 - Y); d += (.032 * Math.sin(a * 10 + gr * 2 + 2 * Math.sin(r * 2 + gr)) + .02 * Math.sin(a * 23 + gr)) * smooth(.35, .9, r);
  // un col lourd, ouvert devant
  const ry = (Y - .3) + (z1 + .25) * .35, col = Math.sqrt((Math.sqrt(X * X * .8 + (z1 + .27) ** 2) - .3) ** 2 + ry * ry * .55) - .1 - .02 * Math.sin(a * 5 + gr); d = uni(d, z1 > -.05 && Ax < .12 ? 9 : col, .05);
  if (d < o.d) { o.d = d; o.q = Q.cape; o.t = 1; }
}
function bras(b: Bras, gr: number, x: number, y: number, z: number, o: Touche) {
  const l = .012 * Math.sin((x + y * 2 + z) * 17 + gr), d = cap(x, y, z, b.e, b.c, .25, .19) + l; if (d < o.d) { o.d = uni(d, o.d, .1); o.q = Q.manche; o.t = 1; } else if (o.q === Q.cape || o.q === Q.manche) o.d = uni(d, o.d, .1);
  // la manche s'arrête au milieu de l'avant-bras ; dessous, les bandes
  const m: V = [b.c[0] + (b.m[0] - b.c[0]) * .5, b.c[1] + (b.m[1] - b.c[1]) * .5, b.c[2] + (b.m[2] - b.c[2]) * .5], s = cap(x, y, z, b.c, m, .19, .2) + l; if (s < o.d) { o.d = s; o.q = Q.manche; o.t = 1.1; }
  const t = (x - b.c[0]) * (b.m[0] - b.c[0]) + (y - b.c[1]) * (b.m[1] - b.c[1]) + (z - b.c[2]) * (b.m[2] - b.c[2]), w = cap(x, y, z, m, b.m, .125, .1) + .008 * Math.sin(t * 40); if (w < o.d) { o.d = w; o.q = Q.bande; o.t = 1; }
  // une main nue, les doigts ensemble
  const D = norm(b.d), k = (u: number, l: number): V => [b.m[0] + D[0] * l + u * D[1], b.m[1] + D[1] * l - u * D[0], b.m[2] + D[2] * l]; let h = cap(x, y, z, k(0, .02), k(0, .16), .1, .1); for (const [u, l] of [[-.085, .33], [-.03, .38], [.03, .37], [.08, .31]] as const) h = uni(h, cap(x, y, z, k(u * .8, .15), k(u, l), .036, .03), .02); if (h < o.d) { o.d = h; o.q = Q.peau; o.t = 1; }
}

export function scene(q: Gens): (x: number, y: number, z: number, o: Touche) => void {
  if (q.avec) { const { ou, ech } = q.avec, F = scene({ v: q.v, p: q.p }), G = scene({ v: q.avec.v, p: q.avec.p }); return (x, y, z, o) => { F(x, y, z, o); o.k = false; const d = o.d, m = o.q, t = o.t, l = Math.sqrt((x - ou[0]) ** 2 + (y - ou[1] - .4) ** 2 + (z - ou[2]) ** 2) - 1.5 * ech; if (l > .3) { if (l < d) o.d = l; return; } G((x - ou[0]) / ech, (y - ou[1]) / ech, (z - ou[2]) / ech, o); o.d *= ech; if (d < o.d) { o.d = d; o.q = m; o.t = t; } else o.k = true; }; }
  const { v, p } = q, A = axes(p.lacet, p.tangage, p.roulis), T = p.tete, coiffe: Cloche | null = p.coiffe ? { p: [T[0] - A.y[0] * .52, T[1] - A.y[1] * .52, T[2] - A.y[2] * .52 - .02], axe: A.y, h: 1.24, felee: p.coiffe === 'fele' } : null;
  return (x: number, y: number, z: number, o: Touche) => {
    o.d = 9; o.q = 0; o.t = 1; corps(p, v.graine, x, y, z, o); if (p.g) bras(p.g, v.graine, x, y, z, o); if (p.d) bras(p.d, v.graine + 1, x, y, z, o);
    if (p.cloche && !p.coiffe) { const c = p.cloche, l = Math.sqrt((x - c.p[0]) ** 2 + (y - c.p[1]) ** 2 + (z - c.p[2]) ** 2) - 1.2 * c.h; if (l < o.d) { if (l > .3) { o.d = Math.min(o.d, l); } else cloche(c, x, y, z, o); } }
    if (coiffe) { cloche(coiffe, x, y, z, o); return; }
    const a = x - T[0], b = y - T[1], c = z - T[2], l = Math.sqrt(a * a + b * b + c * c) - .95; if (l < o.d) { if (l > .3) o.d = Math.min(o.d, l); else tete(v, a * A.x[0] + b * A.x[1] + c * A.x[2], a * A.y[0] + b * A.y[1] + c * A.y[2], a * A.z[0] + b * A.z[1] + c * A.z[2], o); }
  };
}

/** D'où vient la lumière, dans le repère de la personne : les étoiles au-dessus et derrière ; un reste de clarté, de face, que l'oeil met longtemps à trouver. */
const ETOILES = norm([.1, .93, -.3]), RESTE = norm([-.42, .34, .84]);
/** Cuit une personne. `rot` : son sens dans l'image ; `ech` : px pour une tête ; le bord de pierre passe à `pied` têtes sous le centre de la case ; `derriere` : rien d'elle n'est plus sur la pierre ; `bras` : ses mains plongent derrière (le bord est rond : il remonte sur les côtés), sa cloche y est encore. */
export function cuire(q: Gens, rot: number, ech: number, S: number, cote: number, pied: number, derriere: boolean | 'bras' = false): Pixels {
  const im: Pixels = { w: cote, h: cote, data: new Uint8ClampedArray(cote * cote * 4) }, F = scene(q), o: Touche = { d: 0, q: 0, t: 1 }, D = (x: number, y: number, z: number) => { F(x, y, z, o); return o.d; }, cr = Math.cos(rot), sr = Math.sin(rot), c = cote / 2, E = .006;
  // le matin vient du haut à droite de l'image, un peu de derrière eux
  const m = norm([.66, .6, -.05]), MATIN: V = [m[0] * cr - m[1] * sr, m[0] * sr + m[1] * cr, m[2]], n = Array.from({ length: 11 }, () => [0, 0, 0, 0]);
  const versLocal = (X: number, Y: number): [number, number] => { const u = (X - c) / ech, w = -(Y - c) / ech; return [u * cr + w * sr * -1, u * sr + w * cr + pied]; };
  const lancer = (X: number, Y: number) => { if (Y < -.9 || Y > 3) return 9; let z = 1.5; for (let k = 0; k < 60 && z > -1.4; k++) { const d = D(X, Y, z); if (d < .006) return z; z -= Math.max(.006, d * .85); } return 9; };
  // un premier passage grossier : là où rien n'est touché alentour, on ne revient pas
  const m2 = Math.ceil(cote / 2), gros = new Uint8Array(m2 * m2); for (let y = 0; y < m2; y++) for (let x = 0; x < m2; x++) { const [X, Y] = versLocal(x * 2 + 1, y * 2 + 1); if (lancer(X, Y) < 9) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (x + a >= 0 && x + a < m2 && y + b >= 0 && y + b < m2) gros[(y + b) * m2 + x + a] = 1; }
  for (let y = 0; y < cote; y++) for (let x = 0; x < cote; x++) {
    if (!gros[(y >> 1) * m2 + (x >> 1)]) continue;
    for (const k of n) k.fill(0); for (let s = 0; s < S * S; s++) {
      const [X, Y] = versLocal(x + ((s % S) + .5) / S, y + (Math.floor(s / S) + .5) / S), z = lancer(X, Y); if (z === 9) continue;
      const mat = o.q, d0 = o.d, ton = o.t, tenu = !!o.k, monte = tenu && q.avec!.ou[1] < 0 || derriere === true || derriere === 'bras' && mat !== Q.cloche && mat !== Q.creux && Y < .02 + .13 * X * X, N = norm([D(X + E, Y, z) - d0, D(X, Y + E, z) - d0, D(X, Y, z + E) - d0]); let ao = 0; for (const h of [.05, .14, .3]) ao += Math.max(0, h - D(X + N[0] * h, Y + N[1] * h, z + N[2] * h)) / h; ao = clamp(1 - ao * .3, .12);
      let om = 1; { let r = .05; for (let k = 0; k < 12 && r < 1.4; k++) { const d = D(X + ETOILES[0] * r + N[0] * .02, Y + ETOILES[1] * r + N[1] * .02, z + ETOILES[2] * r + N[2] * .02); om = Math.min(om, 8 * d / r); r += Math.max(.04, d); } om = clamp(om); }
      const lis = Math.max(0, dot(N, ETOILES)) * om * (1 - smooth(.3, .72, N[2])) * (tenu ? 1.5 : 1), plan = ton * ao * (.14 + .86 * Math.max(0, dot(N, RESTE)) ** 1.6), jour = (.6 + .4 * ton) * ao * (.3 + .2 * Math.max(0, N[1])) + .75 * Math.max(0, dot(N, MATIN)) * (.4 + .6 * om), k = n[mat]!;
      k[0]!++; k[1] += lis * (mat === Q.cape || mat === Q.manche ? .72 : 1); k[2] += plan; k[3] += jour; if (!monte && devant(mat, Y)) n[0]![0]!++;
    }
    let tot = 0, best = 1; for (let q = 1; q < 11; q++) { tot += n[q]![0]!; if (n[q]![0]! > n[best]![0]!) best = q; } if (tot < S * S * .5) continue; const b = n[best]!, k = (y * cote + x) * 4;
    im.data[k] = Math.round(clamp(b[1]! / b[0]!) * 15) << 4 | Math.round(clamp(b[2]! / b[0]!) * 15); im.data[k + 1] = Math.round(clamp(b[3]! / b[0]!) * 63) * 4; im.data[k + 2] = best * 8; im.data[k + 3] = n[0]![0]! > S * S * .4 ? 192 : 255;
  }
  masses(im); if (!q.p.coiffe) yeux(im, q, cr, sr, ech, pied); if (q.avec) yeux(im, q.avec, cr, sr, ech * q.avec.ech, (pied - q.avec.ou[1]) / q.avec.ech, -q.avec.ou[0] / q.avec.ech, false); return im;
}
/** Ce qui déborde sur la pierre au lieu de passer derrière : bras, mains, cloche posée. */
const devant = (mat: number, y: number) => mat === Q.bande || mat === Q.peau && y < .4 || (mat === Q.cloche || mat === Q.creux) && y < .7 || mat === Q.manche && y < .2;

/** De grands plans, pas des détails : un pixel seul de son ton rejoint ses voisins. */
function masses(im: Pixels) {
  const { w, data: d } = im; for (let r = 0; r < 2; r++) { const s = d.slice(); for (let y = 1; y < im.h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const k = (y * w + x) * 4; if (!s[k + 3]) continue; const v = [k - 4, k + 4, k - w * 4, k + w * 4].filter(q => s[q + 3] && s[q + 2] === s[k + 2]); if (v.length < 3) continue;
    for (const [sh, m] of [[0, 15], [4, 15]] as const) { const t = s[k]! >> sh & m, l = v.map(q => s[q]! >> sh & m).sort((a, b) => a - b), lo = l[0]!, hi = l[l.length - 1]!; const n = t > hi ? hi : t < lo ? lo : t; d[k] = d[k]! & ~(m << sh) | n << sh; }
  } }
  // un liseré est un bord : un éclat tout seul n'en est pas un
  const s = d.slice(); for (let y = 1; y < im.h - 1; y++) for (let x = 1; x < w - 1; x++) { const k = (y * w + x) * 4; if (s[k]! >> 4 < 4) continue; let n = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if ((a || b) && s[k + (b * w + a) * 4]! >> 4 >= 4) n++; if (n < 2) d[k] = d[k]! & 15 | 1 << 4; }
}
/** Un trait d'ombre sous la paupière lourde, et parfois, d'un côté, une lueur. Rien de blanc. */
function yeux(im: Pixels, q: Gens, cr: number, sr: number, ech: number, pied: number, cote = 0, bouche = true) {
  const { v, p } = q, A = axes(p.lacet, p.tangage, p.roulis), c = im.w / 2; for (const s of [-1, 1]) {
    const e: V = [s * .135, .008 - .022 * (1 - v.oeil), .285]; if (dot(e, [A.x[2], A.y[2], A.z[2]]) < .1) continue; const P = [0, 1].map(i => p.tete[i]! + A.x[i]! * e[0] + A.y[i]! * e[1] + A.z[i]! * e[2]), U = [A.x[0], A.x[1]] as const, l = Math.hypot(...U) || 1;
    const put = (a: number, b: number, mat: number) => { const X = P[0]! - cote + (U[0] / l * a - U[1] / l * b) / ech, Y = P[1]! + (U[1] / l * a + U[0] / l * b) / ech - pied, x = Math.floor(c + (X * cr + Y * sr) * ech), y = Math.floor(c - (-X * sr + Y * cr) * ech), k = (y * im.w + x) * 4; if (im.data[k + 3] && (im.data[k + 2] === Q.peau * 8 || im.data[k + 2] === Q.cil * 8)) im.data[k + 2] = mat * 8; };
    const w = ech > 40 ? ech * .07 : 1; for (let a = -w; a <= w; a += .5) put(a, a * s > .6 * w ? -.6 : 0, Q.cil); if (v.oeil > .3 && v.lueur[s < 0 ? 0 : 1]) put(s * -.2, 0, Q.oeil);
  }
  if (!bouche) return; const B = [0, 1].map(i => p.tete[i]! - A.y[i]! * .24 + A.z[i]! * .3), X = B[0]!, Y = B[1]! - pied, k = (Math.floor(c - (-X * sr + Y * cr) * ech) * im.w + Math.floor(c + (X * cr + Y * sr) * ech)) * 4; if (im.data[k + 3]) im.data[k + 3] = im.data[k + 3] === 255 ? 254 : 193;
}
