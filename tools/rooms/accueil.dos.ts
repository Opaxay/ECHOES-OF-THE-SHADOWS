/** Le mur de l'accueil, de l'autre côté, au matin. Même crête et mêmes lézardes, à l'envers. `npx tsx tools/rooms/accueil.dos.ts` */
import { ACCUEIL_DOS as D, ACCUEIL_GEO as G, creteDos as crete } from '../../src/levels/accueil.room';
import type { Pixels } from '../../src/core/types';
import { Ink, oval, type Pt, type Tone } from '../../src/ui/ink';
import { fbm, hex, noise, Painter, ramp, rng, savePng, saveSurface, type Col } from '../paint/kit';

const OUT = 'public/art/rooms/accueil_dos', R = rng(4127), p = new Painter(G.w, G.h), Y = G.wallY;
const stone = { ramp: ramp('3a3050 5a4a68 806a7c a88c8c d0b4a0 f0dcc0'), dither: .5 }, slab = { ramp: ramp('342c48 544862 786676 9c8688 c4aa9c e6d0b8'), dither: .5 };
const plein = (x: number, y: number) => x >= 0 && y >= 0 && x < G.w && y < G.h && !!p.s.albedo.data[(y * G.w + x) * 4 + 3];

// ── le sol : les mêmes dalles, mais la terre a gagné, et l'herbe avec elle ──
for (let y = Y, h = 7; y < G.h; y += h, h += 3) for (let x = -R.int(0, 60); x < G.w;) {
  const w = Math.round((44 + h * 4.2) * R.range(.7, 1.35)), t0 = .5 + R.range(-.09, .09), s = R.int(0, 9999);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const X = x + i, Y0 = y + j, ecorne = noise(X * .3, Y0 * .4, s) > .74 ? 1 : 0; let t = t0 + (fbm(X * .09, Y0 * .2, s) - .5) * .36, nx = 0, nz = 1;
    if (j === 0 || i === 0 || (i === 1 && ecorne)) t = .14; else if (j === 1) { t += .16; nz = .9; } else if (j === h - 1) t -= .12; else if (i === 1) { nx = -.3; nz = .94; }
    if (X >= 0 && X < G.w && Y0 < G.h) p.put(X, Y0, slab, t, nx, nz, 0);
  }
  x += w;
}
const TERRE = ramp('4a3c4c 6e5a5c 947a70 b89a84 d8bea0');
for (let y = Y; y < G.h; y++) for (let x = 0; x < G.w; x++) { const v = fbm(x * .016, y * .045, 71, 4) + .1 * Math.exp(-(y - Y) / 9); if (v > .55) p.tint(x, y, TERRE[Math.max(0, Math.min(4, Math.round(1.4 + fbm(x * .1, y * .2, 72) * 3)))]!, Math.min(1, (v - .55) * 14)); }

