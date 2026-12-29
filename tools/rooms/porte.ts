/**
 * DÉCOR DE LA PORTE DE LA PLAINE. Lancer : npx tsx tools/rooms/porte.ts
 * Un mur nu, presque rien : toute la place est pour ce qui s'y posera. Ce qui raconte est à hauteur d'homme et par terre.
 * Les cotes viennent de src/levels/porte.room.ts ; le masque du jour est calculé, rayon par rayon, à travers l'arche.
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Pixels } from '../../src/core/types';
import { PLAN as P, SOLEIL } from '../../src/levels/porte.room';
import { hex, ramp, savePng, saveSurface, type Mat } from '../paint/kit';
import { M, Pinceau, clamp01, fbm, noise, rng, smooth } from './dortoir.pinceaux';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '../../public/art/rooms'), R = rng(5303), d = new Pinceau(P.w, P.h), N = P.mur, { plaine: A, ville: V, crocs: C, sable: S } = P;
const m = {
  chaux: { ramp: ramp('2b2540 453a55 63526a 86707c a98f8d c8ae9e e2ccb0 f6e6c6'), dither: .45, screen: 1 },
  socle: { ramp: ramp('1a182f 2c2844 443c58 60546a 7e6e7a 9d8c8c bdae9f dccfb6'), dither: .35, screen: 1 },
  sable: { ramp: ramp('3a2b46 5a4154 7e5c60 a57d6c c9a07c e2c092 f3dcac fff2cc'), dither: .5 },
  dalle: { ramp: ramp('1c1a32 2f2b48 48405c 665870 857484 a59296 c4b2a6 e0d2b8'), dither: .35 },
  vieux: { ramp: ramp('160f1e 2a1c2c 452e3a 634549 83604f a5815f c5a47a e2c89c'), dither: .3 },
  fil: { ramp: ramp('6a1226 a81c30 e03a3c ff7a5c') },
} satisfies Record<string, Mat>;
/** écarts signés aux deux ouvertures, négatifs dans le vide */
const arc = (x: number, z: number) => (z <= A.z ? Math.abs(x + .5 - A.x) - A.demi : Math.hypot(x + .5 - A.x, z - A.z) - A.demi);
const lunette = (x: number, z: number) => { const { z0, z1 } = V.jour, h = z1 - z0; return z < z0 ? 9 : (Math.hypot((x + .5 - V.x) / 40, (z - z0) / h) - 1) * h; };

