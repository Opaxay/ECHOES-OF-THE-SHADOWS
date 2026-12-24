/**
 * BOÎTE À PEINDRE des décors : écrit les 3 canaux (albedo / geo / mat) d'une Surface.
 * Voir src/core/types.ts pour le format, docs/ART.md pour le style.
 * L'albédo n'est PAS éclairé : la lumière et les ombres portées viennent du moteur.
 */
import { PNG, type PNGOptions } from 'pngjs';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Pixels, Surface } from '../../src/core/types';

export type Col = [number, number, number];
export const hex = (s: string): Col => [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
export const ramp = (s: string): Col[] => s.trim().split(/\s+/).map(hex);
export const RAMPS = {
  pierre: ramp('2a2740 4a4664 6f6882 978a98 c0b0a4 e6d6b8'),
  pierreFroide: ramp('1e2038 363c5c 566084 7c88a0 a8b0b4 d8d8c8'),
  brique: ramp('2a1c34 4c2c48 74425a 9c6068 c48c7c e8c0a0'),
  bois: ramp('1e1220 3a2030 60343a 8a5040 b87850 e0a870'),
  boisGris: ramp('201c2c 3a3444 5a5058 7c6e6c a09084 c8b8a0'),
  mousse: ramp('12283a 1c4448 2f6650 62904e a8b850 d8d880'),
  bronze: ramp('1c2030 38404c 5c6a68 8c9484 c8bc88 fff0b0'),
  drap: ramp('4a4466 746c88 a098a4 c8c0bc e8e0d0 fffaf0'),
  vase: ramp('141428 24283c 383c48 504e50 706858 968a6c'),
  eau: ramp('0a1020 122038 1c3850 2c5868 58888c a0c0b8'),
  terre: ramp('241828 40283a 604048 846058 a88468 d0b088'),
  or: ramp('4a2438 9a4a34 e08a3a ffd060 fff4b0'),
  cendre: ramp('1a1824 302c3a 4a4450 6a6268 908684 bcb0a4'),
} as const;

/** Générateur pseudo-aléatoire à graine : un décor se régénère à l'identique. */
export function rng(seed: number) {
  let a = seed >>> 0;
  const f = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return Object.assign(f, { range: (lo: number, hi: number) => lo + (hi - lo) * f(), int: (lo: number, hi: number) => Math.floor(lo + (hi - lo + 1) * f()), pick: <T>(l: readonly T[]) => l[Math.floor(f() * l.length)]!, chance: (p: number) => f() < p });
}
export type Rng = ReturnType<typeof rng>;

const hash = (x: number, y: number, s: number) => { let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** bruit de valeur lissé 0..1 */
export function noise(x: number, y: number, seed = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi, s = (t: number) => t * t * (3 - 2 * t);
  const a = hash(xi, yi, seed), b = hash(xi + 1, yi, seed), c = hash(xi, yi + 1, seed), d = hash(xi + 1, yi + 1, seed);
  return a + (b - a) * s(u) + (c - a) * s(v) + (a - b - c + d) * s(u) * s(v);
}
export const fbm = (x: number, y: number, seed = 0, oct = 4) => { let v = 0, a = .5, n = 0; for (let i = 0; i < oct; i++) { v += a * noise(x, y, seed + i * 17); n += a; x *= 2.03; y *= 2.03; a *= .5; } return v / n; };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16 - .5);

const px = (w: number, h: number): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) });
export const makeSurface = (w: number, h: number): Surface => ({ albedo: px(w, h), geo: px(w, h), mat: px(w, h) });

export interface Mat { ramp: readonly Col[]; /** 0..1 tramage entre deux tons */ dither?: number; wet?: number; emit?: number; screen?: number }

export class Painter {
  readonly s: Surface; readonly w: number; readonly h: number;
  constructor(w: number, h: number) { this.s = makeSurface(w, h); this.w = w; this.h = h; }

