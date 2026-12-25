/**
 * CE QU'ILS ONT LAISSÉ contre le parapet (RESTES, src/levels/dehors.room.ts). Six vies, chacune en quelques objets, et sa lampe éteinte.
 * On doit voir des affaires, et qu'il n'y a personne dedans : rien à la place d'une tête, les cols sont creux, les sièges vides, le jour passe entre les pieds.
 */
import { RESTES } from '../../src/levels/dehors.room';
import { ramp } from '../paint/kit';
import type { Mat } from '../paint/kit';
import { Deco, R2, clamp01, fbm, noise } from './seuil.brushes';

const mat = (r: Mat['ramp'], dither = .3): Mat => ({ ramp: r, dither });
const BOIS = mat(R2.chene), CLAIR = mat(R2.poutre), SUIE = mat(R2.suie), CUIVRE: Mat = { ramp: R2.cuivre, dither: .3, wet: .4 }, FER = mat(R2.fer), LIN = mat(R2.lin), LAINE = mat(R2.indigo), ROUGE = mat(R2.grenat), CUIR = mat(ramp('140b16 2c1820 4c2a2c 744238 a0644a d09a6c')), OSIER = mat(R2.paille), FOND: Mat = { ramp: ramp('0b0716 150d22 1f1430'), dither: .2 };
type V = readonly [number, number];
/** Distance signée à un membre d'épaisseur variable : négative dedans. */
const membre = (x: number, y: number, a: V, ra: number, b: V, rb: number) => { const dx = b[0] - a[0], dy = b[1] - a[1], k = clamp01(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)); return Math.hypot(x - a[0] - dx * k, y - a[1] - dy * k) - ra - (rb - ra) * k; };

