/**
 * LE DESSOUS : décor éclairé par le moteur, dessous.{albedo,geo,mat,sun}.png. Cotes : src/levels/dessous.room.ts.
 * `sun` : la nappe de la porte, quand elle s'ouvre. La tache du soupirail, elle, est peinte.
 * `npx tsx tools/rooms/dessous.ts`
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Pixels } from '../../src/core/types';
import { DESSOUS_GEO as G, FENTES, JOUR } from '../../src/levels/dessous.room';
import { hex, savePng, saveSurface } from '../paint/kit';
import type { Mat, Rng } from '../paint/kit';
import { M, corde, glene, mat, mur } from './coulisses.bric';
import { affiche, etabli, miroir, pantins, perchoir } from './dessous.loge';
import { Deco, fbm, grain, noise, rng, smooth } from './seuil.brushes';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '../../public/art/rooms'), N = G.nord, S = G.sud, F = G.fosse;
const OCRE = mat('3a2436 6a4048 98645a c08e70 dcb890 f2dcb4'), MOELLON = mat('16142a 2a2640 443e58 625a70 867c88 aca4a4');

// ───────────────────────── SOL ─────────────────────────
function plancher(d: Deco, R: Rng) {
  // on va toujours de l'échelle à l'établi : le bois en garde le chemin
  const pas = (x: number, y: number) => { const c = N + 62 + Math.sin(x * .017) * 10 + 14 * smooth(520, 640, x); return .12 * smooth(24, 0, Math.abs(y - c)) + (fbm(x * .03, y * .05, 7, 3) - .5) * .24 - .16 * smooth(12, 0, y - N) - .1 * smooth(40, 0, x - G.ouest); };
  d.planks(0, F.x0, N - 2, S + 4, M.plancher, R, pas); d.planks(F.x1, G.w, N - 2, S + 4, M.plancher, R, pas);
  for (const x of [F.x0 - 5, F.x1]) d.flat(0, x, x + 5, N, S + 4, M.poutre, (u, y) => .58 + grain(y, u, 5) + ((x < F.x1 ? u === F.x0 - 1 : u === F.x1) ? .2 : 0));
  // la même lampe, au même endroit, tous les soirs
  for (const [x, y, k] of [[G.rond.x - 3, G.rond.y - 2, .6], [G.rond.x + 4, G.rond.y + 1, .72], [G.rond.x, G.rond.y, .46]] as const) for (let v = -7; v <= 7; v++) for (let u = -12; u <= 12; u++) { const q = Math.hypot(u / 10, v / 5.6); if (q < 1.12) d.shade(x + u, y + v, q > .8 && q < 1.04 ? k : .94); }
  // copeaux sous l'établi, et jusqu'où ils ont roulé
  const E = G.etabli; for (let i = 0; i < 90; i++) { const x = E.x0 + 4 + R() * 58, y = E.y1 - 6 + R() * R() * 26; if (R() < .5) d.tint(x, y, hex('e8c48c'), .8); else { d.tint(x, y, hex('dcb47c'), .7); d.tint(x + 1, y, hex('f4dca4'), .7); } }
  // bord sud : la poutre qui ferme la vue, puis le noir
  d.face(S + 7, 0, G.w, 0, 7, M.poutre, (x, z) => .4 + grain(x, z, 3) + (z === 7 ? .24 : 0) - (x % 97 === 0 ? .2 : 0)); d.flat(7, 0, G.w, S + 7, G.h + 8, M.suie, (x, y) => .24 - (y - S - 7) * .012 + grain(x, y, 9) * .4);
}
/** La fosse : on en voit la paroi du fond, étayée, l'ascenseur arrêté trop bas, puis plus rien. */
function fosse(d: Deco) {
  const { x0, x1, fond } = F, mi = (x0 + x1) >> 1;
  for (let y = N; y < S + 7; y++) for (let x = x0; x < x1; x++) {
    const p = y - N, u = x - x0, b = Math.min(u, x1 - 1 - u), nuit = smooth(fond, 6, p); let m: Mat = M.poutre, t = .06;
    if (p < fond) { const plan = (p / 11) | 0, j = p % 11 === 0; t = (j ? .16 : .5 + (noise(plan, 3, 8) - .5) * .14 + grain(x, p, plan * 7 + 3) * .7); if (b < 7 || Math.abs(x - mi) < 3) { t = .66 + grain(p, x, 21) - (b === 6 || x === mi + 2 ? .22 : 0) + (b === 0 ? .14 : 0); } t *= .1 + .9 * nuit; }
    // le plateau arrêté, deux chaînes qui le tenaient
    if (p >= 44 && p < 50 && b > 9) { m = M.chene; t = p === 44 ? .74 : .4 + grain(x, p, 4) * .5; } if (p < 45 && (u === 16 || u === x1 - x0 - 17) && p % 4 < 3) { m = M.fer; t = .8 * nuit + .2; }
    if (p >= fond) { m = M.suie; t = .03; } d.put(x, y, m, t, 0, .2, 0);
  }
  for (const [x, y, l] of [[x0 + 4, N + 40, 9], [x1 - 13, N + 66, 9]] as const) for (let i = 0; i < l; i++) d.put(x + i, y, M.fer, .4, 0, .8, 0);
}

