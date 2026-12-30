/**
 * DÉCOR DU LAVOIR. Lancer : npx tsx tools/rooms/lavoir.ts
 * Peint du fond vers la caméra (y croissant) à partir de LAVOIR_GEO : le dessin suit les collisions, jamais l'inverse.
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { roue } from '../../src/art/models/props';
import { voxelFrame } from '../../src/art/voxsprite';
import { LAVOIR_GEO as G, LAVOIR_SPRITES } from '../../src/levels/lavoir.room';
import { Painter, fbm, hex, noise, ramp, rng, savePng, saveSurface, type Col, type Mat, type Rng } from '../paint/kit';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '../../public/art/rooms');
const W = G.wallY;
const P = new Painter(G.w, G.h);

// ───────────── matières : huit tons, l'ombre glisse vers l'indigo, la lumière vers l'os ─────────────
const M = {
  dalle: { ramp: ramp('1c1e38 2d3350 444c68 5d677c 7a8590 9aa3a0 bcbfb0 dcd6c0') },
  dalleChaude: { ramp: ramp('1e1c37 312f4f 4a4966 65647b 84848f a2a19f c2bdad e2d7be') },
  dalleVerte: { ramp: ramp('1a213a 29364e 3f5163 576c76 75898a 96a49b b9beab dad7bd') },
  mur: { ramp: ramp('17172f 252543 383857 4f4f6c 696982 86869a a6a3aa c8c0b6'), screen: 1 },
  enduit: { ramp: ramp('2b2844 443f5c 5f5a76 7b768e 9791a2 b1abb1 c9c2ba e0d7c4'), screen: 1 },
  taille: { ramp: ramp('1b1c36 2d3050 454a68 606680 7f8696 a2a6a8 c4c3b6 e4dcc6') },
  poli: { ramp: ramp('20243e 353c5a 505a74 6f7c8e 93a0a6 b6bfb8 d6d6c6 f0eada') },
  nuit: { ramp: ramp('06051a 0a0920 0f0d28 161333 1f1b42') },
  eau: { ramp: ramp('05081a 081024 0c1a32 122a42 1c4054 2f5c68 527e80 90b0a4'), wet: 1 },
  drap: { ramp: ramp('4a4868 686582 878296 a59fa6 beb6b2 d3c9bb e4d9c4 f6ecd4'), screen: 1 },
  lin: { ramp: ramp('4a4868 6c6882 8e8a9a afaaae ccc5bc e0d9c8 f0e9d6 fffaf0') },
  bois: { ramp: ramp('1a1020 2e1a2c 4a2a36 69403e 8a5a48 a97a58 c89a70 e2bc8e') },
  boisGris: { ramp: ramp('1c1a2a 302c3e 48424e 635b60 7f766f 9c9282 b8ac94 d2c6a8') },
  bronze: { ramp: ramp('141626 242a3a 3a444e 56625e 7c8468 aca468 d8c47c fff0b0'), wet: .35 },
  fer: { ramp: ramp('0e0f20 1a1d32 2a3044 3e4656 565e68 757a78 98988a c0b89c'), wet: .2 },
  savon: { ramp: ramp('0c1a32 1c3048 34506a 56727e 7c9494 a4b4a8 c8ceb8 e6e2c8'), wet: .5 },
  cire: { ramp: ramp('5c4a5c 8a7674 b8a492 d8c8a8 ece0c0 fbf4dc') },
  terre: { ramp: ramp('241a2a 3a283c 543c48 6e5450 8a6e5e a68a72 c4aa8c e2ccaa') },
  corde: { ramp: ramp('2e2432 4e3e40 74604e 9a8462 bea67c dcc89c') },
} satisfies Record<string, Mat>;
const MOISI = ramp('10222e 183438 24483e 3a6048 5c7a4c 8a9a58');
const SUIE = hex('100d20'), ROUILLE = hex('7a3c34'), CALCAIRE = hex('c4ccc0');
const RUBANS = ['a02438', 'c8863a', '3c5a94', '5c1430', '6c7c4a', 'd8c8a0', '74406c'].map(hex);

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); };
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Tramage : vrai pour une part k des pixels, en motif régulier. */
const tram = (x: number, y: number, k: number) => k > (B4[(y & 3) * 4 + (x & 3)]! + .5) / 16;
const hash = (x: number, y: number, s: number) => { let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const segDist = (x: number, y: number, a: readonly number[], b: readonly number[]) => { const ex = b[0]! - a[0]!, ey = b[1]! - a[1]!, t = clamp(((x - a[0]!) * ex + (y - a[1]!) * ey) / (ex * ex + ey * ey)); return Math.hypot(x - a[0]! - ex * t, y - a[1]! - ey * t); };

/** Petit motif dessiné à la main : une lettre = un ton. z0 = hauteur de la dernière ligne. */
function pix(p: Painter, x: number, sy: number, rows: string[], map: Record<string, [Mat, number]>, wy: number, o: { nx?: boolean; up?: boolean } = {}) {
  rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const c = map[row[i]!]; if (!c) continue; const Y = sy - rows.length + 1 + j; p.put(x + i, Y, c[0], c[1], o.nx ? ((i + .5) / row.length - .5) * 1.5 : 0, o.up ? .9 : .15, Math.max(0, wy - Y)); } });
}

// ───────────── SOL ─────────────
interface Cell { x: number; y: number; w: number; h: number }
/** Découpe en T successifs : aucun joint ne traverse la salle, aucune dalle ne se répète. */
function cut(c: Cell, R: Rng, mw: number, mh: number, out: Cell[] = []): Cell[] {
  const kw = c.w / mw, kh = c.h / mh;
  if (kw <= 1 && kh <= 1) { out.push(c); return out; }
  if (kw * R.range(.75, 1.3) > kh) { const k = Math.round(c.w * R.range(.36, .64)); cut({ ...c, w: k }, R, mw, mh, out); cut({ ...c, x: c.x + k, w: c.w - k }, R, mw, mh, out); }
  else { const k = Math.round(c.h * R.range(.38, .62)); cut({ ...c, h: k }, R, mw, mh, out); cut({ ...c, y: c.y + k, h: c.h - k }, R, mw, mh, out); }
  return out;
}
/** Chemins usés par mille ans de pas : plus clairs, plus lisses. */
const TRAILS: number[][][] = [
  [[62, 160], [84, 226], [176, 300], [330, 316], [440, 298], [494, 298]],
  [[170, 296], [170, 390], [380, 384], [494, 387]], [[558, 298], [604, 270], [649, 176]],
  [[558, 387], [740, 380], [900, 370], [912, 250], [950, 170]], [[649, 190], [900, 210]],
];
const trail = (x: number, y: number) => { let d = 99; for (const t of TRAILS) for (let i = 1; i < t.length; i++) d = Math.min(d, segDist(x, y, t[i - 1]!, t[i]!)); return smooth(1 - (d - 5) / 20); };
const humid = (x: number, y: number) => { // proximité de l'eau
  const c = Math.min(Math.abs(x - G.canal.x0), Math.abs(x - G.canal.x1)); let k = smooth(1 - c / 46);
  for (const b of G.basins) { const dx = Math.max(b.x0 - x, 0, x - b.x1), dy = Math.max(b.y0 - y, 0, y - b.y1); k = Math.max(k, smooth(1 - Math.hypot(dx, dy) / 26)); }
  return k;
};
function stone(c: Cell, m: Mat, base: number, R: Rng, o: { rough?: number; wet?: number } = {}) {
  const seed = R.int(0, 9999), t0 = base + R.range(-.09, .09), rough = o.rough ?? 1, round = R.int(1, 3);
  for (let j = 0; j < c.h; j++) for (let i = 0; i < c.w; i++) {
    const X = c.x + i, Y = c.y + j; if (X < G.west - 10 || X >= G.east + 10 || Y < W) continue;
    const l = i, r = c.w - 1 - i, u = j, d = c.h - 1 - j, e = Math.min(l, r, u, d), corner = Math.min(l, r) + Math.min(u, d);
    const w = trail(X, Y), h = humid(X, Y);
    let t = t0 + (fbm(X * .06, Y * .1, seed, 3) - .5) * .34 * rough + w * .07 - h * .06, nx = 0, nz = 1, wet = Math.max(o.wet ?? 0, h * .55 * smooth(fbm(X * .05, Y * .08, 71) * 2.6 - .7));
    if (e === 0 || (corner < round && hash(c.x, c.y, i > c.w / 2 ? 3 : 4) > .3) || (e === 1 && noise(X * .3, Y * .3, seed) > .8)) { t = base - .4 + w * .08; wet *= .4; }
    else if (u === 1) { t += .13; nz = .92; } else if (d === 1) t -= .11; else if (l === 1) { t += .06; nx = -.3; nz = .94; } else if (r === 1) { t -= .05; nx = .3; nz = .94; }
    else if (rough > .5 && hash(X, Y, seed) > .985) t -= .13; else if (u === 2 && hash(X >> 2, Y, seed) > .72) t += .1;
    P.put(X, Y, { ramp: m.ramp, dither: .3, wet }, t, nx, nz, 0);
  }
}
function crack(x: number, y: number, n: number, R: Rng) { for (let k = 0; k < n; k++) { P.shade(x, y, .52); P.shade(x + 1, y, 1.15); y += R.chance(.75) ? 1 : 0; x += R.int(-1, 1); if (R.chance(.12)) { let bx = x, by = y; const s = R.pick([-1, 1]); for (let q = 0; q < R.int(2, 6); q++) { bx += s; by += R.int(0, 1); P.shade(bx, by, .6); } } } }
function floor() {
  const R = rng(4101), stones: Cell[] = [];
  // le canal sépare deux dallages : la rive des vivants et celle des morts n'ont pas été bâties ensemble
  for (const [x0, x1] of [[G.west - 8, G.canal.x0 - 8], [G.canal.x1 + 8, G.east + 8]] as const) stones.push(...cut({ x: x0, y: W, w: x1 - x0, h: G.h - W }, R, x0 < 500 ? 60 : 70, x0 < 500 ? 30 : 34));
  for (const c of stones) {
    const cx = c.x + c.w / 2, cy = c.y + c.h / 2, v = R(), m = v < .56 ? M.dalle : v < .8 ? M.dalleChaude : M.dalleVerte;
    stone(c, m, .5, R); if (R.chance(.2) && trail(cx, cy) < .6) crack(c.x + R.int(4, Math.max(5, c.w - 4)), c.y + 1, R.int(5, c.h), R);
  }
  // pavés étroits autour des bassins : l'eau y court mieux
  for (const b of G.basins) {
    const x0 = Math.max(G.west, b.x0 - 9), x1 = b.x1 + 9, y0 = b.y0 - 6, y1 = b.y1 + 10;
    for (const c of cut({ x: x0, y: y1 - 10, w: x1 - x0, h: 10 }, R, 15, 10)) stone(c, M.dalleVerte, .42, R, { rough: .6, wet: .35 });
    for (const c of cut({ x: b.x1, y: y0, w: 9, h: y1 - y0 - 10 }, R, 9, 13)) stone(c, M.dalleVerte, .42, R, { rough: .6, wet: .35 });
    if (b.x0 > G.west) for (const c of cut({ x: x0, y: y0, w: 9, h: y1 - y0 - 10 }, R, 9, 13)) stone(c, M.dalleVerte, .42, R, { rough: .6, wet: .35 });
  }
}
/** Rigole : deux filets de pierre taillée, un creux noir mouillé. Suit l'axe x puis tombe dans le canal. */
function gutter(x0: number, x1: number, y: number) {
  for (let x = x0; x < x1; x++) for (let j = -3; j <= 3; j++) {
    const a = Math.abs(j), joint = (x + (j < 0 ? 0 : 9)) % 22 === 0;
    if (a <= 1) P.put(x, y + j, { ramp: M.eau.ramp, wet: 1 }, .16 + (j === 1 ? .16 : 0) + (noise(x * .13, 3, 8) > .66 ? .16 : 0), 0, .9, 0);
    else P.put(x, y + j, { ramp: M.dalle.ramp, wet: .4 }, joint ? .2 : .52 + (j === -3 ? .1 : j === 2 ? -.16 : 0) + (noise(x * .2, j, 5) - .5) * .2, 0, a === 2 ? .8 : 1, 0);
  }
}
function gutterV(x: number, y0: number, y1: number) {
  for (let y = y0; y < y1; y++) for (let j = -3; j <= 3; j++) {
    const a = Math.abs(j), joint = (y + (j < 0 ? 0 : 6)) % 15 === 0;
    if (a <= 1) P.put(x + j, y, { ramp: M.eau.ramp, wet: 1 }, .14 + (j === 1 ? .14 : 0) + (noise(y * .13, 9, 8) > .66 ? .16 : 0), 0, .9, 0);
    else P.put(x + j, y, { ramp: M.dalle.ramp, wet: .4 }, joint ? .2 : .52 + (noise(y * .2, j, 5) - .5) * .2, 0, 1, 0);
  }
}
/** Flaque : bord net, fond sombre, un liseré clair côté lumière. */
function puddle(cx: number, cy: number, rx: number, ry: number, seed: number) {
  const inside = (x: number, y: number) => Math.hypot((x - cx) / rx, (y - cy) / ry) + (fbm(x * .06, y * .1, seed) - .5) * .9 < .92;
  for (let y = Math.floor(cy - ry * 1.5); y < cy + ry * 1.5; y++) for (let x = Math.floor(cx - rx * 1.5); x < cx + rx * 1.5; x++) {
    if (y < W + 2 || !inside(x, y)) continue; const edge = !inside(x, y + 1) || !inside(x - 1, y) || !inside(x + 1, y), top = !inside(x, y - 1);
    if (top) { P.shade(x, y, .45); P.setMat(x, y, { wet: .6 }); } else { P.tint(x, y, hex('16304a'), edge ? .25 : .52); P.setMat(x, y, { wet: edge ? .7 : 1 }); if (edge) P.shade(x, y, 1.22); }
  }
}

// ───────────── MUR NORD ─────────────
interface Bay { a: number; b: number; rise: number }
const SPRING = 90;
const BAYS: Bay[] = [{ a: 20, b: 168, rise: 57 }, { a: 188, b: 318, rise: 55 }, { a: 338, b: 468, rise: 55 }, { a: 488, b: 564, rise: 44 }, { a: 584, b: 714, rise: 55 }, { a: 734, b: 903, rise: 59 }, { a: 917, b: 1020, rise: 50 }];
/** Écart signé (px) à la courbe des lunettes : négatif = mur visible, positif = voûte qui vient vers nous. */
function vault(x: number, z: number): { d: number; ang: number; bay: number } {
  let best = { d: 99, ang: 0, bay: 0 };
  BAYS.forEach((b, i) => {
    const c = (b.a + b.b) / 2, hw = (b.b - b.a) / 2, dz = z - SPRING;
    const d = dz <= 0 ? Math.abs(x - c) - hw : (Math.hypot((x - c) / hw, dz / b.rise) - 1) * (b.rise * .5 + hw * .5) * (dz / b.rise > .75 ? .95 : 1);
    if (d < best.d) best = { d, ang: Math.atan2(Math.max(0, dz) / b.rise, (x - c) / hw), bay: i };
  });
  return best;
}
interface Arch { x0: number; x1: number; h: number }
/** Écart signé au bord d'une baie en plein cintre : négatif = dans l'ouverture. */
const archD = (a: Arch, x: number, z: number) => { const c = (a.x0 + a.x1 - 1) / 2, hw = (a.x1 - a.x0) / 2, s = a.h - hw; return z <= s ? Math.abs(x - c) - hw : Math.hypot(x - c, z - s) - hw; };