/** La lampe, toujours la même : une anse, un verre noir. */
function lampe(d: Deco, x: number, y: number) {
  d.lathe(x, y, 0, [4, 4, 3, 2, 3, 3, 3, 3, 2, 3, 2, 1], CUIVRE, { t: .55, k: .5 }); d.face(y + 2, x - 2, x + 3, 4, 8, SUIE, (u, z) => ({ t: u === x - 1 && z > 5 ? .8 : .22 }));
  for (const [u, z] of [[-3, 11], [-3, 12], [-3, 13], [-2, 14], [-1, 15], [0, 15], [1, 15], [2, 14], [3, 13], [3, 12], [3, 11]] as const) d.put(x + u, y - z, FER, u < 0 ? .75 : .55, 0, .3, z);
}
/** Une chaise de paille, tournée vers nous : montants, barreaux, assise, et le jour entre les quatre pieds. `k` : sa taille. */
function chaise(d: Deco, x: number, y: number, k: number) {
  const r = (v: number) => Math.round(v * k), w = r(21), x1 = x + w, p = r(11), assise = r(13), haut = r(33), q = Math.max(1, r(2)), a = y - p; const bo = (u0: number, u1: number, v0: number, v1: number, z0: number, z1: number, t = .5) => d.box(u0, u1, v0, v1, z0, z1, BOIS, { t });
  bo(x, x + q, a, a + q, 0, haut, .6); bo(x1 - q, x1, a, a + q, 0, haut, .6); for (const z of [haut - r(5), haut - r(11), haut - r(17)]) bo(x + q, x1 - q, a, a + 1, z, z + r(3), .6);
  bo(x - 1, x + q - 1, y - q, y, 0, assise); bo(x1 - q + 1, x1 + 1, y - q, y, 0, assise); bo(x, x1, y - 1, y, r(5), r(5) + 1, .4); bo(x - 1, x1 + 1, a + q, y, assise, assise + q, .6);
  d.flat(assise + q, x, x1, a + q, y - 1, OSIER, (u, v) => ({ t: .52 + ((u + v) % 3 === 0 ? -.16 : .04) + (noise(u * .5, v, 3) - .5) * .2, nz: .9 })); return { a, haut, assise: assise + q };
}
/** Un manteau jeté sur le dossier : il a glissé d'un côté, on voit la chaise de l'autre. Le col bâille sur du noir, une manche pend dehors presque jusqu'à terre. `s` : le côté où il penche. */
function manteau(d: Deco, x: number, y: number, haut: number, k: number, s: 1 | -1, m: Mat, doublure: Mat) {
  const W = 20 * k, co = Math.cos(.2), si = Math.sin(.2); d.face(y + 1, Math.floor(x - W), Math.ceil(x + W), 0, haut + Math.ceil(6 * k), m, (X, z) => {
    const u0 = (X - x) / k * s, v0 = (z - haut) / k, u = u0 * co - v0 * si, v = v0 * co + u0 * si; // le vêtement, dans son propre sens
    const manche = Math.min(membre(u0, v0, [8.6, -5], 2.5, [12.6, -14], 2.3), membre(u0, v0, [12.6, -14], 2.3, [12, -25], 2.2)), col = Math.hypot(u / 4.6, (v - 1.6) / 2.5), creux = Math.hypot(u / 3.2, (v - 1.9) / 1.4);
    if (creux < 1 && v > .5) return { m: FOND, t: .2 }; if (col < 1 && v > -.6) return { m: doublure, t: .6 + (v > 2.6 ? .22 : 0) - (u > 2 ? .14 : 0), nz: .4 };
    const g = -7.4 + Math.sin(v * .3) * .5, dr = 8 + v * .04, pied = -18.4 + Math.sin(u * .9) * 1.1 + (u > 0 ? 1.6 : 0), epaule = -.2 - Math.max(0, Math.abs(u) - 3) * .34;
    if (manche < 0 && (u0 > 9.4 || u > dr)) { if (v0 < -26.2) return { m: FOND, t: .1 }; return { t: (v0 < -24.4 ? .8 : v0 < -23.4 ? .3 : .5) + (u0 < 11.6 ? .14 : -.1) + Math.sin(v0 * 1.2) * .06, nx: (u0 - 12) * .2 * s }; }
    if (u < g || u > dr || v > epaule || v < pied) return null;
    const pan = Math.abs(u + v * .1), revers = v > -9 && pan < 3.4 + v * .34; if (revers && pan < 1.4 + v * .12) return { m: FOND, t: .35 }; if (revers) return { m: doublure, t: .56 + (u < 0 ? .1 : -.06) };
    const bouton = Math.abs(u - 1.8 + v * .1) < .55 && Math.abs(((v + 40) % 4) - 2) < .5; if (bouton) return { m: CUIVRE, t: .8 };
    return { t: .48 + Math.sin(u * 1.15 + v * .13) * .16 + Math.sin(u * 2.3 - v * .2) * .05 + (v > epaule - 1.2 ? .24 : v < pied + 1.2 ? -.18 : 0) + (u > 6.6 ? -.14 : 0) + (fbm(X * .3, z * .2, 4) - .5) * .16, nx: Math.cos(u * 1.15) * .3, nz: v > epaule - 1.2 ? .7 : 0 };
  });
}
/** Un chapeau posé à plat, un peu de travers, la coiffe cabossée. */
function chapeau(d: Deco, x: number, y: number, z: number, k: number, m: Mat) {
  for (let j = -4; j <= 4; j++) for (let i = -9; i <= 9; i++) { const e = Math.hypot(i / (8 * k), j / (3.2 * k)); if (e <= 1) d.put(x + i, y + j - z, m, .5 + (j < 0 ? .16 : 0) - (e > .82 && j > 0 ? .2 : 0), 0, .9, z); }
  for (let v = 1; v <= Math.round(6 * k); v++) { const r = (4.6 - (v > 5 * k ? 1 : 0)) * k; for (let i = -Math.round(r); i <= r; i++) { const n = i / (r + .5), dy = Math.round(Math.sqrt(1 - n * n) * r * .4); d.put(x + i, y + dy - z - v, v <= 2 * k ? SUIE : m, v <= 2 * k ? .4 : .56 - n * .16 + (v > 5 * k ? .2 : 0) - (Math.abs(i) < 1 && v > 4 * k ? .22 : 0), n * .8, .1, z + v); } }
}
const BOTTE = ['.ooooo...', 'olllloo..', 'ommmmko..', '.mmMmk...', '.mmMmk...', '.mmMmk...', '.mmMmkk..', '.mmMmmkk.', '.mmmmmmmk', '.kkkkkkkk'], COUCHEE = ['.......k..', 'oo....kmk.', 'oloMMMmmk.', 'olommmmmk.', 'olommmmmkk', '.oommmmmmk', '....kkkkkk'];
const BOTTIN: Record<string, readonly [Mat, number, number?, number?]> = { o: [CUIR, .78], l: [FOND, .1], m: [CUIR, .52], M: [CUIR, .68], k: [CUIR, .24] };
const PETITE = ['.ooo..', 'olloo.', '.mMk..', '.mMk..', '.mmmk.', '.mmmmk', '.kkkkk'], SABOT = ['...oo.....', '.oolloo...', 'mollllomm.', 'mmoooommmm', 'mmmmmmmmmk', '.kkkkkkkk.'], SABOTS: typeof BOTTIN = { o: [CLAIR, .86], l: [FOND, .15], m: [CLAIR, .62], k: [CLAIR, .3] };
const SOULIER = ['.ooo......', 'ollloo....', 'mmmmmmoo..', 'mmmmmmmmmk', 'kkkkkkkkkk'];

