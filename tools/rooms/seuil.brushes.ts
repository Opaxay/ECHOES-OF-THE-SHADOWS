/**
 * Pinceaux de la maison et de la terrasse, au-dessus de tools/paint/kit.ts.
 * Convention de projection (la même que le moteur) : ligne d'écran = y - z.
 * `put` teste la profondeur (y monde = ligne + z) : on peut peindre les meubles dans n'importe quel ordre.
 */
import { Painter, RAMPS, fbm, noise, ramp, rng } from '../paint/kit';
import type { Col, Mat, Rng } from '../paint/kit';

export const R2 = {
  platre: ramp('3e2f48 6b4c5e 96706e bd9382 dbbb9c f2dfc0'),
  plancher: ramp('170f1e 2c1c2a 4a2e38 6b4543 8f6352 b98c6c'),
  chene: ramp('1a0f1c 36202c 5e3636 885042 b67a50 e6b478'),
  poutre: ramp('140d1a 2a1a28 452c34 654240 8a6050 b48a68'),
  cuivre: ramp('2a1424 5a2a30 94482f c87a42 f0b070 fff0c0'),
  fer: ramp('12101e 262536 40414f 62646c 8d8c88 c4bcaa'),
  suie: ramp('08070f 120f1a 1e1924 30272f 4a3a3c 6a5450'),
  grenat: ramp('1e0c20 44142c 74233a a43c42 d0684e f0a870'),
  indigo: ramp('10122c 1e2850 34467c 5470a4 8ca4c4 d0d8dc'),
  lin: ramp('4c4258 7c6c74 a8968c ccbca4 e8dcc0 fff6e0'),
  paille: ramp('3a2438 6e4a44 a0784e c8a45e e4cc80 fbf0b8'),
  papier: ramp('5c4a58 94786e c8aa84 e8d2a0 f8ecc4 fffbe4'),
  ciel: ramp('2a1838 8a3040 e0602c ff9a3c ffd070 fff6d0'),
} as const;

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export const smooth = (a: number, b: number, v: number) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Une tache organique : vrai à l'intérieur. Sert aux trous de plâtre, brûlures, flaques. */
export const blob = (cx: number, cy: number, rx: number, ry: number, seed: number, rough = 1.1) =>
  (x: number, y: number) => Math.hypot((x - cx) / rx, (y - cy) / ry) + (fbm(x * .11, y * .11, seed) - .5) * rough < 1;

/** Veines du bois le long de l'axe u : rend un écart de ton. */
export function grain(u: number, v: number, seed: number) {
  const wave = noise(u * .035, v * .12, seed + 9) * 3;
  const a = fbm(u * .045, v * .55 + wave, seed, 3) - .5, vein = noise(u * .03, v * .9 + wave * 1.6, seed + 4);
  return a * .42 + (vein > .72 ? -.13 : 0);
}

export interface Tone { t: number; nx?: number; nz?: number; m?: Mat }
type Fn = (x: number, q: number) => Tone | number | null;

export class Deco extends Painter {
  private readonly depth: Float32Array;
  constructor(w: number, h: number) { super(w, h); this.depth = new Float32Array(w * h).fill(-1e9); }

  override put(x: number, y: number, m: Mat, t: number, nx: number, nz: number, z: number) {
    x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = y * this.w + x, wy = y + z; if (wy < this.depth[i]! - .01) return;
    this.depth[i] = wy; super.put(x, y, m, t, nx, nz, z);
  }
  /** Oublie la profondeur d'une zone (écran) pour y creuser un renfoncement. */
  carve(x0: number, y0: number, x1: number, y1: number, ok: (x: number, y: number) => boolean = () => true) {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (x >= 0 && y >= 0 && x < this.w && y < this.h && ok(x, y)) this.depth[y * this.w + x] = -1e9;
  }
  wyAt(x: number, y: number) { return this.depth[(y | 0) * this.w + (x | 0)]!; }

