/**
 * DÉCOR DU FOYER. Lancer : npx tsx tools/rooms/foyer.ts
 * En haut, la salle du Seuil repeinte par son propre peintre, de nuit, trappe et volets fermés. En bas, la même maison vue de dehors, et la terrasse prise à l'envers.
 * Pièces mobiles : `volets` (rouverts), `trappe` (ouverte), `ouverte` (la porte, vue de dehors).
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PLAN as P } from '../../src/levels/foyer.room';
import { PLAN as S } from '../../src/levels/seuil.room';
import { PLAN as T0, RESTES } from '../../src/levels/dehors.room';
import { hex, ramp, rng, saveSurface } from '../paint/kit';
import type { Mat } from '../paint/kit';
import { balustrade, dallage, restes } from './dehors';
import { Bande, CRAIE, E, clamp01, fbm, noise, smooth } from './frise.pinceaux';
import { crepi, fenetre, lierre, mousse, porte } from './frise.soirs';
import { peindre, piece } from './seuil';
import { Deco, R2, grain } from './seuil.brushes';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '../../public/art/rooms');
const N = P.nord, C = P.porte, V = P.fenetre, Q = P.parapet;
/** la nuit sans étoiles, et l'or des fenêtres d'en bas */
const NUIT: Mat = { ramp: ramp('05040e 0a0819 100d24 181433'), dither: .5 }, OR: Mat = { ramp: ramp('4a2430 8c4830 d8843c ffc468 ffeeb0'), dither: .3 };
/** l'embrasure ouverte */
const NOIR: Mat = { ramp: ramp('0a0712 0a0712'), dither: 0 };
const chene: Mat = { ramp: R2.chene, dither: .5 }, fer: Mat = { ramp: R2.fer, dither: .3, wet: .25 }, suie: Mat = { ramp: R2.suie, dither: .5 };

// ───────────────────────── DEDANS ─────────────────────────
/** Le jour n'entre plus. Il ne reste qu'un peu d'or dans les deux losanges, qui vient de la ville. */
function salle(d: Deco, volets: boolean, trappe: boolean) {
  const { albedo: a, mat: m } = d.s, v = S.volets;
  for (let y = 0; y < S.mur + 2; y++) for (let x = 0; x < S.w; x++) {
    const i = (y * d.w + x) * 4; if (!m.data[i] || (x > 190 && x < 240)) continue; // la petite scène de théâtre garde sa lueur
    const z = S.mur - y; m.data[i] = 0;
    if (x >= v.x0 && z > v.z0 - 5 && volets) {
      const toits = 8 + Math.round(5 * noise((x - 800) * .3, 2, 4)) + ((x / 5 | 0) % 3 === 0 ? 5 : 0), h = z - v.z0; d.put(x, y, NUIT, h < toits ? .0 : .35 + h * .008, 0, 0, z);
      if (h > 0 && h < toits && x % 3 === 1 && h % 4 === 1 && noise(x, h, 8) > .25) { d.put(x, y, { ...OR, emit: .9 }, .8, 0, 0, z); }
    } else if (x >= v.x0 && z > v.z0 && Math.min(Math.abs(x - v.x0 - 9), Math.abs(x - v.x0 - 27)) < 4) d.put(x, y, { ...OR, emit: .5 }, .55, 0, 0, z);
    else a.data.set([12, 9, 24, 255], i);
  }
  // au fond de l'âtre, la suie est plus noire qu'une ombre : elle n'en porte pas
  const b = S.atre.bouche; for (let y = S.atre.fond - 40; y < S.atre.fond; y++) for (let x = b.x0; x < b.x1; x++) m.data[(y * d.w + x) * 4 + 2] = 0;
  // la trappe : ce que le puits a laissé ouvert, quelqu'un l'a refermé
  const t = S.trappe; if (trappe) return;
  const y0 = t.y0 - 27, y1 = t.y0 - 3;
  for (let y = y0 - 4; y < t.y0 - 3; y++) for (let x = t.x0 - 3; x < t.x1 + 3; x++) sousTapis(d, x, y, y1);
  d.flat(1, t.x0, t.x1, t.y0, t.y1, chene, (x, y) => { const pl = (x - t.x0) % 10, bar = Math.abs(y - t.y0 - 5) < 3 || Math.abs(y - t.y1 + 6) < 3; return { t: (bar ? .56 : .4) + grain(bar ? x : y, bar ? y : x, 32 + ((x - t.x0) / 10 | 0)) * .9 - (!bar && pl === 0 ? .3 : 0) - (bar && pl === 5 && (y === t.y0 + 5 || y === t.y1 - 6) ? .4 : 0) - (y === t.y0 || x === t.x0 ? .24 : 0), nz: .95 }; });
  d.decal(t.x0 + 16, t.y0 + 13, 1, ['.fff.', 'f...f', 'f...f', '.fff.'], { f: [fer, .78] });
}
/** Là où dormait le battant rabattu : le plancher d'à côté, repris à la même lame. */
function sousTapis(d: Deco, x: number, y: number, _y1: number) {
  const { albedo: a, geo: g, mat: m } = d.s, i = (y * d.w + x) * 4, j = (y * d.w + x - 44) * 4; for (const c of [a, g, m]) for (let q = 0; q < 4; q++) c.data[i + q] = c.data[j + q]!;
}