/** Une laine jetée par-dessus une planche : elle retombe devant, les franges au bout. */
function chale(d: Deco, x0: number, x1: number, y: number, z: number, l: number) {
  d.face(y + 1, x0, x1, z - l - 3, z + 1, ROUGE, (x, v) => { const u = (x - x0) / (x1 - x0), bas = z - l * (.55 + .45 * Math.sin(u * 2.6 + .5)); if (v < bas - 3) return null; if (v < bas) return x % 2 ? { t: .56 } : null; return { t: .5 + Math.sin(x * .9 + v * .2) * .14 + (v > z - 1 ? .3 : 0) + (Math.abs(((v + x) % 6) - 3) < .6 ? .16 : 0), nz: v > z - 1 ? .8 : 0 }; });
}

const POSES: ((d: Deco, x: number, y: number) => void)[] = [
  // 0 · un musicien : sa caisse, une couverture pliée, un livre, et l'instrument sans cordes appuyé au parapet
  (d, x, y) => {
    d.box(x - 13, x + 9, y - 9, y, 0, 12, CLAIR, { t: .5, seed: 5 }); for (const z of [4, 8]) d.face(y + .2, x - 13, x + 9, z - 1, z, SUIE, () => .3); for (const u of [x - 12, x + 6]) d.face(y + .4, u, u + 2, 0, 12, BOIS, (_, z) => .56 - (z % 6 === 0 ? .2 : 0));
    d.box(x - 12, x + 1, y - 8, y - 1, 12, 15, LAINE, { t: .5 }); d.box(x - 11, x + 1, y - 8, y - 1, 15, 18, ROUGE, { t: .52 }); for (let u = x - 11; u < x + 1; u += 3) d.put(u, y - 1 - 16, LIN, .8, 0, 0, 16);
    d.box(x + 2, x + 8, y - 7, y - 2, 12, 14, CUIR, { t: .55 });
    const cx = x + 19, pied = y - 3; d.face(pied, cx - 8, cx + 9, 0, 37, BOIS, (X, z) => { const u = X - cx - (z - 15) * .1, a = Math.hypot(u / 6.6, (z - 7.4) / 7), b = Math.hypot(u / 5, (z - 17) / 5), e = Math.min(a, b), taille = z > 11 && z < 15 && Math.abs(u) < 4;
      if (z > 32 && z < 37 && Math.abs(u) < 2.4 - (z > 35 ? 1 : 0)) return { t: .42 + (u < 0 ? .16 : 0) }; if (z > 20.5 && z <= 33 && Math.abs(u) < 1.5) return { m: SUIE, t: u < -.4 ? .6 : .34 }; if (e > 1 && !taille) return null; if (Math.abs(u) < 1.5 && z > 15) return { m: SUIE, t: .42 };
      if (Math.abs(Math.abs(u) - 3) < .6 && z > 9.5 && z < 14.5) return { m: FOND, t: .2 }; if (Math.abs(u) < 2.6 && Math.abs(z - 8.4) < .6) return { m: CLAIR, t: .84 }; return { m: { ramp: R2.chene, dither: .3, wet: .3 }, t: .66 - e * .14 - u * .025 + (e > .86 && !taille ? -.22 : 0), nx: u * .06 }; });
    lampe(d, x + 32, y + 1);
  },
  // 1 · une fileuse : son rouet, un châle sur le banc, ses sabots
  (d, x, y) => {
    const cx = x + 4, cz = 18, R = 12; for (const [u, v] of [[-15, 0], [-13, -7], [11, 0], [9, -7]] as const) d.box(x + u, x + u + 2, y + v - 2, y + v, 0, 9, BOIS, { t: .5 }); d.box(x - 17, x + 14, y - 8, y - 1, 9, 11, BOIS, { t: .54 });
    d.box(cx - 1, cx + 1, y - 5, y - 4, 11, cz, BOIS, { t: .46 }); d.face(y - 4, cx - R - 1, cx + R + 2, cz - R - 1, cz + R + 1, BOIS, (X, z) => { const u = X - cx, v = z - cz, r = Math.hypot(u, v), a = Math.atan2(v, u); if (r > R + .4) return null; if (r > R - 2) return { t: .56 + (v > 0 ? .14 : -.08) + (r > R - .8 ? .12 : 0), nz: v / R * .6, nx: u / R * .6 }; if (r < 2) return { m: CUIVRE, t: .66 }; const s = Math.abs(((a / Math.PI * 4 + 8.3) % 1) - .5) * r * Math.PI / 4; return s < .62 ? { t: .52 } : null; });
    d.box(x - 15, x - 13, y - 5, y - 4, 11, 32, BOIS, { t: .56, vert: true }); d.face(y - 3, x - 19, x - 8, 22, 35, LIN, (X, z) => { const e = Math.hypot((X - x + 14) / 3.6, (z - 28) / 5.6) + (noise(X * .7, z * .5, 2) - .5) * .4; return e > 1 ? null : { t: .74 - e * .24 - (X > x - 13 ? .12 : 0), nx: (X - x + 14) * .15 }; }); d.stroke([[x - 12, y - 3 - 27], [cx - 6, y - 4 - 28]], [232, 220, 192], .8);
    chale(d, x - 16, x - 5, y, 11, 9); d.sprite(x - 4, y + 4, 0, SABOT, SABOTS); d.sprite(x + 9, y + 6, 0, SABOT, SABOTS, true); lampe(d, x - 25, y + 1);
  },
  // 2 · un homme : son manteau sur le dossier, son chapeau sur l'assise, ses bottes ; l'une est tombée
  (d, x, y) => { const c = chaise(d, x - 13, y, 1); manteau(d, x, c.a + 1, c.haut, 1, 1, LAINE, ROUGE); chapeau(d, x - 5, y - 4, c.assise, .8, SUIE); d.sprite(x + 18, y + 1, 0, BOTTE, BOTTIN); d.sprite(x + 23, y + 7, 0, COUCHEE, BOTTIN); lampe(d, x - 21, y + 2); },
  // 3 · une lavandière : la corbeille pleine, un drap qui déborde, le battoir
  (d, x, y) => {
    d.lathe(x, y - 5, 0, [9, 10, 10, 11, 11, 12, 12, 12, 13, 13], OSIER, { t: .5, k: .45, open: SUIE, bands: [2, 5, 8], stave: 15, seed: 3 }); for (const s of [-1, 1]) for (const [u, z] of [[13, 9], [14, 10], [15, 11], [15, 12], [14, 13], [13, 12]] as const) d.put(x + s * u, y - 5 - z, OSIER, .6, s * .4, .2, z);
    const tas: readonly (readonly [number, number, number, Mat])[] = [[-6, 11, 6, LIN], [5, 11, 6, LIN], [-1, 14, 6, LAINE], [6, 14, 4, ROUGE], [-6, 15, 4, LIN]]; for (const [u, z, r, m] of tas) d.face(y - 3 + (z < 13 ? 1 : 0), x + u - r, x + u + r + 1, z - r + 2, z + r * .6, m, (X, Z) => { const e = Math.hypot((X - x - u) / r, (Z - z) / (r * .56)); return e > 1 || Z < 9 ? null : { t: .72 - e * .22 + Math.sin(X * 1.3 + Z * .8) * .1, nz: (Z - z) / r, nx: (X - x - u) / r * .5 }; });
    d.face(y + 1, x + 1, x + 12, 0, 12, LIN, (X, z) => { const u = X - x - 1, bas = 1 + Math.sin(u * .9) * .9 + (u > 6 ? (u - 6) * .9 : 0); return z < bas || u + z * .1 > 10.6 ? null : { t: .72 + Math.sin(u * 1.3) * .14 + (z > 10 ? .16 : 0) - (z < bas + 1 ? .16 : 0) }; });
    d.face(y + 3, x - 25, x - 9, 0, 6, CLAIR, (X, z) => { const u = X - x + 25; return u < 6 ? (z > 1 && z < 4 ? { t: .56 } : null) : z <= 5 ? { t: .6 + (z === 5 ? .2 : 0) - (z === 1 ? .2 : 0) + noise(X * .3, z, 3) * .1 } : null; }); lampe(d, x + 21, y + 1);
  },
  // 4 · quelqu'un qui allait partir : la valise bouclée, le parapluie, les souliers rangés
  (d, x, y) => {
    d.box(x - 15, x + 11, y - 7, y, 0, 18, CUIR, { t: .52, seed: 9, vert: false }); for (const u of [x - 10, x + 4]) { d.face(y + .3, u, u + 3, 0, 18, CUIR, (X, z) => ({ t: X === u ? .74 : .3 - (z % 5 === 0 ? .1 : 0) })); d.face(y + .5, u, u + 3, 11, 14, CUIVRE, (X, z) => X === u + 1 && z === 13 ? { m: SUIE, t: .2 } : { t: .74 }); d.flat(18.2, u, u + 3, y - 7, y, CUIR, () => .34); }
    for (const [u, z] of [[-4, 19], [-4, 20], [-3, 21], [-2, 21], [-1, 21], [0, 21], [1, 20], [1, 19]] as const) d.put(x + u, y - 3 - z, CUIR, .7, 0, .5, z); d.face(y + .4, x - 5, x + 2, 4, 9, LIN, (X, z) => ({ t: (X + z) % 4 === 0 ? .5 : .8 })); for (const [u, z] of [[-15, 1], [-15, 17], [10, 1], [10, 17]] as const) d.face(y + .4, x + u, x + u + 1, z - 1, z + 1, CUIVRE, () => .7);
    d.face(y - 1, x + 10, x + 26, 0, 36, SUIE, (X, z) => { const ax = x + 14 + z * .16, u = X - ax; if (z > 29) { const c = Math.hypot(X - ax - 2.6 + (z - 29) * .16, z - 31.4); return c > 1.5 && c < 3.2 && (z > 31 || u < 1) ? { m: BOIS, t: .66 } : null; } const l = z < 3 ? .6 : z < 22 ? 1.4 + (z - 3) * .13 : 3.4 - (z - 22) * .5; return z < 26 ? Math.abs(u) > l ? null : { m: LAINE, t: .42 + (u < 0 ? .16 : -.06) + (Math.abs(z - 15 - u) < 1 ? .2 : 0), nx: u * .2 } : Math.abs(u) < 1 ? { m: BOIS, t: .6 } : null; });
    d.sprite(x - 11, y + 6, 0, SOULIER, BOTTIN); d.sprite(x - 1, y + 7, 0, SOULIER, BOTTIN); lampe(d, x - 23, y + 1);
  },
  // 5 · un petit : sa chaise, sa veste, ses bottines, son cheval de bois
  (d, x, y) => {
    const c = chaise(d, x - 16, y, .68); manteau(d, x - 9, c.a + 1, c.haut, .64, -1, ROUGE, LIN); d.sprite(x + 2, y + 1, 0, PETITE, BOTTIN); d.sprite(x + 6, y + 5, 0, PETITE, BOTTIN);
    const h = ['............oo.', '...........ommo', '..........cmmmm', '.........ccmm.m', 'c.......ccmm...', 'cc.mmmmmmmmm...', '.cmMMMMMMMmm...', '.cmmmmmmmmmm...', '..mm......mm...', '..mm......mm...', '..mm......mm...', 'bbbbbbbbbbbbbbb', '.kok.......kok.', '.kkk.......kkk.']; d.sprite(x + 15, y + 1, 0, h, { m: [CLAIR, .66], M: [ROUGE, .66], o: [CLAIR, .84], c: [SUIE, .5], b: [BOIS, .6], k: [SUIE, .3] }); lampe(d, x - 27, y + 2);
  },
];

export function restes(d: Deco) { for (const r of RESTES) { d.under(r.x + r.de, r.x + r.a, r.y - 5, r.y, .5, 3); POSES[r.s]!(d, r.x, r.y); } }
