/**
 * LE GRAND MUR : quinze rangs de niches en plein cintre autour d'une seule place, au ras de la banquette.
 * On lit le temps du centre vers les bords : quarante grandes niches égales, taillées avec soin ; puis plus petit, plus serré ; puis des casiers ; puis, à l'est, des planches clouées n'importe comment.
 */
import { LAMPES_GEO as G } from '../../src/levels/lampes.room';
import { LAMPE, M, type Pinceau, clamp01, fbm, filetArc, fumée, lampe, niche, noise, rng, smooth } from './lampes.pinceaux';

const Y = G.nord, CX = G.rose.x, CZ = G.rose.z, X0 = G.mur.x0, X1 = G.mur.x1, TOP = 253;
/** rayon du rang (milieu des niches), taille de lampe, combien (0 : autant qu'il en tient) */
const RANGS: readonly (readonly [number, number, number])[] = [
  [44, 5, 5], [64, 5, 9], [84, 5, 11], [104, 5, 15],
  [125, 4, 0], [142, 4, 0], [159, 4, 0],
  [175, 3, 0], [189, 3, 0], [203, 3, 0],
  [216, 2, 0], [226, 2, 0], [236, 2, 0],
];
/** limites entre deux époques : là courent les gros boudins et le filet de bronze */
const MOULURES = [27, 115, 168, 210, 243];
const R0 = MOULURES[MOULURES.length - 1]!;

function angles(rad: number, r: number, n: number) {
  const w = 2 * r + (r > 2 ? 6 : 4), h = LAMPE.h[r]! + (r > 2 ? 4 : 2.6), low = Math.asin(Math.min(.95, (h * .5 + 1) / rad)), step = .002, pas = (a: number) => Math.min(w / Math.abs(Math.sin(a)), h / Math.max(1e-3, Math.abs(Math.cos(a))));
  // les quarante premières : un pas d'angle égal, au compas
  if (n) return Array.from({ length: n }, (_, i) => low + (Math.PI - 2 * low) * i / (n - 1));
  let total = 0; for (let a = low; a < Math.PI - low; a += step) total += rad * step / pas(a);
  const N = Math.floor(total) + 1, out: number[] = []; let f = 0, k = 0;
  for (let a = low; a <= Math.PI - low + step && k < N; a += step) { if (f >= k * total / (N - 1) - 1e-3) { out.push(a); k++; } f += rad * step / pas(a); }
  if (out.length < N) out.push(Math.PI - low); return out;
}

