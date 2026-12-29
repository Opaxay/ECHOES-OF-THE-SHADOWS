/** Le bric-à-brac des coulisses : ce qui pend, ce qui s'empile, ce qui tourne. Tout ce qui est petit est peint contre un mur, hors du chemin. */
import { COULISSES_GEO as G } from '../../src/levels/coulisses.room';
import { hex, ramp } from '../paint/kit';
import type { Mat, Rng } from '../paint/kit';
import { Deco, R2, fbm, grain, noise, smooth } from './seuil.brushes';

export const mat = (c: string, o: Partial<Mat> = {}): Mat => ({ ramp: ramp(c), dither: .4, ...o });
export const M = {
  latte: mat('2e1e34 584050 8a6a66 b4927a d6b892 f0deb6'), chaux: mat('3a3048 685a6c 988692 bcaaa4 d8cab4 f0e6cc'), crasse: mat('241c34 443650 6a5662 8c7674 ac9686 ccb89c'),
  brique: mat('140f24 2a1e3a 46304c 64465a 866068 a88078'), pin: mat('24182c 4a3040 78504c a4745a cc9c70 ecc890'), chene: { ramp: R2.chene, dither: .4 } as Mat, poutre: { ramp: R2.poutre, dither: .4 } as Mat,
  plancher: mat('180f20 30202e 50343e 744e4c 98705c bc967a'), lin: mat('3c3248 6a5a66 988478 c0aa8c dcccaa f4ead0'), corde: mat('2c1c2c 5c4040 906a4c c09a64 e4c88c fff0c0'), fer: { ramp: R2.fer, dither: .3 } as Mat,
  velours: mat('12081c 2c0f2a 541c36 822c3e ac444c d87060'), or: mat('4a2c30 8a5634 c8903e f0c860 fff0b0', { dither: .3 }), nuit: mat('10122c 1e2650 32427a 5068a0 86a0c4 c8dcdc'), sapin: mat('0e2030 1a3c48 2e605c 549070 94b87c d8dc98'),
  sarcelle: mat('101a30 1c3044 2e4c58 4a6e70 74968a acc4a8'), rose: mat('341c38 6a3854 a45c6c d48c84 f0c0a0 fff0d0'), mer: mat('0e1a38 1c3a62 2e6488 5494a8 90c4c4 e0ece0'), suie: { ramp: R2.suie, dither: .4 } as Mat, craie: mat('6a6480 948ea0 bcb8bc dcdacc f8f4e4'),
};
export const mur = (m: Mat): Mat => ({ ...m, screen: 1 });

export function corde(d: Deco, x: number, y: number, z0: number, z1: number, o: { m?: Mat; t?: number; gros?: boolean } = {}) {
  const m = o.m ?? M.corde, t = o.t ?? .5; for (let z = Math.ceil(z0); z < z1; z++) { const k = (z & 3) < 2; d.put(x, y - z, m, t + (k ? .14 : -.1), -.3, 0, z); if (o.gros) d.put(x + 1, y - z, m, t + (k ? -.12 : .06), .4, 0, z); }
}
/** Corde lovée sur son cabillot : trois boucles qui pendent. */
export function glene(d: Deco, x: number, y: number, z: number, l: number, sd: number) {
  d.box(x - 1, x + 1, y - 2, y, z - 5, z + 4, M.pin, { t: .6, vert: true });
  for (const [dx, k] of [[-4, 1], [-2, .8], [3, .92], [5, .7]] as const) for (let i = 0; i <= l * k; i++) { const u = i / (l * k), X = Math.round(x + dx * Math.sin(Math.min(1, u * 1.15) * Math.PI * .62)); d.put(X, y + 1 - (z - i), M.corde, .54 + ((i + sd) % 4 < 2 ? .13 : -.12) - u * .1, dx < 0 ? -.4 : .4, 0, z - i); }
  for (let i = -3; i <= 4; i++) d.put(x + i, y + 2 - (z - Math.round(l * .32)), M.corde, i & 1 ? .74 : .5, 0, 0, z - Math.round(l * .32));
}
export function sac(d: Deco, x: number, y: number, z: number, r = 5) {
  corde(d, x, y, z + 12, 250, { t: .4 }); d.lathe(x, y, z, [r - 2, r - .6, r, r, r, r - .3, r - .8, r - 1.6, r - 2.6, 1.6, 1, 2, 2.4], M.lin, { t: .46, k: .5, seed: x });
}