// ── le mur ──
for (let z1 = 200, rang = 0; z1 > 12; rang++) {
  const h = Math.min(z1 - 12, R.pick([9, 11, 13, 13, 15, 18])), z0 = z1 - h;
  for (let x = -R.int(0, 40); x < G.w;) {
    const w = Math.round(R.pick([14, 20, 26, 32, 40, 54]) * (h > 13 ? 1.15 : 1)), t0 = .6 + R.range(-.07, .07), s = R.int(0, 9999), bombe = R.range(-.12, .12), creux = R.chance(.05);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const X = x + i, Z = z1 - j - 1; if (X < 0 || X >= G.w || Z >= crete(X) - (noise(X * .3, Z * .3, 3) > .66 ? 2 : 0)) continue;
      const usure = noise(X * .22, Z * .22, s), joint = j === 0 || i === 0 || ((j === 1 || i === 1 || j === h - 1 || i === w - 1) && usure > .78);
      let t = t0 + (fbm(X * .1, Z * .13, s) - .5) * .32, nx = bombe * (i / w - .5) * 2, nz = bombe * .3;
      if (creux) { t -= .3; nz = -.2; } else if (joint) t -= .24; else if (j === 1) { t += .1; nz = .4; } else if (j === h - 1) { t -= .07; nz = -.3; } else if (i === 1) nx = -.4; else if (i === w - 1) nx = .4;
      p.put(X, Y - Z, stone, t, nx, nz, Z);
    }
    x += w;
  }
  z1 = z0;
}
for (let y = 0; y < Y; y++) for (let x = 0; x < G.w; x++) { const z = Y - y; if (!plein(x, y)) continue; const v = fbm(x * .012, z * .02, 58, 4), u = fbm(x * .05, z * .012, 33, 3); if (v > .52) p.shade(x, y, 1 - (v - .52) * .8); if (u > .6) p.tint(x, y, hex('6a5870'), (u - .6) * 1.3); }
for (let i = 0; i < 26; i++) { const x = R.int(4, G.w - 4), top = crete(x), l = R.int(20, 74); for (let k = 0; k < l; k++) for (let j = 0; j < 3; j++) if (R.chance(.75 * (1 - k / l))) p.shade(x + j + Math.round(noise(k * .1, i, 5) * 3), Y - top + k, .87); }
p.ledge(0, G.w, Y, 0, 10, stone, .5); p.ledge(0, G.w, Y, 10, 13, stone, .6); p.contact(0, G.w, Y, 9, .3);
// les lézardes traversent
for (const [x0, z0, n, d] of [[92, 170, 96, .35], [506, 160, 80, -.5], [250, 184, 40, .3]] as const) { let x = G.w - x0; for (let k = 0; k < n; k++) { x -= d * R.range(.2, 2) + R.range(-1, 1); const y = Y - z0 + k; p.shade(x, y, .4); p.shade(x + 1, y, .56); p.shade(x + 2, y, 1.15); } }
// l'arête prend le soleil
for (let x = 0; x < G.w; x++) { let y = 0; while (y < Y && !plein(x, y)) y++; p.tint(x, y, hex('fff0d0'), .8); p.tint(x, y + 1, hex('f0d8b4'), .5); for (let k = 2; k < 7; k++) p.shade(x, y + k, .86 + k * .02); }