// ───── le sol ─────
/** un seul trajet, fait et refait : du pupitre à la porte de la ville */
const usure = (x: number, y: number) => {
  let q = 1e9; for (let i = 1; i < P.chemin.length; i++) { const a = P.chemin[i - 1]!, b = P.chemin[i]!, l = (b.x - a.x) ** 2 + (b.y - a.y) ** 2, k = clamp01(((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / l); q = Math.min(q, Math.hypot(x - a.x - (b.x - a.x) * k, (y - a.y - (b.y - a.y) * k) * 1.5)); }
  return smooth(26, 4, q) * .55;
};
for (let y = N - 28; y < P.h;) { const h = R.int(21, 30); for (let x = -R.int(0, 30); x < P.w;) { const w = R.int(38, 74); d.pierre(x, y, w, h, m.dalle, .4 + R.range(-.03, .03), R, (_X, Y) => Y < P.h, usure); x += w; } y += h; }
/** hauteur du sable : une langue poussée par le vent, haute au seuil, mourante sur les dalles */
const sable = (x: number, y: number) => {
  const v = (y - (N - 30)) / (S.y1 - N + 30), axe = A.x + 40 * v * v + 22 * v, large = A.demi + 26 * Math.sin(Math.min(1, v * 1.5) * 1.6) - 62 * v * v, u = Math.abs(x - axe) / large;
  return (1 - u * u) * (1 - v * .8) * 7 - Math.max(0, v) * 1.2 + (fbm(x * .035, y * .06, 12, 3) - .5) * 5.4 - 1.1;
};
/** 1 dans une empreinte, négatif sur le bourrelet qui l'entoure. Au pied gauche, le talon a une encoche */
const pas = (x: number, y: number) => {
  let k = 0;
  P.pas.forEach((p, i) => {
    const q = P.pas[Math.min(i + 1, P.pas.length - 1)]!, o = P.pas[Math.max(0, i - 1)]!, a = Math.atan2(q.y - o.y, q.x - o.x), dx = x - p.x, dy = y - p.y, u = (dx * Math.cos(a) + dy * Math.sin(a)) / 6.4, v = -dx * Math.sin(a) + dy * Math.cos(a), e = Math.hypot(u, v / (Math.abs(u + .18) < .2 ? 1.9 : 2.9));
    if (e < 1) k = i % 2 && u < -.6 && v > 0 ? .05 : 1; else if (e < 1.45 && k <= 0) k = Math.min(k, -.4 * (1.45 - e) / .45);
  });
  return k;
};
for (let y = N - 30; y < S.y1 + 14; y++) for (let x = 13; x < S.x1; x++) {
  const h = sable(x, y); if (h <= 0) { if (h > -1.1 && noise(x * 1.3, y * 1.7, 4) > .62 - h * .3) d.tint(x, y, hex('c9a07c'), .55); continue; }
  const gx = (sable(x + 1, y) - sable(x - 1, y)) / 2, gy = (sable(x, y + 1) - sable(x, y - 1)) / 2, ride = Math.sin(y * .62 + x * .11 + fbm(x * .05, y * .05, 5, 2) * 7) * .5, k = pas(x, y);
  // le jour vient du nord, presque à plat : une pente d'un rien vers nous est déjà dans l'ombre
  const nord = k > 0 && pas(x, y - 1) <= 0, sud = k > 0 && pas(x, y + 1) <= 0;
  d.put(x, y, m.sable, clamp01(.6 + ride * .09 - gy * .25 + (noise(x * .9, y * .9, 3) - .5) * .1 - (h < .8 ? .12 : 0) - (k > 0 ? .36 : 0) - k * (k < 0 ? .4 : 0)), k > 0 ? 0 : -clamp01(Math.abs(gx) * .3) * Math.sign(gx), nord ? .9 : sud || k < 0 ? 1 : .996 - Math.max(0, -ride) * .022 - Math.max(0, gy) * .02, 0);
}

// ───── le mur nu ─────
const libre = (x: number, z: number) => arc(x, z) >= 0 && lunette(x, z) >= 0 && !(Math.abs(x + .5 - V.x) < V.demi && z < V.z);
for (let z = 1; z <= P.haut + 11; z++) for (let x = 0; x < P.w; x++) {
  if (!libre(x, z)) continue; const nu = smooth(P.nu.x0 - 40, P.nu.x0 + 30, x) * smooth(P.nu.x1 + 40, P.nu.x1 - 30, x);
  const large = fbm(x * .011, z * .016, 21, 3), fin = fbm(x * .09, z * .11, 7, 3), voie = fbm(x * .16, z * .018, 9, 3), use = smooth(.56, .74, fbm(x * .021, z * .026, 33, 4)) * (1 - nu * .72);
  const nx = (fbm((x + 2) * .05, z * .05, 21, 2) - fbm((x - 2) * .05, z * .05, 21, 2)) * 1.1, nz = (noise(x * .2, z * .2, 6) - .5) * .1;
  let t = .56 + (large - .5) * .42 + (fin - .5) * .16 - smooth(.55, .85, voie) * smooth(90, 230, z) * .22 - use * .2 + nu * .05;
  if (use > .5 && ((z + 200) % 13 === 0 || (x + ((z / 13) | 0) * 17) % 31 === 0)) t -= .16;
  d.put(x, N - z, m.chaux, t - smooth(168, 232, z) * .55, nx, nz, Math.min(255, z));
}
// le socle : trois assises, et le bourrelet clair où s'arrête la chaux
for (let z = 1; z < 27; z++) for (let x = 0; x < P.w; x++) {
  if (!libre(x, z)) continue; const a = (z / 9) | 0, j = z % 9 === 0 || (x + a * 23) % 46 === 0;
  d.put(x, N + 1 - z, m.socle, .47 + (fbm(x * .07, z * .14, a + 40, 3) - .5) * .3 - (j ? .24 : 0) + (z > 24 ? .2 : 0) - smooth(7, 0, z) * .16, 0, z > 24 ? .6 : 0, z);
}
// ce qu'on y a épinglé, page après page : des rectangles plus clairs, un trou de clou au-dessus
for (let i = 0; i < 46; i++) {
  const x0 = R.int(P.nu.x0 + 4, P.nu.x1 - 22), z0 = 44 + R.int(0, 5) * 19 + R.int(-3, 3), w = R.int(11, 14), h = R.int(14, 17), k = R.range(.05, .15);
  for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) if (noise((x0 + x) * .4, (z0 + z) * .4, i) > .24) d.tint(x0 + x, N - z0 - z, hex('f6e6c6'), k * (x === 0 || z === h - 1 ? 1.5 : 1));
  d.shade(x0 + (w >> 1), N - z0 - h - 2, .42);
}
for (let i = 0; i < 90; i++) d.shade(R.int(P.nu.x0, P.nu.x1), N - R.int(40, 150), .5);
for (const [x, z, l] of [[214, 160, 60], [522, 190, 84], [560, 120, 50]] as const) d.crack(x, N - z, l, Math.PI / 2 + R.range(-.3, .3), R, .05);

// ───── la porte de la plaine : ses vantaux sont ouverts depuis si longtemps que le sable les tient ─────
d.bandeau(A.x - A.demi - 17, A.x + A.demi + 17, N + 3, 1, A.clef + 17, M.taille, arc, 16, (x, z) => (z <= A.z ? (x < A.x ? 100 : 0) + z / 17 : Math.atan2(z - A.z, x + .5 - A.x) / Math.PI * 11 + 200), 31, .55);
/** épaisseur du mur vue dans l'ouverture : surtout à droite, on regarde depuis l'est de l'axe */
const joue = (x: number) => 3 + 6 * smooth(A.x - 24, A.x + 30, x);
for (let z = 3; z < A.clef; z++) for (let x = A.x - A.demi; x < A.x + A.demi; x++) { const e = -arc(x, z), est = x > A.x; if (e >= 0 && e < joue(x)) d.put(x, N - z, M.taille, .3 + (est ? .16 : -.1) - (z % 17 === 0 ? .14 : 0) - e * .012, est ? -.7 : .7, 0, z); }
/** rabattu contre le mur, de trois quarts */
const vantail = (x0: number, l: number, s: 1 | -1) => {
  for (let i = 0; i < l; i++) for (let z = 1, haut = 128 - (i / l) ** 2 * 26; z < haut; z++) {
    const y = N + 3 + Math.round(i * .32), j = i % 9 === 0, traverse = (z > 26 && z < 36) || (z > 92 && z < 102), clou = traverse && i % 9 === 4 && z % 9 > 3 && z % 9 < 7, g = (noise(i * .7, z * .06, 3) - .5) * .26 + (noise((i / 9) | 0, 3, 8) - .5) * .16;
    d.put(x0 + i * s, y - z, clou ? M.fer : m.vieux, .5 + g - (j && !traverse ? .26 : 0) + (traverse ? .14 - (z % 10 === 6 ? .3 : 0) : 0) + (z > haut - 2 ? .2 : 0) - smooth(18, 0, z) * .15, (j ? .4 : .16) * s, clou ? .4 : .06, z);
  }
};
vantail(A.x + A.demi + 9, 42, 1); vantail(A.x - A.demi - 8, 26, -1);
// une ombre qui s'en va passe sur le battant et le jambage de l'est comme sur le mur : elle ne se glisse pas derrière
for (let y = N - 160; y < N + 18; y++) for (let x = A.x + A.demi; x < A.x + A.demi + 52; x++) if (d.zAt(x, y) > 0) d.setMat(x, y, { screen: 1 });

// ───── la porte de la ville : deux vantaux bardés, une barre, un jour grillagé ─────
for (let z = 0; z < V.z; z++) for (let x = V.x - V.demi; x < V.x + V.demi; x++) {
  const u = x - V.x + V.demi, lame = u % 12 === 0, bande = [16, 58, 100].some(k => Math.abs(z - k) < 4), clou = bande && u % 12 === 6 && Math.abs((z % 42) - 16) < 1.5, sombre = (Math.abs(x + .5 - V.x) < 1 ? .34 : 0) + (u < 2 || u > V.demi * 2 - 3 ? .2 : 0);
  d.put(x, N + 1 - z, bande ? M.bronze : m.vieux, bande ? .42 + (noise(x * .2, z, 4) - .5) * .3 + (Math.abs((z % 42) - 19) < 1 ? .2 : 0) + (clou ? .3 : 0) - (lame ? .1 : 0) : .4 + (noise(x * .5, z * .05, 9) - .5) * .3 - (lame ? .24 : 0) - sombre, lame ? .4 : 0, clou ? .5 : 0, z);
}
for (const k of [0, 1]) for (let z = 1; z < V.z + 5; z++) for (let i = 0; i < 7; i++) d.put(k ? V.x + V.demi + i : V.x - V.demi - 1 - i, N + 3 - z, M.taille, .5 + (noise(i, z * .2, k) - .5) * .2 - (z % 21 === 0 ? .2 : 0) - (i === 6 ? .1 : 0), k ? -.2 : .2, 0, z);
d.box(V.x - V.demi - 7, V.x + V.demi + 7, N, N + 4, V.z, V.z + 7, M.taille, { t: .55, seed: 5 });
d.box(V.x - V.demi - 10, V.x + V.demi + 10, N + 3, N + 9, 70, 79, m.vieux, { t: .56, seed: 8 });
for (const x of [V.x - 40, V.x + 34]) d.face(N + 10, x, x + 7, 64, 85, M.bronze, (_x, z) => ({ t: .55 + (z > 82 ? .2 : 0) - (z < 66 ? .2 : 0), nz: .1 }));
const { z0: J0, z1: J1 } = V.jour;
for (let z = J0; z < J1; z++) for (let x = V.x - 42; x < V.x + 42; x++) { if (lunette(x, z) >= 0) continue; const b = Math.abs(((x - V.x + 200) % 10) - 5) < 1 || Math.abs(z - J0 - 13) < 1; d.put(x, N - z + (b ? 1 : 0), b ? M.fer : m.chaux, b ? .4 : .34 + (z - J0) * .004, 0, 0, z); }
d.bandeau(V.x - 52, V.x + 52, N + 2, J0, J1 + 12, M.taille, lunette, 9, (x, z) => Math.atan2(z - J0, x + .5 - V.x) / Math.PI * 9 + 70, 12, .52);
for (let x = V.x - 60; x < V.x + 60; x++) for (let y = N + 4; y < N + 18; y++) if ((y - N) / 18 + noise(x * .3, y * .3, 2) * .5 < .7) d.shade(x, y, .72);

// ───── cinq crochets au bout de leur corde, et le piquet de la bobine ─────
C.x.forEach((x, i) => {
  for (let z = C.z + 6; z < 268; z++) d.put(x, C.y - z, M.bois, .3 + ((z + i) % 4 < 2 ? .1 : 0) + (z % 47 < 2 ? .3 : 0), 0, 0, Math.min(255, z));
  for (const [u, z, t] of [[0, 5, .8], [0, 4, .7], [0, 3, .6], [1, 3, .7], [2, 2, .72], [3, 1, .78], [3, 0, .8], [3, -1, .74], [2, -2, .7], [1, -3, .6], [0, -3, .55], [-1, -2, .5], [-2, -1, .6]] as const) d.put(x + u, C.y - C.z - z, M.fer, t, .2, .2, C.z + z);
  if (i === C.fil) d.fil([[x + 1, C.y + 1, C.z - 3], [x, C.y + 1, C.z - 8], [x + 2, C.y + 1, C.z - 13], [x + 1, C.y + 1, C.z - 19]], m.fil, .75);
});
{
  const { x, y, z } = P.bobine; for (let v = y - 5; v < y + 6; v++) for (let i = -9; i <= 9; i++) if (Math.hypot(i / 9, (v - y) / 5) < 1) d.shade(x + i, v, .55);
  d.box(x - 5, x + 5, y - 3, y + 4, 0, z, m.vieux, { t: .5, seed: 19, vert: true, topT: .66 });
}

// ───── les rails de la cloche : deux fers dans la pierre, une butée à chaque bout, un sabot à chaque place ─────
{
  const { x0, x1, ecart } = P.rails, y = P.cloche.y;
  for (const s of [-1, 1]) for (let x = x0; x <= x1; x++) {
    const v = Math.round(y + s * ecart), joint = (x - x0) % 58 < 1; for (const [k, t] of [[-1, .28], [0, .74], [1, .5], [2, .16]] as const) d.put(x, v + k, k === 0 || k === 1 ? M.fer : m.dalle, joint ? .12 : t + (noise(x * .13, s, 4) - .5) * .3 * (k === 0 ? 1 : .3), 0, k === 1 ? -.3 : .1, 0);
    if (P.cloche.crans.some(c => Math.abs(Math.abs(x - c) - 15) < 5)) d.shade(x, v - 1, .8);
  }
  for (const x of [x0 - 3, x1]) d.box(x, x + 4, y - 13, y + 13, 0, 4, m.vieux, { t: .3, seed: x });
}

// ───── le pupitre et ses registres ─────
{
  const { x, y } = P.pupitre; for (let v = y - 9; v < y + 10; v++) for (let i = -21; i <= 20; i++) if (Math.hypot(i / 21, (v - y) / 9) < 1) d.shade(x + i, v, .5);
  d.box(x - 10, x + 9, y - 4, y + 4, 0, 4, m.vieux, { t: .42, seed: 4 }); d.box(x - 4, x + 4, y - 3, y + 3, 4, 27, m.vieux, { t: .5, seed: 6, vert: true });
  for (let v = -9; v <= 7; v++) for (let i = -17; i <= 16; i++) {
    const z = 34 - v * .55, page = Math.abs(i + .5) < 15 && v < 7 && v > -9, dos = Math.abs(i + .5) < 1.2, ligne = page && v > -7 && v < 5 && v % 2 === 0 && i < -3 && i > -13 && noise(i * .8, v, 3) > .3;
    // le plan penché descend de plus d'un point par ligne : sans la seconde, on voyait le sol au travers du livre
    for (const k of [0, 1]) d.put(x + i, Math.round(y + v - z) + k, page ? M.lin : m.vieux, page ? .78 - (dos ? .34 : 0) - (ligne ? .4 : 0) - Math.abs(i) * .006 : .5 + (v === 7 ? .16 : 0), page ? -i * .012 : 0, .8, Math.round(z));
  }
  for (let i = -17; i <= 16; i++) for (let k = 0; k < 4; k++) d.put(x + i, y + 8 - 30 + k, m.vieux, .4 - k * .06, 0, .1, 30 - k);
  for (const [dx, dy, z, w, s] of [[-52, 7, 0, 22, 1], [-51, 7, 6, 20, 2], [-53, 8, 12, 21, 3], [-46, 25, 0, 20, 4]] as const) { d.box(x + dx, x + dx + w, y + dy - 8, y + dy + 5, z, z + 6, s % 2 ? M.cuir : M.laineRouille, { t: .48, seed: s }); d.face(y + dy + 6, x + dx + 1, x + dx + w - 1, z + 1, z + 5, M.lin, (q, k) => .5 + (k % 2) * .12 + noise(q, k, s) * .1); }
}
// ───── la charpente, dans le noir ─────
for (let x = 0; x < P.w; x++) for (let y = 0; y < 34; y++) { const f = Math.abs(((x + 60) % 120) - 60) < 5, sab = y > 24 && !f, z = Math.min(255, N - y); d.put(x, y, f || sab ? M.bois : M.nuit, f ? .16 : sab ? .26 - (y === 33 ? .16 : 0) + (y === 25 ? .16 : 0) : .3, 0, sab && y < 27 ? .6 : 0, z); }
// l'ouverture : rien, on voit au travers
for (let z = 1; z < A.clef; z++) for (let x = A.x - A.demi; x < A.x + A.demi; x++) { const y = N - z; if (arc(x, z) < .1 - joue(x) && y < A.seuil) for (const c of [d.s.albedo, d.s.geo, d.s.mat]) c.data[(y * P.w + x) * 4 + 3] = 0; }

// ───── le jour : chaque point remonte son rayon ; il est au soleil si ce rayon sort par l'arche ─────
const sol: Pixels = { w: P.w, h: P.h, data: new Uint8ClampedArray(P.w * P.h * 4) };
for (let y = 0; y < P.h; y++) for (let x = 0; x < P.w; x++) {
  const i = (y * P.w + x) * 4, wy = d.wyAt(x, y), z = d.zAt(x, y), t = (wy - N) / -SOLEIL.y; sol.data[i + 3] = 255; if (wy < N - 30 || z > 200) continue;
  const X = x + SOLEIL.x * t, Z = z + SOLEIL.z * t; sol.data[i] = 255 * (t < 0 ? 1 : Z < 0 ? 0 : smooth(-1 - t * .012, 1.5 + t * .02, -arc(X, Math.max(1, Z))));
}

saveSurface(d.s, `${OUT}/porte`); savePng(sol, `${OUT}/porte.sun.png`); console.log('porte : peint');