  /** Écrit un pixel : ton t 0..1 dans la rampe, normale (nx, nz) dans -1..1, hauteur z en px. */
  put(x: number, y: number, m: Mat, t: number, nx: number, nz: number, z: number) {
    x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4, k = m.ramp.length - 1;
    const q = Math.max(0, Math.min(k, Math.round(t * k + (m.dither ?? 0) * BAYER[(y & 3) * 4 + (x & 3)]!)));
    const c = m.ramp[q]!; const { albedo: a, geo: g, mat: mm } = this.s;
    a.data[i] = c[0]; a.data[i + 1] = c[1]; a.data[i + 2] = c[2]; a.data[i + 3] = 255;
    g.data[i] = 128 + nx * 127; g.data[i + 1] = 128 + nz * 127; g.data[i + 2] = Math.max(0, Math.min(255, z)); g.data[i + 3] = 255;
    mm.data[i] = (m.emit ?? 0) * 255; mm.data[i + 1] = (m.wet ?? 0) * 255; mm.data[i + 2] = (m.screen ?? 0) * 255; mm.data[i + 3] = 255;
  }
  /** Repeint la couleur sans toucher à la géométrie (taches, fissures, mousse rase). */
  tint(x: number, y: number, c: Col, k: number) {
    x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4, a = this.s.albedo.data; for (let j = 0; j < 3; j++) a[i + j] = a[i + j]! * (1 - k) + c[j]! * k;
  }
  /** Multiplie la luminosité de l'albédo (occlusion, arête). */
  shade(x: number, y: number, k: number) {
    x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4, a = this.s.albedo.data; for (let j = 0; j < 3; j++) a[i + j] = a[i + j]! * k;
  }
  setMat(x: number, y: number, o: { emit?: number; wet?: number; screen?: number }) {
    x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4, d = this.s.mat.data;
    if (o.emit !== undefined) d[i] = o.emit * 255; if (o.wet !== undefined) d[i + 1] = o.wet * 255; if (o.screen !== undefined) d[i + 2] = o.screen * 255;
  }
  /** Hauteur z déjà peinte à ce pixel. */
  zAt(x: number, y: number) { return this.s.geo.data[((y | 0) * this.w + (x | 0)) * 4 + 2]!; }