// ── la craie ──
/** La craie accroche les bosses de la pierre et saute les joints ; la pluie en a emporté un peu. */
class Craie extends Ink {
  protected override point(x: number, y: number, t: Tone) {
    if (!plein(x, y) || noise(x * .7, y * .7, 91) < (t === 0 ? .16 : t === 1 ? .32 : .54)) return; const usee = .72 + .5 * (noise(x * .08, y * .08, 92) - .5);
    const k = Math.min(1, usee * (t === 0 ? 1.15 : t === 1 ? .85 : .5)); p.tint(x, y, hex('f4f8ff'), k); p.setMat(x, y, { emit: .34 * k }); // blanche même au soleil
  }
}
const c = new Craie(3), { x: ex, z: ez } = D.enfant, E = (q: Pt[]): Pt[] => q.map(([a, b]) => [ex + a, Y - ez + b]), K = D.cerfvolant, kx = K.x, ky = Y - K.z, trait = { j: .35, taper: false, tone: 0 as Tone };
// un enfant, grandeur nature, comme le dessine quelqu'un qui l'a beaucoup regardé
c.pen(E(oval(0, -26, 5.4, 5.4)), { ...trait, j: .1, straight: true }); for (const [u, v, i, j] of [[-4.6, -29.4, -7, -31], [-2.6, -31, -4, -34], [0, -31.6, 0, -35], [2.4, -31, 4.4, -33.4], [4.8, -29, 7, -30]] as const) c.pen(E([[u, v], [i, j]]), { ...trait, j: 0 }); // la tête, les épis
for (const k of [-2, 2]) c.pen(E([[k + .4, -28.4], [k + .4, -27]]), { ...trait, j: 0 }); c.pen(E([[-2.4, -25], [-1.4, -23.9], [1.8, -23.9], [2.9, -25]]), { ...trait, j: 0, straight: true });
c.pen(E([[-2.6, -20], [-5, -13.5], [-7.6, -6.6], [-3.6, -5.8], [0, -6.6], [3.6, -5.8], [7.4, -6.6], [4.8, -13.5], [2.8, -20]]), { ...trait, j: .15, straight: true }); c.hatch(E([[-2.4, -19], [-6.6, -7.6], [6.4, -7.6], [2.6, -19]]), 66, 2.6, { tone: 1, j: .1, rag: .6 }); // le manteau trop grand
c.pen(E([[-2.8, -6], [-3, -.5], [-6, 0]]), { ...trait, j: .1, straight: true }); c.pen(E([[2.8, -6], [3.2, -.5], [6, 0]]), { ...trait, j: .1, straight: true });
c.pen(E([[-3.6, -17.6], [-8, -14.4], [-12, -16.6]]), { ...trait, j: .1 }); c.pen(E([[-12, -16.6], [-14, -16]]), { ...trait, j: 0 }); c.pen(E([[-12, -16.6], [-13, -18.6]]), { ...trait, j: 0 }); c.pen(E([[3.4, -18], [8, -21.5], [10.4, -27]]), { ...trait, j: .1 }); // une main ouverte, l'autre en l'air
c.pen(E([[10.4, -27], [9.4, -29.4]]), { ...trait, j: 0 }); c.pen(E([[10.4, -27], [12.8, -28.8]]), { ...trait, j: 0 });
// le fil, qui a du ventre, et le cerf-volant tout là-haut
const [mx, my] = [ex + 11, Y - ez - 28]; c.pen([[mx, my], [mx + 12, my - 24], [mx + 21, my - 50], [kx - 3, ky + 16]], { j: .4, tone: 1, taper: false });
const losange: Pt[] = [[kx + 5, ky - 15], [kx + 13, ky], [kx - 3, ky + 16], [kx - 11, ky + 1]]; c.edge(losange, { ...trait, w: 1.5 }); c.line(kx + 5, ky - 15, kx - 3, ky + 16, { ...trait, tone: 1 }); c.line(kx + 13, ky, kx - 11, ky + 1, { ...trait, tone: 1 }); c.hatch([losange[0]!, losange[1]!, [kx + 1, ky + .5]], 40, 2.2, { tone: 1, j: .2 }); c.hatch([losange[2]!, losange[3]!, [kx + 1, ky + .5]], 40, 2.2, { tone: 1, j: .2 });
c.pen([[kx - 3, ky + 16], [kx + 4, ky + 25], [kx + 1, ky + 33], [kx + 10, ky + 41], [kx + 8, ky + 50]], { j: .5, tone: 1, taper: false }); for (const [a, b] of [[4, 25], [1.5, 33], [9.5, 41]] as const) { c.line(kx + a - 3, ky + b - 2, kx + a + 3, ky + b + 2, trait); c.line(kx + a - 3, ky + b + 2, kx + a + 3, ky + b - 2, trait); }
// au sol, le bout de craie, un peu de sa poussière, et des pas : le talon a une encoche
for (let i = 0; i < 46; i++) { const a = R.range(0, 6.28), d = R() ** .6; p.tint(Math.round(ex - 6 + Math.cos(a) * d * 13), Math.round(Y + 3 + Math.sin(a) * d * 3), hex('f4ece0'), .3); }
for (const [a, b] of [[0, 0], [1, 0], [2, 0], [1, -1], [2, -1], [3, -1]] as const) p.tint(ex - 15 + a, Y + 9 + b, hex('fffdf4'), 1); for (let a = 0; a < 4; a++) p.shade(ex - 15 + a, Y + 10, .6);
for (const [a, b, s] of [[-2, 14, 1], [9, 21, -1], [-1, 31, 1], [11, 39, -1], [2, 50, 1]] as const) for (let j = 0; j < 7; j++) for (let i = -2; i <= 2; i++) { const talon = j > 4, w = j < 1 ? 1 : j < 4 ? 2 : j === 4 ? 0 : 1; if (Math.abs(i) > w || (talon && i === s && j === 6)) continue; p.shade(ex + a + i, Y + b + (j * .8 | 0), .74); }

