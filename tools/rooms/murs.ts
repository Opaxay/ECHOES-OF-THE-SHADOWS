/**
 * LES MURS, vus de l'autre côté : npx tsx tools/rooms/murs.ts
 * Pinceaux et couleurs : murs.pinceaux.ts ; les dessins : murs.craie.ts ; la ville du bout : murs.ville.ts (à part).
 */
import { join } from 'node:path';
import { CROISEES, PLAN, pan, nord, sud } from '../../src/levels/murs.room';
import { saveSurface } from '../paint/kit';
import { crete, plein } from './arche.fresque';
import { corne } from './arche.geant';
import { SALLES } from './frise.pinceaux';
import { empreintes, serie } from './murs.craie';
import { BOIS, Deco, M, appareil, chemin, contrefort, crepi, creneaux, fbm, noise, rng, smooth, toit, vieux, volets } from './murs.pinceaux';
import type { Mat } from './murs.pinceaux';

const P = PLAN, G = P.gradins, d = new Deco(P.w, P.h), F = P.fosse;

// ── le chemin ──
const volee = (x: number): number | null => { const n = nord(x); let k = 0; while (k < 26 && nord(x - k - 1) === n) k++; const avant = nord(x - k - 1); if (avant < n && k < P.giron) return k; return null; };
chemin(d, 0, F.x0, sud, volee, rng(31)); chemin(d, F.x1, P.w, x => (x < G.x0 ? sud(x) : G.n + P.prof), volee, rng(32));

