/** LA PLACE : un pan de mur resté debout, haut comme trois maisons, et tout ce qu'on lui a jeté. */
import { PLAN } from '../../src/levels/arche.room';
import { RAMPS, hex, ramp } from '../paint/kit';
import type { Mat, Rng } from '../paint/kit';
import { corne, geant, suie, tete } from './arche.geant';
import { colere } from './arche.tags';
import { Deco, R2, clamp01, fbm, noise, rng, smooth } from './seuil.brushes';

const P = PLAN, L = P.place, N = L.n, G = P.geant, O = P.oculus, W = L.mur;
export const M = {
  chaux: { ramp: ramp('3a2c48 6a4c62 9a7276 c8a08c e6c8a6 fae8c8'), dither: .35, screen: 1 } as Mat,
  moellon: { ramp: ramp('241a36 443250 6c5068 947280 b8988e dcc0a4'), dither: .35, screen: 1 } as Mat,
  taille: { ramp: ramp('2a1c36 4c3450 78566a a07a7a c69e88 eccaa4'), dither: .35, screen: 1 } as Mat,
  brique: { ramp: RAMPS.brique, dither: .4, screen: 1 } as Mat, bois: { ramp: R2.chene, dither: .4, screen: 1 } as Mat,
  suie: { ramp: ramp('07050e 0c0916 140f22 21182f 34243c 4c3646'), dither: .3, screen: 1 } as Mat,
  fer: { ramp: R2.fer, dither: .3 } as Mat, terre: { ramp: ramp('1c1430 35264a 5a4258 7c5c62 a07a70 c8a084'), dither: .5 } as Mat,
  pierre: { ramp: ramp('1e1630 3c2c4a 66506a 8e7484 b89c94 e4ccac'), dither: .3 } as Mat, ocre: { ramp: RAMPS.or, dither: .3 } as Mat,
  noir: { ramp: ramp('07050e 0c0916 120d1e 1a1329 251a34 34253f'), dither: .3 } as Mat, paille: { ramp: R2.paille } as Mat,
};
const CHAUX = hex('f4dcbc');

/** Hauteur du mur qui tient encore. */
export function crete(x: number): number {
  if (x < W.x0 || x >= W.x1) return 0; const a = x - W.x0, b = W.x1 - 1 - x, q = Math.floor(x / 9);
  const casse = Math.min(W.h, 118 + smooth(0, 74, a) * 92, 96 + smooth(0, 66, b) * 112), cran = (noise(q * .9, 1, 5) - .5) * 14 + (noise(x * .35, 2, 6) - .5) * 3;
  return Math.round(Math.min(W.h + (noise(q * .7, 4, 8) - .6) * 5, casse + cran));
}
const trou = (x: number, z: number) => Math.hypot(x - O.x, z - O.z);
/** Vrai si la maçonnerie est là (sert au dessin et aux ombres qu'elle jette). */
export const plein = (x: number, z: number) => (z <= crete(x) || corne(x - G, z) < 0) && trou(x, z) > O.r;

/** Fenêtres murées, trois par étage : elles donnent l'échelle, et passent sous la peinture. */
const MUREES = [22, 90, 158].flatMap((z, e) => [1322, 1404, 1452, 1624].map(x => ({ x, z, w: 22, h: e === 0 ? 36 : 34 })));