// herbes, fleurs, pierres
for (let i = 0; i < 30; i++) { const x = R.chance(.7) ? R.pick([R.int(4, 170), R.int(500, G.w - 4)]) : R.int(180, 330); p.vine(x, Y, crete(x) - 2, R.int(12, x < 170 || x > 500 ? 90 : 24), R); }
for (let i = 0; i < 130; i++) { const x = R.int(6, G.w - 6), y = R.chance(.55) ? Y + 3 : R.int(Y + 14, G.h - 4); if (Math.abs(x - ex) < 26 && y > Y + 8 || Math.hypot(x - D.lanterne.x, (y - D.lanterne.y) * 2) < 16) continue; p.tuft(x, y, R, R.int(3, 6), R.int(3, 8)); if (R.chance(.16)) { const a = x + R.int(-2, 3), b = y - R.int(4, 8), f = hex(R.pick(['fff4d8', 'ffd880', 'e8b8d0'])); p.tint(a, b, f, 1); p.tint(a + 1, b, f, .8); } }
const bloc = (cx: number, y: number, w: number, h: number, d: number, s: number) => { p.contact(cx - w / 2 - 3, cx + w / 2 + 3, y, 5, .3); for (let i = 0; i < w; i++) { const x = cx - w / 2 + i, e = i < 1 || i > w - 2, cut = Math.floor(noise(i * .3, s, s) * 3); for (let z = 0; z < h - cut; z++) p.put(x, y - z, stone, .54 + (fbm(x * .2, z * .2, s) - .5) * .3 - (e ? .2 : 0), (i / w - .5) * .5, 0, z); for (let q = 0; q < d; q++) p.put(x, y - h + cut - q, stone, .78 - q * .02 + (noise(x * .3, q * .5, s) - .5) * .2, 0, 1, h - cut); } };
bloc(470, 284, 30, 11, 8, 3); bloc(496, 291, 24, 8, 7, 5); bloc(66, 286, 34, 13, 8, 9);

// ── le soleil : il vient de derrière nous. Quelque chose de haut et de cassé, qu'on ne voit pas, garde encore la gauche à l'ombre ──
const soleil: Pixels = { w: G.w, h: G.h, data: new Uint8ClampedArray(G.w * G.h * 4) };
/** bord de l'ombre, en x, pour une hauteur z du mur : des créneaux mangés */
const bord = (z: number) => 268 + z * .34 + (noise(Math.floor(z / 17) * 3.1, 5, 6) - .5) * 34, sol = (y: number) => bord(0) - (y - Y) * .9 + (noise(y * .12, 9, 6) - .5) * 14;
for (let y = 0; y < G.h; y++) for (let x = 0; x < G.w; x++) {
  const mur = y < Y, z = Y - y, b = mur ? bord(z) : sol(y), l = 3.5; let k = Math.max(0, Math.min(1, (x - b) / l + .5));
  // l'ombre de la lanterne, celle des pierres : couchées vers le mur
  if (!mur) { const L = D.lanterne, u = (L.y - y), v = x - (L.x - u * .55); if (u > 0 && u < 15 && Math.abs(v) < (u < 11 ? 4 : 2.2)) k *= .12; for (const [cx, cy, w, h] of [[470, 284, 30, 11], [496, 291, 24, 8]] as const) { const m = cy - y; if (m > 0 && m < h && Math.abs(x - (cx - m * .55)) < w / 2) k *= .15; } }
  else if (z < 10) for (const [cx, cy, w, h] of [[470, 284, 30, 11]] as const) if (Math.abs(x - (cx - (cy - Y) * .55)) < w / 2 && z < h - 6) k *= .3;
  const i = (y * G.w + x) * 4, v = Math.round(k * 255); soleil.data.set([v, v, v, 255], i);
}
savePng(soleil, `${OUT}.sun.png`);

// ── le ciel du matin, du côté opposé au soleil ──
const W = 520, H = 210, sky: Pixels = { w: W, h: H, data: new Uint8ClampedArray(W * H * 4) }, B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16 - .5);
const CIEL = ramp('5a78b4 6c8cc4 84a4d2 a0bcdc bcd0e0 d8dedc f0e0cc fcdcb8'), NUAGE = ramp('a8a4c4 c8bcd0 e8d4d4 fcecd8 fffaec');
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const b = B[(y & 3) * 4 + (x & 3)]!, v = (y / 150) ** 1.25 * .9 + (fbm(x * .006, y * .04, 12, 3) - .5) * .12; let col: Col = CIEL[Math.max(0, Math.min(7, Math.round(v * 7 + .8 * b)))]!;
  // de gros nuages ronds, éclairés de face, le ventre mauve
  const n = (yy: number) => fbm(x * .013 + 4, yy * .034, 40, 5) + fbm(x * .05, yy * .09, 41, 3) * .28 - .74 - Math.max(0, 60 - yy) * .0016, q = n(y); if (q > 0) { const dessus = Math.max(0, n(y) - n(y - 4)), dos = q - n(y + 6); col = NUAGE[Math.max(0, Math.min(4, Math.round(2.6 + dessus * 26 - q * 7 + dos * 10 + .9 * b)))]!; }
  sky.data.set([...col, 255], (y * W + x) * 4);
}
savePng(sky, `${OUT}.ciel.png`); saveSurface(p.s, OUT);
