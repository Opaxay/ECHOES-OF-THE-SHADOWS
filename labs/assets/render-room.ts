/** Décor d'essai du banc de rendu : `npx tsx labs/assets/render-room.ts`. Une salle qui montre chaque effet, pas un lieu du jeu. */
import { fbm, hex, noise, Painter, RAMPS, rng, savePng, saveSurface, type Mat } from '../../tools/paint/kit';

const W = 720, H = 430, WALL = 176, R = rng(41), p = new Painter(W, H);
const stone: Mat = { ramp: RAMPS.pierre, dither: .5 }, wall: Mat = { ramp: RAMPS.pierre, dither: .5 }, cold: Mat = { ramp: RAMPS.pierreFroide, dither: .5 }, wood: Mat = { ramp: RAMPS.bois, dither: .4 };

p.slabs({ x: 0, y: WALL, w: W, h: H - WALL }, stone, R, { size: 40, base: .5, vary: .09 });
p.masonry(0, W, WALL, WALL, wall, R, { brickW: 30, brickH: 15, base: .5, vary: .1 });
for (let i = 0; i < 26; i++) p.stain(R.int(0, W), R.int(WALL + 10, H), R.int(14, 50), R.int(8, 24), hex(R.pick(['24283c', '3a3040', '1c4448'])), .35, i + 90);
for (let i = 0; i < 9; i++) p.stain(R.int(0, W), R.int(10, WALL - 20), R.int(10, 34), R.int(20, 60), hex('2a1c34'), .4, i + 40);
p.ledge(0, W, WALL, 0, 9, stone, .5); p.ledge(0, W, WALL, 128, 134, stone, .56);

// arche noire
for (let x = -26; x <= 26; x++) for (let z = 0; z < 92; z++) {
  const top = 62 + Math.sqrt(Math.max(0, 1 - (x / 26) ** 2)) * 26, in_ = 44 + Math.sqrt(Math.max(0, 1 - (x / 18) ** 2)) * 26;
  if (z > top) continue; const X = 612 + x;
  if (Math.abs(x) <= 18 && z < in_) p.put(X, WALL - z, { ramp: [hex('07060f'), hex('0a0814')], screen: 0 }, .2, 0, 0, z);
  else p.put(X, WALL - z, stone, .55 + ((z % 13 === 0 || (z > 60 && Math.abs(x) % 9 === 0)) ? -.3 : 0) + (noise(X * .3, z * .3, 7) - .5) * .2, x < 0 ? -.4 : .4, .1, z);
}
// piliers
p.column(92, 226, 13, 150, cold, 3); p.column(536, 262, 12, 74, cold, 8, { broken: true });
p.contact(74, 111, 233, 6); p.contact(520, 553, 268, 6);

// drap tendu sur sa corde, plan y = 246
const CY = 246, CX0 = 300, CX1 = 424;
for (let x = CX0 - 10; x < CX1 + 10; x++) p.put(x, CY - 98 + Math.round(Math.sin((x - CX0 + 10) / (CX1 - CX0 + 20) * Math.PI) * 2), wood, .5, 0, .5, 98);
for (const x of [CX0 - 11, CX1 + 10]) for (let z = 0; z < 106; z++) { p.put(x, CY - z, wood, .55, -.5, 0, z); p.put(x + 1, CY - z, wood, .38, .5, 0, z); }
for (let x = CX0; x < CX1; x++) {
  const u = x - CX0, fold = Math.sin(u * .23 + Math.sin(u * .07) * 2) * .6 + Math.sin(u * .61) * .25, hem = 9 + Math.round(noise(u * .13, 0, 5) * 5);
  for (let z = hem; z < 96; z++) { const k = fold * (1 - z / 130); p.put(x, CY - z, { ramp: RAMPS.drap, dither: .5, screen: 1 }, .62 + k * .16 + (fbm(x * .06, z * .06, 3) - .5) * .2 - (z < hem + 2 ? .22 : 0), k * .5, 0, z); }
}
p.stain(388, CY - 40, 12, 18, hex('8a5a50'), .5, 77);

// bassin d'eau noire et flaques
for (let y = 330; y < 420; y++) for (let x = 150; x < 420; x++) {
  const d = Math.hypot((x - 280) / 118, (y - 374) / 36) + (noise(x * .05, y * .08, 9) - .5) * .06; if (d > 1.09) continue;
  if (d > .985) p.put(x, y, cold, .62 + (noise(x * .4, y * .4, 2) - .5) * .3 - (d > 1.07 ? .3 : 0), (x - 280) / 200, .92, 0);
  else p.put(x, y, { ramp: RAMPS.eau, dither: .6, wet: 1 }, d > .94 ? .06 : .16 + noise(x * .04, y * .12, 4) * .2, 0, 1, 0);
}
for (const [x, y, rx, ry] of [[470, 306, 34, 12], [560, 350, 44, 15], [210, 268, 26, 8], [660, 290, 30, 10]] as const) p.stain(x, y, rx, ry, hex('241828'), .55, x, .62);

for (let i = 0; i < 46; i++) { const x = R.int(0, W), y = R.chance(.6) ? WALL + R.int(0, 3) : R.int(WALL + 12, H - 6); if (Math.hypot((x - 280) / 140, (y - 374) / 52) > 1 && !(x > 280 && x < 444 && y < 252)) p.tuft(x, y, R, R.int(3, 6), 6); }
for (const x of [150, 158, 168, 462, 470, 700]) p.vine(x, WALL, 175, R.int(30, 78), R);
saveSurface(p.s, new URL('./render', import.meta.url).pathname);

// masque du soleil : deux lames rasantes tombées d'ouvertures hautes, qui commencent sur le mur
const sun = { w: W, h: H, data: new Uint8ClampedArray(W * H * 4) };
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 4, u = y < WALL ? x - 20 - (y - WALL) * .35 : x - 20 - (y - WALL) * 1.55; let k = 0;
  for (const [a, b] of [[-190, -120], [-96, -66], [470, 520]] as const) if (u > a && u < b && (y > WALL - 60 || y < WALL - 130)) k = 1;
  sun.data[i] = k * 255; sun.data[i + 3] = 255;
}
savePng(sun, new URL('./render.sun.png', import.meta.url).pathname);
