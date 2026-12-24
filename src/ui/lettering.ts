/**
 * LOGO : les lettres de pierre d'ECHOES, les lettres d'ombre de SHADOWS, et la foule qui s'y cache.
 * Tout est décrit en contours, puis changé en champ de distance : on peut alors passer d'une ombre à une autre
 * sans fondu, le contour lui-même se déforme, comme une ombre vraie.
 */
type Pt = [number, number];
export interface Shape { w: number; add: Pt[][]; cut?: Pt[][] }
export const LETTER_H = 54;

/** Courbe souple passant par tous les points (Catmull-Rom). */
export function curve(p: Pt[], n = 8): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)]!, b = p[i]!, c = p[i + 1]!, d = p[Math.min(p.length - 1, i + 2)]!;
    for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; const f = (j: 0 | 1) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3); out.push([f(0), f(1)]); }
  }
  out.push(p[p.length - 1]!); return out;
}
export const oval = (cx: number, cy: number, rx: number, ry: number, tilt = 0, a0 = 0, a1 = Math.PI * 2): Pt[] =>
  Array.from({ length: 33 }, (_, i) => { const a = a0 + (a1 - a0) * i / 32, x = Math.cos(a) * rx, y = Math.sin(a) * ry; return [cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt)]; });
const box = (x0: number, y0: number, x1: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
/** hampe taillée comme une pierre levée : large au pied, empattements creusés */
const stem = (x0: number, x1: number, o = 5): Pt[] => [[x0 - o, 0], [x1 + o, 0], [x1 + o - 1, 2.5], ...curve([[x1 + 1, 4], [x1, 9], [x1 + .3, 40], [x1 + 1.4, 49]], 4), [x1 + o, 51.5], [x1 + o + .5, 54], [x0 - o - .5, 54], [x0 - o, 51.5], ...curve([[x0 - 1.4, 49], [x0 - .3, 40], [x0, 9], [x0 - 1, 4]], 4), [x0 - o + 1, 2.5]];

const S: Shape = { w: 33, add: [[[29.5, -.5], [30.5, 16], [27.5, 16], ...curve([[25.5, 9], [21, 4], [15, 3.2], [11.6, 6.4], [12, 12], [16, 17], [23, 21.6], [30, 28], [33, 35.5], [31.6, 45], [26, 52], [17, 54.6], [8.5, 53], [4.5, 51]]), [2, 54.5], [.6, 54.5], [0, 36.5], [3, 36.5], ...curve([[5.4, 44], [10.5, 50], [16.5, 51.2], [20.8, 48], [20.8, 42.4], [17, 37.2], [10, 32.6], [3.6, 26.8], [.8, 19.4], [1.8, 10], [7, 2.6], [15, -.4], [21.5, .6], [25.4, 2.8]]), [28, -.5]]] };

export const LETTERS: Record<string, Shape> = {
  E: { w: 35, add: [[[0, 0], [32.5, 0], [34, 13], [31.4, 13], ...curve([[29.5, 7.4], [25, 4.2], [17.5, 3.6]], 4), [17.6, 24.2], [23, 24], [25.4, 18], [27.8, 18], [27.8, 35], [25.4, 35], [23, 28.6], [17.8, 28.2], [18.4, 50.6], ...curve([[26, 50.2], [30.4, 46], [32.6, 40]], 4), [35.2, 40], [33.8, 54], [-.5, 54], [0, 51.5], [4.4, 49.6], [5.4, 40], [5, 5], [0, 2.6]]] },
  C: { w: 37, add: [[[34, -.8], [35.4, 17], [32.6, 17], ...curve([[30, 9], [25, 3.6], [20.4, 3], [15.4, 8], [13, 18], [12.8, 31], [15, 43], [20, 50.4], [25.6, 50.6], [31, 46.4], [34.6, 39]]), [37, 40], ...curve([[34, 48], [27.6, 53.8], [19, 55], [9.6, 51], [2.6, 41], [.2, 28], [1.8, 14.6], [7.6, 4.4], [16, -.6], [24, -.4], [30, 2.8]]), [32.4, -.8]]] },
  H: { w: 44, add: [stem(5, 17), stem(29, 40), box(16, 25, 30, 28.6)] },
  O: { w: 43, add: [oval(21.5, 27, 21.5, 28)], cut: [oval(22, 27, 11, 24.4, -.09)] },
  S,
  // le A de l'ombre : une capuche pointue, une cape qui s'évase
  A: { w: 44, add: [[...curve([[24.5, -3], [28, 4], [30.6, 12], [33.4, 24], [38, 42], [42, 50]], 5), [46, 52], [45.4, 54], [27.4, 54], [27.6, 51.8], [30, 49.6], ...curve([[27.8, 41], [25.6, 36.6], [22, 35], [16, 36], [12.4, 41], [11, 48]], 4), [14.6, 51.6], [15, 54], [-1, 54], [-.6, 51.8], ...curve([[4.4, 48.6], [9.4, 38], [14, 24], [17.6, 11], [20.4, 2]], 5)]], cut: [curve([[20.4, 31.4], [19, 31.2], [18.6, 28], [21, 19], [22.6, 14.6], [24.4, 19], [26.6, 28.4], [26, 31.4], [20.4, 31.4]], 4)] },
  D: { w: 43, add: [[[-.5, 0], [21, 0], ...curve([[30, 1.6], [38, 9], [42.4, 20], [42.4, 34], [37.4, 45.6], [29, 52.6], [20, 54]]), [-.5, 54], [0, 51.4], [4.6, 49], [5.2, 38], [5.2, 5], [0, 2.6]]], cut: [[[17.4, 3.6], [20, 3.4], ...curve([[25.4, 7], [29.6, 17], [30.4, 28], [28.6, 40], [24.6, 48.4], [20, 50.6]]), [17.4, 50.4]]] },
  W: { w: 60, add: [[[-1, 0], [20.6, 0], [20.4, 2.4], [17.4, 5], [25, 36], [31, 13], [28, 5], [25.4, 2.4], [25.2, 0], [43.4, 0], [43.2, 2.4], [40.2, 5], [47.4, 35.6], ...curve([[52.6, 16], [54, 8], [52.6, 4.6]], 4), [49.6, 2.4], [49.4, 0], [61.4, 0], [61.2, 2.4], [58, 5.4], [44, 55], [41.6, 55], [33, 22], [22.4, 55], [20, 55], [5, 5.4], [-1, 2.4]]] },
};

// ───── La foule : ce que l'ombre devient quand on la laisse tranquille. Pieds en y = 0, têtes en y = 54. ─────
/** membre : bande qui s'amincit de a vers b */
export const limb = (ax: number, ay: number, bx: number, by: number, ra: number, rb: number): Pt[] => { const l = Math.hypot(bx - ax, by - ay), nx = (by - ay) / l, ny = (ax - bx) / l; return [[ax + nx * ra, ay + ny * ra], [bx + nx * rb, by + ny * rb], [bx - nx * rb, by - ny * rb], [ax - nx * ra, ay - ny * ra]]; };
/** corps en robe : x centre, h taille, f ourlet, w taille, s épaules, r tête, lean penche le haut */
export const robe = (x: number, h: number, f: number, w: number, s: number, r: number, lean = 0): Pt[][] => {
  const at = (k: number) => x + lean * k * k, t = h - r * 2.2; // haut des épaules
  return [[[at(0) - f / 2, 0], [at(0) + f / 2, 0], ...curve([[at(.25) + f * .4, h * .2], [at(.5) + w / 2, h * .5], [at(.75) + s / 2, t * .93], [at(.8) + s * .34, t]], 4), [at(.86) + 1.6, t + 1.2], [at(.9) + 1.5, h - r], [at(.9) - 1.5, h - r], [at(.86) - 1.6, t + 1.2], ...curve([[at(.8) - s * .34, t], [at(.75) - s / 2, t * .93], [at(.5) - w / 2, h * .5], [at(.25) - f * .4, h * .2]], 4)], oval(at(.96), h - r * 1.1, r * .92, r * 1.12)];
};
const CROWD: Shape = {
  w: 300, add: [
    // la femme au châle tient l'enfant, l'enfant tient encore le fil de son cerf-volant
    ...robe(22, 53, 17, 8, 14, 4.4), limb(28, 38, 35, 26, 2.2, 1), limb(16, 38, 13, 24, 2.2, 1.4),
    ...robe(46, 30, 9, 6, 8, 4), limb(42, 18, 35, 26, 1.4, 1), limb(50, 18, 57, 24, 1.4, .8),
    // vieil homme voûté sur sa canne
    ...robe(74, 45, 13, 9, 13, 4.4, 9), limb(81, 31, 91, 22, 1.8, 1.1), limb(92, 0, 90, 25, .8, .8),
    // celui qui a une cloche à la place de la tête
    ...robe(118, 44, 17, 11, 19, 3, 0), [[108, 39], [128, 39], [127, 42], [124.5, 45], [123, 51], [120, 55], [118, 56.4], [116, 55], [113, 51], [111.5, 45], [109, 42]], limb(110, 32, 104, 19, 2.4, 1.6), limb(126, 32, 132, 19, 2.4, 1.6),
    // laveuse, une jarre sur la tête
    ...robe(156, 45, 16, 7, 12, 4.2), oval(156, 50, 7.4, 4.6), limb(151, 33, 146, 41, 1.8, 1.3), limb(146, 41, 151, 50, 1.3, 1), limb(161, 33, 168, 23, 1.8, 1.1),
    // l'homme au chapeau, jambes écartées
    limb(184, 0, 188, 24, 2.4, 3.4), limb(197, 0, 192, 24, 2.4, 3.4), [[184, 20], [196, 20], [198, 36], [195, 41], [185, 41], [182, 36]], limb(190, 40, 190, 46, 1.6, 1.6), oval(190, 46.5, 4, 4.6), [[181, 48], [199, 48], [199, 49.6], [195, 50.4], [194, 56], [186, 56], [185, 50.4], [181, 49.6]], limb(183, 36, 175, 24, 2, 1.1), limb(197, 36, 206, 24, 2, 1.1),
    // deux petits serrés
    ...robe(215, 29, 9, 6, 8, 3.8), ...robe(229, 26, 9, 6, 8, 3.7), limb(211, 17, 206, 24, 1.3, .9), limb(219, 17, 225, 15, 1.3, 1.2),
    // le chien, assis
    curve([[248, 0], [266, 0], [265, 8], [264, 15], [263, 21], [259, 22], [256, 17], [250, 10], [248, 0]], 4), oval(262, 24, 4.6, 3.8), limb(264, 24.5, 271, 23, 2.6, 1.6), limb(260, 26, 258, 32, 1.8, .4), limb(249, 1, 242, 8, 1.4, .8),
    // un encapuchonné, à l'écart
    [...curve([[282, 0], [285, 16], [286, 28], [284, 38], [286, 46], [291, 55]], 4), ...curve([[291, 55], [296, 47], [298, 39], [296.5, 28], [298, 16], [302, 0]], 4)],
  ],
};

function inside(polys: Pt[][], x: number, y: number) {
  let any = false;
  for (const p of polys) {
    let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i]!, b = p[j]!; if (a[1] > y !== b[1] > y && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; }
    if (c) { any = true; break; }
  }
  return any;
}
const has = (s: Shape, x: number, y: number) => inside(s.add, x, y) && !(s.cut && inside(s.cut, x, y));

