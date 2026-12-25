/** Second décor d'essai : `npx tsx labs/assets/plateau-room.ts`. Un grand écran clair, puis des rangées de tas peints et trois maisons : ce que des lampes qui bougent doivent animer. */
import { hex, noise, Painter, RAMPS, rng, saveSurface, type Mat } from '../../tools/paint/kit';

const W = 1300, H = 560, WALL = 200, R = rng(7), p = new Painter(W, H);
const floor: Mat = { ramp: RAMPS.bois, dither: .4 }, wall: Mat = { ramp: RAMPS.pierre, dither: .4, screen: 1 }, wood: Mat = { ramp: RAMPS.boisGris, dither: .4 };

for (let y = WALL; y < H; y++) for (let x = 0; x < W; x++) { const lame = y / 14 | 0, joint = y % 14 === 0 || (x + lame * 97) % 170 === 0; p.put(x, y, floor, joint ? .2 : .44 + (noise(x * .02 + lame * 9, lame * 5, 3) - .5) * .3 + (noise(x * .2, y * .9, 4) - .5) * .1, 0, 1, 0); }
p.masonry(0, W, WALL, WALL, wall, R, { brickW: 34, brickH: 17, base: .58, vary: .08 });
// la toile : claire, tendue, presque unie
for (let x = 40; x < 540; x++) for (let z = 4; z < 168; z++) { const f = Math.sin(x * .05) * .3 + Math.sin(x * .17 + 1) * .12; p.put(x, WALL - z, { ramp: RAMPS.drap, dither: .4, screen: 1 }, .68 + f * .07 + (z > 164 || z < 6 ? -.2 : 0), f * .3, 0, z); }

/** Un tas : un petit dôme de tissus et de bois. */
function tas(cx: number, cy: number, rx: number, h: number, seed: number) {
  const ry = rx * .55, mats: Mat[] = [{ ramp: RAMPS.brique, dither: .4 }, wood, { ramp: RAMPS.drap, dither: .4 }, { ramp: RAMPS.pierreFroide, dither: .4 }];
  for (let y = -ry; y <= ry; y += .5) for (let x = -rx; x <= rx; x++) {
    const d = (x / rx) ** 2 + (y / ry) ** 2; if (d > 1) continue; const z = Math.round(h * Math.sqrt(1 - d) * (.82 + .3 * noise(x * .22 + seed, y * .3, seed)));
    for (let k = y > ry * .1 ? 0 : z; k <= z; k++) p.put(cx + x, Math.round(cy + y) - k, mats[Math.floor(noise(x * .16 + seed * 3, (y + k) * .16, seed) * 5.2) % 4]!, .35 + .35 * (k / h) + (noise(x * .5, k * .5, seed) - .5) * .3, x / rx * .8, .25 + .6 * (k / h), k);
  }
}
const lieux: [number, number, number, number, number][] = [];
for (let r = 0; r < 4; r++) for (let i = 0; i < 17; i++) lieux.push([600 + i * 40 + R.int(-6, 7) + (r % 2) * 18, 226 + r * 44 + R.int(-4, 5), R.int(8, 14), R.int(12, 27), r * 31 + i]);
for (const t of lieux.sort((a, b) => a[1] - b[1])) tas(...t);

/** Une maison vue de face : façade sud au pied y, toit qui part en arrière. */
function maison(x0: number, x1: number, y: number, h: number, seed: number) {
  const mur: Mat = { ramp: seed % 2 ? RAMPS.brique : RAMPS.pierre, dither: .4, screen: 1 }, toit: Mat = { ramp: RAMPS.brique, dither: .4 };
  for (let k = 0; k < 34; k++) for (let x = x0 - 3; x < x1 + 3; x++) { for (const z of [h + (k >> 1), h + (k + 1 >> 1)]) p.put(x, y - k - z, toit, (k % 5 === 0 ? .2 : .42) + (noise(x * .3, k, seed) - .5) * .2, 0, .8, z); }
  for (let x = x0; x < x1; x++) for (let z = 0; z < h; z++) p.put(x, y - z, mur, .5 + (z % 9 === 0 || (x + (z / 9 | 0) * 7) % 16 === 0 ? -.14 : 0) + (noise(x * .1, z * .1, seed) - .5) * .16, 0, 0, z);
  for (let w = x0 + 12; w < x1 - 16; w += 26) for (let z = 20; z < Math.min(h - 6, 36); z++) for (let x = w; x < w + 11; x++) p.put(x, y - z, { ramp: [hex('0a0814'), hex('16132c')], screen: 0 }, .3, 0, 0, z);
}
for (let y = 408; y < H; y++) for (let x = 0; x < W; x++) p.put(x, y, { ramp: RAMPS.pierre, dither: .4 }, (y % 11 === 0 || (x + (y / 11 | 0) * 9) % 21 === 0 ? .28 : .46) + (noise(x * .1, y * .2, 8) - .5) * .2, 0, 1, 0);
maison(60, 170, 440, 58, 1); maison(236, 300, 470, 74, 2); maison(380, 520, 446, 50, 3); maison(120, 190, 520, 44, 4);
for (const x of [210, 340, 560, 330]) for (let z = 0; z < 46; z++) for (let i = -1; i < 2; i++) p.put(x + i, 500 - z, wood, .5 - i * .15, i * .7, 0, z);
saveSurface(p.s, new URL('./plateau', import.meta.url).pathname);