function wallStone(X: number, Z: number, c: Cell, seed: number, t0: number, m: Mat) {
  const i = X - c.x, j = c.y - Z, e = Math.min(i, c.w - 1 - i, j, c.h - 1 - j), corner = Math.min(i, c.w - 1 - i) + Math.min(j, c.h - 1 - j);
  let t = t0 + (fbm(X * .09, Z * .12, seed, 3) - .5) * .34, nx = 0, nz = 0;
  if (e === 0 || corner < 2) { t = .13; } else if (j === 1) { t += .12; nz = .4; } else if (j === c.h - 2) { t -= .1; nz = -.35; } else if (i === 1) nx = -.4; else if (i === c.w - 2) nx = .4; else if (hash(X, Z, seed) > .98) t -= .13;
  P.put(X, W - Z, { ...m, dither: .3 }, t, nx, nz, Z);
}
function northWall() {
  const R = rng(77);
  for (let z1 = W, row = 0; z1 > 0; row++) {
    const h = Math.min(z1, row > 8 ? R.int(15, 18) : R.int(10, 14));
    for (let x = -R.int(0, 30); x < G.w;) {
      const w = R.int(row > 8 ? 26 : 20, row > 8 ? 52 : 40), seed = R.int(0, 9999), t0 = .4 + R.range(-.08, .08), v = R(), m = v < .8 ? M.mur : { ramp: v < .9 ? ramp('17192f 242843 383d59 4e556d 687182 85909a a5a9a8 c8c4b4') : ramp('19162f 292341 3d3756 534c6a 6e667f 8b8298 aaa0a8 cabeb4'), screen: 1 };
      for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) if (x + i >= 0 && x + i < G.w) wallStone(x + i, z1 - j, { x, y: z1, w, h }, seed, t0, m);
      x += w;
    }
    z1 -= h;
  }
}
/** Enduit de chaux : grands pans clairs et calmes où une silhouette se lit ; il s'écaille sur les bords. */
function plaster(x0: number, x1: number, z0: number, z1: number, seed: number, base: number, holes: number) {
  const c = (x0 + x1) / 2, hw = (x1 - x0) / 2, zc = (z0 + z1) / 2, hz = (z1 - z0) / 2;
  const on = (x: number, z: number) => { const e = Math.min(hw - Math.abs(x - c), hz - Math.abs(z - zc)); return e + (fbm(x * .05, z * .06, seed, 2) - .5) * 24 + (noise(x * .3, z * .3, seed + 1) - .5) * 3 > 4 && fbm(x * .045, z * .05, seed + 9) < holes; };
  for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) {
    if (vault(x, z).d > -2 || !on(x, z)) continue;
    const up = !on(x, z + 1), dn = !on(x, z - 1), l = !on(x - 1, z), r = !on(x + 1, z);
    let t = base + (fbm(x * .035, z * .05, seed + 3, 3) - .5) * .42 + (fbm(x * .16, z * .1, seed + 4, 2) - .5) * .12; if (up || l) t += .16; if (dn || r) t -= .2;
    P.put(x, W - z, { ...M.enduit, dither: .7 }, t, l ? -.4 : r ? .4 : 0, up ? .4 : dn ? -.3 : 0, z);
    if (dn) P.shade(x, W - z + 1, .7);
  }
}
/** Au-dessus des lunettes : claveaux, puis la voûte en berceau qui avance vers nous et se perd dans le noir. */
function vaultCut() {
  for (let sy = 0; sy < W; sy++) for (let x = 0; x < G.w; x++) {
    const z = W - sy; if (z < SPRING - 6) continue; const v = vault(x, z); if (v.d < 0) { if (v.d > -3) P.shade(x, sy, v.d > -2 ? .55 : .75); continue; }
    if (v.d < 10) {
      const b = BAYS[v.bay]!, k = v.ang * (b.b - b.a + b.rise * 2) / 4 / 11, f = k - Math.floor(k), joint = f < .09, seed = Math.floor(k) + v.bay * 40;
      let t = .5 + (hash(seed, 1, 2) - .5) * .2 + (fbm(x * .12, sy * .12, seed) - .5) * .2 - v.d * .012; if (v.d < 1.2) t += .2; if (v.d > 8.6) t = .12; if (joint) t = .16;
      P.put(x, sy, { ramp: M.taille.ramp, dither: .4 }, t, Math.cos(v.ang) * -.4, -.3, z);
    } else {
      const d = v.d - 10, ring = Math.floor(d) % 7 === 0, k = clamp(1 - d / 26);
      P.put(x, sy, { ramp: M.nuit.ramp, dither: 1 }, k * .85 - (ring ? .3 : 0) + (noise(x * .2, sy * .2, 4) - .5) * .3 * k, 0, -.6, z);
    }
  }
}
function pilaster(x: number, m = M.taille) {
  const hw = G.pilasterHalf, y = W + 6;
  const slab = (h0: number, z0: number, z1: number, base: number, yy = y) => { for (let i = -h0; i < h0; i++) for (let z = z0; z < z1; z++) { const e = Math.min(i + h0, h0 - 1 - i); P.put(x + i, yy - z, { ramp: m.ramp, dither: .4 }, base + (z === z1 - 1 ? .26 : z === z1 - 2 ? .14 : 0) - (z === z0 ? .26 : 0) + (e === 0 ? -.12 : 0) + (fbm((x + i) * .12, z * .12, x) - .5) * .3, i < -h0 + 2 ? -.6 : i > h0 - 3 ? .6 : 0, z > z1 - 3 ? .6 : 0, z); } };
  for (let z = 0, k = 0; z < SPRING - 10; k++) { const h = [15, 12, 17, 13, 14, 16][(k + x) % 6]!; slab(hw, z, Math.min(SPRING - 10, z + h), .47 + (hash(k, x, 1) - .5) * .12); z += h; }
  slab(hw + 3, 0, 11, .52, y + 2); slab(hw + 2, SPRING - 12, SPRING - 7, .54, y + 1); slab(hw + 5, SPRING - 7, SPRING + 1, .6, y + 2);
  contact(x - hw - 3, x + hw + 3, y + 2, 6, .45);
}
function corbel(x: number) {
  for (let z = SPRING - 14; z < SPRING + 2; z++) { const h = Math.round(2 + (z - SPRING + 14) * .42); for (let i = -h; i <= h; i++) P.put(x + i, W + 3 - z, { ramp: M.taille.ramp }, .5 + (z > SPRING - 1 ? .25 : 0) - (z % 7 === 0 ? .15 : 0), i / (h + 1) * .8, z > SPRING - 1 ? .7 : -.3, z); }
}
function plinth() {
  for (let x = 0; x < G.w; x++) for (let z = 0; z < 9; z++) {
    const gone = [G.gallery, G.alcove, G.stairs, { x0: G.canal.x0, x1: G.canal.x1 }].some(b => x >= b.x0 - 7 && x < b.x1 + 7); if (gone) continue;
    const joint = (x + (z > 3 ? 0 : 13)) % 37 === 0; P.put(x, W + 2 - z, { ramp: M.taille.ramp, dither: .4, wet: .25 }, .36 + (z === 8 ? .28 : z === 7 ? .1 : 0) - (z === 0 ? .22 : 0) - (joint ? .18 : 0) + (noise(x * .1, z * .3, 12) - .5) * .22, 0, z >= 7 ? .75 : 0, z);
  }
  contact(G.west, G.canal.x0, W + 3, 7, .42); contact(G.canal.x1, G.east, W + 3, 7, .42);
}
/** Encadrement d'une baie : jambages harpés, claveaux, clé. */
function frame(a: Arch, m: Mat, th = 7) {
  for (let z = 0; z < a.h + th + 1; z++) for (let x = a.x0 - th - 3; x < a.x1 + th + 3; x++) {
    const hw = (a.x1 - a.x0) / 2, s = a.h - hw, c = (a.x0 + a.x1 - 1) / 2, d = archD(a, x, z), course = z <= s ? Math.floor(z / 11) : 0, wide = z <= s && course % 2 ? 3 : 0;
    if (d < 0 || d >= th + wide) continue; let t = .56, joint = false, nx = 0, nz = 0;
    if (z <= s) { joint = z % 11 === 0; t += (hash(course, x < c ? 1 : 2, a.x0) - .5) * .2; nx = x < c ? .5 : -.5; } else { const ang = Math.atan2(z - s, x - c) / Math.PI * 11, f = ang - Math.floor(ang); joint = f < .13; t += (hash(Math.floor(ang), 7, a.x0) - .5) * .2; nz = -.3; }
    if (d < 1) t += .18; else if (d >= th + wide - 1) t = .14; else { nx = nz = 0; } if (joint) t = .16;
    P.put(x, W - z + 1, { ramp: m.ramp, dither: .35 }, t + (fbm(x * .15, z * .15, a.x0) - .5) * .22, nx, nz, z);
  }
}

// ───────────── BAIES ─────────────
function gallery() {
  const a = G.gallery;
  for (let z = 0; z < a.h; z++) for (let x = a.x0; x < a.x1; x++) {
    if (archD(a, x, z) >= 0) continue; const sy = W - z, back = W - a.depth;
    if (sy >= back) { const k = (sy - back) / a.depth; P.put(x, sy, { ramp: M.dalleVerte.ramp, dither: .8, wet: .5 }, k * .5 - .08 - ((sy - back) % 9 === 0 ? .2 : 0) + (noise(x * .2, sy * .2, 2) - .5) * .2 * k, 0, 1, 0); }
    else P.put(x, sy, M.nuit, 0, 0, 0, Math.min(255, back - sy));
  }
  frame(a, M.taille);
}
function alcove() {
  const a = G.alcove, yb = W - a.depth, c = (a.x0 + a.x1) / 2, R = rng(9);
  const rows = Array.from({ length: 12 }, () => R.int(0, 30));
  for (let z = 0; z < a.h; z++) for (let x = a.x0; x < a.x1; x++) {
    const d = archD(a, x, z); if (d >= 0) continue; const sy = W - z;
    if (sy > yb) { // sol de l'alcôve : deux creux polis par mille ans de genoux
      const j = sy - yb; let t = .44 + (fbm(x * .1, sy * .14, 31, 3) - .5) * .3 + j * .004, nx = 0, nz = 1, wet = .1; if ((x - a.x0) % 25 === 0 || j === 17) t = .16;
      for (const kx of [c - 9, c + 9]) { const u = (x - kx) / 7.5, v = (sy - (yb + 21)) / 5, q = Math.hypot(u, v); if (q < 1) { t = .5 + q * .22 + (v > .3 ? .12 : v < -.3 ? -.24 : 0); nx = u * .5; nz = .8; wet = .7; } else if (q < 1.25) t += .1; }
      if (j < 3) t -= .22; P.put(x, sy, { ramp: M.poli.ramp, dither: .4, wet }, t, nx, nz, 0);
    } else {
      const zz = yb - sy, row = Math.floor(zz / 10), i = (x + rows[row]!) % 23, joint = zz % 10 === 0 || i === 0;
      let t = .3 + (hash(row, Math.floor((x + rows[row]!) / 23), 3) - .5) * .14 + (fbm(x * .12, zz * .12, 8) - .5) * .2; if (joint) t = .08; t -= smooth((zz - 34) / 40) * .22 + smooth((d + 5) / 5) * .16;
      P.put(x, sy, { ...M.mur, dither: .5 }, t, 0, zz % 10 === 9 ? .3 : 0, zz);
    }
  }
  // éteignoirs pendus au fond, du plus petit au plus grand ; le dernier crochet est vide : c'est sa tête
  [[619, 5], [628, 6], [638, 8], [650, 10]].forEach(([x, r]) => bell(x!, yb, 40, r!));
  for (let k = 0; k < 4; k++) P.put(671 + (k > 1 ? 1 : 0), yb - 52 + k, M.fer, .6, 0, 0, 52 - k);
  P.tint(671, yb - 40, SUIE, .4);
  for (let z = 6; z < 40; z++) for (let x = 660; x < 684; x++) { const u = (x - 671.5) / 11, v = (z - 6) / 34; if (Math.abs(u) < .55 + .45 * (1 - v) && archD(a, x, z + a.depth) < -2 && tram(x, z, .5)) P.shade(x, yb - z, .82); }
  frame(a, M.taille, 9);
}
/** Éteignoir pendu : z = hauteur de l'anneau. */
function bell(x: number, y: number, z: number, r: number) {
  const h = Math.round(r * 2.1); for (let k = 0; k < 3; k++) P.put(x, y - z - k, M.fer, .5, 0, 0, z + k);
  for (let j = 0; j < h; j++) { const w = r * (.3 + .55 * Math.sqrt(j / h) + (j > h - 3 ? .16 : 0)); for (let i = -Math.round(w); i <= Math.round(w); i++) { const u = i / (w + .6); P.put(x + i, y - z + j, M.bronze, .42 - u * .34 + (j === h - 1 ? .18 : 0) - (j === h - 3 ? .16 : 0), u * .9, .1, z - j); } }
  for (let i = -Math.round(r * .8); i <= r * .8; i++) P.shade(x + i, y - z + h, .5);
}
function stairs() {
  const a = G.stairs, c = (a.x0 + a.x1 - 1) / 2, H = 7, D = 6;
  for (let z = 0; z < a.h; z++) for (let x = a.x0; x < a.x1; x++) {
    const d = archD(a, x, z); if (d >= 0) continue; const sy = W - z, u = Math.abs(x - c) / 34, worn = Math.round((1 - u * u) * 2.2 * (1 - z / 140)), q = z + worn, k = Math.floor(q / (H + D)), f = q - k * (H + D), tread = f >= H, g = smooth((z - 26) / 72), Z = k * H + (tread ? H : f);
    // la lumière du dehors ronge les marches du haut : rampe de pierre qui vire au soleil figé
    let t = (tread ? .62 : .3) + (f === H ? .16 : 0) + (fbm(x * .13, z * .3, k) - .5) * .22 - smooth((d + 6) / 6) * .16;
    P.put(x, sy, { ramp: M.dalleChaude.ramp, dither: .5, emit: 0 }, t, 0, tread ? .95 : 0, Z);
    const hot = tread ? hex('ffc472') : hex('c0603c'), gg = clamp(g * (1 - u * .35)); if (gg > 0) { P.tint(x, sy, hot, gg * .85); P.setMat(x, sy, { emit: tram(x, sy, (gg * 5) % 1) ? Math.ceil(gg * 5) / 5 * .8 : Math.floor(gg * 5) / 5 * .8 }); }
  }
  frame(a, M.taille, 8);
  // rainures où coulisse la herse
  for (let z = 0; z < 74; z++) { P.shade(a.x0 - 1, W - z, .4); P.shade(a.x1, W - z, .4); }
}
/** La chaîne de la herse, sur sa poulie ; le crochet du bas est poli par les mains. */
function chain() {
  const { x, z0, z1 } = G.chain;
  for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) { const r = Math.hypot(i, j); if (r < 6.3) P.put(x + i, W - z1 - j, M.bois, r > 5 ? .66 : r > 3.6 ? .24 : r < 1.6 ? .85 : .46 - i * .03, i / 8, -j / 9, z1 + j); }
  for (let i = 5; i < 19; i++) for (let j = 0; j < 2; j++) P.put(x + i, W - z1 - 6 + j, M.fer, .6 - j * .24, 0, .4, z1 + 6 - j);
  const cx = x - 4; for (let z = z1 - 4; z > z0; z--) {
    const k = (z1 - z) % 9, face = k < 6, row = face ? (k === 0 || k === 5 ? '.ab.' : 'a..b') : '.cd.';
    for (let i = 0; i < 4; i++) { const c = row[i]!; if (c === '.') continue; P.shade(cx + i, W - z + 1, .55); }
    for (let i = 0; i < 4; i++) { const c = row[i]!; if (c === '.') continue; P.put(cx - 1 + i, W - z, M.fer, { a: .78, b: .3, c: .6, d: .16 }[c]!, i < 2 ? -.5 : .5, .2, z); }
  }
  pix(P, x - 8, W - z0 + 9, ['..dbd..', '.d...b.', '.b...b.', '.d...a.', '..bab..', '...d...', '..ddb..', '..bbd..', '...d...'], { d: [M.fer, .3], b: [M.fer, .66], a: [M.fer, .95] }, W);
}
function grille() {
  const { x0, x1 } = G.canal, a = { x0: x0 + 1, x1: x1 - 1, h: 52 };
  for (let sy = W - a.h; sy < W + 13; sy++) for (let x = a.x0; x < a.x1; x++) { const z = W - sy; if (z > 0 && archD(a, x, z) >= 0) continue; P.put(x, sy, M.nuit, z > 22 ? .1 : 0, 0, 0, Math.max(0, z)); }
  frame(a, M.taille, 8);
  for (let sy = W + 1; sy < W + 13; sy++) for (const x of [x0, x1 - 1]) P.put(x, sy, M.taille, .3, 0, 0, 0);
  for (let i = 0; i < 7; i++) { const x = x0 + 6 + i * 7 + (i > 3 ? 1 : 0); for (let sy = W - a.h; sy < W + 13; sy++) { const z = W - sy; if (z > 0 && archD(a, x, z) >= -1) continue; if (i === 4 && z > 2 && z < 14) continue; const bent = i === 4 && z >= 14 && z < 24 ? 1 : 0; P.put(x + bent, sy, M.fer, .55 + (hash(x, sy, 3) > .7 ? -.14 : 0), -.5, 0, Math.max(0, z)); P.put(x + bent + 1, sy, M.fer, .22, .5, 0, Math.max(0, z)); if (hash(x, sy >> 1, 5) > .72) P.tint(x + bent, sy, ROUILLE, .6); } }
  for (const z of [6, 25]) for (let x = a.x0; x < a.x1; x++) if (archD(a, x, z) < 0) { P.put(x, W - z, M.fer, .5, 0, .5, z); P.put(x, W - z + 1, M.fer, .2, 0, -.4, z - 1); }
}