function mur(d: Deco, R: Rng) {
  const lits = (z: number) => Math.floor(z / 10), joint = (x: number, z: number, sd: number) => { const r = lits(z), dec = noise(r, 3, sd) * 30, u = ((x + dec) % 26 + 26) % 26; return z % 10 === 0 || u < 1; };
  for (let x = W.x0 - 2; x < W.x1 + 2; x++) for (let z = 1; z <= 232; z++) {
    if (!plein(x, z)) continue; const u = x - G, k = trou(x, z), h = crete(x);
    // l'enduit est tombé par plaques : au bord des ruines, au pied, autour des étages
    const nu = fbm(x * .035, z * .04, 12) + smooth(16, 0, h - z) * .24 + smooth(20, 0, x - W.x0) * .2 + smooth(20, 0, W.x1 - x) * .2 + smooth(18, 0, z) * .12 > .7 + smooth(30, -10, geant(u, z)) * .16;
    const bord = !nu && fbm((x + 1) * .035, (z + 1) * .04, 12) + smooth(16, 0, h - z - 1) * .24 > .69, lueur = Math.exp(-Math.max(0, k - O.r) / 62);
    let m: Mat = M.chaux, t = .6 + (fbm(x * .02, z * .024, 9) - .5) * .4 + (fbm(x * .22, z * .3, 10, 2) - .5) * .12 + lueur * .3 - smooth(70, 0, z) * .1 - smooth(1400, 1290, x) * .1, nx = (fbm((x - 1) * .09, z * .09, 4) - fbm((x + 1) * .09, z * .09, 4)) * 1.6, nz = 0;
    if (nu) { m = M.moellon; const j = joint(x, z, 7), v = noise(lits(z) * 3.1, Math.floor((x + noise(lits(z), 3, 7) * 30) / 26), 2); t = j ? .2 : .42 + v * .22 + (fbm(x * .2, z * .2, 6) - .5) * .3 + lueur * .24 + (z % 10 === 9 ? .1 : 0); nz = z % 10 === 9 ? .3 : 0; } else if (bord) t += .16;
    // les bandeaux d'étage
    for (const b of [72, 140]) if (z >= b && z < b + 6) { m = M.taille; t = .56 + (z === b + 5 ? .24 : z === b ? -.26 : 0) + (noise(x * .2, z, 3) - .5) * .2 - (x % 31 === 0 ? .26 : 0) + lueur * .2; nz = z === b + 5 ? .8 : 0; }
    // le grand jour rond : claveaux, puis une moulure
    if (k < O.r + 10) { const a = Math.atan2(z - O.z, x - O.x), c = ((a / (Math.PI * 2) * 22) % 1 + 1) % 1; m = M.taille; t = .7 - (c < .06 ? .34 : 0) + (noise(Math.floor(a / (Math.PI * 2) * 22 + 22), 1, 4) - .5) * .16 - (k > O.r + 9 ? .3 : k > O.r + 7.6 ? -.1 : 0) - (k < O.r + 1.2 ? .1 : 0); nx = 0; }
    d.put(x, N - z, m, t, nx, nz, z);
  }
  for (const f of MUREES) if (Math.hypot(f.x + 11 - O.x, f.z + 17 - O.z) > O.r + 26) for (let j = -4; j < f.h + 5; j++) for (let i = -4; i < f.w + 4; i++) {
    const x = f.x + i, z = f.z + j, dans = i >= 0 && i < f.w && j >= 0 && j < f.h; if (!plein(x, z)) continue; if (dans) { const r = Math.floor(j / 6), q = (i + (r & 1) * 5) % 10; d.put(x, N - z, M.brique, (j % 6 === 0 || q === 0 ? .16 : .4 + noise(r * 3, Math.floor((i + (r & 1) * 5) / 10), f.x) * .2) - (j > f.h - 4 || i === 0 ? .16 : 0), 0, 0, z); }
    else d.put(x, N - z, M.taille, .6 + (noise(x * .3, z * .3, 6) - .5) * .2 - ((j + 4) % 9 === 0 ? .2 : 0) + (j === -1 ? .2 : 0), 0, j === -1 ? .8 : 0, z);
  }
  for (const [x, z, l, s] of [[1330, 196, 70, .3], [1612, 180, 90, -.3], [1500, 200, 60, .15], [1598, 92, 60, .25], [1360, 120, 70, -.2]] as const) { let X = x, Z = z; for (let i = 0; i < l; i++) { if (plein(X, Z)) { d.shade(X, N - Z, .5); d.shade(X + 1, N - Z, 1.12); } Z -= R.chance(.8) ? 1 : 0; if (R.chance(Math.abs(s) + .15)) X += Math.sign(s) * (R.chance(.8) ? 1 : -1); } }
}