/** Un châssis vu de dos : le cadre de pin, ses écharpes, la toile brute que la peinture a traversée par taches. */
function chassisDos(d: Deco, x0: number, x1: number, y: number, h: number, sd: number, teinte: string) {
  const w = x1 - x0, mi = Math.round(h * .52), c = hex(teinte);
  d.under(x0, x1, y - 3, y + 1, .45, 4);
  d.face(y, x0, x1, 0, h, M.lin, (x, z) => {
    const u = x - x0, b = Math.min(u, w - 1 - u), cadre = b < 5 || z <= 6 || z > h - 6 || Math.abs(z - mi) < 3, dc = b - 5 + Math.min(z - 6, h - 6 - z), ech = Math.abs(dc - 11) < 2.2;
    if (cadre || ech) { const long = b < 5 ? grain(z, u, sd) : grain(u, z, sd), bord = b === 4 && z > 6 && z <= h - 6 || z === 7 || z === h - 6; return { m: M.pin, t: .5 + long + (z === h || u === 0 ? .16 : 0) - (bord ? .2 : 0) - (b === 2 && (z === 4 || z === h - 3 || Math.abs(z - mi) < 1) ? .3 : 0), nx: u === 0 ? -.5 : u === w - 1 ? .5 : 0 }; }
    const tache = fbm(x * .05 + sd, z * .045, sd, 3); return { t: .5 + (fbm(x * .1, z * .1, sd + 5) - .5) * .3 - smooth(8, 0, Math.min(b - 5, z - 6, h - 6 - z)) * .16 + ((x + z) & 1) * .03 - (tache > .56 ? .12 : 0) - (dc < 11 ? .05 : 0) - smooth(34, 0, z) * .1, nx: (fbm(x * .06, z * .02, sd + 8) - .5) * .5 };
  });
  for (let z = 8; z < h - 6; z++) for (let x = x0 + 5; x < x1 - 5; x++) { const k = fbm(x * .05 + sd, z * .045, sd, 3); if (k > .56 && Math.abs(z - mi) > 3) d.tint(x, y - z, c, Math.min(.8, .22 + (k - .56) * 1.2)); }
  for (let z = 1; z <= h; z++) d.put(x1, y - z, M.pin, .28, .8, 0, z);
}
/** Un châssis tourné vers nous : la mer. Trois rangs de vagues de carton, qu'on faisait aller et venir derrière un bateau. Aucun trou, aucune porte : rien à y chercher. */
function chassisFace(d: Deco, x0: number, x1: number, y: number, h: number) {
  d.under(x0, x1, y - 3, y + 1, .45, 4);
  for (const [k, sommet, pas, dec] of [[0, h - 12, 21, 4], [1, h * .56, 25, 15], [2, h * .27, 21, 9]] as const) d.face(y - 4 + k * 2, x0, x1, 0, h, M.sapin, (x, z) => {
    // une crête qui se casse : elle monte doucement, puis retombe d'un coup en crochet
    const u = (((x - x0 + dec) % pas) + pas) % pas / pas, crete = sommet + 11 * (u < .72 ? smooth(0, .72, u) : 1 - smooth(.72, 1, u) * 1.1) - 4, bas = crete - z; if (bas < 0) return null;
    if (u > .74 && u < .9 && bas > 2 && bas < 5 && z > sommet) return null;
    const ligne = Math.abs((bas + 3 * Math.sin(u * 6.28)) % 13 - 6.5) < 1, bois = x - x0 < 2 || x1 - 1 - x < 2;
    if (bas < 3) return { m: M.chaux, t: .74 - bas * .06, nz: .3 }; if (bois) return { m: M.pin, t: .5 };
    return { m: M.mer, t: [.42, .56, .7][k]! - smooth(0, 34, bas) * .16 + (ligne ? .12 : 0) + (fbm(x * .07, z * .07, 41 + k) - .5) * .24 };
  });
}
export function chassis(d: Deco) {
  const { x0, x1, h } = G.chassis, N = G.nord;
  chassisDos(d, x0 + 4, x0 + 78, N + 3, h, 11, '2c4a78'); chassisDos(d, x0 + 30, x1, N + 9, h - 16, 23, '8a3a4a'); chassisDos(d, x0, x0 + 58, N + 15, h - 36, 37, '2e6058'); chassisFace(d, x0 + 40, x1 + 1, N + 20, 88);
  // une colonne de carton
  d.under(x0 + 4, x0 + 24, G.chassis.y1 - 6, G.chassis.y1, .5, 4); d.lathe(x0 + 14, G.chassis.y1 - 5, 0, [10, 10, 10, 8, 7, ...Array.from({ length: 46 }, (_, i) => 6.6 - i * .012), 7.4, 9, 10, 10], M.chaux, { t: .54, k: .5, stave: 9, seed: 5 });
}