// ───────────── EAU NOIRE ─────────────
function canal() {
  const { x0, x1 } = G.canal, cx = (x0 + x1) / 2;
  for (let y = W + 12; y < G.h; y++) for (let x = x0; x < x1; x++) {
    const sway = Math.sin(y * .03) * 5 + Math.sin(y * .011 + 2) * 6, u = (x - x0) / (x1 - x0), e = Math.min(x - x0, x1 - 1 - x);
    let t = .2 + (fbm((x + sway) * .11, y * .022, 5, 3) - .5) * .6; if (noise((x + sway) * .42, y * .035, 9) > .8) t += .18; t -= (1 - smooth(e / 9)) * .12; if (y < W + 30) t -= .08;
    P.put(x, y, { ...M.eau, dither: .5 }, t, (noise((x + sway) * .3, y * .05, 6) - .5) * .3, .95, 0);
    if (u < .02 || u > .98) P.shade(x, y, .5);
  }
  // linges qui descendent sous la surface ; l'un d'eux a presque des bras
  const drown = (y0: number, len: number, ox: number, w: number, arms: number) => {
    for (let k = 0; k < len; k++) { const v = k / len, c = cx + ox + Math.sin(v * 5 + y0) * 5, hw = w * Math.sin(Math.PI * Math.pow(v, .7)) * (.8 + .3 * Math.sin(v * 17)); for (let x = Math.round(c - hw); x <= c + hw; x++) { const f = Math.sin((x - c) * 1.3 + v * 9); P.tint(x, y0 + k, hex(f > .1 ? '7ea0a0' : '3e6474'), .34 + (f > .7 ? .14 : 0)); } if (arms && v > .2 && v < .34) for (const s of [-1, 1]) for (let q = 0; q < arms; q++) P.tint(Math.round(c + s * (hw + q)), y0 + k + Math.round(q * q * .09) - q, hex('5c8088'), .4 * (1 - q / arms)); }
  };
  drown(192, 44, -8, 5, 0); drown(238, 36, 11, 4, 0); drown(326, 38, 2, 7, 13); drown(414, 26, -12, 5, 0);
  // pierres noyées : on devine un passage, trop profond pour nous
  let gx = x0 + 1; for (const [w, o] of [[13, 4], [14, -3], [12, 5], [13, 0]] as const) {
    for (let y = G.ford.y0 + 4 + o; y < G.ford.y1 - 4 + o * .6; y++) for (let x = gx; x < gx + w; x++) { const e = Math.min(x - gx, gx + w - 1 - x, y - G.ford.y0 - 4 - o, G.ford.y1 - 4 + o * .6 - y); if (e < 0 || (e < 1.5 && hash(x, y, 2) > .5)) continue; P.tint(x, y, hex(e < 2 ? '2c5460' : fbm(x * .16, y * .16, gx) > .5 ? '4a7478' : '3a626c'), .5 + (y % 9 === 0 ? -.2 : 0)); }
    gx += w + 1;
  }
  // écume de savon le long des bords et contre les pierres
  for (let y = W + 18; y < G.h; y++) for (const s of [0, 1]) { const n = noise(y * .16, s * 9, 3); if (n > .62) for (let q = 1; q < 1 + (n - .62) * 14; q++) if (hash(q, y, s) > .4) P.tint(s ? x1 - 1 - q : x0 + q, y, CALCAIRE, .42); }
  // film de savon retenu entre les montants. L'eau noire ne montre aucune ombre : c'est sur ce voile mat que se lit celle qui sert de pont
  for (let y = G.bridge.y0 - 12; y < G.bridge.y1 + 14; y++) for (let x = x0 + 1; x < x1 - 1; x++) {
    const out = Math.max(0, G.bridge.y0 + 2 - y, y - G.bridge.y1 + 2) / 13, n = fbm(x * .07, y * .13, 91, 3) + (noise(x * .4, y * .5, 92) - .5) * .12, k = n - .3 - out * .4; if (k < 0) continue;
    const bulle = hash(x, y, 93) > .965, bord = k < .035; P.put(x, y, { ...M.savon, dither: .4 }, (bord ? .72 : .46) + (fbm(x * .12, y * .2, 94) - .5) * .34 + (bulle ? .22 : 0) - out * .1, 0, .98, 0);
  }
}
/** Margelle du canal : longues pierres polies, gorges creusées par les cordes et les linges qu'on traînait. */
function curb() {
  for (const side of [0, 1]) {
    const x0 = side ? G.canal.x1 : G.canal.x0 - 9, R = rng(300 + side);
    for (let y = W + 3; y < G.h;) {
      const h = R.int(22, 40), t0 = .6 + R.range(-.07, .07), seed = R.int(0, 999);
      for (let j = 0; j < h && y + j < G.h; j++) for (let i = 0; i < 9; i++) {
        const X = x0 + i, Y = y + j, inner = side ? i : 8 - i; let t = t0 + (fbm(X * .2, Y * .07, seed, 3) - .5) * .34, nx = 0, wet = .35;
        if (j === 0) t = .2; else if (j === 1) t += .1; if (inner === 0) { t = .84; nx = side ? -.7 : .7; wet = .8; } else if (inner === 1) { t += .1; nx = side ? -.4 : .4; } else if (inner === 8) t = .22;
        P.put(X, Y, { ramp: M.poli.ramp, dither: .4, wet }, t, nx, Math.sqrt(1 - nx * nx), 0);
      }
      y += h;
    }
    for (let k = 0; k < 11; k++) { const y = W + 24 + k * 25 + R.int(-8, 8); for (let i = 0; i < R.int(3, 7); i++) { const X = side ? x0 + i : x0 + 8 - i; P.shade(X, y, .5); P.shade(X, y + 1, .74); P.shade(X, y + 2, 1.14); } }
  }
}

// ───────────── VOLUMES ─────────────
/** Solide de révolution : prof(z) = rayon. */
function lathe(p: Painter, cx: number, cy: number, h: number, prof: (z: number) => number, m: Mat, tone: (u: number, z: number, x: number) => number, o: { open?: boolean; k?: number; z0?: number } = {}) {
  const kk = o.k ?? .5, z0 = o.z0 ?? 0;
  for (let z = 0; z < h; z++) { const r = prof(z), rr = Math.round(r), slope = clamp(prof(Math.min(h - 1, z + 1)) - prof(Math.max(0, z - 1)), -2, 2) * .28; for (let i = -rr; i <= rr; i++) { const u = i / (r + .6), dy = Math.round(Math.sqrt(Math.max(0, 1 - u * u)) * r * kk); p.put(cx + i, cy + dy - z - z0, m, tone(u, z, i), u * .92, -slope, z + z0); } }
  const r = prof(h - 1); for (let j = -Math.round(r * kk); j <= Math.round(r * kk); j++) for (let i = -Math.round(r); i <= Math.round(r); i++) { const q = Math.hypot(i / (r + .5), j / (r * kk + .5)); if (q > 1) continue; const rim = q > .74; if (o.open) p.put(cx + i, cy + j - h - z0, rim ? m : M.nuit, rim ? .78 : j < 0 ? .1 : .45, 0, rim ? .9 : .3, h + z0 - (rim ? 0 : 3)); else p.put(cx + i, cy + j - h - z0, m, .74, 0, .95, h + z0); }
}
/** Assombrit par paliers tramés : k = plancher, f = force 0..1. */
function occl(x: number, y: number, f: number, k: number) { const s = f * 4, q = (Math.floor(s) + (tram(x, y, s % 1) ? 1 : 0)) / 4; if (q > 0) P.shade(x, y, 1 - (1 - k) * q); }
const contact = (x0: number, x1: number, y: number, depth: number, k: number) => { for (let d = 0; d < depth; d++) for (let x = x0; x < x1; x++) occl(x, y + d, 1 - d / depth, k); };
/** Occlusion au sol, en ellipse tramée. */
function ground(cx: number, cy: number, rx: number, ry: number, k = .5) { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) { const d = Math.hypot((x - cx) / rx, (y - cy) / ry); if (d < 1) occl(x, y, Math.min(1, (1 - d) * 1.8), k); } }
function pillar(x: number, y: number, seed: number, o: { soot?: number; tally?: boolean; rope?: boolean } = {}) {
  const r = G.pillarR, m = M.taille, R = rng(seed);
  ground(x, y + 6, 30, 15, .55);
  // socle carré
  const hw = 19, y0 = y - 11, y1 = y + 11, zb = 9;
  for (let j = y0; j < y1; j++) for (let i = -hw; i < hw; i++) P.put(x + i, j - zb, { ramp: m.ramp, dither: .4 }, .58 + (j === y1 - 1 ? .16 : 0) + (fbm(i * .15, j * .15, seed) - .5) * .28 - (Math.hypot(i / 19, (j - y) / 11) < 1.05 ? .22 : 0), 0, 1, zb);
  for (let z = 0; z < zb; z++) for (let i = -hw; i < hw; i++) { const chip = z > 5 && noise(i * .3, seed, 2) > .8; P.put(x + i, y1 - z, { ramp: m.ramp, dither: .4, wet: .2 }, chip ? .24 : .46 + (z === zb - 1 ? .24 : 0) - (z === 0 ? .24 : 0) + (fbm(i * .13, z * .2, seed + 4) - .5) * .34, i < -hw + 2 ? -.6 : i > hw - 3 ? .6 : 0, z === zb - 1 ? .6 : 0, z); }
  // tambours
  const cuts: number[] = []; for (let z = zb; z < 72;) { z += R.int(13, 19); cuts.push(z); }
  lathe(P, x, y, 72 - zb, q => r - (q < 4 ? -2 : q < 5 ? 1 : 1) + (q > 57 ? 1 : 0), { ramp: m.ramp, dither: .35 }, (u, q, i) => {
    const z = q + zb;
    const drum = cuts.findIndex(c => z < c), seg = Math.floor((Math.asin(clamp(u, -1, 1)) + drum * 1.3) / 1.15), jz = cuts.includes(z), f = (Math.asin(clamp(u, -1, 1)) + drum * 1.3) / 1.15 - seg;
    let t = .53 + (hash(drum, seg, seed) - .5) * .16 + (fbm(i * .13, z * .1, seed) - .5) * .3 - u * .05 - Math.pow(Math.abs(u), 5) * .2; if (cuts.includes(z + 1)) t += .1; if (q < 4) t += q === 3 ? .16 : -.04; if (jz || f < .09 && q > 4 || q === 4) t = .2; return t;
  }, { z0: zb });
  // chapiteau trapu : coussin, tailloir
  lathe(P, x, y, 13, z => r + z * .42, { ramp: m.ramp, dither: .4 }, (u, z, i) => .54 + (z < 2 ? .2 : 0) - (z === 2 ? .3 : 0) + (z > 3 && (i + 40) % 8 === 0 ? -.22 : 0) + (fbm(i * .15, z * .2, seed + 8) - .5) * .2 - Math.pow(Math.abs(u), 5) * .2, { z0: 72 });
  for (let z = 85; z < 92; z++) for (let i = -22; i < 22; i++) P.put(x + i, y + 12 - z, { ramp: m.ramp, dither: .4 }, .56 + (z === 91 ? .24 : 0) - (z === 85 ? .28 : 0) + (fbm(i * .13, z * .2, seed + 5) - .5) * .28, i < -20 ? -.6 : i > 19 ? .6 : 0, z === 91 ? .6 : 0, z);
  // sommier de voûte tranché net, comme les murs du bord : on en voit la section, moellons et blocage
  for (let z = 92; z < 97; z++) for (let i = -20; i < 20; i++) P.put(x + i, y + 10 - z, { ramp: m.ramp, dither: .3 }, .44 - (Math.abs(Math.abs(i) - 9) < 1 ? .22 : 0) + (z === 96 ? .2 : 0) + (fbm(i * .15, z * .2, seed + 6) - .5) * .24, i < -18 ? -.6 : i > 17 ? .6 : 0, 0, z);
  for (let j = -10; j < 10; j++) for (let i = -20; i < 20; i++) { const e = Math.min(i + 20, 19 - i, j + 10, 9 - j), sx = i + (j < -1 ? 7 : 0), seam = j === -1 || (sx + 60) % 15 === 0, core = Math.hypot(i / 13, j / 6) + (noise(i * .4, j * .4, seed) - .5) * .5 < 1; P.put(x + i, y + j - 97, { ramp: M.mur.ramp, dither: .25 }, e === 0 ? .56 : core ? .16 + Math.round(noise(i * .45, j * .55, seed) * 2) * .13 : seam ? .12 : .4 + (hash(Math.floor((sx + 60) / 15), j < -1 ? 1 : 0, seed) - .5) * .12, 0, .55, 97); }
  // laisse de crue, suie, comptes
  for (let i = -r; i <= r; i++) { const u = i / (r + .6), dy = Math.round(Math.sqrt(1 - u * u) * r * .5), zc = 21 + Math.round(noise(i * .2, seed, 6) * 2); P.tint(x + i, y + dy - zc, CALCAIRE, .4); for (let z = zb; z < zc; z++) P.tint(x + i, y + dy - z, hex('1e3a44'), .16 + (noise(i * .3, z * .3, seed) > .55 ? .14 : 0)); if (o.soot) for (let z = 34; z < 70; z++) { const s = i / r - o.soot * .35; if (Math.abs(s) < .5 && tram(x + i, z, (1 - Math.abs(s) * 2) * (z - 30) / 34)) P.tint(x + i, y + dy - z, SUIE, .5); } }
  if (o.tally) for (let row = 0; row < 4; row++) for (let k = 0; k < (row === 3 ? 4 : 10); k++) { const i = -9 + k * 2, z = 58 - row * 6, u = i / (r + .6), dy = Math.round(Math.sqrt(1 - u * u) * r * .5); if (k % 5 === 4) { for (let q = 0; q < 8; q++) { const ii = i - q, d2 = Math.round(Math.sqrt(1 - (ii / (r + .6)) ** 2) * r * .5); P.shade(x + ii, y + d2 - z - Math.floor(q / 2), .5); } } else for (let q = 0; q < 4; q++) P.shade(x + i, y + dy - z - q, .5); }
  if (o.rope) for (const z of [82, 84, 86]) for (let i = -r - 4; i <= r + 4; i++) { const u = i / (r + 5), dy = Math.round(Math.sqrt(Math.max(0, 1 - u * u)) * (r + 4) * .5); P.put(x + i, y + dy - z, M.corde, .5 + ((i + z) % 3 === 0 ? -.24 : .1) - u * .1, u * .8, .3, z); }
  for (let k = 0; k < 5; k++) moss(x + R.int(-22, 22), y + 12 + R.int(-1, 3), R.int(3, 7));
}
/** Coussinet de mousse : lobes ronds, pas des brins (il n'y a pas assez de lumière ici). */
function moss(x: number, y: number, r: number) { for (let j = -Math.ceil(r * .5); j <= r * .5; j++) for (let i = -r; i <= r; i++) { const d = Math.hypot(i / r, j / (r * .55)) + (noise((x + i) * .5, (y + j) * .5, 3) - .5) * .9; if (d < .8) { const wz = P.zAt(x + i, y + j); P.put(x + i, y + j, { ramp: MOISI, wet: .2 }, .32 + (j < 0 ? .2 : -.1) + (hash(x + i, y + j, 1) - .5) * .3, i / r * .4, .7, wz); } } }
/** Colonies de moisissure : anneaux sombres au bord, coeur pâle ; toujours en grappes. */
function mold(cx: number, cy: number, n: number, spread: number, R: Rng) { for (let k = 0; k < n; k++) { const a = R() * 7, q = Math.sqrt(R()) * spread, x = cx + Math.cos(a) * q, y = cy + Math.sin(a) * q * .7, r = R.range(1, 1 + 4 * (1 - q / spread) + 1); for (let j = -Math.ceil(r); j <= r; j++) for (let i = -Math.ceil(r); i <= r; i++) { const d = Math.hypot(i, j) + noise((x + i) * .8, (y + j) * .8, 2) * 1.2; if (d < r + .4) P.tint(Math.round(x + i), Math.round(y + j), d > r - .8 ? MOISI[0]! : d < r * .35 ? MOISI[4]! : MOISI[2]!, .5); } } }

