/** Les allées : dallage poli par les pas, râteliers de bois chargés de lampes, piliers de part et d'autre de la grille, seuil, et au bout la seule baie sur le dehors. */
import { LAMPES_GEO as G, LAMPES_SPRITES } from '../../src/levels/lampes.room';
import { ramp } from '../paint/kit';
import { M, Pinceau, clamp01, fbm, lampe, noise, rng, smooth } from './lampes.pinceaux';

const N = G.nord, S = G.sud, E = G.ruelle.x0;
/** où l'on marche depuis toujours : le milieu de chaque allée */
const PISTES = [N + 36, 427, 496];
export function allee(d: Pinceau) {
  const R = rng(512);
  for (let y = N; y < G.h;) { const h = y + 26 > G.h ? G.h - y : R.int(15, 21); for (let x = -R.int(0, 50); x < E;) { const w = R.int(40, 74); d.pierre(x, y, w, h, M.allee, .4, R, (X, Y) => X >= 0 && X < E && Y < S + 4, (X, Y) => (1 - smooth(4, 17, Math.min(...PISTES.map(p => Math.abs(Y - p - Math.sin(X * .013 + p) * 5))))) * (.55 + .45 * noise(X * .02, Y * .06, 3))); x += w; } y += h; }
  // bord sud : le haut d'un mur bas, puis plus rien
  for (let x = 0; x < E; x++) for (let k = 0; k < G.h - S - 4; k++) d.put(x, S + 4 + k, k < 5 ? M.taille : M.nuit, k < 5 ? .4 - k * .05 + (noise(x * .2, k, 3) - .5) * .1 : .2, 0, k === 0 ? .7 : 1, 0);
  d.under(G.banquette.x0, G.banquette.x1, N + 4, G.banquette.y1, .42, 7); d.under(590, 640, N - 2, N + 4, .4, 8);
  for (const q of G.rateliers) d.under(q.x0, q.x1, q.y0, q.y1, .5, 6);
}
/** Un râtelier : deux montants de travers, deux planches, des lampes dessus et dessous. À droite, la poussière dit qu'on n'y vient plus. */
export function rateliers(d: Pinceau) {
  let n = 0; for (const [i, q] of G.rateliers.entries()) {
    const R = rng(7100 + i), h = G.ratelierH, bois = i % 3 === 1 ? M.boisGris : M.bois;
    for (const [z0, z1] of [[5, 8], [h - 3, h]] as const) {
      d.box(q.x0, q.x1, q.y0, q.y1, z0, z1, bois, { t: .5, seed: i * 7 + z0 });
      // la planche du bas est dans l'ombre de celle du haut
      if (z0 === 5) for (let x = q.x0; x < q.x1; x++) for (let y = q.y0; y < q.y1; y++) d.shade(x, y - z1, .6);
      for (let x = q.x0 + 10, k = 0; x < q.x1 - 6; x += 13, k++) { const r = z0 === 5 ? 3 : 4; if (z0 === 5 && R.chance(.16)) continue; lampe(d, x + (z0 === 5 ? R.int(-2, 2) : 0), q.y1 - 3, z1, r, R, { nu: z0 === 5 && R.chance(.12), poli: z0 === 5 ? .2 : .25 + .6 * R(), t: z0 === 5 ? .36 : .5 }); n++; }
    }
    for (const x of [q.x0, Math.round((q.x0 + q.x1) / 2) - 2, q.x1 - 4]) d.box(x, x + 4, q.y1 - 3, q.y1, 0, h - 3, bois, { t: .46, seed: x, vert: true });
  }
  return n;
}
/** Une lampe comme les autres, à part : pour les trois places que le lieu remplit. */
export function petites() { const s = LAMPES_SPRITES.petite, d = new Pinceau(s.w * s.frames, s.h); for (let f = 0; f < s.frames; f++) lampe(d, f * s.w + s.ax, s.ay, 0, 4, rng(90 + f), { poli: .5 }); return d.s; }