/** La malle aux étoffes : couvercle levé, et ce qui en déborde depuis la dernière fois. */
export function malle(d: Deco) {
  const { x0, x1, y1, h } = G.malle, N = G.nord, w = x1 - x0; d.under(x0, x1, N, y1, .4, 6);
  d.box(x0, x1, N + 4, y1, 0, h, M.chene, { t: .46 });
  d.face(y1 + .2, x0, x1, 0, h, M.or, (x, z) => { const u = x - x0; return u < 3 || u >= w - 3 || z <= 3 || z > h - 3 || Math.abs(u - w * .28) < 1.6 || Math.abs(u - w * .72) < 1.6 ? { m: M.fer, t: .5 + (z === h || u === 0 ? .2 : 0) - ((z + u) % 7 === 0 ? .24 : 0) } : null; });
  d.sprite(x0 + (w >> 1) - 3, y1 + .4, h - 12, ['ooooooo', 'oOOOOOo', 'oOk kOo', 'oOOkOOo', '.oOOOo.', '..ooo..'], { o: [M.or, .4], O: [M.or, .7], k: [M.suie, .1] });
  // le couvercle ouvert contre le mur
  d.face(N + 3, x0 + 1, x1 - 1, h, h + 22, M.chene, (x, z) => { const u = x - x0, c = Math.min(u - 1, w - 2 - u, h + 22 - z); if (c < 0 || h + 22 - z < 3 - Math.min(3, Math.min(u, w - u) * .5)) return null; return c < 3 ? { m: M.chene, t: .52 + (c === 0 ? .16 : 0) } : { m: M.velours, t: .5 + Math.sin(u * .7 + z * .1) * .14 + ((u + z) % 9 === 0 && (u - z + 90) % 9 === 0 ? .3 : 0) }; });
  // trois étoffes : un voile bleu, un pan d'or, une rayée qui coule jusqu'au sol
  const pan = (a: number, b: number, z1: number, z0: number, m: Mat, sd: number, raye = 0) => { for (let x = a; x < b; x++) { const u = (x - a) / (b - a), bas = z0 + Math.abs(Math.sin(u * 7 + sd)) * 5; for (let z = Math.round(bas); z <= z1 + Math.round(Math.sin(u * Math.PI) * 5); z++) { const pli = Math.sin(x * .85 + sd + z * .06), r = raye && ((z + (pli > 0 ? 1 : 0)) / raye | 0) % 2; d.put(x, y1 + 2 - z, r ? M.lin : m, .52 + pli * .2 + (z > z1 ? .14 : 0) - (z < bas + 1.5 ? .2 : 0), pli * .5, z > z1 ? .6 : .1, z); } } };
  pan(x0 + 5, x0 + 21, h, 9, M.nuit, 1); pan(x0 + 17, x0 + 35, h + 1, 15, M.or, 2.4); pan(x1 - 21, x1 - 5, h, 4, M.velours, 4, 4);
}