type B3 = { x0: number; x1: number; y0: number; y1: number; h: number };
function basin(b: B3, seed: number, o: { scum?: number; linen?: boolean; boards?: number[]; ribbons?: boolean }) {
  const rim = 7, m = M.poli, R = rng(seed), wz = b.h - 6, span = 28;
  contact(b.x0 - 3, b.x1 + 3, b.y1 + 1, 7, .45); for (let y = b.y0 - 4; y < b.y1; y++) for (const x of [b.x0 - 1, b.x0 - 2, b.x1, b.x1 + 1, b.x1 + 2]) if (tram(x, y, .7)) P.shade(x, y, .55);
  /** creux laissés par les avant-bras, un par laveuse */
  const dip = (x: number) => x > b.x0 + 10 && x < b.x1 - 10 ? Math.round(2.2 * smooth(Math.cos(((x - b.x0) / span - .55) * Math.PI * 2) * .7 + .5)) : 0;
  // eau immobile
  for (let y = b.y0 + rim; y < b.y1 - 2; y++) for (let x = b.x0 + rim; x < b.x1 - rim; x++) {
    const e = Math.min(x - b.x0 - rim, b.x1 - rim - 1 - x, y - b.y0 - rim); let t = .22 + (fbm(x * .04, y * .1, seed, 2) - .5) * .26 - (e < 3 ? .1 : 0); if (noise(x * .05, y * .55, seed + 2) > .84) t += .16;
    P.put(x, y - wz, { ...M.eau, dither: .35 }, t, 0, 1, wz);
  }
  if (o.linen) for (let k = 0; k < 3; k++) { const cx = b.x0 + 24 + k * (b.x1 - b.x0 - 40) / 2.4, cy = b.y0 + rim + 14 + k % 2 * 6; for (let j = -7; j < 8; j++) for (let i = -15; i < 16; i++) { const d = Math.hypot(i / 15, j / 7) + (noise((cx + i) * .16, (cy + j) * .2, seed + k) - .5) * .8; if (d < .8) { const f = Math.sin(i * .7 + j * .5 + noise(i * .2, j * .2, k) * 5); P.tint(cx + i, cy + j - wz, hex(f > .3 ? 'a8bcb4' : '587c84'), .5 - d * .3); } } }
  if (o.scum) for (let y = b.y0 + rim; y < b.y1 - 4; y++) for (let x = b.x0 + rim; x < b.x1 - rim; x++) { const n = fbm(x * .07, y * .12, seed + 7); if (n > .62 && noise(x * .5, y * .7, 4) > .4) P.tint(x, y - wz, CALCAIRE, .3 * o.scum); }
  // paroi intérieure nord (la seule visible), avec sa ligne de tartre
  for (let x = b.x0 + rim; x < b.x1 - rim; x++) for (let z = wz; z < b.h; z++) P.put(x, b.y0 + rim - z, { ramp: M.taille.ramp, wet: .6 }, z === wz ? .14 : z === wz + 1 ? .62 : .32, 0, 0, z);
  const top = (x: number, y: number, drop: number, edge: number) => P.put(x, y - b.h + drop, { ramp: m.ramp, dither: .4, wet: .3 + (drop ? .4 : 0) }, .62 + edge + (fbm(x * .11, y * .14, seed + 1, 3) - .5) * .3 + (drop ? .1 : 0) - ((x - b.x0) % 47 === 23 ? .3 : 0), 0, .96, b.h - drop);
  for (let y = b.y0; y < b.y0 + rim; y++) for (let x = b.x0; x < b.x1; x++) top(x, y, 0, y === b.y0 ? -.2 : y === b.y0 + rim - 1 ? .12 : 0);
  for (let y = b.y0 + rim; y < b.y1; y++) { for (let i = 0; i < rim; i++) { top(b.x0 + i, y, 0, i === rim - 1 ? -.2 : i === 0 ? .1 : 0); top(b.x1 - 1 - i, y, 0, i === rim - 1 ? .12 : i === 0 ? -.12 : 0); } }
  for (let x = b.x0 + rim - 1; x < b.x1 - rim + 1; x++) for (let y = b.y1 - rim; y < b.y1; y++) top(x, y, dip(x), y === b.y1 - rim ? -.12 : 0);
  // façade : blocs, bord roulé, coulures
  let bx = b.x0, id = 0; const blocks: number[] = []; while (bx < b.x1) { blocks.push(bx); bx += R.int(20, 34); }
  for (let x = b.x0; x < b.x1; x++) { while (id + 1 < blocks.length && x >= blocks[id + 1]!) id++; const dd = dip(x), joint = x === blocks[id]! && id > 0, H = b.h - dd; for (let z = 0; z < H; z++) { let t = .44 + (hash(id, seed, 4) - .5) * .14 + (fbm(x * .1, z * .16, seed + 3, 3) - .5) * .34, nz = 0; if (z >= H - 2) { t = z === H - 1 ? .78 : .6; nz = .6; } else if (z === H - 3) t -= .06; else if (joint) t = .16; if (z < 2) t -= .16; P.put(x, b.y1 - z, { ramp: m.ramp, dither: .45, wet: .35 }, t, x < b.x0 + 2 ? -.6 : x > b.x1 - 3 ? .6 : 0, nz, z); } if (dd > 1) for (let z = 0; z < H - 3; z++) if (tram(x, z, .4)) P.tint(x, b.y1 - z, hex('2c5050'), .4); }
  for (const x of o.boards ?? []) board(x, b, wz);
  if (o.ribbons) for (let k = 0; k < 5; k++) ribbon(P, b.x0 + 12 + k * 17 + R.int(-3, 3), b.y0 + 5, b.h, 5 + R.int(0, 4), RUBANS[(k * 3 + 1) % 7]!, k);
}
/** Pierre à battre : dessus plat et poli par le linge, et le rond mouillé qu'un seau y a laissé (`ringX`), là où la voûte goutte. */
function beatingStone(b: B3, seed: number, ringX: number) {
  const m = M.poli, w = b.x1 - b.x0, cy = (b.y0 + b.y1) / 2;
  contact(b.x0 - 2, b.x1 + 2, b.y1 + 1, 5, .5); for (let y = b.y0 - 2; y < b.y1; y++) for (const x of [b.x0 - 1, b.x1, b.x1 + 1]) if (tram(x, y, .7)) P.shade(x, y, .55);
  const chip = (x: number) => (Math.min(x - b.x0, b.x1 - 1 - x) < 2 && hash(x, seed, 2) > .4 ? 1 : 0);
  for (let y = b.y0; y < b.y1; y++) for (let x = b.x0; x < b.x1; x++) {
    const e = Math.min(x - b.x0, b.x1 - 1 - x, y - b.y0, b.y1 - 1 - y); if (e === 0 && (x === b.x0 || x === b.x1 - 1) && (y < b.y0 + 2 || y > b.y1 - 3)) continue;
    const worn = 1 - smooth(Math.hypot((x - b.x0 - w * .5) / (w * .46), (y - cy) / 7.5) - .1), d = Math.abs(Math.hypot((x - ringX) / 9, (y - cy) / 6) - 1);
    let t = .68 + worn * .12 + (fbm(x * .1, y * .15, seed, 3) - .5) * .22 + (y === b.y0 ? -.42 : y === b.y1 - 1 ? .14 : 0) + (x === b.x0 ? .06 : x === b.x1 - 1 ? -.1 : 0), wet = .25 + worn * .2;
    if (d < .13 && noise(x * .4, y * .4, seed) > .3) { t -= .32; wet = .6; }
    P.put(x, y - b.h, { ramp: m.ramp, dither: .35, wet }, t, 0, .97, b.h);
  }
  // façade : un seul bloc à peine équarri, coups de ciseau en biais, pied noirci par l'eau
  for (let x = b.x0; x < b.x1; x++) for (let z = 0; z < b.h - chip(x); z++) {
    const k = b.h - 1 - z; let t = .32 + (fbm(x * .12, z * .2, seed + 3, 3) - .5) * .26 - (z < 4 ? .12 : 0) + (k === 0 ? .56 : k === 1 ? .24 : 0) - (x === b.x0 || x === b.x1 - 1 ? .2 : 0); if (k > 2 && z > 3 && (x * 2 + z * 3 + seed) % 11 < 2 && noise(x * .3, z * .3, seed + 1) > .45) t -= .13;
    P.put(x, b.y1 - z, { ramp: m.ramp, dither: .4, wet: z < 5 ? .5 : .25 }, t, x < b.x0 + 2 ? -.6 : x > b.x1 - 3 ? .6 : 0, k < 2 ? .6 : 0, z);
  }
}
/** Planche à laver : accrochée au bord nord, elle descend dans l'eau vers nous. */
function board(x: number, b: B3, wz: number) {
  const len = 17, z0 = b.h + 4, at = (k: number) => Math.round(z0 - (z0 - wz) * k / len);
  for (let k = 0; k < len; k++) { const z = at(k), y = b.y0 + 3 + k; for (let sy = y - z; sy <= y + 1 - at(k + 1); sy++) for (let i = 0; i < 14; i++) { const side = i < 2 || i > 11, r = sy % 3, t = side ? .62 - (i === 13 ? .22 : 0) + (i === 0 ? .14 : 0) : k < 3 ? .56 : r === 0 ? .74 : r === 1 ? .5 : .3, drowned = k > len - 5; P.put(x + i, sy, { ramp: M.boisGris.ramp, wet: drowned ? 1 : .35 }, t + (noise(i * .7, sy * .15, x) - .5) * .12, 0, side || r !== 2 ? .8 : .2, z); if (drowned) P.tint(x + i, sy, hex('122a42'), .3 + (k - len + 5) * .12); } }
  for (let i = 1; i < 13; i++) P.put(x + i, b.y0 + 3 - z0 - 1, M.boisGris, .84, 0, .9, z0); for (let i = 5; i < 9; i++) P.put(x + i, b.y0 + 5 - z0, M.nuit, .5, 0, 0, z0);
}
function soap(x: number, wy: number, z: number, big = false) { pix(P, x, wy - z, big ? ['.dccb.', 'dccccb', 'abbbba'] : ['.ccb', 'dccb', 'abba'], { a: [M.cire, .2], b: [M.cire, .48], c: [M.cire, .74], d: [M.cire, .95] }, wy); }

/** Ruban noué : un par mort. Le noeud, deux coques, deux brins qui pendent. */
function ribbon(p: Painter, x: number, wy: number, z: number, len: number, c: Col, seed: number) {
  const dk: Col = [c[0] * .5, c[1] * .45, c[2] * .6], lt: Col = [Math.min(255, c[0] * 1.35 + 20), Math.min(255, c[1] * 1.35 + 18), Math.min(255, c[2] * 1.3 + 14)], m: Mat = { ramp: [dk, c, lt] };
  const q = (dx: number, dz: number, t: number) => p.put(x + dx, wy - z - dz, m, t, dx * .2, .2, Math.max(0, z + dz));
  q(-2, 1, .5); q(-1, 1, 1); q(-2, 0, 0); q(-1, 0, .5); q(0, 0, 1); q(0, 1, .5); q(1, 1, 1); q(2, 1, .5); q(1, 0, .5); q(2, 0, 0);
  for (let k = 1; k < len; k++) { q(-1 - Math.round(Math.sin(k * .6 + seed) * .7 + k * .12), -k, k % 3 ? .5 : 0); if (k < len - 2) q(1 + Math.round(Math.sin(k * .7 + seed * 2) * .7 + k * .1), -k, k % 4 ? .5 : 1); }
}
/** Bougie éteinte sous son petit éteignoir. wy, z = appui. */
function candle(p: Painter, x: number, wy: number, z: number, hCire: number, seed: number, o: { bare?: boolean; fallen?: boolean } = {}) {
  for (let k = 0; k < hCire; k++) for (let i = 0; i < 4; i++) p.put(x + i, wy - z - k, M.cire, .72 - i * .15 - (k === 0 ? .2 : 0), i / 3 - .5, .1, z + k);
  if (hash(seed, 1, 3) > .4) for (let k = 0; k < 3; k++) p.put(x - 1, wy - z - k, M.cire, .8 - k * .2, -.4, .2, z + k); if (hash(seed, 2, 3) > .5) p.put(x + 4, wy - z, M.cire, .4, .4, .2, z);
  if (o.bare) { p.put(x + 1, wy - z - hCire, M.nuit, 0, 0, 0, z + hCire); return; }
  const zz = z + hCire - 1; pix(p, x - 1, wy - zz, ['..bc..', '..ed..', '.fdb..', '.fdcb.', '.fdcb.', 'fedcba', 'gfedcb'], { a: [M.bronze, .08], b: [M.bronze, .22], c: [M.bronze, .38], d: [M.bronze, .52], e: [M.bronze, .68], f: [M.bronze, .84], g: [M.bronze, 1] }, wy, { nx: true });
}
function sootUp(x: number, z0: number, len: number, w: number, seed: number, k = .55) { for (let z = 0; z < len; z++) for (let i = -w; i <= w; i++) { const c = Math.sin(z * .13 + seed) * 1.6, f = (1 - Math.abs(i - c) / (w * (.5 + z / len * .6))) * (1 - z / len); if (f > 0 && tram(x + i, z, f * 1.5)) P.tint(x + i, W - z0 - z, SUIE, k); } }