const SOIR = ramp('2a2348 46345e 6d4870 96607c c08088 e0a694 f4ccaa fce8cc');
/** La baie : une arche dans un mur épais, et derrière elle le soir. On y voit un toit, un bout de ciel ; rien ne dit encore où cela mène. */
export function baie(d: Pinceau) {
  const b = G.baie, R = rng(4242), r = (b.x1 - b.x0) / 2, naissance = b.h - 26, dans = (x: number, z: number) => x >= b.x0 && x < b.x1 && z < naissance + Math.sqrt(Math.max(0, 1 - ((x + .5 - b.cx) / r) ** 2)) * 40;
  d.appareil(G.pilierE.x1, E, N, 0, 255, M.mur, R, { bw: 40, bh: 18, base: .42, inside: (x, z) => !dans(x, z) });
  for (let z = 0; z < naissance + 44; z++) for (let x = b.x0 - 7; x < b.x1 + 7; x++) {
    if (dans(x, z)) {
      const u = (x - b.cx) / r, toit = 34 + (x < b.cx + 6 ? 20 - Math.abs(x - b.cx + 22) * .5 : 6 + (x - b.cx) * .16), mur = z < toit, ébras = x < b.x0 + 7 ? 1 : 0;
      if (ébras) { d.put(x, N - z, M.taille, .62 - (x - b.x0) * .03 + (noise(x, z * .2, 2) - .5) * .2, .7, 0, z); continue; }
      if (mur) d.put(x, N - z, { ramp: SOIR, dither: .4, emit: .16 }, .12 + z / 400 + (z > toit - 2 ? .16 : 0) + (noise(x * .2, z * .2, 5) - .5) * .06, 0, 0, z); else d.put(x, N - z, { ramp: SOIR, dither: .5, emit: .62 }, .84 - (z - toit) / 150 - u * .05 + (fbm(x * .03, z * .08, 9) - .5) * .16, 0, 0, z);
    } else if ([[6, 0], [0, 6], [-6, 0], [4, 5], [-4, 5]].some(([i, k]) => dans(x + i!, z - k!))) { const a = Math.atan2(z - naissance, x + .5 - b.cx), k = z > naissance ? a * 7 : z / 17; d.put(x, N - z, M.taille, .6 + (noise(Math.floor(k) * 3, 1, 8) - .5) * .16 - (k - Math.floor(k) < .1 ? .26 : 0) + (noise(x * .3, z * .3, 3) - .5) * .12, x < b.cx ? .2 : -.2, .1, z); }
  }
  // l'appui, usé en son milieu ; et le jour couché sur les dalles
  for (let x = b.x0 - 6; x < b.x1 + 6; x++) for (let y = N - 4; y < N + 6; y++) d.put(x, y, M.taille, .62 + (y === N + 5 ? -.22 : 0) + .1 * (1 - Math.min(1, Math.abs(x - b.cx) / 24)) + (fbm(x * .1, y * .3, 4) - .5) * .18, 0, .95, 0);
}

/** Pilier carré, appareillé, avec sa plinthe ; il monte dans le noir. */
export function pilier(d: Pinceau, x0: number, x1: number, y: number, seed: number) {
  const R = rng(seed); d.appareil(x0, x1, y, 0, 255, M.taille, R, { bw: x1 - x0 + 6, bh: 21, base: .46, noir: 236 });
  for (let z = 0; z <= 255; z++) for (const [i, k] of [[0, .72], [1, 1.12], [x1 - x0 - 2, .84], [x1 - x0 - 1, .62]] as const) d.shade(x0 + i, y - z, k);
  for (const [z0, z1, e] of [[0, 14, 3], [14, 17, 2]] as const) for (let z = z0; z < z1; z++) for (let x = x0 - e; x < x1 + e; x++) d.put(x, y + e - z, M.taille, .5 + (z === z1 - 1 ? .22 : 0) - (z === z0 ? .2 : 0) + (noise(x * .15, z * .3, seed) - .5) * .18 - (x > x1 + e - 3 ? .12 : 0), x === x0 - e ? -.7 : x === x1 + e - 1 ? .7 : 0, z === z1 - 1 ? .48 : 0, z);
}
export function entree(d: Pinceau) {
  // le bout ouest : le grand mur finit sur un jambage épais ; plus bas, l'ouverture par où l'on arrive
  pilier(d, 8, G.entree.x1, N + 10, 61);
  for (let x = 0; x < 8; x++) for (let y = 0; y < 470; y++) { d.carve(x, y, x + 1, y + 1); d.put(x, y, M.nuit, .1, 0, 0, 0); }
  for (let x = 8; x < G.ouest - 6; x++) for (let y = N + 12; y < G.h; y++) { const passe = y > 482 && y < 518; d.put(x, y, passe ? M.nuit : M.taille, passe ? .3 : .3 + (noise(x * .2, y * .1, 5) - .5) * .16 + (x === G.ouest - 7 ? .2 : 0), 0, passe ? 1 : .8, 0); }
  for (const z of [70, 146]) for (let x = 6; x < 48; x++) for (let k = 0; k < 6; k++) d.put(x, N + 11 - z - k, M.terni, .5 + (k === 5 ? .24 : 0) - (k === 0 ? .24 : 0) + (noise(x * .3, k, z) - .5) * .2, x > 45 ? .6 : 0, k > 3 ? .4 : k < 2 ? -.4 : 0, z + k);
}
/** Le seuil de la grille : une dalle rainurée. Au droit du barreau manquant, elle est creusée par des pieds bien plus petits que les autres. */
export function seuil(d: Pinceau) {
  const { x0, x1 } = G.loge, t = G.grille.trou, c = (t.x0 + t.x1) / 2;
  for (let x = x0; x < x1; x++) for (let y = N - 6; y < N + 7; y++) { const use = clamp01(1 - Math.abs(x - c) / 15), rail = y > N - 3 && y < N + 3; d.put(x, y, rail ? M.fer : M.taille, (rail ? .4 + (y === N - 2 ? .25 : y === N + 2 ? -.2 : 0) : .56 + (y === N + 6 ? -.24 : y === N - 6 ? .1 : 0)) + use * .16 + (fbm(x * .09, y * .3, 4) - .5) * .2 - (x % 47 === 0 ? .2 : 0), 0, .95, 0); }
}
