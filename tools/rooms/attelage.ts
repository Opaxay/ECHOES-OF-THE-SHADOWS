/** Peintre du GRAND ÉTEIGNOIR. Cotes : src/levels/attelage.room.ts. Pays : plaine.ts. Lointains : attelage.loin.ts. La masse et la file sont des images du jeu : ici, seulement l'herbe qu'elles ont gardée verte. */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AIGUILLE, BANDE, BUTOIR, COULOIR, crete, FILE, FOYER, galbe, homme, LARGE, masse, MASSE, MAT, PASSAGE, RAIL, TALUS, TOURNE, TRAVERSE, virage, voieMorte } from '../../src/levels/attelage.room';
import type { Pixels } from '../../src/core/types';
import { type Mat, Painter, ramp, rng, savePng, saveSurface } from '../paint/kit';
import { inPoly } from '../../src/world/geom';
import { haleur } from './attelage.gens';
import { peindreCiel, peindreLoin, peindreRang } from './attelage.loin';
import { brins, herbe, lisere, Nuit, TERRE } from './plaine';
import { clamp01, fbm, noise, smooth } from './seuil.brushes';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '../../public/art/rooms');
const FER = ramp('140e20 2a2234 4a3c4c 7a6468 b89c8c f0dcb8'), BOIS = ramp('1a1222 2e2230 463440 5e4a50 7c6460'), BALLAST = ramp('3a2a38 5c4650 806468 a88880 ccb098');
const auSol = (x: number, y: number) => y >= crete(x) && (y < BANDE.y1 || x < COULOIR.w);