type Relief = (u: number, v: number) => number;
/** Reliefs sous le lin, vus de dessus : u = de la tête aux pieds, v = en travers. Valeur > 0 dans la forme. */
const allonge: Relief = (u, v) => { const a = Math.abs(v), head = 1 - Math.hypot(u / 5.2, v / 4.4), torso = u > 6 && u < 27 ? 1 - a / (u < 10 ? 7.5 : 6.2) : -1, legs = u >= 25 && u < 45 ? .85 - Math.abs(a - 2.6) / 2.9 : -1, feet = u >= 43 && u < 48 ? 1 - Math.abs(a - 3) / 3 : -1; return Math.max(0, head, torso, legs, feet); };
/** sur le flanc, genoux remontés */
const recroqueville: Relief = (u, v) => Math.max(0, 1 - Math.hypot((u - 3) / 5, (v + 1) / 4.4), 1 - segDist(u, v, [9, -3], [24, -4]) / 5, 1 - segDist(u, v, [24, -4], [33, 4]) / 3.6, 1 - segDist(u, v, [33, 4], [22, 6]) / 3, 1 - segDist(u, v, [10, 0], [19, 5]) / 2.4);
/** un grand, un petit, tournés l'un vers l'autre */
const enlaces: Relief = (u, v) => Math.max(0, 1 - Math.hypot(u / 4.8, (v + 4.5) / 4), 1 - segDist(u, v, [8, -5], [25, -5]) / 4.6, 1 - segDist(u, v, [25, -5], [45, -5.5]) / 3, 1 - Math.hypot((u - 8) / 3.4, (v - 4.4) / 3.2), 1 - segDist(u, v, [13, 4.6], [22, 4.6]) / 3.4, 1 - segDist(u, v, [22, 4.6], [31, 4]) / 2.2, 1 - segDist(u, v, [12, -3], [17, 5]) / 2);
/** Dalle inclinée : tête à l'ouest, rigole périphérique, pied percé. Sous le lin, une forme sans épaisseur. */
function slab(b: B3, seed: number, o: { form?: Relief; s?: number; rub: Col; candle?: boolean }) {
  const L = b.x1 - b.x0, D = b.y1 - b.y0, zt = (x: number) => Math.round(b.h - 7 * (x - b.x0) / L), m = M.poli;
  if (b.y1 < G.south) contact(b.x0 - 2, b.x1 + 2, b.y1 + 1, 7, .45);
  for (let y = b.y0; y < b.y1; y++) for (let x = b.x0; x < b.x1; x++) {
    const i = x - b.x0, j = y - b.y0, e = Math.min(i, L - 1 - i, j, D - 1 - j), z = zt(x); let t = .56 + (fbm(x * .09, y * .13, seed, 3) - .5) * .3, nz = .97, wet = .25;
    if (e === 0) t += .18; else if (e === 3) { t = .2; wet = .8; } else if (e === 4) { t = .32; nz = .8; wet = .8; } else if (e === 5) t += .12; if (i > L - 9 && Math.abs(j - D / 2) < 2.5) { t = .05; wet = 1; }
    P.put(x, y - z, { ramp: m.ramp, dither: .3, wet }, t, .12, nz, z);
  }
  for (let x = b.x0; x < b.x1; x++) for (let z = 0; z < zt(x); z++) { const top = zt(x) - z, lip = top < 7, leg = x < b.x0 + 14 || x > b.x1 - 14; let t = lip ? (top === 1 ? .86 : top === 2 ? .66 : top === 6 ? .22 : .5) : leg ? .36 : .1; t += (fbm(x * .12, z * .15, seed + 2) - .5) * (lip || leg ? .3 : .06); if (!lip && leg && (x === b.x0 + 13 || x === b.x1 - 14)) t = .16; P.put(x, b.y1 - z, { ramp: m.ramp, dither: .3, wet: .2 }, t, x < b.x0 + 2 ? -.6 : x > b.x1 - 3 ? .6 : 0, top === 1 ? .7 : 0, z); }
  const s = o.s ?? 1, hx = b.x0 + 14, my = (b.y0 + b.y1) / 2 - .5;
  if (!o.form) { // dalle lavée, vide : le lin plié attend, le ruban n'est pas encore noué
    for (let k = 0; k < 9; k++) for (let i = 0; i < 17; i++) { const x = b.x1 - 27 + i, z = zt(x) + 5; P.put(x, b.y0 + 9 + k - z, { ramp: M.lin.ramp }, .7 - (i > 14 ? .12 : 0) + (k === 0 ? .1 : 0), 0, .95, z); }
    for (let k = 0; k < 5; k++) for (let i = 0; i < 17; i++) { const x = b.x1 - 27 + i; P.put(x, b.y0 + 18 - zt(x) - k, { ramp: M.lin.ramp }, [.24, .56, .36, .6, .82][k]!, i < 2 ? -.4 : i > 14 ? .4 : 0, .1, zt(x) + k); }
    for (let k = 0; k < 19; k++) { const x = b.x1 - 30 - k, q = Math.round(Math.sin(k * .55) * 1.6); P.put(x, b.y0 + 15 + q - zt(x), { ramp: [o.rub] }, 0, 0, .9, zt(x) + 1); if (k % 3) P.put(x, b.y0 + 16 + q - zt(x), { ramp: [o.rub.map(v => v * .55) as Col] }, 0, 0, .9, zt(x)); }
    P.stain(hx + 16, my - zt(hx + 16), 15, 6, hex('4a3a48'), .34, seed); if (o.candle) candle(P, b.x0 + 2, b.y0 + 5, b.h, 3, seed); return;
  }
  // relief écrasé à deux pixels : comme s'il ne restait que l'ombre
  const hf = (x: number, y: number) => Math.pow(clamp(o.form!((x - hx) / s, (y - my) / s) * 1.5), .75) * 3 + Math.sin(x * .33 + y * .5 + noise(x * .1, y * .1, seed) * 4) * .32, end = Math.min(b.x1 - 6, hx + 54 * s);
  const cloth = (x: number, y: number) => x > b.x0 + 4 + noise(y * .3, 1, seed) * 2 && x < end - noise(y * .3, 2, seed) * 3;
  for (let y = b.y0 + 2; y < b.y1 + 7; y++) for (let x = b.x0; x < b.x1; x++) {
    if (!cloth(x, y)) continue; const hang = y - b.y1 + 1, z = zt(x);
    if (hang <= 0) { const h = hf(x, y), sx = hf(x + 1, y) - hf(x - 1, y), sz = hf(x, y + 1) - hf(x, y - 1); P.put(x, Math.round(y - z - h * .5), { ramp: M.lin.ramp, dither: .25 }, .56 - sx * .1 - sz * .15 + (h > 1.4 ? .2 : 0) - (h > .5 && h < 1.5 && sz < 0 ? .16 : 0) + (fbm(x * .08, y * .1, seed + 5) - .5) * .14, clamp(-sx * .16, -.35, .35), .9, z + 1); }
    else { const lim = 4 + Math.round(noise(x * .13, seed, 3) * 5); if (hang > lim) continue; const f = Math.sin(x * .7 + noise(x * .1, 1, seed) * 6); P.put(x, b.y1 - z + hang, { ramp: M.lin.ramp, dither: .25 }, .54 + f * .16 - (hang === lim ? .24 : 0), f * .5, .1, z - hang); }
  }
  P.stain(hx + 16 * s, my - zt(hx + 16), 13 * s, 5, hex('6a4a48'), .26, seed);
  const rx = Math.round(hx + 38 * s); ribbon(P, rx, b.y1 - 1, zt(rx), 9, o.rub, seed); for (let y = b.y0 + 3; y < b.y1; y++) { P.tint(rx, y - zt(rx) - 1, o.rub, .85); P.shade(rx + 1, y - zt(rx) - 1, .8); }
  if (o.candle) candle(P, b.x0 + 2, b.y0 + 5, b.h, 3, seed);
}

// ───────────── DRAPS ─────────────
interface ClothArt { pins: number; seed: number; patches: number[][]; stains: number[][]; holes?: number[][]; ghost?: [number, number]; border?: boolean; tags: number; crease?: boolean; /** où leurs mains sont venues, nuit après nuit : [bout des doigts x, y, vers où ils ont glissé (±1), force] */ doigts?: number[][] }
/** Grand drap tendu : relief des plis d'abord, puis couleur et normales tirées du même relief. */
function drape(c: { x0: number; x1: number; y: number; z0: number; z1: number }, a: ClothArt) {
  const w = c.x1 - c.x0, h = c.z1 - c.z0, step = w / (a.pins - 1), R = rng(a.seed);
  const pinX = Array.from({ length: a.pins }, (_, i) => i * step + (i && i < a.pins - 1 ? R.range(-3, 3) : 0)), amp = pinX.map(() => R.range(.7, 1.3)), ph = pinX.map(() => R.range(-1, 1));
  const sag = (i: number) => { let k = 0; while (k < a.pins - 2 && i > pinX[k + 1]!) k++; const u = (i - pinX[k]!) / (pinX[k + 1]! - pinX[k]!); return Math.sin(Math.PI * clamp(u)) * 2.6; };
  // plis longs : chacun naît et meurt à sa hauteur, dérive un peu, ne se répète pas
  const folds = Array.from({ length: Math.round(w / 9) }, (_, k) => ({ x: (k + R.range(.1, .9)) * 9, v0: R.range(-.4, .45), v1: R.range(.7, 1.6), s: R.range(1.5, 3.8), a: R.range(.9, 2.7), d: R.range(-9, 9) }));
  const hf = (i: number, v: number) => { // v : 0 en haut, 1 en bas
    let f = 0; for (let k = 0; k < a.pins; k++) { const d = i - pinX[k]! - ph[k]! * v * 9, s = 2 + v * 8; f += amp[k]! * (1 - v * .55) * 3.4 * Math.exp(-(d * d) / (2 * s * s)); }
    for (const q of folds) { const d = i - q.x - q.d * v; if (Math.abs(d) < 12) f += q.a * smooth((v - q.v0) / .22) * smooth((q.v1 - v) / .3) * Math.exp(-(d * d) / (2 * q.s * q.s)); }
    f += (fbm(i * .055, v * 1.3, a.seed, 3) - .5) * 2.6 * (.35 + v * .65);
    if (a.crease) { for (const q of [.34, .67]) f -= .9 * Math.exp(-(((i / w - q) * w) ** 2) / 1.2); f -= .9 * Math.exp(-(((v - .5) * h) ** 2) / 1.2); }
    return f;
  };
  const hem = (i: number) => Math.round(h - 1 - Math.sin(i * .16 + 1.8 + a.seed) * 1.1 + (noise(i * .09, 4, a.seed) - .5) * 2.4);
  const edge = (j: number) => Math.round((noise(j * .07, 1, a.seed) - .5) * 3 * smooth(j / 20));
  const hole = (i: number, j: number) => (a.holes ?? []).some(q => Math.hypot((i - q[0]!) / q[2]!, (j - q[1]!) / q[3]!) + (noise(i * .5, j * .5, a.seed) - .5) * .6 < 1);
  for (let i = -1; i <= w; i++) for (let j = 0; j < h + 2; j++) {
    const l = edge(j), r = w - 1 - edge(j + 40), top = Math.round(sag(i)), bot = hem(i); if (i < l || i > r || j < top || j > bot || hole(i, j)) continue;
    const v = j / h, f = hf(i, v), sx = (hf(i + 1, v) - hf(i - 1, v)) / 2, sz = (hf(i, v + 1 / h) - hf(i, v - 1 / h)) / 2, fromHem = bot - j, side = Math.min(i - l, r - i);
    let t = .62 + sx * .4 + f * .04 + sz * .14 - (sx < -.5 ? .12 : 0) + (fbm(i * .03, j * .05, a.seed + 3, 2) - .5) * .14; const nx = clamp(-sx * 1.05, -.88, .88), nz = clamp(sz * .7, -.6, .6);
    if (fromHem === 0) t -= .2; else if (fromHem === 4) t -= .2; else if (fromHem < 4) t += .08; if (fromHem === 3 && i % 4 === 0) t -= .24; if (j === top) t += .14; if (side === 0) t += .1; else if (side === 2) t -= .1;
    if ((a.holes ?? []).some(q => Math.hypot((i - q[0]!) / (q[2]! + 1.4), (j - q[1]!) / (q[3]! + 1.4)) + (noise(i * .5, j * .5, a.seed) - .5) * .6 < 1)) t = .3;
    P.put(c.x0 + i, c.y - c.z1 + j, { ...M.drap, dither: .35 }, t, nx, nz, c.z1 - j);
  }
  const X = (i: number) => c.x0 + i, Y = (j: number) => c.y - c.z1 + j;
  if (a.border) for (let i = 4; i < w - 4; i++) { const j = hem(i) - 9, k = i % 12; if (k < 7 && Math.abs(k - 3) + 0 < 4) { P.tint(X(i), Y(j - 3 + Math.abs(k - 3)), hex('6c3a50'), .6); P.tint(X(i), Y(j + 3 - Math.abs(k - 3)), hex('6c3a50'), .6); } if (i % 3) { P.tint(X(i), Y(j - 6), hex('3c5a84'), .5); P.tint(X(i), Y(j + 5), hex('3c5a84'), .5); } }
  // auréoles : un bord brun, un coeur à peine jauni
  for (const [sx, sy, rx, ry, k] of a.stains) for (let j = Math.floor(sy! - ry! * 1.4); j < sy! + ry! * 1.4; j++) for (let i = Math.floor(sx! - rx! * 1.4); i < sx! + rx! * 1.4; i++) { if (i < 1 || i > w - 2 || j < 4 || j > hem(i) || hole(i, j)) continue; const d = Math.hypot((i - sx!) / rx!, (j - sy!) / ry!) + (fbm(i * .08, j * .08, a.seed + sx!) - .5) * .8; if (d < 1) P.tint(X(i), Y(j), d > .88 ? hex('8a5c50') : hex('c09a74'), (d > .88 ? .5 : .24) * k!); }
  // suaire : une silhouette couchée debout, que l'eau n'a jamais fait partir
  if (a.ghost) {
    const [gx, gy] = a.ghost, S = (i: number, j: number, q: number[]) => { let d = 99; for (let k = 2; k < q.length; k += 2) d = Math.min(d, segDist(i, j, [q[k - 2]!, q[k - 1]!], [q[k]!, q[k + 1]!])); return d; };
    for (let j = -2; j < 52; j++) for (let i = -14; i <= 14; i++) {
      const m = Math.abs(i), head = Math.hypot(i / 3.9, (j - 5) / 5.2), trunk = j > 11 && j < 31 ? m - (6.6 - Math.sin((j - 12) / 18 * Math.PI) * 1.8) : 9;
      const arms = Math.min(S(i, j, [7, 13, 9.5, 22, -2, 27]), S(i, j, [-7, 13, -9.5, 22, 3, 29])), legs = S(m, j, [3.4, 31, 2.6, 41, 2.8, 49]);
      let k = 0; if (head < 1) k = .2 + (head > .7 ? .14 : 0) + (Math.abs(j - 4) < 1 && m > 1 && m < 3 ? .22 : 0); if (trunk < 0) k = Math.max(k, .16); if (legs < 2.3) k = Math.max(k, .17 + (Math.abs(j - 40) < 2 ? .12 : 0)); if (arms < 1.5) k = Math.max(k, .36);
      k *= smooth((noise((gx + i) * .22, (gy + j) * .22, 5) - .12) * 2.4) * (1 - smooth((j - 36) / 18) * .6); if (k > .05) P.tint(X(gx + i), Y(gy + j), hex('7a5450'), k);
    }
  }
  for (const [px0, py0, pw, ph0, tone] of a.patches) for (let j = 0; j < ph0!; j++) for (let i = 0; i < pw!; i++) { const bx = i === 0 || i === pw! - 1, by = j === 0 || j === ph0! - 1, Xx = X(px0! + i), Yy = Y(py0! + j); if (bx || by) { if ((i + j) % 3 !== 0) P.tint(Xx, Yy, hex('54425c'), .7); } else P.tint(Xx, Yy, hex(tone ? 'a8b0b4' : 'c8a888'), .42); }
  // des doigts ont usé la toile, toujours vers le même endroit : l'empreinte au bout, puis ce qu'ils ont laissé en glissant
  for (const [fx, fy, sens, k] of a.doigts ?? []) for (let d = 0; d < 4; d++) {
    const x0 = fx! - sens! * [0, -1.6, -1, 1.4][d]!, y0 = fy! + d * 2.9, L = Math.round((13 + hash(d, fx!, a.seed) * 7) * (.6 + .4 * k!));
    for (let q = 0; q < L; q++) { const u = q / L, x = Math.round(x0 + sens! * q), y = Math.round(y0 + u * u * (4 + d * 1.2)), f = k! * (q < 2 ? 1 : (1 - u) * (.55 + .45 * noise(q * .5, d * 3 + fx!, a.seed))); if (f < .08) continue; P.tint(X(x), Y(y), hex('4a2a38'), f); if (q < 2) P.tint(X(x), Y(y + 1), hex('4a2a38'), f * .85); }
  }
  // pinces et rubans
  pinX.forEach((p, k) => { const x = X(Math.round(p)); for (let q = -2; q < 4; q++) { P.put(x, Y(q), M.bois, q < 0 ? .8 : .62, -.3, .3, c.z1 - q); P.put(x + 1, Y(q), M.bois, .32, .4, .3, c.z1 - q); } if (k < a.tags) ribbon(P, x + 5, c.y + 1, c.z1 - 2, 9 + (k * 5) % 6, RUBANS[(k * 2 + a.seed) % 7]!, k + a.seed); });
}
function rope(x0: number, x1: number, y: number, z: number, sag: number) { for (let x = x0; x <= x1; x++) { const u = (x - x0) / (x1 - x0), zz = z - Math.round(4 * u * (1 - u) * sag); P.put(x, y - zz, M.corde, .72 - (x % 3 === 0 ? .3 : 0), 0, .5, zz); P.put(x, y - zz + 1, M.corde, .2 + (x % 3 === 1 ? .14 : 0), 0, -.3, zz - 1); } }
function pole(x: number, y: number) {
  ground(x, y + 2, 11, 5, .6); for (let i = -8; i <= 8; i++) { const z = Math.max(0, 3 - Math.abs(i) / 3); for (let q = 0; q < 3; q++) P.put(x + i, y + 3 - q - (Math.abs(i) < 3 ? 1 : 0), M.boisGris, q === 2 ? .66 : .34, 0, q === 2 ? .8 : 0, z); }
  for (let z = 0; z < 92; z++) for (let i = -2; i < 2; i++) P.put(x + i, y - z, M.boisGris, .62 - (i + 2) * .16 + (noise(i, z * .2, x) - .5) * .24 - (z % 31 === 0 ? .2 : 0), (i + .5) / 2.2, 0, z);
  for (let q = 0; q < 5; q++) for (let i = -3; i < 3; i++) P.put(x + i, y - 84 - q, M.corde, .5 + (q % 2 ? .2 : -.1), i / 4, .2, 84 + q);
}

