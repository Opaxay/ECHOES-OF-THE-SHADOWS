/**
 * DRAPS QU'ON TEND ET QU'ON DÉPLACE. Même toile que les draps peints des décors (tools/rooms/lavoir.ts) : relief des plis d'abord,
 * puis couleur et normales tirées de ce relief. `hang(écran)` rend le DrawSprite à mettre dans `extraSprites`, posé pile sur l'écran de World.setScreen.
 */
import type { DrawSprite, Frame, Pixels, Screen } from '../core/types';

const TOILE = '4a4868 686582 878296 a59fa6 beb6b2 d3c9bb e4d9c4 f6ecd4'.split(' ').map(h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)));
const PINCE = [[120, 74, 58], [70, 44, 50]];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (v: number) => { const t = clamp(v); return t * t * (3 - 2 * t); };
const hash = (x: number, y: number, s: number) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s + 11, 2246822519); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const noise = (x: number, y: number, s: number) => { const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j), a = hash(i, j, s), b = hash(i + 1, j, s), c = hash(i, j + 1, s), d = hash(i + 1, j + 1, s); return a + (b - a) * u + (c + (d - c) * u - a - (b - a) * u) * v; };
const fbm = (x: number, y: number, s: number) => noise(x, y, s) * .57 + noise(x * 2, y * 2, s + 7) * .29 + noise(x * 4, y * 4, s + 13) * .14;

const cache = new Map<string, Frame>();
/** Étapes du drap qui se déroule ; assez pour l'œil, assez peu pour l'atlas. */
const STEPS = 8;

/** Combien de pinces, et l'abscisse de chacune depuis le bord gauche : tirées en premier, pour qu'on puisse les relire sans tisser la toile. */
const compte = (w: number) => Math.max(3, Math.round(w / 21) + 1);
export function pinces(w: number, seed: number): number[] { const n = compte(w), pas = (w - 1) / (n - 1); return Array.from({ length: n }, (_, i) => i * pas + (i && i < n - 1 ? -3 + 6 * hash(i - 1, 3, seed) : 0)); }

/** Toile de `w` x `h` px pendue par des pinces. `fall` 0..1 : ce qui en est déjà déroulé depuis la corde. Ancre en bas à gauche. Les images sont gardées. */
export function sheet(w: number, h: number, seed = 1, fall = 1): Frame {
  const k = Math.max(1, Math.round(clamp(fall) * STEPS)), key = `${w}|${h}|${seed}|${k}`; let f = cache.get(key); if (!f) cache.set(key, f = weave(w, h, seed, k / STEPS)); return f;
}
/** Le drap de cet écran, prêt à dessiner. */
export function hang(s: Pick<Screen, 'x0' | 'x1' | 'y' | 'z0' | 'z1'>, seed = 1, fall = 1): DrawSprite {
  const h = Math.round(s.z1 - s.z0), frame = sheet(Math.round(s.x1 - s.x0), h, seed, fall); return { frame, x: s.x0, y: s.y, z: s.z0 + h - frame.ay, cloth: true };
}