/** Le seuil du jour rond : la seule pierre que le soleil touche, et ce qu'il reste de son grillage. */
function lampe(d: Deco) {
  for (let a = -Math.PI; a < 0; a += .004) { const s = -Math.sin(a), e = Math.round(1 + s * 4); for (let q = 0; q < e; q++) { const x = Math.round(O.x + Math.cos(a) * (O.r - q)), z = Math.round(O.z + Math.sin(a) * (O.r - q)); d.put(x, N - z, { ramp: ramp('8c3422 b0582a c88440 d8a868'), dither: .3, emit: .9 }, .45 + s * .4 - q * .06, 0, .9, z); } }
  const barre = (x: number, z: number, t = .16) => { if (trou(x, z) < O.r + 1) d.put(x, N - z, M.noir, t, 0, 0, z); };
  // trois côtes de fer, courbes comme celles d'une cage, et deux cercles : il manque un morceau du plus haut
  for (let z = -O.r; z <= O.r; z++) { const r = Math.sqrt(O.r * O.r - z * z); for (const c of [-.62, 0, .62]) for (const e of [0, 1]) barre(Math.round(O.x + r * c) + e, O.z + z); }
  for (let x = -O.r; x <= O.r; x++) for (const c of [-20, 17]) if (c < 0 || x < 8 || x > 24) for (const e of [0, 1]) barre(O.x + x, O.z + c + e - Math.round((1 - (x / O.r) ** 2) * 3));
}