// ───────────── MOBILIER ─────────────
function jar(x: number, y: number, h: number, r: number, m: Mat, seed: number, o: { lid?: boolean; broken?: boolean } = {}) {
  ground(x, y + 3, r + 8, r * .5 + 5, .5);
  const prof = (z: number) => { const v = z / h; return v > .9 ? r * .55 : v > .82 ? r * .46 : r * (.52 + .5 * Math.sin(Math.PI * Math.pow(v / .82, .85) * .93)); };
  lathe(P, x, y, o.broken ? Math.round(h * .62) : h, prof, { ...m, dither: .45, wet: .3 }, (u, z, i) => .52 - u * .14 - Math.pow(Math.abs(u), 4) * .18 + (fbm(i * .12, z * .1, seed) - .5) * .26 + (Math.abs(z - h * .62) < 1 ? -.24 : Math.abs(z - h * .55) < 1 ? -.16 : 0) + (z > h * .9 ? .14 : 0), { open: !o.lid });
  if (o.lid) { for (let i = -Math.round(r * .62); i <= r * .62; i++) for (let q = 0; q < 6; q++) { const f = Math.sin(i * 1.1 + seed); if (q < 4 + f) P.put(x + i, y - h + 4 - q + Math.round((1 - (i / r) ** 2) * 3), M.lin, .66 + f * .16 - q * .02, i / r, .5, h + q - 2); } ribbon(P, x - 1, y + 6, h - 1, 8, RUBANS[seed % 7]!, seed); }
}
function bucket(x: number, y: number, z0: number, flip = false) { // même silhouette que l'objet `seau`, en réserve
  lathe(P, x, y, 11, z => (flip ? 7 - z * .24 : 4.4 + z * .24), { ...M.boisGris, wet: .3 }, (u, z, i) => (z === 2 || z === 8 ? .3 : .56) - u * .16 + ((i + 20) % 4 === 0 ? -.18 : 0), { open: !flip, z0 });
}
function shoes(x: number, y: number, s: number, c: number) { const m = [M.bois, M.boisGris, M.terre][c % 3]!; const a = s > 1 ? ['.aa...aa.', 'anna.anna', 'bnnb.bnnb', 'bccb.bccb', 'bddb.bccb', '.cb...cb.'] : ['ana.ana', 'bnb.bnb', 'bdb.bcb', '.c...c.']; for (let i = 0; i < a[0]!.length; i++) P.shade(x + i, y + 1, .55); pix(P, x, y, a, { a: [m, .3], n: [M.nuit, .3], b: [m, .42], c: [m, .56], d: [m, .74] }, y, { up: true }); }
function shelf() { // casier à linceuls : une pile pliée, un ruban, un mort
  const { x0, x1, y1, h } = G.shelf, R = rng(64), rowH = 15;
  contact(x0 - 2, x1 + 2, y1 + 1, 6, .45);
  for (let z = 0; z < h; z++) for (let x = x0; x < x1; x++) P.put(x, y1 - z, M.nuit, .25 + (tram(x, z, .3) ? .2 : 0), 0, 0, z);
  for (let y = W; y < y1; y++) for (let x = x0 - 1; x <= x1; x++) P.put(x, y - h, M.boisGris, .58 + (noise(x * .1, y * .7, 2) - .5) * .26 - (y === W ? .24 : 0), 0, 1, h);
  for (let r = 0; r < 5; r++) {
    for (let x = x0; x < x1; x++) for (let q = 0; q < 2; q++) P.put(x, y1 - r * rowH - q, M.boisGris, [.24, .62][q]! + (noise(x * .15, r, 6) - .5) * .2, 0, q ? .7 : 0, r * rowH + q);
    for (let x = x0 + 3; x < x1 - 9;) {
      const w = R.pick([9, 10, 12]); if (x + w > x1 - 1) break; if (R.chance(.07)) { x += w + 1; continue; }
      const n = R.pick([1, 2, 3, 3]), c = RUBANS[R.int(0, 6)]!, tie = R.int(3, w - 5); let z = r * rowH + 2;
      for (let k = 0; k < n; k++) { const tone = R.range(-.1, .08), off = R.int(0, 1), ww = w - R.int(0, 2); for (let q = 0; q < 4; q++) for (let i = 0; i < ww; i++) { if ((q === 0 || q === 3) && (i === 0 || i === ww - 1)) continue; P.put(x + off + i, y1 - z - q, M.lin, .62 + tone + [-.26, .02, -.12, .16][q]! - (i > ww - 3 ? .12 : 0), i < 2 ? -.5 : i > ww - 3 ? .5 : 0, q === 3 ? .7 : 0, z + q); } z += 4; }
      for (let q = r * rowH + 2; q < z; q++) { P.tint(x + tie, y1 - q, c, .95); P.shade(x + tie + 1, y1 - q, .78); } if (n > 1) ribbon(P, x + tie, y1, z - 2, 5, c, x);
      x += w + R.int(1, 2);
    }
  }
  for (const x of [x0 - 1, x1 - 2]) for (let z = 0; z < h; z++) for (let i = 0; i < 3; i++) P.put(x + i, y1 - z, M.boisGris, .68 - i * .2 + (noise(i, z * .15, x) - .5) * .24, i ? .3 : -.4, 0, z);
}
/** Trois tablettes de bougies éteintes, chacune coiffée. Une seule a brûlé jusqu'au bout. */
function candleWall() {
  const R = rng(200);
  [{ z: 26, x0: 194, x1: 314 }, { z: 44, x0: 200, x1: 308 }, { z: 62, x0: 212, x1: 296 }].reverse().forEach(({ z, x0, x1 }, r) => {
    const spots: [number, number][] = []; for (let x = x0 + 4; x < x1 - 6; x += R.int(8, 10)) spots.push([x, R.int(2, 5)]);
    for (const [x] of spots) sootUp(x + 2, z + 10, R.int(16, 34), 3, x, .3);
    for (let x = x0; x < x1; x++) for (let q = 0; q < 5; q++) P.put(x, W + 5 - z - q + 4 - 4, M.taille, [.18, .4, .5, .62, .82][q]! + (noise(x * .16, r, 9) - .5) * .2 - ((x - x0) % 41 === 20 ? .2 : 0), 0, q > 2 ? .8 : 0, z + q);
    for (let x = x0; x < x1; x++) P.shade(x, W - z + 6, .55);
    spots.forEach(([x, h], k) => { const s = r * 40 + k; candle(P, x, W + 5, z + 5, h, s, { bare: s === 45 }); });
    for (const [x] of spots) if (R.chance(.35)) for (let q = 0; q < R.int(3, 9); q++) P.put(x + 1, W + 5 - z - 1 + q, M.cire, .7 - q * .05, 0, 0, z - q);
  });
}
/** Autel de veillée : une lampe, trois affaires, posées pour faire une ombre. */
function altar(x: number, z: number) {
  const a = { x0: x, x1: x + 16, h: 27 };
  for (let k = 0; k < a.h; k++) for (let i = a.x0; i < a.x1; i++) if (archD(a, i, k) < 0) P.put(i, W - z - k, M.nuit, .5 + (k < 3 ? .3 : 0), 0, 0, z + k);
  for (let k = 0; k < a.h + 4; k++) for (let i = a.x0 - 4; i < a.x1 + 4; i++) { const d = archD(a, i, k); if (d >= 0 && d < 3.6) P.put(i, W - z - k, M.taille, .58 + (d < 1 ? .16 : 0) - (k % 9 === 0 ? .26 : 0), 0, 0, z + k); }
  for (let i = a.x0 - 5; i < a.x1 + 5; i++) for (let q = 0; q < 4; q++) P.put(i, W + 4 - z - q, M.taille, [.22, .48, .62, .84][q]!, 0, q > 1 ? .8 : 0, z + q);
  pix(P, x + 1, W - z - 3, ['...bb.', '..b..b', '.cccb.', 'dccccb', '.aabb.'], { a: [M.bronze, .3], b: [M.bronze, .5], c: [M.bronze, .7], d: [M.bronze, .95] }, W + 3);
  pix(P, x + 8, W - z - 3, ['..ab....', '..ab.cc.', '..ab.cd.', '.eab.cd.', 'eeabbcd.', 'eeedbcdb'], { a: [M.bois, .7], b: [M.bois, .4], c: [M.lin, .7], d: [M.lin, .4], e: [M.terre, .6] }, W + 3);
  sootUp(x + 6, z + 28, 24, 4, 3, .4);
}
/** Dessin d'enfant au charbon et à la brique : un cerf-volant, sa queue, une main qui tient le fil. */
function kite() {
  const { x, z } = G.kite, ink = hex('2c2038'), red = hex('9c3a40'), blue = hex('3c5a84'), at = (i: number, j: number, c: Col, k = .8) => { if (noise(i * .7 + 9, j * .7, 6) > .16) P.tint(x + i, W - z - j, c, k); };
  const line = (x0: number, y0: number, x1: number, y1: number, c: Col, k?: number) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let q = 0; q <= n; q++) at(Math.round(x0 + (x1 - x0) * q / n), Math.round(y0 + (y1 - y0) * q / n), c, k); };
  for (let j = -7; j <= 7; j++) for (let i = -5; i <= 5; i++) { const w = j > 0 ? 5 - j * .7 : 5 + j * .72; if (Math.abs(i) < w - .6 && (i + j) % 2 === 0) at(i + 4, j + 9, i * j > 0 ? red : blue, .55); }
  line(4, 17, 9, 9, ink); line(9, 9, 4, 1, ink); line(4, 1, -1, 9, ink); line(-1, 9, 4, 17, ink); line(4, 16, 4, 2, ink, .5); line(0, 9, 8, 9, ink, .5);
  line(4, 1, 1, -2, ink); line(1, -2, -3, -3, ink); line(-3, -3, -6, -6, ink); line(-6, -6, -11, -6, ink); at(0, -1, red); at(1, -3, red); at(-4, -3, blue); at(-5, -5, blue);
  // le bonhomme : une grande, un petit, un point à quatre pattes
  line(-13, -6, -13, -11, ink); line(-13, -11, -15, -14, ink); line(-13, -11, -11, -14, ink); line(-13, -8, -11, -6, ink); for (const [i, j] of [[-14, -4], [-13, -3], [-12, -4], [-13, -5]] as const) at(i, j, ink);
  line(-22, -4, -22, -14, ink); line(-22, -7, -18, -8, ink); line(-22, -8, -25, -11, ink); line(-22, -8, -19, -14, ink, .5); line(-22, -8, -25, -14, ink, .5); for (const [i, j] of [[-23, -2], [-22, -1], [-21, -2], [-22, -3]] as const) at(i, j, ink);
  line(-9, -12, -5, -12, ink); at(-9, -13, ink); at(-9, -14, ink); at(-5, -13, ink); at(-5, -14, ink); at(-4, -11, ink); at(-4, -10, ink);
}
/** Marelle à la craie, tracée par quelqu'un de petit : elle va jusqu'au bord, et reprend en face. Au-dessus de l'eau, il n'y a rien à dessiner sur quoi. */
function hopscotch() {
  const craie = hex('d8d4c6'), brique = hex('a8584c'), y0 = 286, y1 = 310, R = rng(417);
  const at = (x: number, y: number, c: Col, k: number) => { const u = noise(x * .55, y * .55, 21); if (u > .2 && P.zAt(x, y) < 12) P.tint(x, y, c, k * (.55 + .5 * u)); };
  const line = (ax: number, ay: number, bx: number, by: number, c: Col, k = .8) => { const n = Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))), a = R.range(-.8, .8), f = R.range(0, 6); for (let q = 0; q <= n; q++) { const t = q / n, w = Math.sin(t * 5 + f) * .9 + a, h = Math.abs(bx - ax) > Math.abs(by - ay), x = Math.round(ax + (bx - ax) * t + (h ? 0 : w)), y = Math.round(ay + (by - ay) * t + (h ? w : 0)); at(x, y, c, k); if (noise(q * .3, f, 5) > .45) at(x + (h ? 0 : 1), y + (h ? 1 : 0), c, k * .5); } };
  const arc = (cx: number, r: number, side: number) => { for (let k = 0; k <= 40; k++) { const a = (k / 40 - .5) * Math.PI; at(Math.round(cx + side * Math.cos(a) * r), Math.round((y0 + y1) / 2 + Math.sin(a) * (y1 - y0) / 2), brique, .9); } };
  // la terre, les cases, le bord
  arc(424, 12, -1); for (const x of [424, 440, 456, 472, 487]) line(x, y0, x, y1, craie); line(440, 298, 456, 298, craie, .6); line(424, y0, 497, y0, craie); line(424, y1, 497, y1, craie);
  // l'autre rive, et le ciel
  for (const y of [y0, y1]) { line(555, y, 569, y, craie); line(580, y, 596, y, craie); } for (const x of [564, 580, 596]) line(x, y0, x, y1, craie); arc(596, 12, 1);
}
/** Mains noires : ceux qu'on a enfermés ici ont essayé de lever la herse. */
function hands() {
  const R = rng(88), shape = ['.x.x.', 'xx.x.', '.xxxx', '.xxx.', '..xx.'];
  const one = (x: number, z: number, k: number, slide: number, mir: boolean) => { shape.forEach((row, j) => { for (let i = 0; i < 5; i++) if (row[mir ? 4 - i : i] === 'x') P.tint(x + i, W - z - 4 + j, SUIE, k); }); for (let q = 1; q < slide; q++) for (let i = 1; i < 4; i++) if (tram(x + i, q, 1 - q / slide)) P.tint(x + i, W - z + q, SUIE, k * .6); };
  for (const [x, z, k, s] of [[880, 48, .5, 9], [873, 36, .4, 0], [884, 28, .55, 12], [866, 52, .3, 7], [905, 40, .5, 0], [903, 26, .45, 9], [858, 30, .25, 0], [986, 34, .5, 11], [989, 47, .4, 0], [997, 26, .4, 6]] as const) one(x, z, k, s, R.chance(.5));
  one(872, 16, .5, 5, false); // celle-ci est toute petite et basse
}
/** Éteignoirs à long manche, l'outil d'un métier, rangés contre le mur. */
function snuffers() { for (const [x, h, lean] of [[694, 66, 3], [702, 74, 2], [709, 60, 4]] as const) { for (let z = 0; z < h; z++) { const q = Math.round(x + lean * z / h); P.put(q, W + 5 - z, M.bois, .72 + (z % 13 === 0 ? -.24 : 0), -.4, 0, z); P.put(q + 1, W + 5 - z, M.bois, .3, .5, 0, z); } bell(x + lean, W + 4, h - 2, 5); } }
/** Tas d'habits des morts : draps, laine, toile, jetés les uns sur les autres. Il n'y a plus rien dedans. */
function clothes() {
  const { x0, x1, y0, y1 } = G.clothes, R = rng(731), cx = (x0 + x1) / 2 + 4, cy = (y0 + y1) / 2, wool = ['24223a 38364e 545268 706e80 92909a b6b2b2', '1c2038 2c344e 424e68 5e6c80 808e98 a8b0b0', '261c2c 40303e 5a4650 786066 988280 beaaa0', '1e2434 303a46 485458 646e68 88907e b0b49c'].map(ramp), red = ramp('26182a 44202e 662c3a 844446 a06a60 c09a8a'), sale = ramp('3a364e 585266 7c7480 a0968e c0b4a2 d6ccb6');
  ground(cx, cy + 10, 30, 27, .45);
  // trois couronnes puis le sommet : ce qui est au-dessus recouvre ce qui est dessous
  const bits: { x: number; y: number; z: number; l: number; h: number; a: number; m: readonly Col[]; s: number }[] = [];
  for (const [n, q, z] of [[9, .98, 3], [8, .72, 12], [6, .42, 19], [3, .12, 24]] as const) for (let k = 0; k < n; k++) { const an = (k + R.range(-.25, .25)) / n * 6.283 + q * 3; bits.push({ x: cx + Math.cos(an) * 17 * q, y: cy + Math.sin(an) * 21 * q, z: z + R.range(-1, 2), l: R.range(9, 13), h: R.range(5, 7), a: R.range(-.4, .4), m: bits.length === 14 ? red : bits.length % 4 === 0 ? sale : wool[[0, 1, 2, 0, 3, 2, 1][bits.length % 7]!]!, s: R.int(0, 999) }); }
  bits.sort((p, q) => p.z * 2.2 + p.y * .5 - q.z * 2.2 - q.y * .5);
  for (const b of bits) for (let j = -9; j <= 11; j++) for (let i = -Math.ceil(b.l); i <= b.l; i++) {
    const v = j - i * b.a, u = i / b.l, wav = (noise(i * .3, 1, b.s) - .5) * 2.4, up = v < 0, edge = (up ? b.h * .8 : b.h) * Math.sqrt(Math.max(0, 1 - u * u * u * u)) + wav, X = Math.round(b.x + i), Y = Math.round(b.y - b.z + j); if (Math.abs(v) > edge || X < x0 - 3 || X > G.east + 2) continue;
    const fold = Math.sin(i * .62 + v * .35 + b.s + noise(i * .15, v * .2, b.s) * 5), rim = edge - Math.abs(v), low = !up && rim < 1; P.put(X, Y, { ramp: b.m, dither: .2 }, low ? .04 : .56 + fold * .15 - v * .035 + (up && rim < 1.1 ? .16 : 0), clamp(fold * .4, -.6, .6), low ? 0 : clamp(.6 - v / b.h * .5, 0, .9), Math.max(0, b.z - j * .4));
  }
  ribbon(P, cx - 9, y1 - 6, 14, 9, RUBANS[0]!, 3); [[984, 250, 2, 0], [996, 254, 2, 1], [1007, 251, 1, 2]].forEach(([x, y, s, c]) => shoes(x!, y!, s!, c!));
}
/** Bonde de fonte au milieu des dalles, bouchée de cheveux et de fil. */
function drain(x: number, y: number) { for (let j = -5; j <= 5; j++) for (let i = -9; i <= 9; i++) { const d = Math.hypot(i / 9, j / 5); if (d > 1) continue; const hole = d < .74 && (i + 20) % 3 !== 0 && Math.abs(j) !== 0; P.put(x + i, y + j, hole ? M.nuit : { ...M.fer, wet: .6 }, hole ? 0 : d > .86 ? .22 : .6 - (j > 0 ? .1 : 0), 0, .95, 0); } for (let k = 0; k < 26; k++) P.tint(x + 5 + Math.round(Math.sin(k * .5) * 4 + k * .2), y - 1 + Math.round(Math.cos(k * .37) * 2.4), hex('3a2c34'), .7); }
function wheelBase() {
  const { x, y } = G.wheel; for (let j = -14; j <= 14; j++) for (let i = -23; i <= 23; i++) { const d = Math.hypot(i / 23, j / 14); if (d > 1) continue; const a = Math.atan2(j / 14, i / 23) / Math.PI * 7, seam = Math.abs(a - Math.round(a)) < .05 && d > .45; let t = .56 + (fbm((x + i) * .1, (y + j) * .14, 4) - .5) * .26; if (d > .95 || seam) t = .2; else if (d > .86) t += .14; else if (Math.abs(d - .62) < .06) t -= .16; else if (d < .3) t -= .24; P.put(x + i, y + j, { ramp: M.dalleChaude.ramp, dither: .4, wet: .2 }, t, 0, 1, 0); }
  // la chaîne court dans une saignée, de la roue aux deux montants
  const slot = (px: number, py: number, along: boolean, k: number) => { for (let q = -2; q <= 2; q++) { const e = Math.abs(q) === 2, on = Math.abs(q) < 2 && (k % 5 < 3 ? Math.abs(q) === 1 : q === 0); P.put(along ? px : px + q, along ? py + q : py, e ? M.dalleChaude : on ? M.fer : M.nuit, e ? (q < 0 ? .66 : .3) : on ? .62 : .2, 0, .9, 0); } };
  for (let px = 574, k = 0; px < x - 21; px++, k++) slot(px, y, true, k);
  for (let py = y - 1, k = 0; py < G.bridge.postS - 4; py++, k++) slot(574, py, false, k);
}
function hearth(x: number, y: number) { for (let j = -9; j <= 9; j++) for (let i = -16; i <= 16; i++) { const d = Math.hypot(i / 16, j / 9); if (d > 1) continue; let t = .42 + (fbm((x + i) * .12, (y + j) * .16, x) - .5) * .24; if (d > .92) t = .14; else if (d > .8) t += .16; P.put(x + i, y + j, { ramp: M.dalleChaude.ramp, dither: .4 }, t, 0, 1, 0); if (d < .85 && tram(x + i, y + j, 1 - d)) P.tint(x + i, y + j, SUIE, .5); } P.stain(x + 3, y + 4, 26, 13, SUIE, .34, x); }
function post(x: number, y: number, h: number, seed: number, stub = false) {
  ground(x, y + 2, 12, 6, .55);
  for (let z = 0; z < 5; z++) for (let i = -7; i < 7; i++) P.put(x + i, y + 4 - z, M.taille, .46 + (z === 4 ? .3 : 0) - (z === 0 ? .2 : 0), i / 9, z === 4 ? .7 : 0, z); for (let j = 0; j < 7; j++) for (let i = -7; i < 7; i++) P.put(x + i, y - 3 + j - 5, M.taille, .62, 0, 1, 5);
  for (let i = -4; i < 5; i++) { const top = stub ? h - Math.floor(noise(i * .9, seed, 2) * 7) : h; for (let z = 5; z < top; z++) { const band = !stub && (z > h - 8 && z < h - 3 || z > 12 && z < 16); P.put(x + i, y + 2 - z, band ? M.fer : M.boisGris, (band ? .6 : .44) - i * .05 + (noise(i * .8, z * .12, seed) - .5) * .3 + (stub && z === top - 1 ? .3 : 0) + (i === 0 && z % 9 === 0 ? -.2 : 0), i / 5.5, 0, z); } }
  if (!stub) for (let j = 0; j < 5; j++) for (let i = -5; i < 6; i++) P.put(x + i, y + 2 - h - j, M.boisGris, .74 - (j === 0 ? .4 : 0) - (Math.abs(i) === 5 ? .16 : 0), 0, j ? .95 : 0, h);
}
function sideWalls() { // murs latéraux et sud coupés net : arête de pierre, puis le noir
  const cutStone = (x: number, y: number, d: number, seed: number) => { if (d < 7) { const k = Math.floor((x + y * 1.3 + seed) / 17), joint = (Math.floor(x + y * 1.3) + seed) % 17 === 0; P.put(x, y, { ramp: M.taille.ramp, dither: .5 }, (d < 1 ? .62 : .4 - d * .035) + (hash(k, seed, 2) - .5) * .14 - (joint ? .2 : 0), 0, .8, 8); } else P.put(x, y, { ramp: M.nuit.ramp, dither: 1 }, clamp(1 - (d - 7) / 10) * .6, 0, 0, 8); };
  for (let y = W; y < G.h; y++) { for (let x = 0; x < G.west; x++) cutStone(x, y, G.west - 1 - x + Math.round(noise(y * .08, 1, 3) * 3) - 1, 3); for (let x = G.east; x < G.w; x++) cutStone(x, y, x - G.east + Math.round(noise(y * .08, 2, 3) * 3) - 1, 9); }
  for (let y = G.south + 2; y < G.h; y++) for (let x = G.west - 2; x < G.east + 2; x++) { if (x >= G.canal.x0 - 1 && x < G.canal.x1 + 1) { P.shade(x, y, clamp(1 - (y - G.south - 2) / 14)); continue; } cutStone(x, y, y - G.south - 2 + Math.round(noise(x * .08, 3, 3) * 2) - 1, 21); }
}
function smallLinen() { // sur la corde du bassin : ce qui restait à étendre
  const y = 252; rope(G.west, 164, y, 86, 5);
  const piece = (x: number, w: number, h: number, shape: (i: number, j: number) => boolean, tone = 0) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { if (!shape(i, j)) continue; const f = Math.sin(i * .75 + j * .06 + x) + (noise(i * .3, j * .08, x) - .5), z = 81 - j; P.put(x + i, y - z, { ramp: M.lin.ramp, dither: .3 }, .64 + tone + f * .14 - (!shape(i, j + 1) ? .22 : 0) + (j === 0 ? .1 : 0), clamp(-Math.cos(i * .75 + x) * .6, -.8, .8), 0, z); } for (const q of [2, w - 3]) for (let k = -2; k < 3; k++) P.put(x + q, y - 81 + k, M.bois, .7 - k * .08, 0, .2, 81 - k); };
  piece(30, 6, 27, i => i > 0 && i < 5); piece(39, 5, 21, () => true, -.1);
  piece(102, 23, 22, (i, j) => { const m = Math.abs(i - 11), top = m > 5 ? (m - 5) * .7 : 0; return m < 3 ? j > 2 - m : m < 6 ? j < 21 : j >= top && j < 9 + (m - 5) * .5; }, .02); // chemise d'enfant
  piece(129, 5, 26, () => true, -.06); piece(137, 5, 19, () => true); piece(146, 13, 17, () => true, -.1);
}

