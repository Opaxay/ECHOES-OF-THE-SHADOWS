/** Décor de l'accueil : un grand mur nu au crépuscule, fait pour qu'on y voie des ombres. `npx tsx tools/rooms/accueil.ts [aperçu.png]` */
import { ACCUEIL_GEO as G, crete } from '../../src/levels/accueil.room';
import type { Pixels } from '../../src/core/types';
import { fbm, hex, noise, Painter, preview, ramp, rng, savePng, saveSurface, type Col } from '../paint/kit';

const OUT = 'public/art/rooms/accueil', R = rng(1207), p = new Painter(G.w, G.h), Y = G.wallY;
const stone = { ramp: ramp('2a2140 46365e 6a4e74 927080 bc9a92 e6cfb4'), dither: .5 }, slab = { ramp: ramp('221c38 3c3254 5c4c6c 80687c a88c8c d4baa4'), dither: .5 };
const CIEL = ramp('120c2c 1e1240 35184f 55205c 82305e b04852 d8683e f09040 ffc060 ffe49c');

// ── le dallage ──
for (let y = Y, h = 7; y < G.h; y += h, h += 3) for (let x = -R.int(0, 60); x < G.w;) {
  const w = Math.round((44 + h * 4.2) * R.range(.7, 1.35)), t0 = .47 + R.range(-.09, .09), s = R.int(0, 9999);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const X = x + i, Y0 = y + j, ecorne = noise(X * .3, Y0 * .4, s) > .74 ? 1 : 0; let t = t0 + (fbm(X * .09, Y0 * .2, s) - .5) * .36, nx = 0, nz = 1;
    if (j === 0 || i === 0 || (i === 1 && ecorne)) t = .08; else if (j === 1) { t += .18; nz = .9; } else if (j === h - 1) t -= .12; else if (i === 1) { nx = -.3; nz = .94; }
    if (X >= 0 && X < G.w && Y0 < G.h) p.put(X, Y0, slab, t, nx, nz, 0);
  }
  if (R.chance(.3)) { let cx = x + R.int(4, Math.max(5, w - 4)); for (let k = 1; k < h; k++) { p.shade(cx, y + k, .45); p.shade(cx + 1, y + k, 1.15); cx += R.int(-2, 2); } }
  x += w;
}
for (let i = 0; i < 16; i++) p.stain(R.range(0, G.w), R.range(Y + 8, G.h), R.range(20, 60), R.range(7, 16), hex(R.pick(['1c1636', '2a1c34', '1c3440'])), .4, 40 + i, .3);