const MAINS = {
  droite: ['..k.k....', '..k.k.k..', 'k.k.k.k..', 'k.k.k.k..', '.kkkkkk.k', '.kkkkkkkk', '.kkkkkkk.', '..kkkkk..', '..kkkk...'],
  biais: ['....k.k..', '....k.k.k', '.k.kk.kk.', '..kkkkkk.', 'k..kkkkkk', '.kkkkkk..', '..kkkkkkk', '..kkkk...', '..kk.....'],
  cote: ['...k.....', '..kkkkk..', '.kkk.....', 'kkkkkkkkk', 'kkkk.....', 'kkkkkkkkk', '.kkk.....', '..kkkkkk.'],
  petite: ['.k.k.', 'k.k.k', 'kkkkk', '.kkkk', '.kkk.'],
};
/** La peinture : de la suie, à pleines mains, par beaucoup de gens. */
function peinture(d: Deco, R: Rng) {
  const poser = (x: number, z: number, k: number, t: number) => { if (k > 0 && plein(x, z)) { const y = N - z; d.tint(x, y, M.suie.ramp[Math.max(0, Math.min(5, Math.round(t * 5)))]!, k); } };
  const main = (x: number, z: number, m: readonly string[], k: number, flip: boolean, bas = false) => m.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[flip ? r.length - 1 - i : i] === 'k' && noise(x + i * .9, z + j * .9, 5) > .2) poser(x + i - (r.length >> 1), z + (bas ? j - m.length : -j) + (m.length >> 1), k, .1); });
  for (let x = W.x0; x < W.x1; x++) for (let z = 1; z <= 232; z++) {
    const u = x - G, k = suie(u, z); if (k <= 0 || !plein(x, z)) continue; const e = geant(u, z);
    // dedans, la suie garde le geste : des arcs de paume, des plis de manteau
    const pli = Math.sin(u * .34 + Math.sin(z * .045) * 1.5 + noise(u * .06, z * .02, 3) * 5) * smooth(172, 60, z) * smooth(0, -10, e), geste = fbm(u * .06 + z * .03, z * .2 - u * .04, 44) - .5;
    d.tint(x, N - z, M.suie.ramp[Math.max(0, Math.min(5, Math.round(.7 + pli * .9 + geste * 2.6 + (e > -2 ? .6 : 0))))]!, k > .5 ? .96 : k * 1.2);
  }
  // autour, les paumes de ceux qui ont peint, doigts vers le dehors ; les plus basses sont petites
  for (let i = 0, n = 0; i < 900 && n < 120; i++) {
    const u = R.range(-94, 100), z = R.range(20, 196), e = geant(u, z); if (e < -2 || e > 5) continue; n++; const g = 1.5, du = geant(u + g, z) - geant(u - g, z), dz = geant(u, z + g) - geant(u, z - g), a = Math.abs(du), v = Math.abs(dz), k = R.range(.6, .9);
    main(Math.round(G + u + du * 1.4), Math.round(z + dz * 1.4), z < 58 ? MAINS.petite : a > v * 2 ? MAINS.cote : a > v * .6 ? MAINS.biais : MAINS.droite, k, a > v * .6 ? du < 0 : R.chance(.5), a <= v * .6 && dz < 0);
  }
  for (let i = 0; i < 22; i++) { const x = R.int(W.x0 + 16, W.x1 - 16), z = R.int(26, 84); if (geant(x - G, z) > 16 && Math.hypot(x - O.x, z - O.z) > O.r + 16) main(x, z, z < 60 ? MAINS.petite : R.pick([MAINS.droite, MAINS.biais]), R.range(.4, .75), R.chance(.5)); }
  // coulures
  for (let i = 0; i < 70; i++) { const u = R.range(-70, 128), z = R.int(60, 190); if (geant(u, z) > -1 || geant(u, z) < -6) continue; const l = R.int(8, 40); for (let j = 0; j < l; j++) poser(Math.round(G + u + (j > l / 2 ? 1 : 0)), z - j, .75 - j / l * .5, .1); }
  // la poignée et le chapeau de la lampe : peints autour du trou, comme s'il avait toujours été là pour ça
  for (let q = 0; q < 1; q += .002) { const a = q * Math.PI * 2; for (const r of [O.r + 1.5, O.r + 2.5, O.r + 3.5]) poser(Math.round(O.x + Math.cos(a) * r), Math.round(O.z + Math.sin(a) * r), .82, .1); }
  for (let z = O.z + O.r; z < O.z + O.r + 13; z++) { const w = 17 - (z - O.z - O.r) * 1.15; for (let x = -Math.round(w); x <= w; x++) poser(O.x + x, z, .92, .12); } for (let z = O.z - O.r - 8; z < O.z - O.r + 1; z++) for (let x = -20; x <= 20; x++) if (Math.abs(x) < 20 - (O.z - O.r - z) * .5) poser(O.x + x, z, .92, .12);
  // des rayons, d'ocre, à grands coups de bras
  for (let i = 0; i < 38; i++) { const a = i / 38 * Math.PI * 2 + .05, l = R.range(10, i % 2 ? 24 : 40); for (let q = 0; q < l; q += .7) { const r = O.r + 13 + q, x = Math.round(O.x + Math.cos(a) * r), z = Math.round(O.z + Math.sin(a) * r); if (!plein(x, z) || geant(x - G, z) < 3 || noise(x * .5, z * .5, 6) < .3) continue; d.tint(x, N - z, hex('c8622c'), .6 * (1 - q / l * .7)); if (q < l * .6) d.tint(x, N - z - 1, hex('e89a48'), .45); } }
  // un reste de rouge à la gorge, et un oiseau sur l'épaule
  for (let u = -13; u <= 13; u++) for (let j = 0; j < 4; j++) if (noise(u * .4, j, 9) > .26) d.tint(G + u, N - 172 + j - Math.round((1 - (u / 13) ** 2) * -3), hex('8c2a34'), .72); for (let j = 0; j < 17; j++) for (let i = 0; i < 4; i++) if (noise(i, j * .4, 4) > .34) d.tint(G - 11 + i - (j >> 2), N - 169 + j, hex('7c2430'), .6);
  ['.....kkk...', '..kkkkkkkk.', '....kkkkk..', '....kkkkkk.', '.....kkkkkk', '......kkkkk', '.......k.kk', '.......k..k'].forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === 'k') poser(G - 49 + i, 180 - j, .95, 0); });
  // en bas, des enfants ont dessiné ce qu'on leur a raconté
  const bonhomme = (x: number, z: number, s: number) => { ['.x.', '.x.', 'xxx', '.x.', '.x.', 'x.x'].slice(0, 6).forEach((r, j) => { for (let i = 0; i < 3; i++) if (r[i] === 'x') poser(x + i, z + 6 - j, .85, .1); }); if (s) { poser(x + 3, z + 5, .85, .1); poser(x + 4, z + 6, .85, .1); d.tint(x + 5, N - z - 7, hex('c8622c'), .85); } else { poser(x - 1, z + 5, .85, .1); poser(x - 2, z + 6, .85, .1); } };
  for (const [x, z, s] of [[1302, 24, 1], [1310, 22, 0], [1317, 25, 1], [1352, 23, 0], [1359, 21, 1], [1502, 22, 0], [1510, 24, 1], [1519, 21, 0], [1530, 23, 1], [1541, 22, 0], [1592, 24, 1], [1600, 22, 0]] as const) bonhomme(x, z, s);
}