  private lay(x: number, y: number, z: number, m: Mat, r: Tone | number | null, nz0: number) {
    if (r === null) return;
    if (typeof r === 'number') this.put(x, y, m, r, 0, nz0, z); else this.put(x, y, r.m ?? m, r.t, r.nx ?? 0, r.nz ?? nz0, z);
  }
  /** Plan vertical face au sud, au pied y. fn(x, z). */
  face(y: number, x0: number, x1: number, z0: number, z1: number, m: Mat, fn: Fn) {
    for (let z = Math.ceil(z0) + 1; z <= z1; z++) for (let x = Math.round(x0); x < Math.round(x1); x++) this.lay(x, y - z, z, m, fn(x, z), 0);
  }
  /** Plan horizontal à la hauteur z. fn(x, y monde). */
  flat(z: number, x0: number, x1: number, y0: number, y1: number, m: Mat, fn: Fn) {
    for (let y = Math.round(y0); y < Math.round(y1); y++) for (let x = Math.round(x0); x < Math.round(x1); x++) this.lay(x, y - z, z, m, fn(x, y), 1);
  }
  /** Bloc de bois : dessus veiné, chant éclairé, face avant avec arêtes. */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: Mat, o: { t?: number; seed?: number; vert?: boolean; topT?: number; edge?: number } = {}) {
    const t = o.t ?? .5, s = o.seed ?? (x0 * 7 + y1 * 3), e = o.edge ?? .16, v = o.vert ?? (z1 - z0 > (x1 - x0) * 1.3), vt = (y1 - y0) > (x1 - x0) * 1.4;
    this.flat(z1, x0, x1, y0, y1, m, (x, y) => {
      const k = (o.topT ?? t + .16) + (vt ? grain(y, x, s) : grain(x, y, s)) * .8 + (y === y1 - 1 ? e * .7 : 0) - (y === y0 ? e * .5 : 0) - (x === x0 || x === x1 - 1 ? e * .5 : 0);
      return { t: k, nx: x === x0 ? -.4 : x === x1 - 1 ? .4 : 0, nz: .9 };
    });
    this.face(y1, x0, x1, z0, z1, m, (x, z) => {
      const k = t + (v ? grain(z, x, s + 1) : grain(x, z, s + 1)) + (z === z1 ? e : 0) - (z === z0 + 1 ? e * 1.4 : 0) - (x === x0 || x === x1 - 1 ? e : 0);
      return { t: k, nx: x === x0 ? -.6 : x === x1 - 1 ? .6 : 0, nz: z === z1 ? .5 : 0 };
    });
  }
  /** Volume tourné : rayon par étage, du bas vers le haut. k aplatit le cercle au sol. */
  lathe(cx: number, cy: number, z0: number, prof: readonly number[], m: Mat, o: { t?: number; k?: number; open?: Mat | false; seed?: number; bands?: readonly number[]; stave?: number } = {}) {
    const k = o.k ?? .5, t = o.t ?? .5, sd = o.seed ?? 1;
    prof.forEach((r, n) => {
      const up = (prof[n + 1] ?? r) - (prof[n - 1] ?? r), z = z0 + n + 1;
      for (let i = -Math.floor(r); i <= Math.floor(r); i++) {
        const nx = i / (r + .6), dy = Math.round(Math.sqrt(1 - nx * nx) * r * k), band = o.bands?.includes(n) ? -.2 : 0;
        const st = o.stave && Math.abs(Math.round(Math.asin(nx) * o.stave) - Math.asin(nx) * o.stave) > .42 ? -.14 : 0;
        this.put(cx + i, cy + dy - z, m, t - nx * nx * .3 - nx * .08 + band + st + (fbm(i * .3, z * .25, sd) - .5) * .22 - (n === 0 ? .2 : 0), nx * .95, Math.max(-.6, Math.min(.6, -up * .3)), z);
      }
    });
    // les épaulements : l'étage du dessous dépasse, on voit son dessus
    prof.forEach((r, n) => { const nxt = prof[n + 1]; if (nxt === undefined || nxt >= r) return; const z = z0 + n + 1, ry = r * k; for (let j = -Math.ceil(ry); j <= ry; j++) for (let i = -Math.floor(r); i <= Math.floor(r); i++) { const d = Math.hypot(i / (r + .4), j / (ry + .4)); if (d <= 1 && d > nxt / (r + 1) - .15) this.put(cx + i, cy + j - z, m, t + .1 - (i / r) ** 2 * .3 + (fbm(i * .3, z * .25, sd) - .5) * .2, i / r * .7, .6, z); } });
    const r = prof[prof.length - 1]!, z = z0 + prof.length, ry = Math.max(1, Math.round(r * k));
    for (let j = -ry; j <= ry; j++) for (let i = -Math.floor(r); i <= Math.floor(r); i++) {
      const d = Math.hypot(i / (r + .4), j / (ry + .4)); if (d > 1) continue;
      if (o.open && d < .78 - (r < 6 ? .08 : 0)) this.put(cx + i, cy + j - z, o.open, .32 + j / ry * .22, -i / r * .5, .4, z - 1);
      else this.put(cx + i, cy + j - z, m, t + .2 - (j < 0 ? .08 : 0), i / r * .4, .85, z);
    }
  }
  /** Petit dessin au pixel sur un plan vertical ; la dernière ligne touche z0. Légende : caractère -> [matière, ton]. */
  sprite(x: number, y: number, z0: number, rows: readonly string[], leg: Record<string, readonly [Mat, number, number?, number?]>, flip = false) {
    rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const c = leg[row[flip ? row.length - 1 - i : i]!]; if (c) { const z = z0 + rows.length - j; this.put(x + i, y - z, c[0], c[1], (flip ? -1 : 1) * (c[2] ?? 0), c[3] ?? 0, z); } } });
  }
  /** Même chose à plat (sol, dessus de table). */
  decal(x: number, y: number, z: number, rows: readonly string[], leg: Record<string, readonly [Mat, number]>) {
    rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const c = leg[row[i]!]; if (c) this.put(x + i, y + j - z, c[0], c[1], 0, .95, z); } });
  }
  /** Trait au pixel (charbon, fissure, fil) : on ne change que la couleur. */
  stroke(pts: readonly (readonly [number, number])[], c: Col, k: number, o: { gap?: number; seed?: number; wide?: boolean } = {}) {
    for (let q = 1; q < pts.length; q++) {
      const [ax, ay] = pts[q - 1]!, [bx, by] = pts[q]!, n = Math.max(1, Math.round(Math.max(Math.abs(bx - ax), Math.abs(by - ay))));
      for (let i = q === 1 ? 0 : 1; i <= n; i++) {
        const x = Math.round(ax + (bx - ax) * i / n), y = Math.round(ay + (by - ay) * i / n);
        if (o.gap && noise(x * .9, y * .9, o.seed ?? 3) < o.gap) continue;
        this.tint(x, y, c, k); if (o.wide && noise(x * .7, y * .7, 8) > .45) this.tint(x + 1, y, c, k * .7);
      }
    }
  }
  /** Fissure ramifiée sur un mur ; suit la matière, creuse la normale. */
  crack(x: number, y: number, len: number, dir: number, R: Rng, fork = .035) {
    let cx = x, cy = y, drift = dir;
    for (let i = 0; i < len; i++) {
      if (R.chance(.12)) drift = dir * R.range(-1, 2.2);
      this.shade(cx, cy, .52); this.shade(cx + 1, cy, 1.14); if (R.chance(.25)) this.shade(cx, cy + 1, .7);
      if (R.chance(Math.abs(drift))) cx += Math.sign(drift); if (R.chance(.18)) cx += R.pick([-1, 1]); if (R.chance(.82)) cy++;
      if (len > 14 && R.chance(fork)) this.crack(cx, cy, Math.floor(len * .4), -drift + R.range(-.4, .4), R, 0);
    }
  }
  /** Plancher : lames est-ouest, longueurs inégales, clous, noeuds, usure. */
  planks(x0: number, x1: number, y0: number, y1: number, m: Mat, R: Rng, wear: (x: number, y: number) => number) {
    for (let y = y0; y < y1;) {
      const h = R.int(8, 12);
      for (let x = x0 - R.int(0, 140); x < x1;) {
        const w = R.int(70, 190), t0 = .5 + R.range(-.09, .09), s = R.int(0, 9999), cup = R.range(-.12, .12);
        const knots = Array.from({ length: R.chance(.4) ? 1 : 0 }, () => [x + R.int(8, w - 8), y + R.range(3, h - 3), R.range(1, 1.8)] as const);
        for (let j = 0; j < h && y + j < y1; j++) for (let i = 0; i < w; i++) {
          const X = x + i, Y = y + j; if (X < x0 || X >= x1) continue;
          let t = t0 + grain(X, Y - y, s) * .72 + wear(X, Y), nz = .97, nx = 0;
          for (const [kx, ky, kr] of knots) { const d = Math.hypot((X - kx) / 1.9, Y - ky) / kr; if (d < 1) t -= .22; else if (d < 1.7) t += .06; }
          if (j === 0) { t = .06 + noise(X * .2, y, 2) * .12; nz = .8; } else if (j === 1) { t += .12; nz = .92; } else if (j === h - 1) { t -= .1; }
          if (i === 0) t = .1; else if (i === 1) { t += .07; nx = -.3; } else if (i === w - 1) t -= .08;
          if ((i === 4 || i === w - 5) && (j === 3 || j === h - 3)) t = .08; if ((i === 5 || i === w - 4) && (j === 3 || j === h - 3)) t += .1;
          this.put(X, Y, m, t, nx, nz + cup * (j / h - .5), 0);
        }
        x += w;
      }
      y += h;
    }
  }
  /** Assombrit le sol sous un meuble : occlusion tramée, forte au contact. */
  under(x0: number, x1: number, y0: number, y1: number, k = .5, soft = 5) {
    for (let y = y0 - soft; y < y1 + soft; y++) for (let x = x0 - soft; x < x1 + soft; x++) {
      if (x < 0 || y < 0 || x >= this.w || y >= this.h || this.zAt(x, y) > 1) continue;
      const d = Math.max(x0 - x, x - x1 + 1, y0 - y, y - y1 + 1, 0) / soft; if (d >= 1) continue;
      if (((x + y) & 1) && d > .6) continue; this.shade(x, y, k + (1 - k) * d);
    }
  }
}
export { RAMPS, rng, fbm, noise };