// ── le mur : grandes assises, presque nu là où vivront les ombres ──
// appareil de ruine : des assises inégales, de très longues pierres et des petites, le mortier parti par endroits
for (let z1 = 200, rang = 0; z1 > 12; rang++) {
  const h = Math.min(z1 - 12, R.pick([9, 11, 13, 13, 15, 18])), z0 = z1 - h;
  for (let x = -R.int(0, 40); x < G.w;) {
    const w = Math.round(R.pick([14, 20, 26, 32, 40, 54]) * (h > 13 ? 1.15 : 1)), t0 = .56 + R.range(-.075, .075), s = R.int(0, 9999), bombe = R.range(-.12, .12), creux = R.chance(.05);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const X = x + i, Z = z1 - j - 1; if (X < 0 || X >= G.w || Z >= crete(X) - (noise(X * .3, Z * .3, 3) > .66 ? 2 : 0)) continue;
      const usure = noise(X * .22, Z * .22, s), joint = j === 0 || i === 0 || ((j === 1 || i === 1 || j === h - 1 || i === w - 1) && usure > .78);
      let t = t0 + (fbm(X * .1, Z * .13, s) - .5) * .34, nx = bombe * (i / w - .5) * 2, nz = bombe * .3;
      if (creux) { t -= .3; nz = -.2; } else if (joint) t -= .26; else if (j === 1) { t += .1; nz = .4; } else if (j === h - 1) { t -= .07; nz = -.3; } else if (i === 1) nx = -.4; else if (i === w - 1) nx = .4;
      p.put(X, Y - Z, { ...stone, screen: 1 }, t, nx, nz, Z);
    }
    x += w;
  }
  z1 = z0;
}
for (let y = 0; y < Y; y++) for (let x = 0; x < G.w; x++) { const z = Y - y; if (z >= crete(x) || !p.s.albedo.data[(y * G.w + x) * 4 + 3]) continue; const v = fbm(x * .012, z * .02, 8, 4), u = fbm(x * .05, z * .012, 31, 3); if (v > .5) p.shade(x, y, 1 - (v - .5) * 1.1); if (u > .58) p.tint(x, y, hex('2a1c44'), (u - .58) * 1.5); p.shade(x, y, .8 + .2 * Math.min(1, z / 26)); }
// coulures sous la crête, humidité au pied
for (let i = 0; i < 26; i++) { const x = R.int(4, G.w - 4), top = crete(x), l = R.int(20, 74); for (let k = 0; k < l; k++) for (let j = 0; j < 3; j++) if (R.chance(.75 * (1 - k / l))) p.shade(x + j + Math.round(noise(k * .1, i, 5) * 3), Y - top + k, .82); }
p.ledge(0, G.w, Y, 0, 10, { ...stone, screen: 1 }, .46); p.ledge(0, G.w, Y, 10, 13, { ...stone, screen: 1 }, .56); p.contact(0, G.w, Y, 11, .42);
// deux grandes lézardes, loin de l'axe
for (const [x0, z0, n, d] of [[92, 170, 96, .35], [506, 160, 80, -.5], [250, 184, 40, .3]] as const) { let x = x0; for (let k = 0; k < n; k++) { x += d * R.range(.2, 2) + R.range(-1, 1); const y = Y - z0 + k; p.shade(x, y, .34); p.shade(x + 1, y, .5); p.shade(x + 2, y, 1.2); if (R.chance(.07)) { let u = x; for (let q = 0; q < 14; q++) { u += Math.sign(d) * -1; p.shade(u, y + (q >> 1), .45); } } } }
// ── la crête : un fil de feu, d'autant plus vif que le soleil est derrière ──
for (let x = 0; x < G.w; x++) {
  let y = 0; while (y < Y && !p.s.albedo.data[(y * G.w + x) * 4 + 3]) y++;
  const near = Math.exp(-(((x - G.cam.x * .8 - G.lueur.x) / 120) ** 2)), c = CIEL[near > .75 ? 8 : near > .42 ? 7 : near > .16 ? 6 : near > .05 ? 5 : 4]!;
  for (let k = 0; k < 2; k++) { p.tint(x, y + k, c, 1); p.setMat(x, y + k, { emit: (k ? .22 : .5) * (.35 + .65 * near), screen: 0 }); }
  for (let k = 2; k < 9; k++) p.shade(x, y + k, .72 + k * .03);
}
for (let x = 1; x < G.w; x++) if (crete(x) !== crete(x - 1)) { const lo = Math.min(crete(x), crete(x - 1)), hi = Math.max(crete(x), crete(x - 1)), X = crete(x) > crete(x - 1) ? x : x - 1; for (let z = lo; z < hi; z++) { p.tint(X, Y - z, CIEL[6]!, .85); p.setMat(X, Y - z, { emit: .2 }); } }
// lierre, herbes et pierres tombées
for (let i = 0; i < 34; i++) { const x = R.chance(.72) ? R.pick([R.int(4, 120), R.int(470, G.w - 4)]) : R.int(4, 280); p.vine(x, Y, crete(x) - 2, R.int(12, x < 120 || x > 470 ? 92 : 26), R); }
for (let i = 0; i < 60; i++) p.tuft(R.int(6, G.w - 6), R.chance(.7) ? Y + 3 : R.int(Y + 18, G.h - 6), R, 4, R.int(4, 8));
const bloc = (cx: number, y: number, w: number, h: number, d: number, s: number) => { p.contact(cx - w / 2 - 3, cx + w / 2 + 3, y, 5, .4); for (let i = 0; i < w; i++) { const x = cx - w / 2 + i, e = i < 1 || i > w - 2, cut = Math.floor(noise(i * .3, s, s) * 3); for (let z = 0; z < h - cut; z++) p.put(x, y - z, stone, .5 + (fbm(x * .2, z * .2, s) - .5) * .3 - (e ? .2 : 0), (i / w - .5) * .5, 0, z); for (let q = 0; q < d; q++) p.put(x, y - h + cut - q, stone, .72 - q * .02 + (noise(x * .3, q * .5, s) - .5) * .2, 0, 1, h - cut); } };
bloc(486, 286, 34, 12, 8, 3); bloc(517, 292, 26, 9, 7, 5); bloc(503, 281, 22, 22, 7, 9); bloc(62, 283, 30, 11, 8, 7); bloc(36, 290, 22, 8, 6, 11);