function details() {
  const R = rng(909);
  // laisse de crue et moisissures sur le mur nord : au ras de l'eau et dans les angles, jamais sur le mur de la chaîne
  for (const [x, y, n, s] of [[20, 112, 26, 15], [174, 150, 16, 16], [330, 96, 18, 18], [482, 128, 34, 24], [570, 134, 30, 22], [470, 60, 14, 14], [580, 50, 16, 18], [728, 146, 12, 12], [1008, 128, 28, 20], [1000, 40, 14, 16]] as const) mold(x, y, n, s, R);
  for (let x = G.west; x < G.east; x++) { const h = 13 + Math.round(noise(x * .03, 1, 8) * 9 + noise(x * .3, 2, 8) * 3), near = smooth(1 - Math.min(Math.abs(x - G.canal.x0), Math.abs(x - G.canal.x1)) / 90); for (let z = 9; z < h + near * 16; z++) if (P.zAt(x, W - z) === z && tram(x, z, .75 - z / (h + near * 16) * .55)) P.tint(x, W - z, hex('1c3a48'), .34); }
  for (const [x, z, l] of [[498, 60, 44], [556, 66, 50], [344, 84, 40], [736, 88, 30], [586, 84, 36], [166, 82, 30], [1010, 84, 60]] as const) for (let k = 0; k < l; k++) for (let i = -2; i < 3; i++) if (tram(x + i, k, (1 - k / l) * (1 - Math.abs(i) / 3))) P.tint(x + i, W - z + k, hex('16283a'), .45); // coulures
  // moisissures et mousse au sol
  for (const [x, y, n, s] of [[486, 176, 26, 24], [566, 180, 24, 22], [36, 236, 20, 20], [1002, 356, 20, 18], [604, 342, 18, 20], [316, 296, 14, 14], [486, 418, 20, 22], [570, 420, 18, 18], [40, 328, 14, 16]] as const) mold(x, y, n, s, R);
  for (let k = 0; k < 46; k++) { const s = R.chance(.5), y = R.int(W + 8, 420); moss(s ? G.canal.x0 - 9 - R.int(0, 5) : G.canal.x1 + 9 + R.int(0, 5), y, R.int(2, 5)); }
  for (const [x, y] of [[30, 166], [100, 172], [170, 172], [340, 163], [470, 164], [580, 166], [720, 166], [1004, 166], [1010, 230], [30, 200], [142, 264], [214, 300], [292, 306], [618, 340], [708, 300]] as const) moss(x, y, R.int(3, 6));
}