// ───────────────────────── MURS ─────────────────────────
/** À l'ouest, la carcasse : gros moellons, et l'échelle vers la trappe. */
function fondations(d: Deco) {
  d.face(N - 1, 0, G.planches.x0 + 4, 0, 152, MOELLON, (x, z) => { const r = z / 13 | 0, u = x + (r & 1) * 13 + (r * 7) % 9, j = z % 13 === 0 || u % 25 === 0, q = fbm(x * .06, z * .06, 9, 3); return { t: (j ? .16 : .46 + (noise(r, u / 25 | 0, 5) - .5) * .26 + (z % 13 === 12 ? .1 : 0)) + (q - .5) * .3 - smooth(20, 0, z) * .1, nz: z % 13 === 12 ? .4 : 0 }; });
}
/** L'échelle monte par la trappe et sort de l'image. */
function echelle(d: Deco) {
  const { x, l } = G.echelle, a = x - l / 2 - 3, b = x + l / 2 + 3;
  for (const u of [a, b - 3]) d.box(u, u + 3, N + 3, N + 6, 0, 158, M.pin, { t: .56, vert: true }); for (let z = 9; z < 156; z += 11) d.box(a + 3, b - 3, N + 4, N + 6, z, z + 3, M.pin, { t: .62 });
}
/** Le tambour : une grande roue de bois, sa corde, et les fils qui montent faire bouger le monde du dessus. */
function tambour(d: Deco) {
  const { x0, x1, y1, z, r } = G.tambour, cx = (x0 + x1) >> 1; d.under(x0, x1, N + 2, y1, .4, 6);
  for (const x of [x0, x1 - 7]) d.box(x, x + 7, N + 2, y1 - 6, 0, z + 8, M.chene, { t: .44, vert: true }); d.box(x0 - 2, x1 + 2, y1 - 8, y1, 0, 6, M.chene, { t: .46 });
  d.face(y1 - 4, cx - r - 2, cx + r + 3, z - r - 2, z + r + 2, M.chene, (x, q) => {
    const u = x - cx, v = q - z, h = Math.hypot(u, v), a = Math.atan2(v, u) + .2; if (h > r + .6) return null; const jour = (v - u * .5) / r;
    if (h < 4.4) return { m: M.fer, t: h < 1.8 ? .1 : .5 + jour * .3 }; if (h > r - 4) return { t: h > r - .7 || h < r - 3.2 ? .22 : .5 + jour * .22 + grain(a * 14, h, 4) * .5 };
    if (h > r - 8 && h <= r - 4) return { m: M.corde, t: .46 + ((a * 26 | 0) & 1 ? .2 : -.08) }; const s = ((a / (Math.PI / 4)) % 1 + 1) % 1, e = Math.min(s, 1 - s) * h * Math.PI / 4; return e < 1.8 ? { t: .54 + (v > 0 ? .1 : 0) } : null;
  });
  for (const [x, t] of [[cx - r + 5, .5], [cx + r - 6, .6]] as const) corde(d, x, y1 - 5, z + 6, 140, { t, gros: true }); for (const [x, q, l] of [[101, 96, 26], [131, 90, 32]] as const) glene(d, x, N + 3, q, l, x);
}
/** Planches de pin chaulées : c'est l'écran du géant. Elles continuent derrière la fosse, avec les deux glissières. */
function planches(d: Deco) {
  const { x0 } = G.planches, x1 = G.loge.x0, m = mur(M.latte), lg = 15;
  d.face(N, x0, x1, 0, 152, m, (x, z) => { const b = (x - x0) / lg | 0, u = (x - x0) % lg, bout = 60 + (b * 37) % 70, loin = smooth(F.x0 - 14, F.x0 + 20, x); return { t: .58 + (noise(b, 2, 4) - .5) * .16 + grain(z, u + b * 9, b * 13) * .5 - (u === 0 ? .24 : u === 1 ? -.06 : 0) - (z === bout ? .2 : 0) - ((z === bout + 3 || z === bout - 3) && (u === 4 || u === 10) ? .26 : 0) - smooth(18, 0, z) * .12 - loin * .1 }; });
  d.box(x0 - 5, x0 + 1, N - 2, N + 3, 0, 152, M.poutre, { t: .5, vert: true });
  for (const x of [F.x0 + 6, F.x1 - 12]) { d.box(x, x + 6, N, N + 3, 0, 152, M.chene, { t: .44, vert: true }); for (let z = 2; z < 140; z++) d.put(x + 3, N + 3 - z, M.suie, .3, 0, 0, z); } d.box(F.x1 - 1, G.loge.x0, N - 2, N + 5, 0, 152, M.poutre, { t: .54, vert: true });
  // un contrepoids, resté en haut
  corde(d, F.x0 + 40, N + 4, 108, 150, { gros: true }); d.box(F.x0 + 32, F.x0 + 49, N + 2, N + 8, 84, 104, M.fer, { t: .44 }); d.box(F.x0 + 36, F.x0 + 45, N + 3, N + 7, 104, 108, M.fer, { t: .52 });
}
/** La loge : un enduit d'ocre que des années de lampe ont noirci au-dessus de la petite maison, et une plinthe. */
function loge(d: Deco) {
  const { x0, x1 } = G.loge, m = mur(OCRE), X = G.maison.x;
  d.face(N, x0, G.w, 0, 152, m, (x, z) => { const q = fbm(x * .022, z * .026, 31, 4), use = fbm(x * .08, z * .08, 12, 3), suie = smooth(70, 0, Math.hypot((x - X) * .7, z - 150)) * .26; return { t: .62 + (q - .5) * .34 + (use - .5) * .14 - suie - smooth(26, 0, x1 - x) * .06 - smooth(14, 0, x - x0) * .1 - smooth(24, 0, z) * .06 }; });
  // l'enduit tombé, et la brique dessous
  for (const [cx, cz, rx, rz, sd] of [[512, 124, 15, 8, 3], [700, 122, 9, 6, 8]] as const) d.face(N + .1, cx - rx * 2, Math.min(G.w, cx + rx * 2), Math.max(9, cz - rz * 2), cz + rz * 2, M.brique, (x, z) => { const q = Math.hypot((x - cx) / rx, (z - cz) / rz) + (fbm(x * .11, z * .11, sd) - .5) * 1.4; if (q > 1) return null; const r = z / 6 | 0; return z % 6 === 0 || (x + (r & 1) * 7) % 14 === 0 ? .2 : .52 + (noise(r, x / 14 | 0, sd) - .5) * .3 - (q > .86 ? .2 : 0); });
  d.box(x0, G.porte.x - G.porte.l / 2 - 5, N - 1, N + 2, 0, 8, M.chene, { t: .5 }); d.box(G.porte.x + G.porte.l / 2 + 5, G.w, N - 1, N + 2, 0, 8, M.chene, { t: .5 });
}
/** La porte de la ruelle, fermée : c'est la même pierre, le même bois ; un fil d'or dessous. Tout est du mur, le cadre aussi : les ombres y passent. L'ouverture est une image à part (dessous.dessins.ts). */
function porte(d: Deco) {
  const { x, l, h } = G.porte, a = x - l / 2, b = x + l / 2, y = N + 1;
  for (const [u, v] of [[a - 6, a], [b, b + 6]] as const) d.box(u, v, N - 2, N + 3, 0, h + 6, mur(M.chene), { t: .52, vert: true }); d.box(a - 6, b + 6, N - 2, N + 3, h, h + 6, mur(M.chene), { t: .58 });
  d.face(y, a, b, 0, h, mur(M.pin), (u, z) => { const q = (u - a) % 9.5, n = (u - a) / 9.5 | 0; if (z <= 1) return { m: { ...M.or, emit: .9 }, t: .8 }; return { t: .56 + (noise(n, 1, 3) - .5) * .14 + grain(z, u, n * 11) * .7 - (q < 1 ? .28 : q < 2 ? -.08 : 0) - (z > h - 2 ? .16 : 0) }; });
  for (const z of [16, 62]) { d.face(y + .6, a + 1, b - 5, z, z + 4, mur(M.fer), (u, q) => .48 + (q === z + 4 ? .2 : 0) + ((u - a) % 9 === 4 && q === z + 2 ? .4 : 0)); }
  // la poignée, usée ; plus bas, des petites marques, une par année
  for (let i = 0; i < 9; i++) d.put(b - 6, y + 1 - 36 - i, mur(M.fer), i === 0 || i === 8 ? .5 : .8, .4, 0, 36 + i); for (const z of [20, 23, 27, 30, 32]) for (let i = 0; i < 4; i++) d.tint(a + 3 + i, y - z, hex('3a2030'), .8);
}
/** Deux patères : la basse a gardé un petit bonnet ; la haute, à hauteur d'homme, rien. */
function pateres(d: Deco) {
  const crochet = (x: number, z: number) => { for (const [u, v, t] of [[0, 0, .6], [0, -1, .7], [0, -2, .6], [1, -3, .8], [2, -3, .9], [3, -2, 1], [3, -1, .8]] as const) d.put(x + u, N + 3 - z - v, M.fer, t, 0, .4, z + v); };
  d.box(771, 789, N, N + 2, 74, 78, M.chene, { t: .56 }); for (const x of [774, 783]) crochet(x, 75); d.box(771, 789, N, N + 2, 42, 46, M.chene, { t: .56 }); crochet(774, 43);
  d.sprite(779, N + 4, 32, ['....ll....', '...llll...', '....oO....', '...oOOo...', '..ooOOOo..', '..oOOOOo..', '.ooOOkOOo.', '.oOOOkOOo.', 'oOOOkOOOOo', 'dddddddddd', 'dDdDdDdDdd', '.dddddddd.'], { o: [M.velours, .5], O: [M.velours, .8], k: [M.velours, .4], d: [M.lin, .6], D: [M.lin, .8], l: [M.lin, .9] });
}
/** Le soupirail : une fente en haut du mur, deux barreaux dont l'un manque. */
function soupirail(d: Deco) {
  const { x0, x1, z0, z1 } = G.soupirail; d.face(N + 1, x0 - 5, x1 + 5, z0 - 5, z1 + 5, MOELLON, (x, z) => { const u = x - x0 + 5, dedans = x >= x0 && x < x1 && z > z0 && z <= z1; return dedans ? null : .62 + (noise(u / 9 | 0, z / 9 | 0, 4) - .5) * .3 - (u % 12 === 0 && (z < z0 || z > z1) ? .3 : 0) + (z === z0 ? .2 : 0); });
  d.face(N + 1, x0, x1, z0, z1, { ...M.or, emit: .95 }, (x, z) => { const u = (x - x0) / (x1 - x0), toit = z0 + 7 + (u < .4 ? u * 22 : u < .56 ? 4 : 13 - (u - .56) * 16); return { t: z < toit ? .42 : .74 + (z - z0) * .008, m: z < toit ? { ...M.rose, emit: .5 } : { ...M.or, emit: .95 } }; });
  for (const x of [x0 + 9, x0 + 28]) for (let z = z0 + 1; z <= z1; z++) { d.put(x, N + 2 - z, M.fer, .2, 0, 0, z); d.put(x + 1, N + 2 - z, M.fer, .5, 0, 0, z); }
}
/**
 * Le plafond : le DESSOUS de la scène. Ses lames viennent vers nous, une grosse lambourde les porte contre le mur, une autre plus près ; entre elles, des fentes (FENTES).
 * La lumière qui passe par ces fentes et par la trappe est une image à part (src/levels/dessous.dessus.ts) : elle change avec ce qu'on a laissé là-haut.
 */
