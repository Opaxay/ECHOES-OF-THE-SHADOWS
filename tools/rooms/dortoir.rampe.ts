/** La rampe, dehors : un mur qui s'arrête net, une brèche pleine de soleil, un portail qui n'en laisse rien entrer. */
import { SOLEIL_DEHORS } from '../../src/levels/dehors.room';
import { RAMPE_GEO as G, rampeNord, rampeSud } from '../../src/levels/dortoir.room';
import { hex } from '../paint/kit';
import { M, clamp01, fbm, noise, rng, smooth, type Pinceau } from './dortoir.pinceaux';

const H = 280, Q = G.portail;
/** Jusqu'à quelle abscisse le mur monte à quelle hauteur. */
const CASSURE: readonly (readonly [number, number])[] = [[652, 171], [660, 176], [671, 137], [675, 141], [683, 103], [698, 88], [702, 53], [716, 37], [722, 20]];
/** Hauteur de ce qui reste debout du mur nord à cette abscisse : sert au dessin ET à l'ombre jetée. */
export function reste(x: number): number {
  // le mur s'est défait assise par assise : chaque bloc manquant laisse un redan de sa taille
  if (x < 640) return 999; const e = CASSURE.find(c => x < c[0]); if (e) return e[1] + (noise(x * .6, e[1], 5) - .5) * 3;
  if (x >= Q.x0) return 999; if (x > Q.x0 - 22) return Math.max(7, 58 - Math.floor((Q.x0 - x) / 7) * 17 + (noise(x * .3, 4, 2) - .5) * 5);
  const as = Math.floor(x / 15); return 6 + (noise(as * 2.3, 3, 12) > .62 ? 9 : noise(as * 2.3, 3, 12) > .4 ? 3 : 0) + (noise(x * .4, 1, 3) - .5) * 2.4;
}
const mil = Q.axe, naiss = Q.h1 - Q.r, bouche = (x: number, z: number) => (z <= naiss ? Math.abs(x + .5 - mil) - Q.r : Math.hypot(x + .5 - mil, z - naiss) - Q.r);

