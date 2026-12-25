/**
 * TOILE : un tampon de pixels 32 bits, sans anticrénelage. Toute l'interface se dessine ici puis part d'un bloc
 * vers le canvas. Aucun appel au navigateur : les mêmes dessins se vérifient en PNG depuis Node.
 */
import { VIEW_H, VIEW_W } from '../core/types';

/** Couleur empaquetée 0xAABBGGRR (ordre mémoire RGBA). */
export type Color = number;
export const rgba = (r: number, g: number, b: number, a = 255): Color => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
export const hex = (s: string, a = 255): Color => rgba(parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16), a);
export const ramp = (s: string): Uint32Array => Uint32Array.from(s.trim().split(/\s+/).map(c => hex(c)));

/** Rampes de docs/ART.md, plus celles du papier et de l'encre, propres au carnet. */
export const RAMP = {
  pierre: ramp('0d0b1e 1c1636 35244f 5a3560 8f4a5c c9704f f0a659 ffe0a0'),
  robe: ramp('101430 1e2a5c 33479a 5f7cc8 a8b8e0 f0f0ff'),
  echarpe: ramp('5c1430 a02438 e04440 ff8a58'),
  bronze: ramp('1c2030 38404c 5c6a68 8c9484 c8bc88 fff0b0'),
  papier: ramp('6a4a48 8c6a58 b0906c cdb088 e2cca0 efe0ba f8f0d4'),
  encre: ramp('1c1636 3a2c50 62506a 94806e'),
} as const;
export const INK = hex('0d0b1e'), IVORY = hex('ffe0a0'), AMBER = hex('f0a659'), EMBER = hex('c9704f'), GLOW = hex('7ae0e8');

export const BAYER = new Float32Array([0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22,
  3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21].map(v => (v + .5) / 64));
export const bayer = (x: number, y: number) => BAYER[((y & 7) << 3) | (x & 7)]!;

export const clamp = (v: number, lo = 0, hi = 1) => v < lo ? lo : v > hi ? hi : v;
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (lo: number, hi: number, v: number) => { const t = clamp((v - lo) / (hi - lo)); return t * t * (3 - 2 * t); };
/** Départ vif, arrivée posée : le mouvement par défaut de toute l'interface. */
export const easeOut = (t: number) => 1 - (1 - clamp(t)) ** 3;

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const hash = (x: number, y: number, s = 0) => { let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x: number, y: number, seed = 0) {
  const xi = Math.floor(x), yi = Math.floor(y); let u = x - xi, v = y - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const a = hash(xi, yi, seed), b = hash(xi + 1, yi, seed), c = hash(xi, yi + 1, seed), d = hash(xi + 1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const fbm = (x: number, y: number, seed = 0, oct = 4) => { let v = 0, a = .5, n = 0; for (let i = 0; i < oct; i++) { v += a * noise(x, y, seed + i * 17); n += a; x *= 2.03; y *= 2.03; a *= .5; } return v / n; };

/** Une image lourde se fait rangée par rangée : on la pousse par petits bouts pendant que le jeu tourne, ou on la finit d'un coup. */
export type Ouvrage<T = void> = Generator<void, T, void>;
export function dUnCoup<T>(o: Ouvrage<T>): T { for (;;) { const r = o.next(); if (r.done) return r.value; } }
/** Une image qui se prépare. `avance` y travaille `ms` au plus et la rend quand elle est finie ; à partir de `PRESSE` ms, c'est qu'on l'attend. */
export interface Tache<T> { avance(ms: number): T | null; laisser(): void }
const PRESSE = 6;
/** Ici même, entre deux images. Un croquis ne se coupe pas en morceaux : après un bout trop long, on laisse respirer le jeu. */
export function ici<T extends object>(o: Ouvrage<T>): Tache<T> {
  let repos = 0, fait: T | null = null; return { laisser() { /* rien ne tourne tout seul */ }, avance(ms) {
    if (fait) return fait; if (repos > 0 && ms < PRESSE) { repos--; return null; }
    const de = performance.now(); for (let t = de; t - de < ms;) { const r = o.next(); if (r.done) return fait = r.value; const n = performance.now(); if (n - t > 12) { repos = 9; break; } t = n; } return null;
  } };
}

export class Buf {
  constructor(readonly w: number = VIEW_W, readonly h: number = VIEW_H, readonly px = new Uint32Array(w * h)) {}
  clear(c: Color = 0) { this.px.fill(c); }
  set(x: number, y: number, c: Color) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = c; }
  get(x: number, y: number): Color { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.px[(y | 0) * this.w + (x | 0)]! : 0; }
  /** Pose c par-dessus, avec une opacité k 0..1 (respecte ce qui était déjà transparent). */
  blend(x: number, y: number, c: Color, k: number) {
    x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h || k <= 0) return;
    const i = y * this.w + x; this.px[i] = over(this.px[i]!, c, k);
  }
  rect(x: number, y: number, w: number, h: number, c: Color) {
    const x0 = Math.max(0, x | 0), x1 = Math.min(this.w, (x + w) | 0), y0 = Math.max(0, y | 0), y1 = Math.min(this.h, (y + h) | 0);
    for (let j = y0; j < y1; j++) this.px.fill(c, j * this.w + x0, Math.max(j * this.w + x0, j * this.w + x1));
  }
  /** Voile uniforme : assombrit tout ce qui est déjà peint et couvre le reste d'un noir translucide. */
  veil(c: Color, k: number) { if (k > 0) for (let i = 0; i < this.px.length; i++) this.px[i] = over(this.px[i]!, c, k); }
  blit(s: Buf, dx: number, dy: number, k = 1) {
    dx |= 0; dy |= 0;
    for (let y = Math.max(0, -dy); y < s.h && y + dy < this.h; y++) for (let x = Math.max(0, -dx); x < s.w && x + dx < this.w; x++) {
      const c = s.px[y * s.w + x]!; if (c >>> 24) { if (k >= 1 && c >>> 24 === 255) this.px[(y + dy) * this.w + x + dx] = c; else this.blend(x + dx, y + dy, c, k); }
    }
  }
  line(x0: number, y0: number, x1: number, y1: number, c: Color) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
    for (;;) { this.set(x0, y0, c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
  }
  /** Dessin ASCII : chaque caractère vaut la couleur donnée par `key`, le reste est transparent. */
  art(rows: readonly string[], x: number, y: number, key: Record<string, Color>, flip = false, k = 1) {
    rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const c = key[r[i]!]; if (c !== undefined) { const X = x + (flip ? r.length - 1 - i : i); if (k >= 1) this.set(X, y + j, c); else this.blend(X, y + j, c, k); } } });
  }
}

