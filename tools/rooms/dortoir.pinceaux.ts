/**
 * Pinceaux du dortoir, au-dessus de Deco (seuil.brushes.ts).
 * Ce lieu se voit deux fois : à la lumière, puis redessiné par ses seules arêtes, tirées du canal geo. D'où trois forces de relief, et rien entre les deux :
 *   - le grain d'une matière ne penche jamais de plus de 10° : il ne doit pas se dessiner ;
 *   - un joint penche d'environ 23° sur un seul pixel, une couture ou un pli de 40° : traits faibles, le sol s'efface devant ce qu'il porte ;
 *   - une arête d'objet change de face (90°) ou de profondeur : trait plein.
 */
import { ramp, type Mat, type Rng } from '../paint/kit';
import { Deco, clamp01, fbm, noise, rng, smooth } from './seuil.brushes';

export { clamp01, fbm, noise, rng, smooth };

/** Huit tons par matière : l'ombre glisse vers l'indigo, la lumière vers l'os. */
export const M = {
  dalle: { ramp: ramp('17182f 25294a 383f62 4e5877 68758a 86949c a9b2ac cdcebb'), dither: .35 },
  dalleB: { ramp: ramp('191730 2a2647 3f3b5e 575373 726f87 918e9b b3aeab d3ccbb'), dither: .35 },
  allee: { ramp: ramp('1a1c35 2b3052 414a6d 5a6783 768697 95a5a9 b7c0b6 dad9c4'), dither: .35 },
  mur: { ramp: ramp('121226 1f1f3a 30304d 454562 5d5d77 7a7a8d 9c9aa3 bdb8b4'), dither: .35, screen: 1 },
  taille: { ramp: ramp('17182f 272a48 3c4160 55607a 728092 93a0a6 b8bdb2 dcd8c4'), dither: .3 },
  enduit: { ramp: ramp('2a2742 423d58 5c566e 787186 958e9a b1aaaa ccc4b8 e4dbc8'), dither: .5, screen: 1 },
  nuit: { ramp: ramp('05041a 080720 0c0b26 11102e 181738') },
  suieHaute: { ramp: ramp('0a0920 11102a 1a1a38 272946 383c58 4e5670') , dither: .4 },
  bois: { ramp: ramp('140d1c 251728 3c2432 583543 754d50 966c60 b89176 d9b894'), dither: .3 },
  boisGris: { ramp: ramp('15131f 24202f 393342 524a55 6d6366 8a7f7a aa9e90 cbbfa8'), dither: .3 },
  laine: { ramp: ramp('17142a 262038 3a304a 52435a 6d5a69 8b7679 ab978d cbb9a4'), dither: .35 },
  raie: { ramp: ramp('302a44 4a4258 675c6c 857a80 a49a94 c2b8a8 dcd3bd f0e8d0'), dither: .3 },
  lin: { ramp: ramp('3e3c60 5c5a7c 7c7a96 9d9cac bcbabc d6d3c8 ebe6d4 fbf6e4'), dither: .35 },
  cuir: { ramp: ramp('190f1b 2e1a24 4a2a2e 6a4038 8b5a45 ab7b58 cba077 e8c89c'), dither: .3 },
  feutre: { ramp: ramp('100f1e 1c1a2e 2c2940 3f3a52 565065 70697a 8e8690 aca4a6'), dither: .25 },
  paille: { ramp: ramp('2c2032 4a3440 6e5048 947156 b99466 d9b97c efd89c fdf0c4'), dither: .3 },
  laineBleue: { ramp: ramp('10122c 1c2446 2c3a62 42557c 607696 829ab0 a8bcc4 d0dcd8'), dither: .3 },
  laineRouille: { ramp: ramp('1e1020 361a2a 562a30 7a4038 9c5c48 bb7f60 d6a682 eccaa8'), dither: .3 },
  bronze: { ramp: ramp('0e1420 1a2830 2a4044 3f5c56 5c7c66 87a070 bdc07c f4e4a4'), dither: .25, wet: .3 },
  patine: { ramp: ramp('0f1a26 1b3038 2c4a4c 41685f 5f8a74 88ac8a b6cda4 e2e8c4'), dither: .3, wet: .15 },
  bronzeNu: { ramp: ramp('1a1220 33222c 553a34 7e5a3c a88048 cca85c e8d084 fff2bc'), dither: .25, wet: .4 },
  fer: { ramp: ramp('0b0c1a 171a2c 262b3e 393f51 51586a 6f7680 92979a b8bab0'), dither: .2, wet: .2 },
  braise: { ramp: ramp('2a0a14 5a1418 962a18 d0501c f4882c ffc058 ffe89c fff8d8'), dither: .3 },
  cendre: { ramp: ramp('17151f 28242f 3d3742 565059 716a70 918a88 b3aca2 d2cabb'), dither: .4 },
  argile: { ramp: ramp('241824 3c2830 5a3e40 7a5850 9a7664 b9957c d4b596 ecd4b2'), dither: .4 },
} satisfies Record<string, Mat>;
export type Matiere = Mat;