export function rampe(d: Pinceau) {
  const R = rng(9119), noir = hex('140c1c');
  // la chaussée : quatre rangs de dalles qui suivent la pente
  const rangs = [0, .27, .52, .77, 1], coupes = rangs.slice(1).map(() => { const l: number[] = []; for (let x = G.x0 - R.int(4, 30); x < G.x1 + 40; x += R.int(26, 44)) l.push(x); return l; });
  for (let x = G.x0; x < G.x1; x++) { const n = rampeNord(x), s = rampeSud(x); for (let y = n - 1; y < s; y++) {
    const v = clamp01((y - n) / (s - n)), r = rangs.findIndex((_, i) => v < (rangs[i + 1] ?? 2)), l = coupes[Math.min(3, r)]!, k = l.findIndex(c => c > x), g = r * 40 + k, haut = y - 1 < n + rangs[r]! * (s - n), joint = l.includes(x) || haut;
    const use = smooth(.42, .1, Math.abs(v - .55)); d.put(x, y, k % 3 === 0 ? M.dalleB : M.allee, .5 + (noise(g * 3.3, 1, 2) - .5) * .2 + (fbm(x * .07, y * .11, g, 3) - .5) * .28 + use * .1 - (joint ? .32 : 0), l.includes(x) ? -.6 : 0, joint ? .76 : 1, 0);
  } }
  // le rebord, puis le vide : la rue passe quelque part dessous
  for (let x = G.x0 - 16; x < G.x1; x++) { const s = rampeSud(x) - 4; for (let y = s; y < H; y++) { const k = y - s, j = (x + (k > 7 ? 13 : 0)) % 29 === 0; d.put(x, y, k < 6 ? M.taille : M.nuit, k === 0 ? .86 : k < 6 ? .46 - (k === 5 ? .2 : 0) - (j ? .24 : 0) + (noise(x * .15, k, 3) - .5) * .14 : .34 - (j ? .1 : 0), 0, k === 0 ? .9 : k < 6 ? 0 : .1, 0); } }
  // le mur : la suie monte du sol ; des éclats clairs, là où l'on a jeté des pierres
  const N = G.haut.n; d.appareil(G.x0 - 16, 722, N, 0, N, M.mur, R, { bw: 40, bh: 17, base: .5, inside: (x, z) => z < reste(x) });
  for (let z = 1; z < 150; z++) for (let x = G.x0 - 16; x < 722; x++) if (z < reste(x)) { const k = smooth(120, 0, z + (fbm(x * .035, z * .02, 21) - .5) * 130) * .8; if (k > .04) d.tint(x, N - z, noir, k); }
  for (let i = 0; i < 17; i++) {
    const x = R.int(G.x0 + 14, 660), z = Math.round(22 + R() * R() * 84), r = R.range(1.4, 3.4); for (let q = -4; q <= 4; q++) for (let k = -4; k <= 4; k++) { const e = Math.hypot(q, k * 1.25) + (noise(q * .8 + i * 9, k * .8, 6) - .5) * 3; if (e < r) d.put(x + q, N - z - k, M.enduit, .5 + (k - q) * .06 + R.range(-.08, .08), q / r * .5, k / r * .5, z + k); }
    for (let k = 1; k < 5 + r * 2; k++) if (noise(k * .9, i, 3) > .3) d.tint(x + Math.round((noise(k * .4, i, 8) - .5) * 5), N - z + Math.round(r) + k, noir, .5);
  }
  // la brèche : quelques assises, leurs cassures en pleine lumière
  for (let x = 722; x < Q.x0; x++) { const n = rampeNord(x), h = Math.round(reste(x)); for (let z = 1; z < h; z++) { const j = (x + Math.floor(z / 8) * 11) % 23 === 0 || z % 8 === 0; d.put(x, n - z, M.mur, .4 + (noise(Math.floor((x + Math.floor(z / 8) * 11) / 23), z >> 3, 5) - .5) * .2 + (fbm(x * .2, z * .2, 4) - .5) * .2 - (j ? .2 : 0), 0, 0, z); } for (let k = 0; k < 9; k++) d.put(x, n - h - k, M.taille, .6 - k * .03 + (noise(x * .3, k * .5, 8) - .5) * .3, 0, 1, h); }
  // le portail : une masse sans fenêtre, un cintre, et rien dedans
  const b = G.bas.n; d.appareil(Q.x0, G.x1, b, 0, b, M.mur, R, { bw: 52, bh: 21, base: .4, inside: (x, z) => bouche(x, z) >= 0 });
  for (let z = 1; z <= b; z++) for (const x of [Q.x0, Q.x0 + 1]) d.put(x, b - z, M.taille, .6 - (x - Q.x0) * .16 - (z % 21 === 0 ? .2 : 0), -.6, 0, z);
  d.bandeau(mil - Q.r - 18, mil + Q.r + 18, b + 2, 1, Q.h1 + 18, M.taille, bouche, 16, (x, z) => (z <= naiss ? (x < mil ? 100 : 0) + z / 15 : Math.atan2(z - naiss, x + .5 - mil) / Math.PI * 11 + 200), 41, .5);
  for (const [x0, x1] of [[mil - Q.r - 34, mil - Q.r - 16], [mil + Q.r + 16, mil + Q.r + 34]] as const) d.bloc(x0, x1, b - 6, b + 10, 0, 150, M.taille, R, { t: .46, pas: 99 }); // contreforts
  d.bloc(mil - Q.r - 38, mil + Q.r + 38, b - 8, b + 12, 150, 158, M.taille, R, { t: .5, pas: 31 });
  for (let sy = b - Q.h1; sy < b + 2; sy++) for (let x = mil - Q.r; x < mil + Q.r; x++) {
    const zf = b - sy; if (zf > 0 && bouche(x, zf) >= 0) continue; const k = sy - (b - Q.prof), e = -bouche(x, Math.max(1, zf)); // des marches qui s'enfoncent dans un bleu sans soleil
    if (k >= 0) { const m = Math.floor(k / 6), nez = k % 6 === 0; d.put(x, sy, M.allee, .06 + m * .075 + (nez ? .16 : 0) - smooth(9, 0, e) * .1 + (noise(x * .1, sy, 4) - .5) * .06, 0, nez ? .6 : 1, 0); } else { const v = smooth(0, 60, -k), g = .3 - v * .3 - Math.abs(x + .5 - mil) / Q.r * .1; d.put(x, sy, M.allee, Math.max(0, g) + (fbm(x * .08, sy * .08, 6) - .5) * .06, 0, 0, Math.max(1, zf - Q.prof)); d.setMat(x, sy, { emit: Math.max(0, .3 - v * .3) }); }
  }
  // gravats au pied de la cassure et du mur
  for (let i = 0; i < 24; i++) {
    const pres = i < 15, x = pres ? 690 + Math.round(R() * 70) : R.int(G.x0 + 20, 930), y = rampeNord(x) + 2 + Math.round(R() * R() * 14), w = pres ? R.int(3, 11) : R.int(2, 4), h = Math.max(2, Math.round(w * R.range(.5, .8))), pan = R.range(.3, .75);
    for (let u = 0; u < w; u++) { const haut = Math.round(h * (u < w * pan ? .55 + .45 * u / (w * pan) : 1 - .6 * (u - w * pan) / (w * (1 - pan)))); for (let v = 0; v < Math.max(1, haut); v++) d.put(x + u, y - v, M.taille, (u < w * pan ? .52 : .3) + (v >= haut - 1 ? .24 : 0) + (noise(u * .7, v * .7, i) - .5) * .14, u < w * pan ? -.5 : .55, v >= haut - 1 ? .7 : 0, v); for (let k = 1; k < 3; k++) if ((u + k) % 2) d.shade(x + u + 1, y + k, .6); }
  }
  for (let i = 0; i < 26; i++) { const x = R.int(700, 934); d.tuft(x, rampeNord(x) + R.int(1, 4), R, R.int(2, 4), R.int(2, 4), M.paille); }
}