/** Ce qu'on lui a fait depuis : des pierres, et un couteau. */
function outrages(d: Deco, R: Rng) {
  // dans le noir, chaque pierre a laissé un point de chaux ; le grand jour, à côté, les fait luire
  const eclat = (x: number, z: number, r: number) => {
    if (!plein(x, z)) return; const y = N - z, noir = geant(x - G, z) < 0, pt = (i: number, j: number, c: string, k: number, e = 0) => { if (!plein(x + i, z - j)) return; d.tint(x + i, y + j, hex(c), k); if (noir && e) d.setMat(x + i, y + j, { emit: e }); };
    if (!noir) { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (Math.hypot(i, j) <= r) pt(i, j, j < 0 ? '4a3450' : 'fbe8c8', .6); return; }
    if (r < 1) { pt(0, 0, 'f4dcbc', .95, r * .5); return; }
    if (r < 2) { pt(0, 0, 'fbe8c8', 1, .5); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (R.chance(.7)) pt(i, j, 'b89088', .8, .16); return; }
    for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const q = Math.hypot(i, j * 1.15) + (noise(x + i * .9, y + j * .9, 3) - .5) * 1.8; if (q < r) pt(i, j, j < -1 && q > r - 1.3 ? '8c6470' : q < r * .55 ? 'fbe8c8' : 'dcb8a0', 1, q < r * .55 ? .4 : .14); }
    pt(R.pick([-1, 1]) * Math.round(r + 1), R.int(-1, 1), 'b89088', .7);
  };
  // une traînée plus serrée lui barre la poitrine : on dirait un ciel
  for (let i = 0, n = 0; i < 9000 && n < 300; i++) { const u = R.range(-84, 114), z = R.range(40, 202), e = geant(u, z); if (e > -2 || Math.hypot(u, z - 188) < 24) continue; const voie = Math.exp(-((((z - 104) - u * .95 + Math.sin(u * .08) * 7) / 15) ** 2)); if (!R.chance(.24 + voie * .76)) continue; n++; const v = R(); eclat(Math.round(G + u), Math.round(z), v < .5 ? .5 : v < .8 ? .9 : v < .955 ? 1 : R.range(2, 2.9)); }
  for (let i = 0; i < 110; i++) eclat(R.int(W.x0 + 6, W.x1 - 6), R.int(18, 190), R.pick([.5, 1, 1.5]));
  // le visage : on l'a gratté jusqu'à la pierre, longtemps, à plusieurs
  for (let u = -17; u <= 17; u++) for (let z = 172; z <= 206; z++) { const e = tete(u, z); if (e < -1 && fbm(u * .16, z * .2, 81) > .42 + Math.hypot(u, z - 189) * .012) d.tint(G + u, N - z, hex(noise(u * .8, z * .8, 2) > .5 ? 'd0a890' : '7c5c6a'), .85); }
  for (let i = 0; i < 120; i++) {
    const a = R.pick([.9, 1.05, 2.15, 2.3, 1.55, .15]) + R.range(-.16, .16), l = R.range(8, 25), cu = R.range(-9, 9), cz = 189 + R.range(-11, 11), c = Math.cos(a), s = Math.sin(a), arc = R.range(-.012, .012), v = R.chance(.75) ? CHAUX   : hex('dcb8a0');
    for (let q = -l / 2; q <= l / 2; q += .5) { const x = Math.round(G + cu + c * q - s * q * q * arc), z = Math.round(cz + s * q + c * q * q * arc); if (tete(x - G, z) > 4 || !plein(x, z)) continue; d.tint(x, N - z, v, 1 - Math.abs(q) / l * .8); if (Math.abs(q) < l * .3) d.setMat(x, N - z, { emit: .22 }); }
  }
}

