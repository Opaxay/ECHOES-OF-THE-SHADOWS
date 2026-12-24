/** Décor du bac à sable : sobre, mais dans la même matière que le jeu. npx tsx tools/rooms/sandbox.ts */
import { Painter, RAMPS, hex, noise, preview, rng, savePng, saveSurface } from '../paint/kit';
import { SANDBOX_GEO as G } from '../../src/levels/sandbox';

const R = rng(77), p = new Painter(G.w, G.h), stone = { ramp: RAMPS.pierre, dither: .5 }, cold = { ramp: RAMPS.pierreFroide, dither: .5 }, wood = { ramp: RAMPS.bois, dither: .4 }, water = { ramp: RAMPS.eau, dither: .6, wet: 1 }, iron = { ramp: RAMPS.bronze, dither: .3 };
const inCanal = (x: number) => x >= G.canal.x0 && x < G.canal.x1;

// sol : dalles usées à l'ouest, terre battue à l'est
p.slabs({ x: 0, y: G.wallY, w: G.w, h: G.h - G.wallY }, stone, R, { size: 40, base: .47, vary: .09, crack: .3, inside: x => !inCanal(x) });
for (let i = 0; i < 26; i++) { const x = R.range(20, G.w - 20), y = R.range(G.wallY + 14, G.h - 20); if (!inCanal(x)) p.stain(x, y, R.range(14, 46), R.range(7, 18), hex(R.pick(['24283c', '3a2030', '1c4448'])), .34, i, .25); }
p.stain(333, 317, 34, 14, hex('122038'), .8, 91, 1);
// canal noir : berges hautes, eau basse
for (let y = G.wallY; y < G.h; y++) for (let x = G.canal.x0; x < G.canal.x1; x++) { const e = Math.min(x - G.canal.x0, G.canal.x1 - 1 - x), n = noise(x * .07, y * .22, 4) * .5 + noise(x * .2, y * .5, 9) * .3; if (e < 4) p.put(x, y, cold, .2 + e * .03, x < 400 ? .7 : -.7, .3, 0); else p.put(x, y, water, .08 + n * .34 + (n > .62 ? .16 : 0), 0, 1, 0); }
for (const x of [G.canal.x0 - 5, G.canal.x1]) for (let y = G.wallY; y < G.h; y++) for (let i = 0; i < 5; i++) p.put(x + i, y, cold, .6 + (y % 23 === 0 ? -.3 : 0) + (i === 0 || i === 4 ? -.16 : 0) + noise(x + i, y * .3, 3) * .16, 0, 1, 0);

// mur nord
p.masonry(0, G.w, G.wallY, G.wallH, { ...stone, ramp: RAMPS.brique }, R, { brickW: 27, brickH: 12, base: .52 });
for (let y = 0; y < G.wallY - G.wallH; y++) for (let x = 0; x < G.w; x++) p.put(x, y, cold, .04 + noise(x * .05, y * .1, 2) * .06, 0, 0, Math.min(255, G.wallY - y));
p.ledge(0, G.w, G.wallY, 0, 6, cold, .5); p.ledge(0, G.w, G.wallY, G.wallH - 7, G.wallH, cold, .52);
for (let i = 0; i < 14; i++) p.stain(R.range(20, G.w - 20), G.wallY - R.range(10, 100), R.range(10, 34), R.range(12, 40), hex(R.pick(['2a1c34', '1c4448', '35244f'])), .36, 200 + i);
for (let i = 0; i < 12; i++) p.vine(R.int(20, G.w - 20), G.wallY, G.wallH - 6, R.int(14, 52), R);
p.contact(0, G.w, G.wallY, 9, .5);

// galerie et bout d'échelle
for (let x = G.gallery.x0; x < G.gallery.x1; x++) { for (let z = G.gallery.z; z < G.gallery.z + 26; z++) p.put(x, G.wallY - z, cold, .05 + noise(x * .2, z * .2, 8) * .05, 0, 0, z); for (let d = 0; d < 6; d++) p.put(x, G.wallY - G.gallery.z - 1 + d, cold, .78 - d * .03 - (x % 19 === 0 ? .25 : 0), 0, 1, G.gallery.z); for (let z = G.gallery.z - 8; z < G.gallery.z - 5; z++) p.put(x, G.wallY - z, cold, .3, 0, -.2, z); }
for (let z = G.ladder.z0; z < G.gallery.z + 4; z++) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) p.put(G.ladder.x + s * (G.ladder.half - 1) - (s > 0 ? 2 : 0) + i, G.wallY - z, wood, .55 - i * .1 + (z - G.ladder.z0 < 2 ? .3 : 0), s * .4, 0, z);
for (let z = G.ladder.z0 + 6; z < G.gallery.z; z += 10) for (let x = G.ladder.x - G.ladder.half + 2; x < G.ladder.x + G.ladder.half - 1; x++) { p.put(x, G.wallY - z, wood, .72, 0, .6, z); p.put(x, G.wallY - z + 1, wood, .4, 0, 0, z - 1); }

