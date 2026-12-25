/**
 * Matières et pinceaux de la fonderie.
 *
 * CE LIEU SE VOIT DEUX FOIS : à la lueur des braises, puis au bruit, par ses seules arêtes. Le canal geo est donc dessiné comme un trait :
 *  - une arête qui compte est une MARCHE nette entre deux normales (écart >= .9) ou entre deux profondeurs, large d'un pixel ;
 *  - un détail secondaire reste sous .6, le grain et les taches ne touchent jamais à la normale.
 * Ce qui porte une ombre de bruit (la grande porte, le bas-relief) a une maille serrée : un trou noir ne se lit que dans un dessin.
 */
import type { Col, Mat } from '../paint/kit';
import { hex, ramp } from '../paint/kit';
import { Deco, clamp01, fbm, noise, smooth } from './seuil.brushes';

export { clamp01, fbm, noise, smooth, hex, ramp };
export type { Col, Mat };

export const M = {
  dalle: { ramp: ramp('100e20 1e1c34 302e4c 474564 625f7c 827e94 a8a0a6 d0c4b6'), dither: .3 },
  dalleChaude: { ramp: ramp('120e1e 221c30 382e44 53465a 706172 90808a b2a29e d6c8b2'), dither: .3 },
  dalleClaire: { ramp: ramp('161a2e 2a3048 444c66 646e88 8892a6 aeb6c0 d2d6d6 f0f0ea'), dither: .5 },
  sable: { ramp: ramp('0e0b1a 191426 282034 3a2e42 50404e 6a5660 88727a a89490'), dither: .7 },
  pierre: { ramp: ramp('121024 211e38 353250 4e4a68 6c6780 8c869a b2a9ac d8ccba'), dither: .3 },
  mur: { ramp: ramp('100e20 1c1a32 2c2a46 403c5a 585472 74708a 9890a0 beb4b2'), dither: .3 },
  chaux: { ramp: ramp('231c30 3a3044 58495a 7a6870 9c8886 bca89c d8c6b0 f0e2c8'), dither: .7, screen: 1 },
  brique: { ramp: ramp('180c18 301824 4e2832 713c40 945450 b47464 d09a80 ecc4a0'), dither: .3 },
  bronze: { ramp: ramp('0e0a18 1e1624 36262e 58403a 80603e ac864c d8b868 fff0ae'), dither: .25 },
  vert: { ramp: ramp('0c1420 16282e 26423e 3c5e50 5a7c62 80987a acb898 d8dcb8'), dither: .3 },
  fer: { ramp: ramp('0a0a16 161624 262636 3a3a4a 545462 74727a 9e9894 d0c6b4'), dither: .2 },
  bois: { ramp: ramp('140c18 281824 422a30 624038 845a46 a87a58 caa072 ecca9a'), dither: .3 },
  argile: { ramp: ramp('1c1220 34222e 543a40 785854 9a786a bc9a84 d8bca0 f2dec2'), dither: .4 },
  cuir: { ramp: ramp('120a14 22121e 3a2028 583234 784840 98644e ba8664 dcb084'), dither: .3 },
  nuit: { ramp: ramp('04030e 080618 0e0b22 15102c 1d1738'), dither: .6 },
  braise: { ramp: ramp('1c0a14 45121a 8a221a cc4a1e f48a30 ffc454 fff0b0') },
} satisfies Record<string, Mat>;
export const SUIE = hex('0b0816'), VERDIGRIS = hex('4c8474'), CENDRE = hex('8a8088');

export const hash = (x: number, y: number, s: number) => { let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Tramage : vrai pour une part k des pixels, en motif régulier. */
export const tram = (x: number, y: number, k: number) => k > (B4[(y & 3) * 4 + (x & 3)]! + .5) / 16;
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
type P2 = readonly [number, number];
/** Distance à un segment. */
export const seg = (x: number, y: number, a: P2, b: P2) => { const ex = b[0] - a[0], ey = b[1] - a[1], t = clamp01(((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey || 1)); return Math.hypot(x - a[0] - ex * t, y - a[1] - ey * t); };
export const dansPoly = (x: number, y: number, p: readonly P2[]) => { let on = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i]!, b = p[j]!; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) on = !on; } return on; };