/** Relief du sol : sert à empiler les pierres et à porter leurs ombres. */
export type Relief = Float32Array;
/** Hauteur du tas à cet endroit, 0 sur l'allée. */
export function tas(x: number, y: number): number {
  const v = clamp01((y - N) / (L.s - N)), pied = clamp01(1 - (y - N) / (16 + 14 * smooth(30, 110, Math.abs(x - G - 20)))), g = x - (1372 + smooth(0, 1, v) * 30 - 6), r = 1572 - v * 44 - x, bosse = .72 + fbm(x * .035, y * .06, 28) * .62;
  const banc = Math.max(clamp01(-g / 70), clamp01(-r / 74)) ** .8 * (26 + 16 * smooth(.1, .8, v)) * bosse, mur = pied ** .7 * (9 + 9 * smooth(26, 90, Math.abs(x - G - 6))) * bosse * (x > W.x0 - 40 && x < W.x1 + 40 ? 1 : .4);
  return Math.max(banc, mur);
}
function sol(d: Deco, R: Rng, h: Relief) {
  for (let y = N; y < P.h; y++) for (let x = L.x0; x < L.x1; x++) {
    const v = (y - N) / (L.s - N), axe = 1462 - v * 6, use = smooth(74 - v * 14, 20, Math.abs(x - axe + (fbm(x * .02, y * .03, 4) - .5) * 40)), c = fbm(x * .05, y * .1, 21), g = noise(x * .7, y * .9, 22);
    const caillou = noise(x * .42, y * .6, 23) > .8 - (1 - use) * .12; d.put(x, y, M.terre, .36 + (c - .5) * .5 + use * .2 + (g - .5) * .12 + (caillou ? (noise(x * .42, (y + 1) * .6, 23) > .8 - (1 - use) * .12 ? .12 : -.18) : 0), 0, .96, 0);
  }
  // les pas de tous ceux qui sont venus : deux ornières, piétinées
  for (let i = 0; i < 420; i++) { const y = R.int(N + 26, L.s - 4), x = Math.round(1462 + (R() + R() - 1) * 66), l = R.int(3, 4); for (let j = 0; j < l; j++) { d.shade(x, y + j, .74); d.shade(x + 1, y + j, .8); } d.shade(x, y + l, 1.16); }
  // les pierres, du fond vers nous ; `tas` dit jusqu'où elles montent
  const pierre = (x: number, y: number, z: number, r: number) => {
    const k = R.range(.62, .86), t = .42 + (R.chance(.12) ? R.range(.16, .34) : R.range(-.14, .12)), a = R.range(-.3, .3), sd = R.int(0, 999), H = Math.ceil(r * k * 1.5);
    for (let i = -Math.ceil(r); i <= r; i++) for (let j = -Math.ceil(r * k); j <= H; j++) { // j : à l'écran, vers le bas
      const X = x + i, e = Math.hypot((i + j * a) / r, j < 0 ? j / (r * k) : j / H) + (noise(i * .8, j * .8, sd) - .5) * .3; if (e > 1) continue;
      const haut = j < r * k * .25, zz = z + (haut ? r * k * .9 : Math.max(0, H - j)), Y = Math.round(y + j - r * k * .9); d.put(X, Y - z, M.pierre, t + (haut ? .16 + (j < -r * k * .5 ? .1 : 0) : -.06 - j / H * .2) + (e > .82 && j > 0 ? -.16 : 0) - (i / r) * .05 + (noise(X * .5, Y * .5, sd) - .5) * .14, i / r * .7, haut ? .85 : .1, zz);
      const wy = Math.round(y), idx = wy * d.w + X; if (wy >= 0 && wy < d.h) h[idx] = Math.max(h[idx]!, z + r * k);
    }
  };
  for (let y = N + 1; y < P.h; y += 2) { // assez de rangs pour qu'on ne voie jamais le dessous d'un tas
    const lot: [number, number, number][] = []; for (let x = L.x0; x < L.x1; x += R.range(2.2, 5.2)) { const T = tas(x, y); if (T < 1.2) { if (R.chance(.012 + .05 * smooth(34, 80, Math.abs(x - 1460)))) lot.push([x, 0, R.range(1, 2.4)]); continue; } if (y > N + 8 && T < 3 && R.chance(.5)) continue; lot.push([x, Math.max(0, T - R.range(1, 4)), R.range(1.5, 3.4) + (R.chance(.05) ? 2.6 : 0)]); }
    for (const [x, z, r] of lot) pierre(Math.round(x), y, Math.round(z), r);
  }
}
/** Ce qui borde la place : un garde-corps rompu de chaque côté du mur, puis, devant nous, le noir du passage. */
function bords(d: Deco, R: Rng, h: Relief) {
  for (let x = L.x0; x < L.x1; x++) { if (x >= W.x0 && x < W.x1) continue; const c = Math.min(Math.abs(x - W.x0), Math.abs(x - W.x1)), H = Math.round(Math.max(9, 15 + (noise(Math.floor(x / 11), 1, 3) - .5) * 9 + smooth(16, 0, c) * 22)); for (let z = 1; z <= H; z++) d.put(x, N - z, M.taille, .42 + (fbm(x * .2, z * .25, 14) - .5) * .4 - (z % 8 === 0 || (x + (z / 8 | 0) * 6) % 17 === 0 ? .2 : 0), 0, 0, z); for (let y = N - 5; y < N; y++) d.put(x, y - H, M.taille, .74 + (noise(x * .3, y, 2) - .5) * .2, 0, .95, H); for (let y = N - 5; y < N; y++) h[y * d.w + x] = H; }
  for (let i = 0; i < 40; i++) { const x = R.int(W.x0 + 4, W.x1 - 6), z = crete(x); if (Math.hypot(x - O.x, z - O.z) > O.r + 14 && corne(x - G, z + 3) > 4) for (let b = 0; b < 4; b++) { const l = R.int(2, 7); for (let q = 0; q < l; q++) d.put(x + b - 2 + (q > l * .6 ? R.pick([0, 1]) : 0), N - z - q, M.paille, .3 + q / l * .4, 0, .4, z + q); } }
  // devant nous, le dos des tas : des pierres encore, mais dans le noir
  const dos = new Float32Array(L.x1 - L.x0).fill(P.h); for (let x = L.x0 - 6; x < L.x1 + 6;) { const v = Math.abs(1462 - x), r = R.range(2.5, 7) * (v < 40 ? .5 : 1), y = L.s + 2 - smooth(30, 190, v) * 44 - noise(x * .05, 3, 31) * 12 * smooth(30, 70, v) + R.range(-2, 3); for (let i = -Math.ceil(r); i <= r; i++) { const k = Math.round(x + i) - L.x0; if (k >= 0 && k < dos.length) dos[k] = Math.min(dos[k]!, Math.round(y - Math.sqrt(Math.max(0, r * r - i * i)) * .8)); } x += r * R.range(.7, 1.3); }
  for (let x = L.x0; x < L.x1; x++) { const top = Math.max(0, dos[x - L.x0]!); for (let y = top; y < P.h; y++) { const k = y - top; d.carve(x, y, x + 1, y + 1); d.put(x, y, M.noir, k < 1 ? .85 : k < 2 ? .5 : .24 - Math.min(.2, k * .014) + (noise(x * .35, y * .5, 7) - .5) * .34, 0, k < 1 ? .9 : 0, 0); } }
}
export function place(d: Deco, h: Relief) {
  const R = rng(2024); sol(d, R, h); mur(d, R); peinture(d, R); colere(d, plein); outrages(d, R); lampe(d); bords(d, R, h);
  for (let x = W.x0; x < W.x1; x++) for (let y = N - 12; y < N; y++) h[y * d.w + x] = 230; // le mur : d'ici, son sommet est hors d'atteinte du soleil
}