// ───────────── COMPOSITION ─────────────
floor();
for (const [x, y, rx, ry, k] of [[250, 220, 60, 22, .3], [404, 270, 44, 16, .22], [800, 380, 60, 18, .26], [960, 280, 40, 26, .22], [90, 220, 50, 20, .2]] as const) P.stain(x, y, rx, ry, hex('1a2a3e'), k, x);
gutter(150, G.canal.x0 - 8, 342); gutterV(152, 300, 346); gutter(G.canal.x1 + 8, 969, 354); gutterV(966, 332, 358);
puddle(178, 300, 40, 15, 3); puddle(446, 392, 38, 17, 6); puddle(604, 378, 40, 14, 9); puddle(350, 222, 20, 9, 12); puddle(900, 300, 17, 8, 14); puddle(706, 200, 19, 8, 17);
wheelBase(); for (const b of Object.values(G.braziers)) hearth(b.x, b.y);
canal(); curb(); hopscotch();
northWall(); plaster(340, 466, 8, 128, 40, .5, .7); plaster(736, 902, 8, 146, 60, .62, .78); plaster(584, 606, 8, 100, 70, .44, .7);
vaultCut(); for (const x of G.pilasters) pilaster(x); corbel(910); plinth();
gallery(); alcove(); stairs(); grille(); chain(); candleWall(); altar(98, 34); kite(); hands();
snuffers(); details(); shelf(); drain(330, 398); drain(912, 398); drain(588, 206);
sideWalls();
// à partir d'ici : volumes, triés du fond vers la caméra
const vol: { y: number; paint: () => void }[] = [];
const add = (y: number, paint: () => void) => vol.push({ y, paint });
G.pillars.forEach((p, i) => add(p.y, () => pillar(p.x, p.y, 20 + i * 7, { soot: [0, 1, 0, -1, 1, 0, -1, 0][i], tally: i === 6, rope: [1, 2, 4, 5, 6, 7].includes(i) })));
const [bl, bm, bd] = G.basins as unknown as [B3, B3, B3], [d1, d2, d3, d4, d5] = G.slabs as unknown as B3[];
add(bl.y1, () => { basin(bl, 11, { scum: .8, linen: true, boards: [32, 70, 108] }); soap(58, bl.y1 - 2, bl.h, true); soap(76, bl.y1 - 3, bl.h); soap(94, bl.y0 + 5, bl.h, true); });
add(bm.y1, () => { basin(bm, 23, { scum: .3, linen: false }); candle(P, 223, bm.y0 + 5, bm.h, 4, 7); candle(P, 278, bm.y0 + 5, bm.h, 3, 9); pix(P, 262, bm.y1 - 2 - bm.h, ['.ccccc..', 'cbbbbbcd', 'dcccccd.', '.dcccd..'], { b: [M.nuit, .3], c: [M.boisGris, .62], d: [M.boisGris, .36] }, bm.y1); });
add(bd.y1, () => { basin(bd, 37, { linen: true, ribbons: true }); candle(P, 625, bd.y0 + 5, bd.h, 3, 3); candle(P, 697, bd.y0 + 5, bd.h, 5, 4); });
G.blocks.forEach((b, i) => add(b.y1, () => beatingStone(b, 41 + i * 6, [-99, 832][i]!)));
add(G.buckets.y1, () => { contact(88, 134, 323, 6, .5); bucket(97, 314, 0, true); bucket(97, 314, 8, true); bucket(97, 314, 16, true); bucket(112, 316, 0, true); bucket(112, 316, 8, true); bucket(125, 318, 0); });
add(d1!.y1, () => slab(d1!, 5, { form: allonge, rub: RUBANS[0]!, candle: true })); add(d2!.y1, () => slab(d2!, 8, { rub: RUBANS[2]!, candle: true }));
add(d3!.y1, () => slab(d3!, 13, { form: recroqueville, rub: RUBANS[1]!, candle: true })); add(d4!.y1, () => slab(d4!, 17, { form: enlaces, rub: RUBANS[3]!, candle: true }));
add(d5!.y1, () => slab(d5!, 29, { form: allonge, s: .62, rub: RUBANS[0]!, candle: true }));
const cl = Object.fromEntries(G.cloths.map(c => [c.id, c]));
add(200, () => { pole(194, 200); pole(312, 200); rope(196, 310, 200, 87, 2); drape(cl.drap_nord!, { pins: 7, seed: 3, patches: [[70, 34, 13, 11, 1], [22, 48, 9, 8, 0]], stains: [[34, 30, 13, 10, .8]], holes: [[88, 22, 3, 4]], tags: 1 }); });
add(231.5, () => { rope(342, 464, 231, 87, 2); drape(cl.drap_canal!, { pins: 7, seed: 12, patches: [], stains: [], tags: 1, crease: true, doigts: [[46, 36, -1, .9], [38, 25, -1, .5], [65, 38, 1, .9], [75, 28, 1, .45]] }); });
add(364.5, () => { rope(192, 314, 364, 87, 2); drape(cl.drap_sud!, { pins: 7, seed: 21, patches: [[12, 40, 10, 10, 0]], stains: [[86, 18, 13, 9, .7]], ghost: [55, 9], tags: 2 }); });
add(362.5, () => { rope(738, 860, 362, 87, 2); drape(cl.drap_est!, { pins: 7, seed: 34, patches: [], stains: [[80, 40, 14, 9, .5]], border: true, tags: 6, crease: true }); });
add(252, smallLinen);
const br = G.bridge; add(br.postN, () => { post(br.postX, br.postN, br.postH, 1); post(br.stubX, br.postN, 15, 5, true); }); add(br.postS, () => { post(br.postX, br.postS, br.postH, 2); post(br.stubX, br.postS, 12, 6, true); });
add(G.jarsW.y1, () => { jar(34, 408, 34, 11, M.terre, 3); jar(46, 420, 24, 9, M.dalleVerte, 5, { lid: true }); });
add(G.jarsE.y1, () => { jar(1004, 400, 40, 13, M.terre, 8, { lid: true }); jar(978, 408, 30, 11, M.dalleChaude, 4, { lid: true }); jar(998, 420, 20, 9, M.terre, 9, { broken: true }); });
add(G.clothes.y1, clothes);
// au bord de l'image, une veille entière de bougies coiffées
add(431, () => { const R = rng(33); for (const [x0, x1] of [[298, 362], [450, 486], [686, 756], [844, 956], [60, 208]] as const) for (let x = x0, k = 0; x < x1; x += R.int(8, 13), k++) if (!R.chance(.12)) candle(P, x, 430 + R.int(-1, 2), 0, R.int(2, 6), x, { bare: x > 60 && x < 80 && k === 1 }); });
add(170, () => { jar(G.jarN.x, G.jarN.y, 24, 7, M.terre, 12); });
// souliers rangés par taille devant la dalle des morts ; la dernière paire est minuscule
add(172, () => { [[586, 2, 0], [596, 2, 1], [605, 1, 2]].forEach(([x, s, c]) => shoes(x!, 170, s!, c!)); });
vol.sort((a, b) => a.y - b.y).forEach(v => v.paint());

saveSurface(P.s, join(OUT, 'lavoir'));

// ───────────── SOLEIL ─────────────
// une seule lame, tombée de l'escalier ; elle s'arrête au bord du plus petit linceul
{
  const s = { w: G.w, h: G.h, data: new Uint8ClampedArray(G.w * G.h * 4) };
  for (let y = 0; y < G.h; y++) for (let x = 0; x < G.w; x++) {
    const z = P.zAt(x, y), wy = y + z; let k = 0;
    if (wy >= W - 40 && wy < 329 && x > 890) { const c = 948 + (wy - W) * .136, hw = 8 + (wy - W) * .035, far = 1 - smooth((wy - 288) / 40); k = Math.abs(x - c) < hw && z < 26 ? far * smooth((hw - Math.abs(x - c)) / 3 + .2) : 0; if (wy < W && archD(G.stairs, x, W - y) >= -1) k = 0; }
    const i = (y * G.w + x) * 4, q = k > .85 ? 1 : tram(x, y, (k * 4) % 1) ? Math.ceil(k * 4) / 4 : Math.floor(k * 4) / 4; s.data[i] = s.data[i + 1] = s.data[i + 2] = q * 255; s.data[i + 3] = 255;
  }
  savePng(s, join(OUT, 'lavoir.sun.png'));
}

// ───────────── PIÈCES MOBILES ─────────────
{ // LE PONT NOYÉ : il dort au fond, à plat, entre quatre chaînes. La roue le remonte tout droit ; il crève le savon, l'eau s'en va, il s'arrête à fleur de rive. Rien ne barre jamais le passage au-dessus de l'eau.
  const S = LAVOIR_SPRITES.pont, C = LAVOIR_SPRITES.pont_chaines, p = new Painter(S.w * S.frames, S.h), c = new Painter(C.w * C.frames, C.h), br = G.bridge, L = G.canal.x1 - G.canal.x0 - 2, D = br.y1 - br.y0 - 4, FOND = S.frames - 1, EAU = -3, ALGUE = hex('3f6a4c'), VASE = hex('1c3a40');
  const chaine = (P: Painter, ox: number, oy: number, x: number, side: number, y: number, h: number, monte: number) => { // une potence de fer au bout du poteau ; la chaîne tombe droit dans l'eau, et ses maillons montent
    for (let q = 0; q < 6; q++) { P.put(ox + x + side * q, oy + y - h, M.fer, .74, 0, .7, h); P.put(ox + x + side * q, oy + y - h + 1, M.fer, .3, 0, -.4, h - 1); }
    for (let z = h - 1; z > EAU; z--) { const k = (((z - monte) % 5) + 5) % 5, X = ox + x, Y = oy + y - z; if (k < 3) { P.put(X - 1, Y, M.fer, .82, -.5, .2, Math.max(0, z)); P.put(X + 1, Y, M.fer, .36, .5, 0, Math.max(0, z)); if (k !== 1) P.put(X, Y, M.fer, .6, 0, 0, Math.max(0, z)); } else P.put(X, Y, M.fer, .7, 0, 0, Math.max(0, z)); if (hash(z - monte, x, 7) > .7) P.tint(X, Y, ROUILLE, .5); }
    for (const [i, t] of [[-3, .5], [-2, .7], [2, .74], [3, .5]] as const) P.put(ox + x + i, oy + y - EAU, M.savon, t, 0, .9, 0);
  };
  const gone = (s: number, v: number) => (s > 24 && s < 30 && v > 13 + noise(s, 1, 2) * 5) || (s > 43 && s < 49 && v < 9 + noise(s, 2, 2) * 4);
  for (let f = 0; f < S.frames; f++) {
    const monte = f, ox = f * S.w + S.ax, haut = (s: number) => { const u = f / FOND, penche = 3 * Math.sin(Math.PI * Math.min(1, u * 1.15)) * (u < .87 ? 1 : 0); return -FOND + f + penche * (s / L - .5); }, mouille = 1 - smooth((f / FOND - .55) / .45) * .55;
    for (let v = 0; v < D + 4; v++) for (let s = 0; s < L; s++) {
      const face = v >= D, z = Math.round(haut(s)) - (face ? v - D + 1 : 0), X = ox + 1 + s, Y = S.ay + Math.min(v, D - 1) - z, prof = EAU - z, k = Math.floor(s / 6.9), e = s - k * 6.9, beam = v < 3 || v >= D - 3; if (gone(s, v) && !beam) continue;
      const algue = fbm(s * .13, v * .3, 41, 3), bord = Math.min(v, D - 1 - v, 9) < 4 || s < 3 || s > L - 4;
      let t = face ? .34 - (v - D) * .07 + (noise(s * .2, v, 4) - .5) * .16 : (beam ? .4 : .54 + (hash(k, 3, 1) - .5) * .22) + (noise(v * .14, k * 3, 6) - .5) * .26 - (!beam && e < 1.2 ? .4 : 0) + (v === 0 ? .2 : 0) - .1 * mouille;
      if (prof > 0) { // sous l'eau : plus il est bas, moins on en voit
        // tout au fond, on ne devine que ses longerons et l'arête de quelques lames, brouillés par le courant ; il s'éclaire en remontant
        const vu = Math.pow(Math.max(0, 1 - prof / (FOND + 1)), 1.3), trouble = noise(s * .22 + f * .3, v * .5, 21); if (face || vu < .1 || trouble > .18 + vu * 1.1 || (vu < .35 && !beam && e > 2) || (vu < .8 && tram(X, Y, .5 - vu * .6))) continue;
        p.put(X, Y, { ramp: M.eau.ramp, dither: .3, wet: .7 }, .24 + vu * .16 + t * .5, 0, .95, 0); p.tint(X, Y, VASE, .3 - .2 * vu); continue;
      }
      p.put(X, Y, { ramp: face || beam ? M.bois.ramp : M.boisGris.ramp, dither: .3, wet: .25 + .6 * mouille }, t, 0, face ? 0 : .95, Math.max(0, z));
      if (algue > (bord ? .47 : .62)) p.tint(X, Y, ALGUE, face ? .55 : .42);
      // le savon reste sur les planches, puis glisse
      if (!face && fbm(s * .16, v * .22 - f * .1, 17, 3) > .44 + .3 * smooth((f / FOND - .72) / .28)) p.put(X, Y, { ...M.savon, dither: .4 }, .6 + (hash(s, v, f) - .5) * .4, 0, .95, Math.max(0, z));
    }
    // l'eau qu'il chasse : un ourlet d'écume là où il perce, puis des filets qui tombent du bois
    for (let s = -2; s < L + 2; s++) for (const v of [-1, D] as const) { const z = Math.round(haut(Math.max(0, Math.min(L - 1, s)))), prof = EAU - z; if (prof < 7 && prof > -3) { const n = noise(s * .3, f * .8, 5 + v); if (n > .3) for (let q = 0; q < 1 + n * 3; q++) p.put(ox + 1 + s, S.ay + v - EAU + (v < 0 ? -q : q + (prof < 0 ? 3 : 0)), M.savon, .62 + n * .4 - q * .1, 0, .9, 0); } }
    if (f < FOND) for (let s = 1; s < L; s++) { const z = Math.round(haut(s)); if (z > EAU && hash(s, 5, 9) > .72) for (let q = 0; q < 3 + 4 * hash(s, f, 3); q++) if ((q + f) % 4) p.put(ox + 1 + s, S.ay + D + 2 - z + q, M.savon, .7 - q * .05, 0, .4, 0); }
    const e = br.postX - 4 - 6 - G.canal.x0, o = br.stubX + 5 + 5 - G.canal.x0; chaine(p, ox, S.ay - S.at.y, e, 1, br.postN + 2, br.postH - 5, monte); chaine(p, ox, S.ay - S.at.y, o, -1, br.postN + 2, 10, monte);
    chaine(c, f * C.w + C.ax, C.ay - C.at.y, e, 1, br.postS + 2, br.postH - 5, monte); chaine(c, f * C.w + C.ax, C.ay - C.at.y, o, -1, br.postS + 2, 8, monte);
  }
  saveSurface(p.s, join(OUT, 'lavoir.pont')); saveSurface(c.s, join(OUT, 'lavoir.pont_chaines'));
}
{ // herse : montants de fer, pointes, rouille ; elle disparaît derrière l'arc en montant
  const S = LAVOIR_SPRITES.herse, p = new Painter(S.w * S.frames, S.h), a = G.stairs, c = (a.x0 + a.x1) / 2;
  for (let f = 0; f < S.frames; f++) {
    const up = Math.round(f / (S.frames - 1) * (a.h - 14)); const plot = (i: number, z: number, t: number, nx: number, nz: number, rust = 0) => { const zz = z + up; if (archD(a, c + i, zz) >= 0 || zz > a.h) return; const X = f * S.w + S.ax + i, Y = S.ay - zz; p.put(X, Y, M.fer, t, nx, nz, zz); if (rust) p.tint(X, Y, ROUILLE, rust); };
    for (let k = -3; k <= 3; k++) for (let z = 0; z < a.h; z++) { const i0 = k * 9 - 1, r = hash(k, z >> 1, 4) > .66 ? .5 : 0; if (z < 5) { plot(i0 + 1, z, .7, 0, .2); if (z > 1) plot(i0 + (z > 3 ? 0 : 1), z, .8, -.4, 0); if (z > 2) plot(i0 + 2, z, .3, .5, 0); continue; } plot(i0, z, .74, -.6, 0, r); plot(i0 + 1, z, .52, 0, 0, r); plot(i0 + 2, z, .2, .6, 0); }
    for (let z = 9; z < a.h; z += 14) for (let i = -34; i < 34; i++) { const bolt = (i + 36) % 9 === 0; plot(i, z + 2, bolt ? .95 : .7, 0, .6, hash(i >> 1, z, 6) > .7 ? .5 : 0); plot(i, z + 1, bolt ? .6 : .44, 0, 0); plot(i, z, .16, 0, -.5); }
  }
  saveSurface(p.s, join(OUT, 'lavoir.herse'));
}
{ // roue : le même objet, tourné et photographié comme le jeu le fait
  const S = LAVOIR_SPRITES.roue, p = new Painter(S.w * S.frames, S.h);
  for (let f = 0; f < S.frames; f++) {
    const v = voxelFrame(roue(f / S.frames * Math.PI * 2), 0, 0), { w, h } = v.surface.albedo;
    for (const part of ['albedo', 'geo', 'mat'] as const) for (let y = 0; y < h; y++) p.s[part].data.set(v.surface[part].data.subarray(y * w * 4, (y + 1) * w * 4), ((y + S.ay - v.ay) * p.s[part].w + f * S.w + S.ax - v.ax) * 4);
  }
  saveSurface(p.s, join(OUT, 'lavoir.roue'));
}