/** Mélange de deux couleurs opaques, k 0..256. Chemin rapide : c'est l'opération la plus fréquente de l'interface. */
export const blendOpaque = (d: Color, s: Color, k: number): Color =>
  (0xff000000 | (((d & 0xff00ff) * (256 - k) + (s & 0xff00ff) * k) >>> 8 & 0xff00ff) | (((d >>> 8 & 0xff) * (256 - k) + (s >>> 8 & 0xff) * k) & 0xff00)) >>> 0;
export function over(d: Color, s: Color, k: number): Color {
  const sa = (s >>> 24) / 255 * (k > 1 ? 1 : k); if (d >>> 24 === 255) return blendOpaque(d, s, Math.round(sa * 256));
  const da = (d >>> 24) / 255, a = sa + da * (1 - sa); if (a <= 0) return 0;
  const f = (sh: number) => Math.round((((s >>> sh) & 255) * sa + ((d >>> sh) & 255) * da * (1 - sa)) / a);
  return rgba(f(0), f(8), f(16), Math.round(a * 255));
}

/** Choisit un ton de la rampe pour t 0..1, tramé en damier ordonné : les dégradés du jeu, sans jamais inventer de couleur. */
export function tone(r: Uint32Array, t: number, x: number, y: number, dither = 1): Color {
  const v = t * (r.length - 1) + (bayer(x, y) - .5) * dither, i = Math.round(v);
  return r[i < 0 ? 0 : i >= r.length ? r.length - 1 : i]!;
}
/** Rampe enrichie de tons intermédiaires, pour les grands ciels : 16 bits dans la douceur, 8 bits dans le contraste. */
export function expand(r: Uint32Array, k: number): Uint32Array {
  const n = (r.length - 1) * k + 1, out = new Uint32Array(n);
  for (let i = 0; i < n; i++) { const a = r[Math.floor(i / k)]!, b = r[Math.min(r.length - 1, Math.floor(i / k) + 1)]!, t = (i % k) / k, f = (s: number) => Math.round(mix((a >>> s) & 255, (b >>> s) & 255, t)); out[i] = rgba(f(0), f(8), f(16)); }
  return out;
}