/** Une voie : traverses, ballast, deux rails ; `f(x)` : le décalage de la voie à cet x, `null` là où elle n'est pas. */
function rails(d: Painter, x0: number, x1: number, f: (x: number) => number, o: { rouille?: boolean; mort?: (x: number) => number } = {}) {
  const pose = (x: number, y: number, m: Mat, t: number, z = 0) => { if (auSol(x, y)) d.put(x, y, m, clamp01(t), 0, 1, z); };
  for (let x = x0; x < x1; x++) { const dy = f(x), usé = o.mort?.(x) ?? 0; for (let y = RAIL.nord - 9; y < RAIL.sud + 9; y++) { const Y = Math.round(y + dy), n = noise(x * .4, Y * .4, 4), b = Math.min(y - RAIL.nord + 9, RAIL.sud + 9 - y) / 6; if (n * Math.min(1, b + .3) > .34 + usé * .4) pose(x, Y, { ramp: BALLAST, dither: .7 }, .3 + (noise(x * .7, Y * .7, 9) - .4) * .8); } }
  for (let x = Math.ceil(x0 / 13) * 13; x < x1; x += 13) { const dy = f(x), biais = (f(x + 6) - f(x - 6)) / 12, j0 = RAIL.nord - 6, j1 = RAIL.sud + 6, s = x * 7.1, court = noise(s, 1, 3) * 3; if (noise(s, 2, 8) < .06 + (o.mort?.(x) ?? 0) * .7) continue; for (let y = j0 + court; y < j1 - court * .5; y++) for (let k = -3; k <= 3; k++) { const X = x + k - (y - (j0 + j1) / 2) * biais * .7, Y = y + dy; pose(Math.round(X), Math.round(Y), { ramp: BOIS, dither: .4 }, k === -3 ? .85 : k === 3 ? .1 : .42 + (noise(k * .9, y * .16, s) - .5) * .5); } }
  for (const r of [RAIL.nord, RAIL.sud]) for (let x = x0; x < x1; x++) { const Y = Math.round(r + f(x)), t = .56 + (noise(x * .09, r, 6) - .5) * .5; pose(x, Y - 1, { ramp: FER, emit: .05 }, o.rouille ? .62 : 1, 2); pose(x, Y, { ramp: FER }, t, 1); pose(x, Y + 1, { ramp: FER }, .12, 0); }
}
/** La tranchée par où la voie passe la crête : deux talus de terre fraîche, sombres du côté du passage, un fil de lumière à l'arête. */
function talus(d: Painter) {
  const { x: cx, creux, loin } = PASSAGE; for (let x = cx - loin; x <= cx + loin; x++) { const u = Math.abs(x - cx), haut = crete(x), pied = 184 + 9 * smooth(creux, 46, u) + (noise(x * .3, 4, 7) - .5) * 5, flanc = 1 - smooth(52, loin, u); if (u < creux - 2) continue;
    for (let y = haut; y < pied; y++) { const k = (y - haut) / Math.max(1, pied - haut), n = noise(x * .22 + y * .1, y * .5, 5) - .5, f = flanc * (1 - smooth(.55, 1, k)); if (f <= .04 || noise(x * .9, y * .9, 13) > f * 1.6) continue; d.put(x, y, { ramp: TERRE, dither: .7 }, clamp01(y - haut < 2 ? .95 : .10 + .30 * smooth(creux, 60, u) + .16 * k + n * .34), x < cx ? .5 : -.5, .3, Math.max(0, (pied - y) * .6)); } }
}
/** La voie s'en va : elle tourne, ses rails se rapprochent, et le ciel la prend. */
function tournant(d: Painter) {
  const pose = (x: number, y: number, m: Mat, t: number, z = 0) => { if (auSol(Math.round(x), Math.round(y))) d.put(Math.round(x), Math.round(y), m, clamp01(t), 0, 1, z); };
  const loinDe = (u: number) => 1 - .45 * u, N = 900; // ce qui s'éloigne rapetisse
  for (let i = 0; i <= N; i++) { const u = i / N, [a, b] = virage(u); for (let k = -.45; k < 1.45; k += .03) { const x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k, n = noise(x * .4, y * .4, 4); if (n * Math.min(1, (.95 - Math.abs(k - .5)) * 3) > .3) pose(x, y, { ramp: BALLAST, dither: .7 }, .3 + (noise(x * .7, y * .7, 9) - .4) * .8); } }
  for (let u = .02; u < 1; u += .078) for (let k = -.34; k <= 1.34; k += .02) { const L = 3 * loinDe(u); for (let e = -L; e <= L; e += .5) { const [a, b] = virage(Math.min(1, Math.max(0, u + e / 120))); pose(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, { ramp: BOIS, dither: .4 }, e < -L + .8 ? .85 : e > L - .8 ? .1 : .38 + (noise(e, k * 9, u * 90) - .5) * .5); } }
  for (const q of [0, 1] as const) for (let i = 0; i <= N; i++) { const p = virage(i / N)[q]; pose(p.x, p.y + 1, { ramp: FER }, .12); pose(p.x, p.y, { ramp: FER }, .6, 1); pose(p.x, p.y - 1, { ramp: FER, emit: .12 }, 1, 2); }
}
export function peindreAttelage() {
  const d = new Painter(LARGE.w, LARGE.h), nuit = new Nuit(LARGE.w, LARGE.h), R = rng(606), dans = (x: number, y: number) => auSol(x, y);
  // 1. le vert : mille ans d'ombre au même endroit
  const m0 = masse(0); nuit.couche(FOYER, m0.x, m0.y, MASSE.h, 104, (u, z) => Math.abs(u) <= (z < MASSE.levre ? MASSE.r : galbe(z)) + 1.4 * Math.sin(z * .9), dans, nuit.mobile);
  const h = haleur('attele_e'); for (let i = 0; i < FILE.n; i++) { const p = homme(0, i); nuit.couche(FOYER, p.x, p.y, 88, 30, (u, z) => { const x = h.ax + Math.round(u), y = h.ay - Math.floor(z); return z < 62 ? Math.abs(u) <= 23 : x >= 0 && y >= 0 && h.data[(y * h.w + x) * 4 + 3]! > 0; }, dans, nuit.mobile); }
  const mat = (u: number, z: number) => Math.abs(u) <= 2.4 || Math.hypot(u, z - MAT.h + 23) < 12.5 || (Math.abs(z - MAT.h + 44) < 1.6 && Math.abs(u) < 9); nuit.couche(FOYER, MAT.x, MAT.y, MAT.h, 14, mat, dans);
  const butoir = (u: number, z: number) => (Math.abs(Math.abs(u) - 11) < 3 && z < 30) || (z > 17 && z < 27 && Math.abs(u) < 17); nuit.couche(FOYER, BUTOIR.x, BUTOIR.y, 30, 18, butoir, dans);
  for (const t of TALUS) for (let y = 160; y < 270; y++) for (let x = PASSAGE.x - 120; x < PASSAGE.x + 140; x++) if (inPoly(t, x + .5, y + .5) && dans(x, y)) nuit.m[y * LARGE.w + x] = 1;
  // 2. le sol. Derrière la file, la terre : ils sont venus de l'ouest ; devant, personne n'est jamais passé
  const passe = (x: number, y: number) => { if (y > 250) return 0; const v = 200, l = 1 - smooth(homme(0, FILE.n - 1).x - 30, homme(0, FILE.n - 1).x + 40, x); return l <= 0 ? 0 : clamp01((1.25 - Math.abs(y - v - 4) / (25 + 9 * fbm(x * .02, 3, 5))) * 1.5 + (noise(x * .3, y * .3, 12) - .5) * .8) * l; };
  herbe(d, { x: 0, y: 0, w: LARGE.w, h: BANDE.y1 }, FOYER, crete, nuit, R, 640, dans, passe); herbe(d, { x: 0, y: BANDE.y1, w: COULOIR.w, h: LARGE.h - BANDE.y1 }, FOYER, () => crete(200), nuit, R, 640, dans, passe);
  // 3. la voie morte, puis la bonne par-dessus, l'aiguille, la tringle
  const jeune = (x: number) => smooth(1100, 1500, x) * .25 * (1 - smooth(1560, 1700, x)); // au bout, la voie est entière : c'est par là
  rails(d, AIGUILLE.x, AIGUILLE.x + 200, x => (voieMorte(x) ?? RAIL.sud) - RAIL.sud, { rouille: true, mort: x => .35 + .5 * smooth(AIGUILLE.x + 60, AIGUILLE.x + 200, x) });
  talus(d); rails(d, 0, TOURNE, () => 0, { mort: jeune }); tournant(d);
  for (let x = AIGUILLE.x + 26; x < AIGUILLE.levier.x; x++) { const y = AIGUILLE.tringle; d.put(x, y, { ramp: FER, emit: .04 }, .95, 0, 1, 3); d.put(x, y + 1, { ramp: FER }, .3, 0, .4, 2); if (((x - AIGUILLE.x) % 42) < 5) for (let k = 0; k < 7; k++) d.put(x, y - 2 + k, { ramp: BOIS }, k < 3 ? .8 : .3, 0, .8, Math.max(0, 4 - k)); }
  for (let y = RAIL.sud; y < AIGUILLE.tringle + 1; y++) for (let k = 0; k < 2; k++) d.put(AIGUILLE.x + 26 + k, y, { ramp: FER, emit: .04 }, k ? .3 : .9, 0, 1, 3);
  brins(d, 0, LARGE.w, crete, R);
  // 4. ce qui est debout
  const dresse = (x: number, y: number, H: number, g: number, f: (u: number, z: number) => readonly [Mat['ramp'], number] | null) => { for (let z = 0; z < H; z++) for (let u = -g; u <= g; u++) { const c = f(u, z); if (c) d.put(x + u, y - 1 - z, { ramp: c[0], dither: .5 }, clamp01(c[1]), u / g * .5, .1, z); } lisere(d, (i, j) => f(i - g, H - 1 - j) !== null, x - g, y - H, g * 2 + 1, H); };
  dresse(MAT.x, MAT.y, MAT.h, 14, (u, z) => { if (!mat(u, z)) return null; const disque = z > MAT.h - 38 && Math.hypot(u, z - MAT.h + 23); return disque !== false && disque < 12.5 ? [disque > 10.4 ? FER : BOIS, disque > 10.4 ? .5 : .3 + (noise(u * .2, z * .2, 3) - .5) * .4] : [FER, .3 + (u < 0 ? .16 : 0)]; });
  dresse(BUTOIR.x, BUTOIR.y, 30, 18, (u, z) => !butoir(u, z) ? null : z > 17 && z < 27 && Math.abs(u) < 17 ? [BOIS, .5 + (noise(u * .1, z * .7, 5) - .5) * .5] : [FER, .4]);
  // ce qui reste du chantier de la voie : deux traverses qu'on n'a pas posées, l'une sur l'autre
  const T = TRAVERSE, VIEUX_BOIS = ramp('1c1220 3a2632 5e4244 8a6654 b88e6a dcb888'), poutre = (cx: number, y0: number, z0: number, L: number, g: number) => { // une face, un dessus, deux bouts sciés, deux trous de tire-fond
    for (let u = -L; u <= L; u++) for (let k = 0; k < 13; k++) { const dessus = k > 6, z = z0 + Math.min(k, 7), y = y0 - (dessus ? k - 7 : 0), n = noise(u * .07 + g, k * .75, g) - .5, fil = noise(u * .16, k * 2.3 + g, g + 4) > .66 ? -.14 : 0, bout = L - Math.abs(u) < 2, trou = dessus && Math.abs(Math.abs(u) - L * .62) < 1.6 && Math.abs(k - 9.5) < 1.6; if ((u === -L || u === L) && (k === 0 || k === 12)) continue;
      d.put(cx + u, y - z, { ramp: VIEUX_BOIS, dither: .5 }, clamp01(trou ? .02 : (dessus ? k === 12 ? .96 : .66 : k === 0 ? .06 : k === 6 ? .5 : .28) + n * .34 + fil + (bout ? .1 : 0)), 0, dessus ? 1 : .15, z); } };
  for (let u = -T.l - 3; u <= T.l + 5; u++) for (let k = 0; k < 4; k++) if ((u + k) & 1 || k < 2) d.put(T.x + u, T.y + k, { ramp: VIEUX_BOIS }, 0, 0, 1, 0);
  poutre(T.x - 2, T.y, 0, T.l, 3); poutre(T.x + 3, T.y - 1, 7, T.l - 5, 8);
  // 5. le soleil : partout où rien de peint n'est couché
  const m: Pixels = { w: LARGE.w, h: LARGE.h, data: new Uint8ClampedArray(LARGE.w * LARGE.h * 4) }; for (let i = 0; i < LARGE.w * LARGE.h; i++) { m.data[i * 4 + 3] = 255; if (d.s.albedo.data[i * 4 + 3] && !nuit.m[i]) m.data[i * 4] = 255; }
  return { d, m };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const quoi = process.argv[2] ?? 'tout';
  if (quoi !== 'loin') { const { d, m } = peindreAttelage(); saveSurface(d.s, join(OUT, 'attelage')); savePng(m, join(OUT, 'attelage.sun.png')); }
  if (quoi !== 'sol') { savePng(peindreCiel(), join(OUT, 'attelage.ciel.png')); savePng(peindreLoin(), join(OUT, 'attelage.loin.png')); savePng(peindreRang(), join(OUT, 'attelage.rang.png')); }
}