// ───────────────────────── DEHORS ─────────────────────────
/** Un mur bas et la nuit derrière : à gauche de la maison, il n'y a plus rien au-dessus. */
function jardin(d: Bande) {
  d.masonry(0, P.angle, N, 38, { ...E.pierre, screen: 0 }, rng(21), { brickW: 19, brickH: 8, base: .4 });
  for (let x = 0; x < P.angle; x++) { for (let z = 38; z < 43; z++) d.put(x, N + 2 - z, E.pierre, z === 42 ? .82 : .52 - (z === 38 ? .24 : 0) - (x % 34 === 0 ? .3 : 0) + (noise(x * .3, z, 4) - .5) * .16, 0, z === 42 ? .8 : 0, z); for (let y = N - 4; y < N + 3; y++) d.put(x, y - 43, E.pierre, .74 + (fbm(x * .15, y * .3, 15) - .5) * .3 - (x % 34 === 0 ? .3 : 0), 0, .95, 43); }
  mousse(d, 0, P.angle, u => 6 + 6 * noise(u * .05, 1, 2), N); const R = rng(47); for (const [x, l] of [[30, 34], [46, 22], [141, 30], [152, 38], [214, 26]] as const) lierre(d, x, 42, l, R, N);
}
function maison(d: Bande) {
  const x0 = P.angle, x1 = P.w, H = P.toit + 8;
  d.face(N, x0, x1, 0, H, E.platre, (x, z) => {
    const r = Math.floor(z / 9), b = x - x0, q = 7 + (r & 1) * 4;
    if (b < q) { const j = z % 9 === 0 || b === q - 1; return { m: E.pierre, t: (j ? .22 : .6 + (fbm(x * .2, z * .2, 9) - .5) * .3) + (z % 9 === 8 ? .1 : 0), nx: b === 0 ? -.7 : 0 }; }
    if (z < 13) { const j = (x + (Math.floor(z / 7) & 1) * 9) % 21 === 0 || z % 7 === 0; return { m: E.pierre, t: (j ? .24 : .52) + (fbm(x * .2, z * .2, 6) - .5) * .3 + (z === 12 ? .12 : 0) }; }
    const c = crepi(x + 1900, z, 31); return { ...c, t: c.t - smooth(92, 128, z) * .16 };
  });
  d.crack(C + 58, N - 116, 46, .25, rng(5)); d.crack(V.x0 - 22, N - 112, 34, -.2, rng(15));
  fenetre(d, V.x0, N, V.z0, false, true); porte(d, C - 23, N, 0, false);
  // l'avant-toit, les chevrons, et le toit entier : la seule chose, ici, qui soit plus haute que nous
  d.box(x0 - 5, x1, N, N + 5, H - 4, H, E.poutre, { t: .42, seed: 9 }); for (let x = x0 + 4; x < x1; x += 15) d.box(x, x + 5, N, N + 5, H - 11, H - 4, E.poutre, { t: .4, seed: x });
  for (let j = 0; j < 44; j++) for (let x = x0 - 6 + (j >> 2); x < x1; x++) { const q = (x + Math.floor(j / 6) * 3) % 7, r = j % 6; d.put(x, N + 5 - H - j, E.tuile, .5 + (noise(Math.floor(x / 7), Math.floor(j / 6), 9) - .5) * .28 - (r === 5 ? .22 : 0) + (r === 0 ? .13 : 0) - (q === 0 ? .2 : q === 3 ? .1 : 0) + (j === 43 ? .28 : 0), (q - 3) * .14, .7, Math.min(254, H + j)); }
  for (let z = 1; z < 14; z++) for (let x = x0; x < x1; x++) d.shade(x, N - H + 10 + z, .5 + z * .035); // sous le débord
  const R = rng(66); lierre(d, x0 + 3, 116, 84, R, N); lierre(d, x0 + 14, 120, 46, R, N); lierre(d, C + 82, 118, 70, R, N); mousse(d, x0, x1, u => 5 + 5 * noise(u * .06, 3, 2), N);
}
/** Appui, cadre, lierre et mousse rentrent dans le plan du mur : vu de dessus, le moteur les confondrait avec l'avant-toit et en ferait des colonnes d'ombre (src/render/relief.ts). */
function aplanir(d: Bande) {
  const g = d.s.geo.data; for (let y = N - P.toit; y < N + 2; y++) for (let x = 0; x < P.w; x++) { const i = (y * d.w + x) * 4 + 2, z = g[i]!, dy = y + z - N; if (z > 2 && z < (x < P.angle ? 44 : P.toit - 4) && dy > 0 && dy < 7) g[i] = Math.max(0, z - dy); }
}
/** Ce que la porte a reçu, vu du côté où l'on frappe. */
function coups(d: Bande) {
  // tout en bas, de petites mains noires, de plus en plus basses
  const main = ['.k.k.', 'kkkkk', 'kkkkk', '.kkk.'], pose = (x: number, z: number, k: number, coule: number, f = false) => { main.forEach((r, j) => { for (let i = 0; i < 5; i++) if (r[f ? 4 - i : i] === 'k') d.tint(C + x + i, N - z - 3 + j, hex('0a0712'), k); }); for (let i = 0; i < 5; i++) for (let q = 0; q < coule * (.4 + noise(i * 2.1, z, 3)); q++) d.tint(C + x + i, N - z + 1 + q, hex('0a0712'), k * .8 * (1 - q / (coule + 2))); };
  pose(-9, 24, .92, 0); pose(1, 25, .92, 0, true); pose(9, 20, .9, 3); pose(-12, 17, .9, 4); pose(3, 13, .92, 5, true); pose(-6, 8, .92, 4); pose(6, 5, .9, 2, true);
  // deux coups, deux coups : le bois est enfoncé, fendu dans le fil, clair au bord
  for (const [u, z] of P.coups) {
    const x = C + u, y = N - z; for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const r = Math.hypot(i / 3.1, j / 2.7); if (r < .62) d.put(x + i, y + j, E.bois, .04 + .14 * r, i * .3, j * .3, z - j); else if (r < 1.05) d.put(x + i, y + j, E.bois, j > 0 ? .98 : j === 0 ? .74 : .2, i * .25, j * .3, z - j); }
    for (const [i, s] of [[0, 1], [1, -1], [-1, -1]] as const) for (let q = 3; q < 6 + (z + i & 3); q++) { d.shade(x + i, y + s * q, .4); if (i) d.tint(x + i + 1, y + s * q, hex('c98f5e'), .5); }
  }
  // sur le montant, à la craie : la taille d'un petit, trait après trait. À la dernière encoche du dedans, quelqu'un a continué
  const px = C + 25; for (const [i, h] of [13, 16, 18.5, 21, 24, 26.5, 29, 31, S.derniereTaille, 36.5, 40, 43.5, 46.5, 49, 51.5, 53.5, 55].entries()) {
    const z = Math.round(h), l = i === 8 ? 7 : 4 + (i & 1); for (let q = 0; q < l; q++) if (noise(q * .9, z, 12) > .16) d.tint(px + q, N - z, CRAIE, i > 8 ? .92 : .74);
  }
}
function terrasse(d: Bande, garnie: boolean) {
  dallage(d, rng(31), N, Q.y + 1, P.voisin + 30); d.contact(0, P.voisin, N, 6, .5);
  for (const [x, y, rx, ry] of [[120, N + 34, 40, 8], [300, N + 46, 50, 9]] as const) d.stain(x, y, rx, ry, hex('3a2444'), .35, x);
  const R = rng(12); for (let i = 0; i < 26; i++) { const x = R.int(8, P.voisin - 20), y = R.chance(.5) ? N + R.int(2, 5) : R.int(N + 10, Q.y - 12); if (Math.abs(x - C) > 40) d.tuft(x, y, R, R.int(2, 4), R.int(2, 4), { ramp: R2.paille }); }
  // la pierre du seuil, usée au milieu ; les petites mains, là où il est resté
  for (let y = N; y < N + 11; y++) for (let x = C - 31; x < C + 31; x++) d.put(x, y - 1, E.pierre, .62 + smooth(26, 0, Math.abs(x - C)) * .14 + (fbm(x * .12, y * .2, 8) - .5) * .3 - (y === N + 10 ? .3 : 0) - (x === C - 31 || x === C + 30 ? .2 : 0), 0, .95, 1);
  for (let x = C - 31; x < C + 31; x++) d.put(x, N + 10, E.pierre, .34, 0, 0, 0);
  const main = ['k.k.k', 'kkkkk', '.kkkk', '.kkk.']; for (const [x, y, k, f] of [[-13, 4, .8, 0], [-4, 2, .85, 1], [8, 5, .8, 0], [15, 3, .7, 1]] as const) main.forEach((r, j) => { for (let i = 0; i < 5; i++) if (r[f ? 4 - i : i] === 'k') d.tint(C + x + i, N - 2 + y + j, hex('120a18'), k); });
  // la terrasse de l'épisode 1, prise à l'envers : ce qu'on y avait laissé contre le parapet, et le parapet, de l'autre côté
  const W = T0.w, objets = new Deco(W, T0.h), mur = new Deco(W, T0.h); restes(objets); balustrade(mur, rng(8)); const seuil = (T0.seuil.x0 + T0.seuil.x1) / 2, dx = C + seuil - W;
  if (garnie) for (const r of RESTES) if (r.x < 520) d.colle(objets.s, r.x + r.de, T0.nord - 46, r.a - r.de, 56, dx + W - r.x - r.a, Q.y - 7 - 6 - 46, { miroir: true });
  d.colle(mur.s, T0.x0, T0.nord - 26, 480, 40, dx + W - T0.x0 - 480, Q.y - 26, { miroir: true, ok: (_x, y) => y < T0.nord + 1 });
  d.colle(mur.s, T0.x0 + 72, T0.nord - 26, 52, 40, dx + W - T0.x0, Q.y - 26, { miroir: true, ok: (_x, y) => y < T0.nord + 1 });
  // en dessous : le mur qui porte la maison, et la ville qui l'éclaire
  d.masonry(0, P.w, P.h, P.h - Q.y - 1, { ...E.pierre, screen: 0 }, rng(88), { brickW: 26, brickH: 11, base: .42 });
  for (let y = Q.y + 1; y < P.h; y++) for (let x = 0; x < P.w; x++) { d.s.geo.data[(y * d.w + x) * 4 + 2] = 0; d.shade(x, y, clamp01(1.05 - (y - Q.y) / 70)); }
  for (let x = 0; x < P.w; x++) d.put(x, Q.y + 1, E.pierre, .84 - (x % 41 === 0 ? .4 : 0), 0, .9, 0);
  // le voisin, de dos : un grand mur noir, tout près de nous
  d.face(Q.y, P.voisin, P.w, 0, 252, { ...E.platre, screen: 0 }, (x, z) => { const b = x - P.voisin, r = Math.floor(z / 9), q = 7 + (r & 1) * 4; if (b < q) return { m: { ...E.pierre, screen: 0 }, t: z % 9 === 0 || b === q - 1 ? .16 : .44 + (fbm(x * .2, z * .2, 9) - .5) * .3, nx: b === 0 ? -.7 : 0 }; return { m: { ...E.platre, screen: 0 }, t: crepi(x, z, 61).t - .14 }; });
}
/** La porte rabattue vers l'intérieur : du noir, le bord du battant, et le plancher où notre lampe entre avant nous. */
function ouverte(d: Bande) {
  const x0 = C - 23, x1 = C + 23, h = 70; d.carve(x0, N - h - 1, x1, N + 1);
  d.face(N - 3, x0, x1, 0, h + 3, suie, (x, z) => { const fond = z < 22, l = (z - 1) % 9; return fond ? { m: { ramp: R2.plancher, dither: .35 }, t: .5 - z * .016 + grain(x, z, 40) * .6 - (l === 0 ? .26 : 0), nz: .95 } : { m: NOIR, t: .5 }; });
  d.face(N - 2, x0, x0 + 7, 0, h, chene, (x, z) => ({ t: .5 + grain(z, x, 77) - (x === x0 + 6 ? .3 : 0) + (x === x0 + 5 ? .16 : 0), nx: .5 }));
  for (const z of [14, 58]) d.face(N - 1, x0 + 1, x0 + 6, z, z + 3, fer, () => .5);
}

function composer(o: { volets?: boolean; trappe?: boolean; ouverte?: boolean; vide?: boolean } = {}): Bande {
  const d = new Bande(P.w, P.h), s = peindre({ voletsFermes: !o.volets }); salle(s, !!o.volets, !!o.trappe);
  for (let y = S.h; y < P.h; y++) for (let x = 0; x < P.w; x++) d.put(x, y, NUIT, .1, 0, 0, 0);
  jardin(d); maison(d); aplanir(d); coups(d); terrasse(d, !o.vide); if (o.ouverte) ouverte(d); d.stamp(s.s, 0, 0); return d;
}
const base = composer(); saveSurface(base.s, join(OUT, 'foyer'));
// leurs affaires, à part aussi : on passe derrière
for (const nom of ['volets', 'trappe', 'ouverte', 'restes'] as const) { const p = nom === 'restes' ? piece(composer({ vide: true }).s, base.s) : piece(base.s, composer({ [nom]: true }).s); saveSurface(p.surface, join(OUT, `foyer.${nom}`)); console.log(nom, p.x, p.y, p.surface.albedo.w, p.surface.albedo.h); }