export function grandMur(d: Pinceau): number {
  const R = rng(4041); let compte = 0;
  const dansMur = (x: number, z: number) => x >= X0 && x < X1 && z <= 255;
  // la pierre : autour des voussures, un appareil ; dedans, des claveaux qui rayonnent
  d.appareil(X0, X1, Y, 0, 255, M.mur, R, { bw: 40, bh: 18, base: .4 });
  for (let z = 23; z <= 255; z++) for (let x = X0; x < X1; x++) {
    const dx = x + .5 - CX, dz = z + .5 - CZ, rad = Math.hypot(dx, dz); if (rad > R0 + 5 || dz < 0) continue;
    const ang = Math.atan2(dz, dx) / Math.PI, k = RANGS.findIndex(q => rad < q[0] + LAMPE.h[q[1]]! * .5 + 1.5), rang = k < 0 ? 13 : k, cl = Math.floor(ang * (10 + rang * 3) + (rang % 2) * .5), f = ang * (10 + rang * 3) + (rang % 2) * .5 - cl;
    const joint = f * rad * Math.PI / (10 + rang * 3) < 1; const t = .5 - rang * .012 + (noise(cl * 2.7, rang * 5, 9) - .5) * .14 + (fbm(x * .1, z * .1, rang, 3) - .5) * .24 - (joint ? .2 : 0);
    d.put(x, Y - z, M.taille, t, joint ? .5 : 0, (noise(x * .2, z * .2, 4) - .5) * .1, z);
  }
  // les niches
  RANGS.forEach(([rad, r, n], k) => angles(rad, r, n).forEach(a => {
    const cx = Math.round(CX + Math.cos(a) * rad), h = LAMPE.h[r]!, z0 = Math.round(CZ + Math.sin(a) * rad - h / 2); if (z0 + h + 2 > TOP) return;
    niche(d, cx, Y, z0, r, R, .52 - k * .01); compte++;
    // après les quarante premières, il en manque, il y en a de nues
    if (k > 3 && R.chance(.02)) return; lampe(d, cx, Y, z0, r, R, { nu: k > 3 && R.chance(.03), t: .52 });
  }));
  // boudins et filets
  for (const [q, rad] of MOULURES.entries()) {
    const gros = q === 0 || q === 1 || q === 4;
    for (let z = 23; z <= 255; z++) for (let x = X0; x < X1; x++) { const dx = x + .5 - CX, dz = z + .5 - CZ, D = Math.hypot(dx, dz) - rad, ep = gros ? 5 : 3; if (dz < 0 || D < 0 || D >= ep) continue; const v = D / ep, c = dx / (rad + 1), s = dz / (rad + 1), n = (v - .5) * 1.7; d.put(x, Y - z, M.taille, .66 - Math.abs(v - .45) * .5 + s * (v - .4) * .3 + (noise(x * .3, z * .3, q) - .5) * .14 - (D < 1 ? .3 : 0), c * n * .8, Math.min(.48, s * n * .8), z); }
    filetArc(d, CX, CZ, rad - 2, Y, 0, Math.PI, M.poli, dansMur); if (gros) filetArc(d, CX, CZ, rad + 5, Y, 0, Math.PI, { ...M.poli, wet: .88 }, dansMur);
    for (let x = X0; x < X1; x++) for (let z = 23; z <= 255; z++) { const D = Math.hypot(x + .5 - CX, z + .5 - CZ) - rad; if (D > -4 && D < -2.4) d.shade(x, Y - z, .62); }
  }
  // la place du milieu : une niche deux fois trop petite pour son cadre, et plus profonde
  for (let z = 22; z < CZ + G.rose.r; z++) for (let x = CX - G.rose.r; x <= CX + G.rose.r; x++) {
    const dx = x - CX, dz = z - CZ, q = Math.hypot(dx, Math.max(0, dz)); if (q > G.rose.r - .4) continue; const v = q / G.rose.r, a = Math.atan2(dz, dx) / Math.PI * 14, rai = Math.abs(a - Math.round(a)) < .1 && v > .5;
    d.put(x, Y - z, v > .5 ? M.enduit : M.creux, v > .5 ? .44 + (v - .5) * .5 - (rai ? .22 : 0) + (dz > 0 ? 0 : .05) : .38 - (dz / G.rose.r) * .3, -dx / G.rose.r * .8, v > .5 ? -.45 * Math.max(0, dz) / G.rose.r : 0, z);
  }
  for (const [i, k] of [[0, 0], [0, 1], [0, 2], [1, 3], [1, 4], [0, 5], [-1, 4]] as const) d.put(CX + i, Y - (CZ + 13 - k + 5), M.fer, .6 - k * .04, i * .4, .2, CZ + 18 - k); // son crochet
  fumée(d, CX, Y, CZ + 14, 34, 5, .55, 3);
  compte += casiers(d) + planches(d) + banquette(d);
  // la suie est montée dans les hauteurs, le bas a été frotté par les mains
  for (let z = 150; z <= 255; z++) for (let x = X0; x < X1; x++) { const k = smooth(150, 262, z + (fbm(x * .02, z * .03, 8) - .5) * 60); if (d.s.mat.data[((Y - z) * d.w + x) * 4 + 1]! < 200) d.shade(x, Y - z, 1 - k * .5); }
  return compte;
}
/** À l'ouest, quand les voussures ont été pleines : des casiers, bien droits encore. */
function casiers(d: Pinceau) {
  const R = rng(77); let n = 0; const xs = [54, 65, 76, 87, 98, 109, 120, 131, 142, 153, 164, 175, 186, 197, 208];
  for (let z = 30; z < TOP - 14; z += 15) for (const x of xs) {
    if (Math.hypot(Math.max(0, CX - (x + 6)), z + 14 - CZ) < R0 + 9 && Math.hypot(CX - (x + 6), Math.max(0, z - CZ)) < R0 + 9) continue; const h = 13;
    for (let k = -1; k <= h; k++) for (let i = -5; i <= 5; i++) { const bord = k < 0 || k === h || Math.abs(i) === 5; d.put(x + i, Y - z - k, bord ? M.boisGris : M.creux, bord ? (k < 0 ? .72 : i === 5 ? .42 : .54) + (noise(x * .2 + i, z, 3) - .5) * .2 : .3 - k / h * .24, bord && k >= 0 ? Math.sign(i) * .3 : 0, k < 0 ? .48 : 0, z + k); }
    if (R.chance(.05)) continue; n++; lampe(d, x, Y, z, R.chance(.7) ? 3 : 2, R, { nu: R.chance(.05) });
  }
  return n;
}
/** À l'est, la hâte : des planches de récupération, de travers, chargées jusqu'à plier. Vers le bas on ne range plus, on entasse. */
function planches(d: Pinceau) {
  const R = rng(909); let n = 0; const libre = (x: number, z: number) => Math.hypot(x - CX, z - CZ) > R0 + 9;
  // deux montants posés contre le mur
  for (const x of [596, 634]) for (let z = 0; z < 232 - (x % 7) * 3; z++) for (let i = 0; i < 4; i++) d.put(x + i + Math.round(z * (x < 600 ? .012 : -.01)), Y + 2 - z, M.bois, .56 - i * .08 + (noise(i, z * .1, x) - .5) * .24, [-.6, 0, .1, .6][i]!, 0, z);
  for (let q = 0, z = 14; z < 236; q++) {
    const pente = R.range(-.045, .045), fin = X1 - 1, h = z < 60 ? 15 : 14; let deb = fin; while (deb > 440 && libre(deb - 3, z + (deb - 610) * pente) && libre(deb - 3, z + 12)) deb--; deb += R.int(2, 9);
    const haut = (x: number) => Math.round(z + (x - 610) * pente + Math.sin((x - deb) / (fin - deb) * Math.PI) * -1.6);
    for (let x = deb; x < fin; x++) { const Z = haut(x); for (let k = 0; k < 3; k++) d.put(x, Y + 3 - Z + k, q % 3 === 1 ? M.boisGris : M.bois, [.8, .54, .3][k]! + (noise(x * .09, k * 3 + q, 2) - .5) * .3, x === deb ? -.6 : 0, k === 0 ? .48 : 0, Z - k); for (let k = 3; k < 7; k++) if (noise(x * .3, k, q) > k * .12) d.shade(x, Y + 3 - Z + k, .7); }
    for (let x = deb + R.int(3, 5); x < fin - 3;) { const r = R.pick(z < 60 ? [2, 3, 3, 4, 4] : [2, 2, 3, 3, 4]), nu = R.chance(.08); if (R.chance(.93)) { lampe(d, x, Y + 2, haut(x), r, R, { nu }); n++; } x += 2 * r + R.int(1, 2); }
    z += h + R.int(-1, 3);
  }
  return n;
}
/** La banquette de pierre, usée au milieu. Vers l'est, les dernières arrivées, posées là en attendant. */
function banquette(d: Pinceau) {
  const b = G.banquette, R = rng(31); let n = 0, x = b.x0;
  while (x < b.x1) { const w = Math.min(b.x1 - x, R.int(38, 62)), t0 = .56 + R.range(-.05, .05), g = R.int(0, 999);
    for (let i = 0; i < w; i++) { const X = x + i, use = 1 - smooth(20, 90, Math.abs(X - CX));
      for (let y = Y; y < b.y1; y++) d.put(X, y - b.h, M.taille, t0 + .14 + use * .1 + (fbm(X * .08, y * .3, g) - .5) * .22 - (i === 0 ? .3 : 0) + (y === b.y1 - 1 ? .1 : 0) - (y === Y ? .28 : 0), i === 0 ? .4 : 0, .97, b.h);
      for (let z = 0; z < b.h; z++) { const gorge = z > 13 && z < 17, pied = z < 4; d.put(X, b.y1 - z, M.taille, t0 - .08 + (z > 17 ? .16 : 0) + (gorge ? -.2 + (z - 14) * .05 : 0) + (pied ? .08 : 0) + (fbm(X * .1, z * .12, g) - .5) * .26 - (i === 0 ? .26 : 0) - (z === 4 ? .22 : 0), i === 0 ? .5 : 0, z === 17 ? -.5 : z === 13 ? .4 : 0, z); }
    } x += w; }
  for (let xx = 486; xx < b.x1 - 4;) { const r = R.pick([3, 3, 4, 4, 5]); lampe(d, xx, b.y1 - R.int(1, 6), b.h, r, R, { nu: R.chance(.07) }); n++; xx += 2 * r + R.int(0, 5) + Math.round(clamp01((560 - xx) / 80) * 9); }
  return n;
}