// ── le grand mur de la place : même crête, mêmes cornes, à l'envers ; le jour rond est vide ──
{
  const p = pan('place'), E = P.envers, O = P.oculus, R = rng(7);
  d.face(p.n, p.x0 - 2, p.x1 + 2, 0, 232, M.moellon, (x, z) => {
    const X = E - x; if (!plein(X, z)) return null; const k = Math.hypot(x - O.x, z - O.z), c = corne(X - 1436, z) < 0 && z > crete(X) - 6;
    if (k < O.r + 10) { const a = Math.atan2(z - O.z, x - O.x), v = ((a / (Math.PI * 2) * 22) % 1 + 1) % 1; return { m: M.taille, t: .7 - (v < .06 ? .34 : 0) + (noise(Math.floor(a / (Math.PI * 2) * 22 + 22), 1, 4) - .5) * .16 - (k > O.r + 9 ? .3 : k > O.r + 7.6 ? -.1 : 0) }; }
    for (const b of [72, 140]) if (z >= b && z < b + 6) return { m: M.taille, t: .56 + (z === b + 5 ? .24 : z === b ? -.26 : 0) + (noise(x * .2, z, 3) - .5) * .2 - (x % 31 === 0 ? .26 : 0), nz: z === b + 5 ? .8 : 0 };
    const enduit = !c && fbm(x * .03, z * .036, 77) < .57 - smooth(14, 0, z) * .2 && z < crete(X) - 5; if (enduit) return { m: M.chaux, t: .56 + (fbm(x * .02, z * .024, 9) - .5) * .44 + (fbm(x * .22, z * .3, 10, 2) - .5) * .14 + (fbm((x + 1) * .03, (z - 1) * .036, 77) > .57 ? .14 : 0), nx: (fbm((x - 1) * .09, z * .09, 4) - fbm((x + 1) * .09, z * .09, 4)) * 1.6 };
    const a = appareil(x, z, 17, { h: 10, l: 25, t: .5 }); return { ...a, t: a.t - (c ? .06 : 0) };
  });
  // la cage de fer du jour rond, vue de derrière
  for (const u of [-24, 0, 24]) for (let z = O.z - O.r; z <= O.z + O.r; z++) { const x = Math.round(O.x + u * Math.sqrt(Math.max(0, 1 - ((z - O.z) / O.r) ** 2))); if (u !== 24 || z < O.z + 8) d.put(x, p.n - z, M.fer, .3, 0, 0, z); } for (const z of [O.z - 16, O.z + 16]) for (let x = O.x - O.r; x <= O.x + O.r; x++) if (Math.hypot(x - O.x, z - O.z) < O.r + 1) d.put(x, p.n - z, M.fer, .34, 0, 0, z);
  // les fenêtres murées, trois par étage
  for (const z of [22, 90, 158]) for (const X of [1322, 1404, 1452, 1624]) { const x0 = E - X - 22; if (Math.hypot(x0 + 11 - O.x, z + 17 - O.z) < O.r + 26 || (z < 80 && x0 > 250 && x0 < 340)) continue; d.face(p.n, x0 - 3, x0 + 25, z - 3, z + 39, M.taille, (x, q) => { if (!plein(E - x, q)) return null; const dans = x >= x0 && x < x0 + 22 && q >= z && q < z + 36; if (!dans) return { t: .62 - (q % 9 === 0 ? .2 : 0) }; const a = appareil(x, q, 5, { h: 6, l: 11, t: .42 }); return { ...a, m: M.brique, t: a.t - (q > z + 32 ? .16 : 0) }; }); }
  vieux(d, p, R, 22); d.contact(p.x0, p.x1, p.n, 8, .5);
  for (let i = 0; i < 26; i++) { const x = R.int(p.x0 + 4, p.x1 - 4), h = crete(E - x); d.vine(x, p.n, h, R.int(6, 30), R, M.mousse); }
  // des pavés arrachés, en tas contre le pied du mur : la place d'à côté en est faite
  for (let i = 0; i < 70; i++) { const cote = R.chance(.5), x = cote ? R.int(4, 74) : R.int(428, 462), y = p.n + R.int(-6, 5), r = R.range(2.4, 4.6), z0 = Math.max(0, R.int(-3, cote ? 12 - (x >> 3) : 5)); for (let j = -4; j <= 4; j++) for (let k = -5; k <= 5; k++) if ((k / r) ** 2 + (j / r / .8) ** 2 < 1) d.put(x + k, y - z0 - j, M.pave, .5 + j * .07 - k * .03, k / r * .6, .5, z0 + Math.max(0, j)); }
}
// ── la dernière maison ──
{ const p = pan('m6'); crepi(d, p, M.olive, 61); vieux(d, p, rng(3), 8); toit(d, p, 6, { mousse: .06 }); }
// ── le rempart, et le fossé qui passe dessous ──
{
  const p = pan('rempart'), R = rng(44); d.face(p.n, p.x0, p.x1, 0, p.h, M.rempart, (x, z) => { const a = appareil(x, z, 23, { h: 12, l: 32, t: .52 }), b = z >= 112 && z < 117; return b ? { m: M.taille, t: .6 + (z === 116 ? .24 : z === 112 ? -.3 : 0), nz: z === 116 ? .8 : 0 } : { ...a, t: a.t + (fbm(x * .014, z * .03, 5) - .5) * .24 - smooth(20, 0, z) * .08 }; });
  creneaux(d, p, 9, M.rempart); vieux(d, p, R, 26); d.contact(p.x0, F.x0, p.n, 7, .5); d.contact(F.x1, p.x1, p.n, 7, .5);
  // le fond du fossé : le quai de face, l'arc par où l'eau s'en va, puis l'eau, qui prend toute la lumière
  const W = F.x1 - F.x0, mi = (F.x0 + F.x1) / 2;
  for (let x = F.x0; x < F.x1; x++) for (let y = p.n; y < P.h; y++) {
    const q = y - p.n, u = Math.abs(x - mi), arc = q > 8 && (q > 24 || Math.hypot(u, (24 - q) * 1.5) < 26) && u < 26;
    if (q < F.fond) { const a = appareil(x, 200 - q, 29, { h: 8, l: 21, t: .4 }); d.put(x, y, q < 2 ? M.taille : arc ? M.noir : M.rempart, q < 2 ? .74 - q * .4 : arc ? .2 : a.t - q * .006 - (q > 20 ? .1 : 0), 0, arc ? 0 : .2, 0); if (!arc && q > 22 && noise(x * .3, q * .2, 3) > .5) d.put(x, y, M.mousse, .34, 0, .2, 0); }
    else { const v = noise(x * .06, y * .5, 9) * .6 + noise(x * .16, y * .9, 4) * .4; d.put(x, y, M.eau, .3 + v * .36 - (u > W / 2 - 4 ? .16 : 0) + (q === F.fond ? .3 : 0), 0, .95, 0); }
  }
  for (const [x, s] of [[F.x0 - 1, -1], [F.x1, 1]] as const) for (let y = p.n + 2; y < sud(x); y++) for (let k = 0; k < 6; k++) d.put(x + s * k, y, M.taille, k === 0 ? .9 : .56 + (noise(k, Math.floor(y / 9), 3) - .5) * .3 - (y % 9 === 0 ? .26 : 0), 0, .95, 0);
  // il y avait un pont : il en reste trois bouts de planche de chaque côté, cassés net
  for (const [x0, s] of [[F.x0, 1], [F.x1 - 1, -1]] as const) for (let b = 0; b < 3; b++) { const l = [11, 7, 14][s > 0 ? b : 2 - b]!; for (let k = 0; k < l; k++) for (let j = 0; j < 5; j++) if (k < l - 2 || noise(k * 3, j * 2 + b * 9, 6) > .45) d.put(x0 + s * k, p.n + 9 + b * 6 + j, M.bois, j === 4 ? .22 : .6 + (noise(k * .3, b * 7 + j, 8) - .5) * .4, 0, .95, 0); }
}
// ── l'arche ──
{
  const p = pan('arche'), A = P.arche, V = A.passage, R = rng(71), arc = (x: number, z: number) => Math.abs(x - A.axe) < A.r && (z < A.naissance || Math.hypot(x - A.axe, z - A.naissance) < A.r);
  d.face(p.n, p.x0, p.x1, 0, p.h, M.moellon, (x, z) => { if (arc(x, z)) return null; const k = z < A.naissance ? Math.abs(x - A.axe) : Math.hypot(x - A.axe, z - A.naissance); if (k < A.r + 10) { const a = z < A.naissance ? Math.floor(z / 11) : Math.atan2(z - A.naissance, x - A.axe) / Math.PI * 15, j = z < A.naissance ? z % 11 === 0 : (a % 1 + 1) % 1 < .1; return { m: M.taille, t: .68 - (j ? .36 : 0) + (noise(Math.floor(a), x > A.axe ? 1 : 2, 4) - .5) * .18 - (k > A.r + 9 ? .3 : 0) }; }
    const vx = (V.x0 + V.x1) / 2, vv = x >= V.x0 && x < V.x1 && z < V.z1 && (z < V.z1 - 14 || Math.hypot(x - vx, z - V.z1 + 14) < 14); if (vv) return { m: M.noir, t: .1 + (z < 6 ? .1 : 0) }; const kv = Math.max(Math.abs(x - vx) - 14, z > V.z1 - 14 ? Math.hypot(x - vx, z - V.z1 + 14) - 14 : 0); if (kv < 6 && z < V.z1 + 6) return { m: M.taille, t: .66 - ((z + 3) % 10 === 0 ? .26 : 0) };
    const a = appareil(x, z, 37, { h: 11, l: 29, t: .5 }); return { ...a, t: a.t - smooth(18, 0, p.h - z) * .1 }; });
  // la grande porte : des planches, et devant elles une poutre que personne, de l'autre côté, n'a jamais vue
  d.face(p.n, A.axe - A.r, A.axe + A.r, 0, A.naissance + A.r, M.chene, (x, z) => { if (!arc(x, z)) return null; const u = x - A.axe + A.r, l = Math.floor(u / 9), j = u % 9 === 0 || Math.abs(x - A.axe) < 1; return { t: (j ? .1 : .42 + noise(l, 3, 5) * .16 + (fbm(x * .5, z * .05, 6) - .5) * .4) - smooth(6, 0, A.r - Math.abs(x - A.axe)) * .2 }; });
  for (const z of [14, 72]) for (let x = A.axe - A.r + 4; x < A.axe + A.r - 4; x++) if (arc(x, z + 3)) for (let k = 0; k < 4; k++) d.put(x, p.n - z - k, M.fer, .5 - (k === 0 ? .2 : 0) + (k === 3 ? .16 : 0) + (x % 12 === 0 ? .3 : 0), 0, 0, z + k);
  d.box(A.axe - A.r - 14, A.axe + A.r + 14, p.n + 1, p.n + 8, A.poutre.z0, A.poutre.z1, M.poutre, { t: .66, seed: 4 }); for (const s of [-1, 1]) d.box(A.axe + s * (A.r + 7) - 4, A.axe + s * (A.r + 7) + 4, p.n, p.n + 10, A.poutre.z0 - 4, A.poutre.z0 + 6, M.fer, { t: .5, seed: 2 });
  creneaux(d, p, 12); vieux(d, p, R, 12); d.contact(p.x0, p.x1, p.n, 7, .5); for (let i = 0; i < 8; i++) d.vine(R.int(p.x0 + 4, p.x1 - 4), p.n, p.h, R.int(10, 40), R, M.mousse);
}
// ── la rue : la blanche, la rouge, la ruine aux lances, la bleue ──
{ const p = pan('m5'); crepi(d, p, M.chaux, 51); vieux(d, p, rng(11), 14); creneaux(d, p, 14); }
{ const p = pan('m4'); crepi(d, p, M.orange, 42); vieux(d, p, rng(12), 12); toit(d, p, 15); }
{ const p = pan('m3'), R = rng(13), haut = (x: number) => Math.round(p.h - 34 * smooth(.35, 1, (p.x1 - x) / (p.x1 - p.x0)) + (noise(Math.floor(x / 7), 1, 33) - .5) * 16); crepi(d, p, M.moellon, 33, { nu: 1, haut }); vieux(d, p, R, 10); for (const [x, l, s] of [[1540, 22, -.4], [1556, 30, .3], [1580, 26, .5], [1604, 34, -.3]] as const) for (let k = 0; k < l; k++) { d.put(x + k * s, p.n - haut(x) - k + 6, M.poutre, .5 - (k & 3 ? 0 : .1), 0, 0, haut(x) + k); d.put(x + k * s + 1, p.n - haut(x) - k + 6, M.poutre, .3, 0, 0, haut(x) + k); } }
{ const p = pan('m2'); crepi(d, p, M.bleu, 23); vieux(d, p, rng(14), 14); creneaux(d, p, 16); }
// ── la cour rose : volets verts, le porche, les tuiles mangées de mousse ──
{
  const p = pan('cour'), o = P.porche, R = rng(19); crepi(d, p, M.rose, 88); vieux(d, p, R, 24); const vx = (o.x0 + o.x1) / 2, porche = (x: number, z: number) => x >= o.x0 && x < o.x1 && (z < o.z - 22 || Math.hypot(x - vx, z - o.z + 24) < 24);
  d.face(p.n, o.x0 - 8, o.x1 + 8, 0, o.z + 10, M.taille, (x, z) => { if (porche(x, z)) { const u = x - o.x0, b = Math.abs(x - vx) < 1; return { m: M.chene, t: (u % 8 === 0 || b ? .1 : .4 + (fbm(x * .5, z * .06, 8) - .5) * .4) - (z > o.z - 10 ? .12 : 0) }; } const k = z < o.z - 22 ? Math.abs(x - vx) - 24 : Math.hypot(x - vx, z - o.z + 24) - 24; return k < 7 ? { t: .66 - ((z + Math.round(x * .3)) % 10 === 0 ? .3 : 0) - (k > 6 ? .3 : 0) } : null; });
  for (const [x, z] of [[1862, 24], [2148, 24], [1966, 122], [2110, 124]] as const) volets(d, x, x + 18, z, z + 24, p.n, BOIS.vert);
  toit(d, p, 21, { rangs: 5, mousse: .16 }); for (let z = 0; z < p.h; z++) { d.put(2060, p.n - z, M.fer, .5, 0, 0, z); d.put(2061, p.n - z, M.fer, .3, 0, 0, z); }
  d.lathe(2172, p.n + 8, 0, [6, 7, 7.6, 8, 8, 8, 7.6, 7, 6.6].flatMap(v => [v, v, v]), M.bois, { t: .5 });
}
// ── la maison à pans de bois, et la tour ──
{
  const p = pan('pans'), R = rng(20); crepi(d, p, M.ocre, 57); d.face(p.n, p.x0, p.x1, 0, 74, M.moellon, (x, z) => appareil(x, z, 41, { h: 9, l: 19, t: .5 })); vieux(d, p, R, 10);
  const bois = (x: number, z: number, m: Mat = M.poutre, t = .5) => d.put(x, p.n + 1 - z, m, t + (fbm(x * .2, z * .2, 3) - .5) * .3, 0, 0, z); for (let x = p.x0; x < p.x1; x++) for (const z of [74, 75, 76, 77, 78, 79, 116, 117, 118, 119, 145, 146, 147]) bois(x, z, M.poutre, z === 79 || z === 119 ? .72 : z === 74 || z === 116 ? .22 : .5); for (let i = 0; i <= 10; i++) for (let k = 0; k < 4; k++) for (let z = 80; z < 146; z++) bois(Math.min(p.x1 - 1, p.x0 + i * 17 + k), z, M.poutre, k === 0 ? .66 : k === 3 ? .3 : .5);
  for (const i of [0, 3, 5, 8]) for (let k = 0; k < 36; k++) for (let e = 0; e < 3; e++) bois(p.x0 + i * 17 + 3 + (i % 2 ? 14 - k * .4 : k * .4) + e, 80 + k, M.poutre, e === 0 ? .62 : .42); for (let i = 0; i < 12; i++) d.box(p.x0 + 4 + i * 14, p.x0 + 9 + i * 14, p.n, p.n + 4, 68, 74, M.poutre, { t: .5, seed: i });
  toit(d, p, 25, { mousse: .1 });
  const t = pan('tour'); d.face(t.n + 4, t.x0, t.x1, 0, t.h, M.taille, (x, z) => { const a = appareil(x, z, 47, { h: 12, l: 24, t: .54 }); return { ...a, m: M.moellon, nx: x < t.x0 + 3 ? -.6 : x > t.x1 - 4 ? .6 : a.nx ?? 0, t: a.t + (x === t.x0 ? .14 : x > t.x1 - 3 ? -.14 : 0) }; }); vieux(d, { ...t, n: t.n + 4 }, rng(21), 10); volets(d, 2426, 2446, 176, 204, t.n + 4, BOIS.brun); d.contact(t.x0, t.x1, t.n + 4, 6, .5);
}
for (const c of CROISEES) volets(d, c.x0, c.x1, c.z0, c.z1, c.n, BOIS[c.bois]);
P.contreforts.forEach((c, i) => contrefort(d, c.x0, c.x1, c.y, c.h, 60 + i));