/** Pinceau du lieu : volumes en champ de hauteur, joints fins. */
export class Pinceau extends Deco {
  /** Volume mou posé quelque part : `zf` donne la hauteur au-dessus du sol en (x, y), null = rien. Les faces abruptes se remplissent seules. */
  bosse(x0: number, x1: number, y0: number, y1: number, zf: (x: number, y: number) => number | null, m: Mat | ((x: number, y: number, z: number) => Mat), tf: (x: number, y: number, z: number, face: boolean) => number, o: { pied?: number; /** < 1 : volume plus mou que sa hauteur */ mou?: number } = {}) {
    const pied = o.pied ?? 0, mou = o.mou ?? 1, h = (x: number, y: number) => zf(x, y);
    for (let x = Math.floor(x0); x < x1; x++) for (let y = Math.floor(y0); y < y1; y++) {
      const z = h(x, y); if (z === null) continue; const mat = (k: number) => (typeof m === 'function' ? m(x, y, k) : m);
      const l = h(x - 1, y) ?? z - 3, r = h(x + 1, y) ?? z - 3, n = h(x, y - 1) ?? z - 3, s = h(x, y + 1) ?? pied, gx = (r - l) / 2 * mou, gy = (s - n) / 2 * mou, q = Math.hypot(gx, gy, 1), Z = Math.round(z);
      this.put(x, y - Z, mat(z), tf(x, y, z, false), -gx / q, 1 / q, Z);
const bas = Math.round(h(x, y + 1) ?? pied), abrupt = mou === 1 && Z - bas > 2; for (let k = Z - 1; k >= bas; k--) this.put(x, y - k, mat(k), tf(x, y, k, abrupt), abrupt ? clamp01(Math.abs(gx) / q) * -Math.sign(gx) * .7 : -gx / q, abrupt ? .1 : 1 / q, k);
    }
  }
  /** Une pierre taillée : joints d'un pixel, en haut et à gauche seulement, pour que deux voisines n'en fassent qu'un. */
  pierre(x0: number, y0: number, w: number, h: number, m: Mat, base: number, R: Rng, ok: (x: number, y: number) => boolean, use: (x: number, y: number) => number = () => 0) {
    const g = R.int(0, 9999), t0 = base + R.range(-.07, .07), fend = R.chance(.13) ? R.int(6, Math.max(7, w - 6)) : -1; let fx = x0 + fend;
    for (let j = 0; j < h; j++) {
      if (fend > 0 && noise(j * .7, g, 3) > .55) fx += noise(j, g, 4) > .5 ? 1 : -1;
      for (let i = 0; i < w; i++) {
        const X = x0 + i, Y = y0 + j; if (!ok(X, Y)) continue; const k = use(X, Y);
        let t = t0 + (fbm(X * .07, Y * .1, g, 3) - .5) * .26 * (1 - k * .5) + k * .1, nx = (noise(X * .16, Y * .2, g) - .5) * .05, nz = 1;
        const coin = (i <= 1 || i >= w - 2) && (j <= 1 || j >= h - 2) && noise(X * .9, Y * .9, 7) > .42;
        if (j === 0 || i === 0 || coin) { t = base - .34 + k * .06; nx = i === 0 && j ? -.38 : 0; nz = .92; } else if (j === 1) t += .13; else if (i === 1) t += .06; else if (j === h - 1) t -= .09; else if (i === w - 1) t -= .05;
        else if (X === fx && j < h * .8) t -= .2; else if (X === fx + 1 && j < h * .8) t += .08;
        this.put(X, Y, { ...m, wet: (m.wet ?? 0) + k * .34 }, t, nx, nz, 0);
      }
    }
  }
  /** Bloc de pierre : dessus en dalles, nez clair, contremarche sombre. */
  bloc(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: Mat, R: Rng, o: { t?: number; pas?: number; use?: (x: number, y: number) => number } = {}) {
    const t = o.t ?? .5, pas = o.pas ?? 34, cut = R.int(6, pas - 4), g = R.int(0, 999), use = o.use ?? (() => 0);
    this.flat(z1, x0, x1, y0, y1, m, (x, y) => { const j = (x - x0 + cut) % pas === 0, k = use(x, y); return { t: t + .1 + (fbm(x * .07, y * .12, g, 3) - .5) * .22 + k * .12 + (y >= y1 - 1 ? .2 : 0) - (j ? .3 : 0), nx: j ? -.6 : 0, nz: j ? .76 : 1 }; });
    this.face(y1, x0, x1, z0, z1, m, (x, z) => { const j = (x - x0 + cut) % pas === 0; return { t: t - .14 + (z === z1 ? .3 : 0) - (z === z0 + 1 ? .18 : 0) - (j ? .24 : 0) + (fbm(x * .1, z * .2, g + 3, 2) - .5) * .16, nx: j ? .6 : 0, nz: z === z1 ? .5 : 0 }; });
  }
  /** Mur plein sud, grands blocs calmes, joints d'un pixel. `noir` : hauteur où la pierre se perd dans la nuit de la voûte. */
  appareil(x0: number, x1: number, y: number, z0: number, z1: number, m: Mat, R: Rng, o: { bw?: number; bh?: number; base?: number; noir?: number; inside?: (x: number, z: number) => boolean } = {}) {
    const bw = o.bw ?? 44, bh = o.bh ?? 17, base = o.base ?? .42, noir = o.noir ?? 999, ok = o.inside ?? (() => true);
    for (let top = z1, row = 0; top > z0; row++) {
      const h = Math.min(top - z0, bh + R.int(-2, 2)); for (let x = x0 - R.int(0, bw); x < x1;) {
        const w = Math.round(bw * R.range(.7, 1.35)), t0 = base + R.range(-.06, .06), g = R.int(0, 9999);
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
          const X = x + i, Z = top - j; if (X < x0 || X >= x1 || !ok(X, Z)) continue; let t = t0 + (fbm(X * .08, Z * .11, g, 3) - .5) * .28, nx = 0, nz = (noise(X * .2, Z * .2, g) - .5) * .12;
          if (j === 0 || i === 0 || ((i <= 1 || i === w - 1) && (j <= 1 || j === h - 1) && noise(X, Z, 9) > .5)) { t = base - .28; nx = i === 0 && j ? -.4 : 0; nz = j === 0 ? -.4 : 0; } else if (j === 1) t += .12; else if (j === h - 1) t -= .1; else if (i === w - 1) t -= .05;
          this.put(X, y - Z, m, t - smooth(noir - 40, noir + 14, Z) * .5, nx, nz, Z);
        }
        x += w;
      }
      top -= h;
    }
  }
  /** Arc de pierre dans un plan est-ouest : épaisseur vue de face, dessous dans l'ombre. `d` : écart signé à l'intrados, négatif dans le vide. */
  bandeau(x0: number, x1: number, y: number, z0: number, z1: number, m: Mat, d: (x: number, z: number) => number, ep: number, ang: (x: number, z: number) => number, seed: number, base = .5) {
    for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) {
      const q = d(x, z); if (q < 0 || q >= ep) continue; const a = ang(x, z), k = Math.floor(a), f = a - k; let t = base + (noise(k * 3.7, 2, seed) - .5) * .2 + (fbm(x * .13, z * .13, seed + k, 2) - .5) * .2, nx = 0, nz = 0;
      if (q < 1.2) { t += .16; nz = -.4; } else if (q >= ep - 1.2) { t += .05; nz = .5; } if (f < .1) { t = base - .3; nx = .6; }
      this.put(x, y - z, m, t, nx, nz, z);
    }
  }
  /** Fil, corde, câble : trait continu de points 3D. */
  fil(pts: readonly (readonly [number, number, number])[], m: Mat, t: number, o: { ep?: number; nz?: number } = {}) {
    for (let q = 1; q < pts.length; q++) { const [ax, ay, az] = pts[q - 1]!, [bx, by, bz] = pts[q]!, n = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - bz - ay + az)))); for (let i = 0; i <= n; i++) { const k = i / n, x = Math.round(ax + (bx - ax) * k), y = ay + (by - ay) * k, z = Math.round(az + (bz - az) * k), Y = Math.round(y); for (let e = 0; e < (o.ep ?? 1); e++) this.put(x + e, Y - z, m, t - e * .2, e ? .6 : -.5, o.nz ?? .2, z); } }
  }
}