/** Bronze coulé, vu de côté : un reflet franc, un bord noir, une lueur de retour. nx = normale horizontale. */
export const metal = (nx: number) => .36 + .46 * Math.exp(-(((nx + .36) / .17) ** 2)) + .17 * Math.exp(-(((nx - .74) / .12) ** 2)) - .3 * nx * nx;

export interface Dalle { x: number; y: number; w: number; h: number }
/** Découpe en T successifs : aucun joint ne traverse la salle. */
export function couper(c: Dalle, R: { range(a: number, b: number): number }, mw: number, mh: number, out: Dalle[] = []): Dalle[] {
  const kw = c.w / mw, kh = c.h / mh; if (kw <= 1 && kh <= 1) { out.push(c); return out; }
  if (kw * R.range(.75, 1.3) > kh) { const k = Math.round(c.w * R.range(.36, .64)); couper({ ...c, w: k }, R, mw, mh, out); couper({ ...c, x: c.x + k, w: c.w - k }, R, mw, mh, out); }
  else { const k = Math.round(c.h * R.range(.38, .62)); couper({ ...c, h: k }, R, mw, mh, out); couper({ ...c, y: c.y + k, h: c.h - k }, R, mw, mh, out); }
  return out;
}

/** Dallage à l'antique : des rectangles de toutes tailles posés sur une trame, le premier trou d'abord. Aucun joint ne file, aucune assise ne se répète. */
export function dallage(c: Dalle, R: { int(a: number, b: number): number; chance(p: number): boolean }, u: number, v: number): Dalle[] {
  const W = Math.ceil(c.w / u), H = Math.ceil(c.h / v), pris = new Uint8Array(W * H), out: Dalle[] = [];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    if (pris[j * W + i]) continue; let w = R.chance(.2) ? R.int(6, 8) : R.int(3, 6), h = R.chance(.3) ? 3 : R.chance(.16) ? 4 : 2, n = 0;
    while (n < w && i + n < W && !pris[j * W + i + n]) n++; if (n - w < 0 || n < w + 2 && i + n < W && pris[j * W + i + n] && n <= 7) w = n; h = Math.min(h, H - j);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) pris[(j + y) * W + i + x] = 1;
    out.push({ x: c.x + i * u, y: c.y + j * v, w: w * u, h: h * v });
  }
  return out;
}

/** Appareil de briques ou de pierres sur une surface (u, v) quelconque : ton à ajouter et pli de la normale. Le joint est la dernière colonne et la ligne du bas. */
export function appareil(u: number, v: number, bw: number, bh: number, seed: number): { t: number; du: number; dv: number; joint: boolean } {
  const row = Math.floor(v / bh), j = v - row * bh, off = hash(row, 3, seed) * bw, col = Math.floor((u + off) / bw), i = u + off - col * bw, w = bw + 0;
  const t0 = (hash(col, row, seed + 1) - .5) * .2 + (fbm(u * .16, v * .16, seed) - .5) * .22;
  if (j < 1) return { t: -.3, du: 0, dv: -.62, joint: true }; if (i >= w - 1) return { t: -.26, du: .62, dv: 0, joint: true };
  return { t: t0 + (j >= bh - 1 ? .13 : 0) + (i < 1 ? .07 : 0), du: i < 1 ? -.55 : 0, dv: j >= bh - 1 ? .5 : 0, joint: false };
}

export class Atelier extends Deco {
  /** Point du volume : (x, y) au sol, z au-dessus. */
  pose(x: number, y: number, z: number, m: Mat, t: number, nx = 0, nz = 0) { this.put(Math.round(x), Math.round(y) - Math.round(z), m, t, nx, nz, Math.max(0, Math.round(z))); }