function scene(d: Deco) {
  const T = G.trappe, trou = (x: number) => x >= T.x0 && x < T.x1, y = N + 9, bas = 140;
  d.face(N + 1, T.x0, T.x1, 128, 153, { ...M.nuit, emit: .2 }, () => .3);
  d.face(y, 0, G.w, bas, 162, M.poutre, (x, z) => {
    if (trou(x)) return null; let i = 0; while (i < FENTES.length && FENTES[i]! <= x) i++; const g = FENTES[i - 1] ?? 0, u = x - g;
    // au loin le bois se perd ; deux clous par lame sur la lambourde proche ; un bout de lame de temps en temps
    const bout = 145 + (i * 29) % 13; return { m: M.pin, t: u === 0 ? .06 : .4 + (noise(i, 4, 6) - .5) * .2 + grain(z, x, i * 7) * .55 - smooth(10, 0, z - bas) * .16 - (u === 1 ? .1 : 0) - (z === bout ? .22 : 0) };
  });
  for (const [a, b] of [[0, T.x0 - 3], [T.x1 + 3, G.w]] as const) {
    d.box(a, b, N + 2, N + 9, 134, 141, M.chene, { t: .46 }); d.box(a, b, N + 10, N + 14, 162, 170, M.chene, { t: .38 });
    for (let x = a + 9; x < b - 4; x += 23) { d.put(x, N + 9 - 137, M.fer, .7, 0, .5, 137); d.put(x, N + 9 - 139, M.fer, .4, 0, .5, 139); }
  }
  // le cadre de la trappe, plus clair d'avoir servi ; ses deux battants pendent, ouverts pour toujours
  for (const [a, b] of [[T.x0 - 4, T.x0], [T.x1, T.x1 + 4]] as const) d.box(a, b, N + 2, N + 15, 134, 168, M.pin, { t: .64, vert: true });
  for (const [a, b, c] of [[T.x0 - 10, T.x0 - 4, 1], [T.x1 + 4, T.x1 + 10, -1]] as const) {
    d.box(a, b, N + 4, N + 16, 108, 143, M.pin, { t: .54, vert: true }); for (const z of [114, 132]) d.box(a - (c > 0 ? 0 : 1), b + (c > 0 ? 1 : 0), N + 15, N + 17, z, z + 3, M.fer, { t: .6 });
    d.box(c > 0 ? b - 1 : a - 1, c > 0 ? b + 2 : a + 2, N + 14, N + 18, 140, 145, M.fer, { t: .8 });
  }
  const a = G.ailes; for (const u of [-13, 13]) corde(d, a.x + u, a.y, a.z + 24, 146, { t: .56 });
}