// porte de l'est
for (let x = -G.door.half - 5; x <= G.door.half + 5; x++) for (let z = 0; z < G.door.h + 6; z++) {
  const X = G.door.x + x, Y = G.wallY - z, frame = Math.abs(x) > G.door.half || z >= G.door.h;
  if (frame) p.put(X, Y, cold, .6 - (z % 15 === 0 ? .25 : 0), Math.sign(x) * .3, 0, z); else { const plank = ((x + 40) % 8) === 0, band = z === 14 || z === 15 || z === 50 || z === 51; p.put(X, Y, band ? iron : { ...wood, screen: 1 }, band ? .4 : (plank ? .16 : .44) + noise(x * .8, z * .08, 6) * .2, 0, 0, z); }
}
// roue de la passerelle, scellée au mur
for (let a = 0; a < 360; a += 2) for (const r of [13, 14, 15]) { const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180); p.put(G.wheel.x + c * r, G.wallY - 30 - s * r, iron, .5 + s * .2, c * .4, s * .4, 30 + s * r); }
for (let k = 0; k < 6; k++) for (let r = 0; r < 13; r++) { const a = k * Math.PI / 3 + .3; p.put(G.wheel.x + Math.cos(a) * r, G.wallY - 30 - Math.sin(a) * r, iron, .45, 0, .2, 30 + Math.sin(a) * r); }

// table
const T = G.table; p.contact(T.x0 - 3, T.x1 + 3, T.y1, 6, .45);
for (let x = T.x0; x < T.x1; x++) { for (let z = 0; z < T.h; z++) { const leg = x < T.x0 + 5 || x >= T.x1 - 5; if (leg || z > T.h - 6) p.put(x, T.y1 - z - 1, wood, leg ? .4 : .34, 0, 0, z); else p.shade(x, T.y1 - z - 1, .32); } for (let y = T.y0; y < T.y1; y++) p.put(x, y - T.h, wood, .62 + noise(x * .07, y * .6, 5) * .16 - ((y - T.y0) % 8 === 0 ? .22 : 0) - (y === T.y1 - 1 ? -.14 : 0), 0, 1, T.h); }

// corde et perches du drap (la toile elle-même est dessinée par le moteur)
for (const x of [G.cloth.x0 - 3, G.cloth.x1 + 1]) for (let z = 0; z < G.cloth.z1 + 6; z++) for (let i = 0; i < 2; i++) p.put(x + i, G.cloth.y - z, wood, .5 - i * .16, i ? .4 : -.4, 0, z);
const cloth = { ramp: RAMPS.drap, dither: .5, screen: 1 };
for (let x = G.cloth.x0; x < G.cloth.x1; x++) { const w = Math.sin(x * .32) * .5 + Math.sin(x * .11 + 1) * .5, hem = G.cloth.z0 + Math.round(Math.sin(x * .19) * 1.4); for (let z = hem; z < G.cloth.z1; z++) p.put(x, G.cloth.y - z, cloth, .58 + w * .09 + noise(x * .1, z * .05, 7) * .12 - (z > G.cloth.z1 - 3 ? .2 : 0) - (z === hem ? .22 : 0), Math.cos(x * .32) * .3, 0, z); }

for (const q of G.pillars) { p.contact(q.x - 16, q.x + 16, q.y + 6, 5, .5); p.column(q.x, q.y, G.pillarR, G.pillarH, cold, q.x, { broken: q.x > 400 }); }
for (let i = 0; i < 40; i++) { const x = R.int(20, G.w - 20); if (!inCanal(x)) p.tuft(x, R.chance(.6) ? G.wallY + 2 : R.int(G.wallY + 20, G.h - 18), R, 4, 5); }
// bord sud et côtés : hors champ, noyés dans le noir
for (let y = G.wallY; y < G.h; y++) for (let x = 0; x < G.w; x++) { const e = Math.min(x, G.w - 1 - x); if (e < 18 || y >= G.h - 14) { p.put(x, y, cold, .06, 0, .4, 0); } }

saveSurface(p.s, 'public/art/rooms/sandbox');
if (process.argv[2]) savePng(preview(p.s, [{ x: 150, y: 220, z: 18, r: 170, c: [255, 180, 90] }, { x: 330, y: 226, z: 21, r: 130, c: [255, 150, 70] }, { x: 660, y: 300, z: 21, r: 160, c: [255, 150, 70] }]), process.argv[2], 1);