  /** Volume tourné vu de trois quarts. prof[z] = rayon ; f donne ton et pli de la normale pour (angle, z). `k` aplatit le cercle au sol. */
  tour(cx: number, cy: number, z0: number, prof: readonly number[], m: Mat, k: number, f: (nx: number, z: number, r: number) => { t: number; nz?: number; du?: number; m?: Mat; emit?: number } | null) {
    prof.forEach((r, n) => {
      const R = Math.round(r); for (let i = -R; i <= R; i++) {
        const nx = i / (R + .6), g = f(nx, n, r); if (!g) continue; const nz = g.nz ?? 0, q = Math.sqrt(1 - nz * nz);
        this.pose(cx + i, cy + Math.sqrt(1 - nx * nx) * r * k, z0 + n, g.m ?? m, g.t, Math.max(-.97, Math.min(.97, nx * .92 * q + (g.du ?? 0))), nz);
      }
    });
  }
  /** Disque horizontal (dessus d'un volume). */
  rond(cx: number, cy: number, z: number, r: number, k: number, f: (d: number, x: number, y: number) => { m: Mat; t: number; nx?: number; nz?: number } | null) {
    const ry = r * k; for (let j = -Math.ceil(ry); j <= ry; j++) for (let i = -Math.ceil(r); i <= r; i++) { const d = Math.hypot(i / (r + .3), j / (ry + .3)); if (d > 1) continue; const g = f(d, i, j); if (g) this.pose(cx + i, cy + j, z, g.m, g.t, g.nx ?? 0, g.nz ?? 1); }
  }
  /** Ombre douce au pied d'une chose, tramée ; seulement sur le sol. */
  pied(cx: number, cy: number, rx: number, ry: number, k = .5) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) { const d = Math.hypot((x - cx) / rx, (y - cy) / ry); if (d < 1 && this.zAt(x, y) < 2 && tram(x, y, (1 - d) * 2.4)) this.shade(x, y, k); }
  }
  /** Lit de braises : croûte noire, fentes ardentes. Chaud au centre. */
  lit(cx: number, cy: number, z: number, r: number, k: number, seed: number, feu = 1) {
    this.rond(cx, cy, z, r, k, (d, i, j) => {
      const c = noise(i * .42 + 40, j * .75 + 40, seed), q = 1 - Math.abs(noise(i * .3 + 9, j * .55 + 9, seed + 3) - .5) * 4, h = clamp01(q * .75 + c * .5 - d * .35) * feu;
      return { m: { ...M.braise, emit: h > .22 ? .35 + .65 * h : .08 }, t: h, nx: 0, nz: 1 };
    });
  }
  /** Chaîne pendue, vue de face : un maillon de face, un maillon de profil. */
  chaine(x: number, y: number, z0: number, z1: number, o: { t?: number; gros?: boolean } = {}) {
    const n = o.gros ? 12 : 9, face = o.gros ? ['.aab..', 'a...b.', 'a...b.', 'a...b.', 'a...b.', '.bbd..'] : ['.ab.', 'a..b', 'a..b', 'a..b', 'a..b', '.bd.'], side = o.gros ? '..cd..' : '.cd.';
    for (let z = z1; z > z0; z--) { const k = (z1 - z) % n, row = k < 6 ? face[k]! : side; for (let i = 0; i < row.length; i++) { const c = row[i]!; if (c === '.') continue; const t = ({ a: .82, b: .46, c: .7, d: .2 } as Record<string, number>)[c]! * (o.t ?? 1); this.pose(x - (row.length >> 1) + i, y, z, M.fer, t, i < row.length / 2 - .5 ? -.7 : .7, k === 0 ? .4 : 0); } }
  }
  /** Relief coulé : `d(x, z)` distance signée (< 0 dedans). Biseau d'un pixel et demi, puis un plat où `f` grave. */
  bosse(x0: number, x1: number, z0: number, z1: number, y: number, m: Mat, d: (x: number, z: number) => number, f: (x: number, z: number, e: number) => { t: number; nx?: number; nz?: number; m?: Mat }, o: { creux?: boolean } = {}) {
    const s = o.creux ? -1 : 1;
    for (let z = z0; z <= z1; z++) for (let x = x0; x < x1; x++) {
      const e = -d(x + .5, z - .5); if (e <= 0) continue; const g = f(x, z, e);
      if (e < 1.5) { const gx = d(x + 1.5, z - .5) - d(x - .5, z - .5), gz = d(x + .5, z + .5) - d(x + .5, z - 1.5), l = Math.hypot(gx, gz) || 1, nx = gx / l * s, nz = gz / l * s; this.pose(x, y, z, g.m ?? m, g.t + nz * .24 - nx * .2 + .04, nx * .85, nz * .85); }
      else this.pose(x, y, z, g.m ?? m, g.t, g.nx ?? 0, g.nz ?? 0);
    }
  }
}