  /** Sol dallé en perspective 3/4 : grandes dalles irrégulières. inside() limite la zone. */
  slabs(r: { x: number; y: number; w: number; h: number }, m: Mat, R: Rng, o: { size?: number; base?: number; vary?: number; crack?: number; inside?: (x: number, y: number) => boolean } = {}) {
    const sz = o.size ?? 34, base = o.base ?? .5, vary = o.vary ?? .1; const ok = o.inside ?? (() => true);
    for (let y = r.y, row = 0; y < r.y + r.h; row++) {
      const h = Math.round(sz * .62 * R.range(.85, 1.2));
      for (let x = r.x - R.int(0, sz); x < r.x + r.w;) {
        const w = Math.round(sz * R.range(.75, 1.5)), t0 = base + R.range(-vary, vary), seed = R.int(0, 9999);
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
          const X = x + i, Y = y + j; if (X < r.x || X >= r.x + r.w || Y >= r.y + r.h || !ok(X, Y)) continue;
          const chip = noise(X * .35, Y * .35, seed) > .74 ? 1 : 0; const e = Math.min(i, w - 1 - i, j, h - 1 - j);
          let t = t0 + (fbm(X * .11, Y * .16, seed) - .5) * .34 + (hash(X, Y, seed) > .94 ? -.12 : 0), nx = 0, nz = 1;
          if (e === 0 || (e === 1 && chip)) { t = base - .42; } else if (j === 1) { t += .16; nz = .9; } else if (i === 1) { t += .08; nx = -.35; nz = .93; } else if (j === h - 2) { t -= .12; } else if (i === w - 2) { t -= .08; nx = .35; nz = .93; }
          this.put(X, Y, m, t, nx, nz, 0);
        }
        if (R.chance(o.crack ?? .22)) { let cx = x + R.int(3, w - 3), cy = y + 1; const n = R.int(5, h); for (let k = 0; k < n; k++) { if (cx >= r.x && cx < r.x + r.w && cy < r.y + r.h && ok(cx, cy)) { this.shade(cx, cy, .5); this.shade(cx + 1, cy, 1.18); } cy++; cx += R.int(-1, 1); if (R.chance(.2)) cx += R.pick([-1, 1]); } }
        x += w;
      }
      y += h;
    }
  }
  /** Mur de pierre plein sud. wallY = y du pied du mur, height en px. */
  masonry(x0: number, x1: number, wallY: number, height: number, m: Mat, R: Rng, o: { brickW?: number; brickH?: number; base?: number; vary?: number; screen?: number; inside?: (x: number, z: number) => boolean } = {}) {
    const bw = o.brickW ?? 24, bh = o.brickH ?? 11, base = o.base ?? .46, vary = o.vary ?? .08, mm = { ...m, screen: o.screen ?? 1 }; const ok = o.inside ?? (() => true);
    for (let z1 = height, row = 0; z1 > 0; row++) {
      const h = Math.min(z1, bh + R.int(-1, 1));
      for (let x = x0 - R.int(0, bw); x < x1;) {
        const w = Math.round(bw * R.range(.7, 1.4)), t0 = base + R.range(-vary, vary), seed = R.int(0, 9999), bulge = R.range(-.15, .15);
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
          const X = x + i, Z = z1 - j; if (X < x0 || X >= x1 || !ok(X, Z)) continue;
          let t = t0 + (fbm(X * .15, Z * .15, seed) - .5) * .3 + (hash(X, Z, seed) > .95 ? -.12 : 0), nx = bulge * (i / w - .5) * 2, nz = bulge * .4;
          const e = Math.min(i, w - 1 - i, j, h - 1 - j), corner = (i <= 1 || i >= w - 2) && (j === 0 || j === h - 1);
          if (e === 0 || (corner && hash(x, row, 5) > .4)) t = base - .34; else if (j === 1) { t += .15; nz = .45; } else if (j === h - 2) { t -= .1; nz = -.35; } else if (i === 1) nx = -.45; else if (i === w - 2) nx = .45;
          this.put(X, wallY - Z, mm, t, nx, nz, Z);
        }
        x += w;
      }
      z1 -= h;
    }
  }
  /** Bandeau horizontal en relief sur un mur (plinthe, corniche). */
  ledge(x0: number, x1: number, wallY: number, z0: number, z1: number, m: Mat, base = .55) {
    for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) { const top = z >= z1 - 2; this.put(x, wallY - z - 1, m, base + (top ? .22 : 0) - (z === z0 ? .3 : 0) + (noise(x * .2, z, 3) - .5) * .15, 0, top ? .8 : 0, z); }
  }
  /** Colonne cylindrique posée au sol, base au point (cx, y). */
  column(cx: number, y: number, r: number, height: number, m: Mat, seed = 1, o: { broken?: boolean; flutes?: boolean } = {}) {
    for (let i = -r; i <= r; i++) {
      const nx = i / (r + .5), dy = Math.round(Math.sqrt(1 - nx * nx) * r * .45), top = height - (o.broken ? Math.floor(noise(i * .4, 0, seed) * 14) : 0);
      for (let z = 0; z < top; z++) { const joint = z % 17 === 16; const fl = o.flutes === false ? 0 : Math.cos(i * 1.9) * .07; this.put(cx + i, y + dy - z, m, .55 + fl + (fbm(i * .2, z * .1, seed) - .5) * .25 - (joint ? .22 : 0), nx * .95, 0, z); }
    }
    const cap = (z0: number, z1: number, rr: number) => { for (let i = -rr; i <= rr; i++) { const nx = i / (rr + .5), dy = Math.round(Math.sqrt(1 - nx * nx) * rr * .45); for (let z = z0; z < z1; z++) this.put(cx + i, y + dy - z, m, .6 + (z >= z1 - 2 ? .2 : 0) - (z === z0 ? .25 : 0), nx * .9, z >= z1 - 2 ? .6 : 0, z); } };
    cap(0, 6, r + 3); if (!o.broken) cap(height - 5, height, r + 3);
  }
  /** Touffe de mousse ou d'herbe ; suit la surface existante. */
  tuft(x: number, y: number, R: Rng, n = 5, tall = 5, m: Mat = { ramp: RAMPS.mousse }) {
    for (let b = 0; b < n; b++) { const bx = x + R.int(-n, n), H = R.int(2, tall), by = y + R.int(-1, 1); for (let k = 0; k < H; k++) this.put(bx + (k > H * .6 ? R.pick([0, 1]) : 0), by - k, m, .3 + .5 * (k / H), R.range(-.4, .4), .4, k); }
  }
  /** Lierre qui pend d'un mur. */
  vine(x: number, wallY: number, zTop: number, len: number, R: Rng, m: Mat = { ramp: RAMPS.mousse }) {
    let q = x; for (let k = 0; k < len; k++) { if (R.chance(.3)) q += R.pick([-1, 1]); const Z = zTop - k; if (Z < 0) break; this.put(q, wallY - Z, m, .4 + R.range(-.1, .15), 0, .1, Z); if (k % 3 === 0) { this.put(q + 1, wallY - Z, m, .62, .5, .3, Z); this.put(q - 1, wallY - Z + 1, m, .35, -.5, 0, Z); } }
  }
  /** Tache organique qui salit, assombrit ou humidifie. k = force. */
  stain(cx: number, cy: number, rx: number, ry: number, c: Col, k: number, seed: number, wet?: number) {
    for (let y = Math.floor(cy - ry * 1.4); y <= cy + ry * 1.4; y++) for (let x = Math.floor(cx - rx * 1.4); x <= cx + rx * 1.4; x++) { const d = Math.hypot((x - cx) / rx, (y - cy) / ry) + (fbm(x * .09, y * .09, seed) - .5) * .9; if (d < 1) { this.tint(x, y, c, k * Math.min(1, (1 - d) * 2.2)); if (wet !== undefined) this.setMat(x, y, { wet: wet * Math.min(1, (1 - d) * 3) }); } }
  }
  /** Occlusion douce au pied d'un mur ou autour d'un meuble. */
  contact(x0: number, x1: number, y: number, depth: number, k = .55) { for (let d = 0; d < depth; d++) for (let x = x0; x < x1; x++) if ((BAYER[((y + d) & 3) * 4 + (x & 3)]! + .5) > d / depth) this.shade(x, y + d, k + (1 - k) * (d / depth)); }
  /** Copie une autre surface (meuble peint à part) ; respecte l'alpha. */
  stamp(src: Surface, x: number, y: number) {
    for (let j = 0; j < src.albedo.h; j++) for (let i = 0; i < src.albedo.w; i++) { const k = (j * src.albedo.w + i) * 4; if (!src.albedo.data[k + 3]) continue; const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= this.w || Y >= this.h) continue; const q = (Y * this.w + X) * 4; for (const c of ['albedo', 'geo', 'mat'] as const) for (let b = 0; b < 4; b++) this.s[c].data[q + b] = src[c].data[k + b]!; }
  }
}