/** À contre-jour, tout bord devant le ciel prend feu : on lui donne une normale vers le haut et le plein soleil. */
export function soleil(d: Pinceau, out: Uint8ClampedArray) {
  const g = d.s.geo.data, a = d.s.albedo.data, w = d.w, s = SOLEIL_DEHORS, vide = (x: number, y: number) => !a[(y * w + x) * 4 + 3];
  const bouchee = (x: number, y: number, z: number) => { const n = rampeNord(x), t = (y - n + 3) / -s.y; if (t <= 0) return false; const X = x + s.x * t; return z + s.z * t < reste(X); };
  for (let y = 0; y < H - 10; y++) for (let x = G.x0 - 16; x < G.x1; x++) {
    const i = y * w + x; if (vide(x, y)) continue; const z = d.zAt(x, y), wy = d.wyAt(x, y);
    if (z > 0 && ((y > 0 && vide(x, y - 1)) || ((vide(x + 1, y) || vide(x - 1, y)) && noise(x, y * .17, 8) > .3))) { g[i * 4] = 128; g[i * 4 + 1] = 250; out[i * 4] = 255; continue; }
    if (y >= rampeSud(x) - 1 || bouche(x, rampeNord(x) - y) < 0) continue;
    let n = 0; for (const [p, q] of [[-.4, -.4], [.4, -.4], [-.4, .4], [.4, .4]] as const) if (!bouchee(x + p, wy + q, z)) n++; out[i * 4] = Math.max(out[i * 4]!, n / 4 * 255);
  }
}