// ── le ciel arrêté, derrière ──
const W = 520, H = 200, sky: Pixels = { w: W, h: H, data: new Uint8ClampedArray(W * H * 4) }, B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16 - .5);
const pose = (x: number, y: number, c: Col) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (Math.round(y) * W + Math.round(x)) * 4; sky.data.set([...c, 255], i); };
const S = G.lueur, K = CIEL.length - 1, PLAINE = ramp('160e2c 28163c 44204c 6e2c50 a24648 d87440 ffb860');
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const b = B[(y & 3) * 4 + (x & 3)]!, dx = x - S.x;
  if (y >= S.horizon) { // la plaine, au loin, et la traînée du soleil
    const q = (y - S.horizon) / 60, v = .34 - q * .3 + .62 * Math.exp(-((dx / (16 + q * 46)) ** 2)) * (1 - q * .55) + (noise(x * .05, y * .6, 14) - .5) * .22 + .3 * Math.max(0, 1 - q * 14);
    pose(x, y, PLAINE[Math.max(0, Math.min(6, Math.round(v * 6 + .7 * b)))]!); continue;
  }
  const d = Math.hypot(dx * .62, (y - S.y) * 1.1), strate = (yy: number) => fbm(x * .007 + 9, yy * .07 + Math.sin(x * .01) * .5, 21, 4) + fbm(x * .024, yy * .2, 25, 3) * .26 - .66;
  let v = .03 + (y / 104) ** 1.8 * .36 + .68 * Math.exp(-d / 40); const n = strate(y), feu = Math.exp(-d / 70);
  if (n > 0) v = strate(y + 2.5) <= 0 ? v + .1 + .16 * feu : v - (.05 + Math.min(.1, n * .5)) * (1 - feu);
  pose(x, y, CIEL[Math.max(0, Math.min(K, Math.round(v * K + .85 * b)))]!);
  // le disque, barré par deux nuages qui n'ont pas fini de passer
  const r = Math.hypot(dx + .5, y - S.y + .5); if (r < S.r && !((y === S.y - 9 && dx > -14 && dx < 40) || (y === S.y + 4 && dx < 18))) pose(x, y, r > S.r - 1.4 ? hex('ffb454') : r > S.r - 4.5 + b * 2 ? hex('ffd67c') : hex('fff2cc'));
}
// quelques étoiles qui n'ont pas eu le temps de partir
for (let i = 0; i < 46; i++) { const x = R.int(0, W), y = Math.floor(R() ** 1.5 * 64); if (Math.hypot(x - S.x, (y - S.y) * 1.3) < 120) continue; pose(x, y, hex(R.chance(.3) ? 'ffe0c0' : '8a6a9c')); }
savePng(sky, `${OUT}.ciel.png`); saveSurface(p.s, OUT);
if (process.argv[2]) savePng(preview(p.s, [{ x: G.hero.x, y: G.hero.y, z: 16, r: 250, c: [255, 180, 92] }], { crop: { ...G.cam, w: 480, h: 270 } }), process.argv[2], 2);