export function savePng(p: Pixels, file: string, scale = 1, pack: PNGOptions = {}) {
  mkdirSync(dirname(file), { recursive: true }); const png = new PNG({ width: p.w * scale, height: p.h * scale });
  for (let y = 0; y < png.height; y++) for (let x = 0; x < png.width; x++) { const s = (((y / scale) | 0) * p.w + ((x / scale) | 0)) * 4, d = (y * png.width + x) * 4; for (let b = 0; b < 4; b++) png.data[d + b] = p.data[s + b]!; }
  writeFileSync(file, PNG.sync.write(png, pack));
}
export const loadPng = (file: string): Pixels => { const p = PNG.sync.read(readFileSync(file)); return { w: p.width, h: p.height, data: new Uint8ClampedArray(p.data) }; };
/** Écrit <base>.albedo.png, .geo.png, .mat.png */
export function saveSurface(s: Surface, base: string) { savePng(s.albedo, `${base}.albedo.png`); savePng(s.geo, `${base}.geo.png`); savePng(s.mat, `${base}.mat.png`); }

/** APERÇU ÉCLAIRÉ rapide (CPU, sans ombres portées) pour juger un décor sans lancer le jeu. */
export function preview(s: Surface, lights: { x: number; y: number; z: number; r: number; c: Col; k?: number }[], o: { ambient?: Col; crop?: { x: number; y: number; w: number; h: number } } = {}): Pixels {
  const c = o.crop ?? { x: 0, y: 0, w: s.albedo.w, h: s.albedo.h }, out = px(c.w, c.h), amb = o.ambient ?? [62, 52, 104];
  for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
    const X = x + c.x, Y = y + c.y, i = (Y * s.albedo.w + X) * 4, d = (y * c.w + x) * 4; if (X >= s.albedo.w || Y >= s.albedo.h || !s.albedo.data[i + 3]) { out.data[d + 3] = 255; continue; }
    const nx = (s.geo.data[i]! - 128) / 127, nz = (s.geo.data[i + 1]! - 128) / 127, ny = Math.sqrt(Math.max(0, 1 - nx * nx - nz * nz)), Z = s.geo.data[i + 2]!, wy = Y + Z, em = s.mat.data[i]! / 255;
    const L = [amb[0] / 255, amb[1] / 255, amb[2] / 255];
    for (const l of lights) { const dx = l.x - X, dy = l.y - wy, dz = l.z - Z, D = Math.hypot(dx, dy, dz) + 1e-3, a = Math.max(0, 1 - D / l.r), ndl = Math.max(0, (dx * nx + dy * ny + dz * nz) / D) * .75 + .25; let v = a * a * 1.9 * ndl * (l.k ?? 1); v = Math.floor(v * 10 + BAYER[(Y & 3) * 4 + (X & 3)]! + .5) / 10; for (let b = 0; b < 3; b++) L[b]! += v * l.c[b]! / 255; }
    for (let b = 0; b < 3; b++) out.data[d + b] = s.albedo.data[i + b]! * (L[b]! * (1 - em) + em * 1.6); out.data[d + 3] = 255;
  }
  return out;
}