/** Distance au bord, en pixels : > 0 dedans, < 0 dehors. */
export interface Field { w: number; h: number; d: Float32Array }
/** Transformée de distance exacte en deux passes (Felzenszwalb). */
function edt(on: Uint8Array, w: number, h: number): Float32Array {
  const BIG = 1e8, f = new Float32Array(w * h); for (let i = 0; i < f.length; i++) f[i] = on[i] ? 0 : BIG;
  const pass = (n: number, get: (i: number) => number, set: (i: number, v: number) => void) => {
    const v = new Int32Array(n), z = new Float32Array(n + 1), g = new Float32Array(n); for (let i = 0; i < n; i++) g[i] = get(i);
    let k = 0; z[0] = -BIG; z[1] = BIG;
    for (let q = 1; q < n; q++) { let s: number; do { const r = v[k]!; s = (g[q]! + q * q - g[r]! - r * r) / (2 * q - 2 * r); } while (s <= z[k]! && --k >= 0); k++; v[k] = q; z[k] = s; z[k + 1] = BIG; }
    k = 0; for (let q = 0; q < n; q++) { while (z[k + 1]! < q) k++; const r = v[k]!; set(q, (q - r) * (q - r) + g[r]!); }
  };
  for (let x = 0; x < w; x++) pass(h, y => f[y * w + x]!, (y, v) => { f[y * w + x] = v; });
  for (let y = 0; y < h; y++) pass(w, x => f[y * w + x]!, (x, v) => { f[y * w + x] = v; });
  return f.map(Math.sqrt);
}
/** Peint des formes posées en x, dans une grille w x h ; (sx, sy) = échelle, y0 = marge haute en pixels de grille. */
export function field(list: { s: Shape; x: number }[], w: number, h: number, sx: number, sy: number, y0: number, flip = false): Field {
  const on = new Uint8Array(w * h), off = new Uint8Array(w * h);
  for (const { s, x } of list) {
    const a = Math.max(0, Math.floor((x - 6) * sx)), b = Math.min(w, Math.ceil((x + s.w + 8) * sx));
    for (let j = 0; j < h; j++) { let v = (j + .5 - y0) / sy; if (flip) v = LETTER_H - v; for (let i = a; i < b; i++) if (!on[j * w + i] && has(s, (i + .5) / sx - x, v)) on[j * w + i] = 1; }
  }
  for (let i = 0; i < on.length; i++) off[i] = on[i] ? 0 : 1;
  const din = edt(off, w, h), dout = edt(on, w, h), d = new Float32Array(w * h);
  for (let i = 0; i < d.length; i++) d[i] = on[i] ? din[i]! - .5 : .5 - dout[i]!;
  return { w, h, d };
}
/** Place les lettres d'un mot ; `width` = largeur totale obtenue en jouant sur les blancs. */
export function setWord(word: string, width?: number, kern: Record<string, number> = {}): { list: { s: Shape; x: number }[]; w: number } {
  const ls = [...word].map(c => LETTERS[c]!), sum = ls.reduce((a, l) => a + l.w, 0) + Object.values(kern).reduce((a, b) => a + b, 0), gap = width ? (width - sum) / (ls.length - 1) : 10;
  let x = 0; const list = ls.map((s, i) => { x += kern[i] ?? 0; const r = { s, x }; x += s.w + gap; return r; });
  return { list, w: x - gap };
}
export const crowd = (): { s: Shape; x: number }[] => [{ s: CROWD, x: 0 }];
export const CROWD_W = 310;