// ───────────────────────── LUMIÈRE ─────────────────────────
/** La tache du soupirail, à sa place exacte : elle ne bouge plus depuis longtemps. */
function tache(d: Deco) {
  const kx = JOUR.x / -JOUR.y, kz = JOUR.z / -JOUR.y, s = G.soupirail;
  for (let y = N + 20; y < S; y++) for (let x = 700; x < G.est; x++) {
    const z = d.zAt(x, y), wy = d.wyAt(x, y), q = wy - N, X = x + kx * q, Z = z + kz * q; if (z > 2 || X <= s.x0 || X >= s.x1 || Z <= s.z0 || Z >= s.z1 || Math.abs(X - s.x0 - 9.5) < 1 || Math.abs(X - s.x0 - 28.5) < 1) continue;
    const bord = Math.min(X - s.x0, s.x1 - X, Z - s.z0, s.z1 - Z) < 1.6; if (bord && (x + y & 1)) continue; d.tint(x, y, hex(bord ? 'd8743c' : 'f0a050'), .74); d.setMat(x, y, { emit: bord ? .4 : .62 });
  }
}
/** La porte ouverte verse une nappe, large et courte. */
function masque(d: Deco): Pixels {
  const out: Pixels = { w: d.w, h: d.h, data: new Uint8ClampedArray(d.w * d.h * 4) }, p = G.porte;
  for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) {
    const i = (y * d.w + x) * 4, wy = d.wyAt(x, y); out.data[i + 3] = 255; if (wy < N + 2 || d.s.geo.data[i + 1]! < 150) continue; let r = 0;
    for (const [a, b] of [[-.3, -.3], [.3, -.3], [-.3, .3], [.3, .3]] as const) { const q = wy + b - N, u = Math.abs(x + a - p.x + q * .16) - p.l / 2 - q * .1; if (u < 0) r += .25 * smooth(78, 6, q) * smooth(0, -5, u); }
    out.data[i] = 255 * r;
  }
  return out;
}

export function dessous(): Deco {
  const d = new Deco(G.w, G.h); plancher(d, rng(23)); fosse(d); fondations(d); planches(d); loge(d); tambour(d); affiche(d); miroir(d); perchoir(d); etabli(d); porte(d); pateres(d); soupirail(d); pantins(d); scene(d); echelle(d); tache(d); return d;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const d = dessous(); saveSurface(d.s, join(OUT, 'dessous')); savePng(masque(d), join(OUT, 'dessous.sun.png')); }