/** Le tableau des accessoires : planches vernies de sarcelle. Une chose partie y laisse sa forme pâle. */
export function tableau(d: Deco) {
  const { x0, x1, z0, z1 } = G.tableau, y = G.nord + 1, w = x1 - x0;
  d.face(y, x0, x1, z0, z1, M.sarcelle, (x, z) => { const u = x - x0, b = Math.min(u, w - 1 - u, z - z0 - 1, z1 - z); if (b < 3) return { m: M.chene, t: .52 + (z > z1 - 1 || u === 0 ? .2 : b === 2 ? -.2 : 0) + grain(u, z, 5) * .6 }; const j = (z - z0) % 15 === 0; return (j ? .16 : .42) + grain(x, z, 9) * .9 - (b < 5 ? .1 : 0); });
  const pale = (cx: number, cz: number, ok: (u: number, v: number) => boolean) => { for (let v = -34; v <= 34; v++) for (let u = -24; u <= 24; u++) { if (!ok(u, v)) continue; const bord = !ok(u - 1, v) || !ok(u + 1, v) || !ok(u, v - 1) || !ok(u, v + 1); d.put(cx + u, y - (cz + v), M.sarcelle, bord ? .72 : .84 + (noise((cx + u) * .3, v * .3, 3) - .5) * .14, 0, 0, cz + v); } for (const s of [-1, 1]) d.put(cx + s * 2, y - (cz + 2), M.fer, .8, 0, 0, cz + 2); };
  // un géant, une cloche pour tête, et deux ailes ouvertes
  pale(x0 + 28, z0 + 46, (u, v) => { const a = Math.abs(u); return v > 17 && v < 33 && a < 4.5 + (33 - v) * .28 || v > 13 && v <= 17 && a < 3 || v > -34 && v <= 13 && a < 5 + (13 - v) * .12 || v > -8 && v < 26 && a > 5 && a < 22 && v < 4 + a * .92 && v > a * 1.25 - 16 && (a + v * .4) % 6 > .9; });
  // une fenêtre et ses quatre carreaux ; un poisson
  pale(x0 + 68, z0 + 66, (u, v) => Math.abs(u) < 11 && Math.abs(v) < 13 && (Math.abs(u) > 8.5 || Math.abs(v) > 10.5 || Math.abs(u) < 1.4 || Math.abs(v) < 1.4));
  pale(x0 + 69, z0 + 40, (u, v) => Math.hypot(u / 9, v / 4) < 1 || u > 7 && u < 13 && Math.abs(v) < u - 6);
  // deux choses sont restées, clouées : une barque à voile, un croissant
  const reste = (cx: number, cz: number, m: Mat, ok: (u: number, v: number) => boolean) => { for (let v = -12; v <= 12; v++) for (let u = -12; u <= 12; u++) if (ok(u, v)) d.put(cx + u, y + 1 - (cz + v), m, .62 + (ok(u, v + 1) ? 0 : .24) - (ok(u, v - 1) ? 0 : .26) + (noise(u * .6, v * .6, 8) - .5) * .16, 0, 0, cz + v); };
  reste(x0 + 58, z0 + 17, M.nuit, (u, v) => v < 0 && v > -5 && Math.abs(u) < 10 + v * .8); reste(x0 + 58, z0 + 18, M.lin, (u, v) => v > 0 && v < 11 && u < 8 - v * .72 && u > -1 || v > 0 && v < 9 && u < -2 && u > -7 + v * .7);
  reste(x0 + 78, z0 + 18, M.or, (u, v) => Math.hypot(u, v) < 8 && Math.hypot(u - 3.4, v - 1.4) > 6.6);
}

/** Le bâti du treuil et son tambour ; la roue, elle, tourne : c'est une image à part (coulisses.dessins.ts). */
export function treuil(d: Deco) {
  const { x0, x1, y1, z } = G.tambour, N = G.nord; d.under(x0, x1, N + 2, y1, .4, 6);
  for (const x of [x0, x1 - 6]) { d.box(x, x + 6, N + 3, y1, 0, z + 9, M.chene, { t: .5, vert: true }); d.box(x - 3, x + 9, N + 1, y1 + 1, 0, 5, M.chene, { t: .42 }); }
  d.face(N + 12, x0 + 6, x1 - 6, z - 9, z + 9, M.corde, (x, q) => { const v = (q - z) / 9.6, r = Math.sqrt(Math.max(0, 1 - v * v)); return { t: .3 + r * .34 + ((x + (q > z ? 1 : 0)) % 3 === 0 ? -.2 : .04), nz: v * .7 }; });
  // le brin qui monte à la poutre
  corde(d, x1 - 14, N + 6, z + 8, G.poutre.z0, { gros: true });
}
/** La poutre des poulies : on y suit chaque corde, d'un crochet jusqu'à la toile. */
export function poutre(d: Deco) {
  const { x0, x1, z0, z1 } = G.poutre, N = G.nord, c = G.crochets, t = G.toile;
  d.face(N + 5, x0, x1, z0, z1, M.poutre, (x, z) => .52 + grain(x, z, 71) + (z === z1 ? .22 : z === z0 + 1 ? -.22 : 0) - (x % 61 === 0 ? .2 : 0)); d.flat(z1, x0, x1, N - 1, N + 5, M.poutre, x => .7 + grain(x, 2, 72));
  const poulie = (x: number) => { d.face(N + 7, x - 5, x + 6, z0 - 5, z1 + 3, M.fer, (X, z) => { const q = Math.hypot(X - x, z - (z0 + 4)); return q < 5.4 ? { m: q < 1.6 ? M.suie : q < 4 ? M.or : M.fer, t: q < 1.6 ? .1 : .62 - (X - x) * .05 + (z - z0 - 4) * .04 } : Math.abs(X - x) < 1.6 && z > z0 + 4 ? .5 : null; }); };
  // deux brins, l'un sur l'autre, en travers de la poutre : de chaque crochet, l'oeil court vers l'est et redescend jusqu'à la toile
  for (const [de, a, z] of [[c.x - c.ecart, t.x - 38, z0 + 8], [c.x + c.ecart, t.x + 38, z0 + 4]] as const) for (let x = de; x <= a; x++) { d.put(x, N + 7 - z, M.corde, x % 4 < 2 ? .92 : .66, 0, .5, z); d.put(x, N + 8 - z, M.corde, x % 4 < 2 ? .5 : .34, 0, -.3, z - 1); }
  for (const x of [c.x - c.ecart, c.x + c.ecart, t.x - 38, t.x + 38]) poulie(x);
}