function weave(w: number, full: number, seed: number, fall: number): Frame {
  const h = Math.max(6, Math.round(full * fall)), px = (): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), S = { albedo: px(), geo: px(), mat: px() }, gather = 1 + (1 - fall) * 1.4;
  const pinX = pinces(w, seed), pins = pinX.length; let n = pins - 2; const rnd = (a: number, b: number) => a + (b - a) * hash(n++, 3, seed);
  const amp = pinX.map(() => rnd(.7, 1.3)), drift = pinX.map(() => rnd(-1, 1));
  const sag = (i: number) => { let q = 0; while (q < pins - 2 && i > pinX[q + 1]!) q++; return Math.sin(Math.PI * clamp((i - pinX[q]!) / (pinX[q + 1]! - pinX[q]!))) * 2.4; };
  // plis longs : chacun naît et meurt à sa hauteur, dérive un peu, ne se répète pas
  const folds = Array.from({ length: Math.round(w / 9) }, (_, q) => ({ x: (q + rnd(.1, .9)) * 9, v0: rnd(-.4, .45), v1: rnd(.7, 1.6), s: rnd(1.5, 3.8), a: rnd(.9, 2.7), d: rnd(-9, 9) }));
  const relief = (i: number, v: number) => { // v : 0 à la corde, 1 à l'ourlet
    let f = 0; for (let q = 0; q < pins; q++) { const d = i - pinX[q]! - drift[q]! * v * 9, s = 2 + v * 8; f += amp[q]! * (1 - v * .55) * 3.4 * Math.exp(-(d * d) / (2 * s * s)); }
    for (const q of folds) { const d = i - q.x - q.d * v; if (Math.abs(d) < 12) f += q.a * gather * smooth((v - q.v0) / .22) * smooth((q.v1 - v) / .3) * Math.exp(-(d * d) / (2 * q.s * q.s)); }
    f += (fbm(i * .055, v * 1.3, seed) - .5) * 2.6 * (.35 + v * .65);
    // il a passé des années plié : la croix du pliage ne part plus
    for (const q of [.34, .67]) f -= .9 * Math.exp(-(((i / w - q) * w) ** 2) / 1.2); return f - .9 * Math.exp(-(((v - .5) * h) ** 2) / 1.2);
  };
  const hem = (i: number) => Math.min(h - 1, Math.round(h - 1.6 + Math.sin(i * .16 + 1.8 + seed) * .7 + (noise(i * .09, 4, seed) - .5) * 1.4)), side = (j: number, s: number) => Math.round(Math.max(0, noise(j * .07, s, seed) - .45) * 3 * smooth(j / 20));
  // une pièce recousue : double épaisseur, donc plus sombre à contre-jour
  const pw = 12, ph = 10, patch = { x: Math.round(rnd(.12, .78) * (w - pw)), y: Math.round(rnd(.3, .74) * (full - ph)) }, inPatch = (i: number, j: number) => w > 60 && i >= patch.x && i < patch.x + pw && j >= patch.y && j < patch.y + ph;
  const put = (i: number, j: number, c: readonly number[], nx: number, nz: number) => { const q = (j * w + i) * 4; S.albedo.data.set([c[0]!, c[1]!, c[2]!, 255], q); S.geo.data.set([128 + nx * 127, 128 + nz * 127, h - j, 255], q); S.mat.data.set([0, 0, 255, 255], q); };
  for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) {
    const l = side(j, 1), r = w - 1 - side(j, 2), top = Math.round(sag(i)), bot = hem(i); if (i < l || i > r || j < top || j > bot) continue;
    const v = j / h, f = relief(i, v), sx = (relief(i + 1, v) - relief(i - 1, v)) / 2, sz = (relief(i, v + 1 / h) - relief(i, v - 1 / h)) / 2, up = bot - j, edge = Math.min(i - l, r - i);
    let t = .62 + sx * .4 + f * .04 + sz * .14 - (sx < -.5 ? .12 : 0) + (fbm(i * .03, j * .05, seed + 3) - .5) * .14;
    if (up === 0 || up === 4) t -= .2; else if (up < 4) t += .06; if (up === 3 && i % 4 === 0) t -= .24; if (j === top) t += .14; if (edge === 0) t += .1; else if (edge === 2) t -= .1;
    if (inPatch(i, j)) { const e = Math.min(i - patch.x, patch.x + pw - 1 - i, j - patch.y, patch.y + ph - 1 - j); t += e === 0 ? ((i + j) % 3 ? -.3 : .12) : -.1; }
    const q = clamp(t) * (TOILE.length - 1) + (BAYER[(j & 3) * 4 + (i & 3)]! / 16 - .47) * .35; put(i, j, TOILE[clamp(Math.round(q), 0, TOILE.length - 1)]!, clamp(-sx * 1.05, -.88, .88), clamp(sz * .7, -.6, .6));
  }
  for (const x of pinX) for (let j = 0; j < 5; j++) for (let a = 0; a < 2; a++) { const i = Math.round(x) + a - (x > w - 2 ? 1 : 0); if (i >= 0 && i < w && j < h) put(i, j, PINCE[a]!, 0, .1); }
  return { surface: S, ax: 0, ay: h };
}