// ── le pied des gradins ──
{
  const p = pan('fin'), R = rng(90); d.face(p.n, p.x0, p.x1, 0, p.h, M.rempart, (x, z) => { const h = p.h - 6 * noise(Math.floor(x / 11), 1, 4) - Math.max(0, x - 2584) * 2.2; return z > h ? null : { ...appareil(x, z, 83, { h: 11, l: 27, t: .54 }) }; }); vieux(d, p, R, 9); d.contact(p.x0, p.x1, p.n, 7, .5); for (let i = 0; i < 16; i++) d.vine(R.pick([R.int(2482, 2506), R.int(2586, 2602)]), p.n, R.int(80, 126), R.int(20, 84), R, M.mousse);
  const g = G.grille, m = G.muret; d.box(p.x1 - 4, P.w, G.n - 6, G.n, 0, m - 3, M.pierre, { t: .5, seed: 8 }); d.face(G.n, p.x1 - 4, P.w, 0, m - 3, M.pierre, (x, z) => appareil(x, z, 91, { h: 6, l: 19, t: .5 })); d.box(p.x1 - 6, P.w, G.n - 7, G.n + 2, m - 3, m, M.pierre, { t: .74, seed: 9 }); d.contact(p.x1, P.w, G.n + 2, 5, .4);
  d.carve(g.x - g.demi, G.n - m - 8, g.x + g.demi, G.n + 1); for (let y = G.n - m - 8; y <= G.n; y++) for (let x = g.x - g.demi; x < g.x + g.demi; x++) { const q = G.n - y, k = q % 5; d.put(x, y, M.pierre, k === 0 ? .22 : k === 4 ? .92 : .66 + (noise(x * .2, q, 3) - .5) * .2, 0, k === 4 ? .9 : .2, 0); }
  for (const s of [-1, 1]) { const x0 = g.x + (s < 0 ? -g.demi - g.pilier : g.demi); d.face(G.n + 4, x0, x0 + g.pilier, 0, g.h + 6, M.pierre, (x, z) => { const u = x - x0, a = z % 13; return { t: (a === 0 ? .2 : .62) + (fbm(x + z, z * .2, 4) - .5) * .14 - (u > g.pilier - 4 ? .16 : 0) + (u === 0 ? .14 : 0) + (a === 12 ? .1 : 0), nx: u === 0 ? -.6 : u > g.pilier - 3 ? .6 : 0 }; }); d.box(x0 - 2, x0 + g.pilier + 2, G.n - 4, G.n + 6, g.h + 6, g.h + 10, M.pierre, { t: .7 }); d.lathe(x0 + g.pilier / 2, G.n + 2, g.h + 10, [3, 2.6, 4.4, 5.6, 6, 6, 5.6, 4.6, 3, 1.6], M.pierre, { t: .66 }); }
  // une dalle usée, et la place de deux pieds : quelqu'un s'est tenu là chaque soir
  const e = G.empreintes; for (let y = e.y - 9; y < e.y + 13; y++) for (let x = e.x - 25; x < e.x + 25; x++) { const b = Math.min(x - e.x + 25, e.x + 24 - x, y - e.y + 9, e.y + 12 - y), us = Math.exp(-(((x - e.x) / 13) ** 2) - ((y - e.y - 2) / 8) ** 2); d.put(x, y, M.pierre, b === 0 ? .18 : .66 + us * .2 + (b === 1 && y < e.y ? .14 : 0) + (fbm(x * .15, y * .2, 7) - .5) * .2, 0, .95, 0); }
  empreintes(d, e.x, e.y - 4, .52, 1);
}
serie(d);
saveSurface(d.s, join(SALLES, 'murs'));