/** Les cintres : passerelle, sacs de sable, et le ciel de papier qui attend sa scène. */
export function cintres(d: Deco, R: Rng) {
  const N = G.nord, z = 196;
  for (let x = 40; x < G.w - 30; x += 52) d.box(x, x + 4, N - 2, N + 4, 146, z, M.poutre, { t: .3, vert: true });
  d.face(N + 9, 0, G.w, z, z + 7, M.poutre, (x, q) => .44 + grain(x, q, 14) + (q === z + 7 ? .2 : 0) - (x % 47 === 0 ? .22 : 0));
  for (let x = 12; x < G.w; x += 34) d.box(x, x + 2, N + 6, N + 8, z + 7, z + 26, M.poutre, { t: .4, vert: true }); d.face(N + 8, 0, G.w, z + 24, z + 28, M.poutre, (x, q) => .5 + grain(x, q, 15) + (q === z + 28 ? .2 : 0));
  // cordes de fond, en rideau ; quelques-unes plus claires et plus proches
  for (let x = 20; x < G.w; x += R.int(7, 17)) corde(d, x, N + 2, 146, 254, { t: .2 }); for (const x of [60, 104, 180, 318, 402, 476, 556, 700, 772, 912]) corde(d, x, N + 12, 150 + (x % 5) * 6, 254, { t: .42, gros: true });
  for (const [x, q] of [[88, 168], [300, 158], [344, 178], [520, 162], [724, 170], [760, 156]] as const) sac(d, x, N + 13, q);
  const suspendu = (cx: number, cz: number, l: number, h: number, m: Mat, ok: (u: number, v: number) => boolean, t = .6) => {
    for (let v = -h; v <= h; v++) for (let u = -l; u <= l; u++) if (ok(u, v)) d.put(cx + u, N + 16 - (cz + v), m, t + (fbm((cx + u) * .1, v * .12, cx) - .5) * .34 + (ok(u, v + 1) ? 0 : .2) - (ok(u, v - 1) ? 0 : .24) + v / h * .08, u / l * .3, .1, cz + v);
    for (const s of [-1, 1]) corde(d, cx + s * Math.round(l * .55), N + 15, cz + 2, 254, { t: .4 });
  };
  const bosse = (l: readonly (readonly [number, number, number])[], bas: number) => (u: number, v: number) => v > bas && l.some(([x, y, r]) => Math.hypot(u - x, v - y) < r);
  suspendu(150, 212, 36, 16, M.chaux, bosse([[-22, -6, 11], [-6, 0, 14], [12, -3, 13], [26, -8, 9]], -13), .56); suspendu(272, 228, 20, 20, M.or, (u, v) => Math.hypot(u, v) < 18 && Math.hypot(u - 8, v - 3) > 14.6, .62);
  suspendu(404, 206, 32, 14, M.nuit, bosse([[-18, -5, 9], [0, 0, 12], [18, -4, 10]], -11), .6); suspendu(612, 210, 40, 16, M.chaux, bosse([[-26, -6, 10], [-8, 0, 14], [12, -2, 12], [28, -7, 9]], -13), .5);
  suspendu(850, 214, 30, 26, M.rose, (u, v) => v < -8 && v > -18 && Math.abs(u) < 27 + (v + 8) * .7 || v >= -8 && v < 24 && Math.abs(u) < 1 || v > -4 && v < 20 && u > 2 && u < 22 - v * .7 || v > -4 && v < 16 && u < -2 && u > -18 + v * .7, .56);
}
