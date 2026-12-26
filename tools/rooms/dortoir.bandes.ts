/** Ce qui bouge dans le dortoir : la porte de bronze, la cloche de l'heure, les couvertures, une gamelle. Une bande par chose, images côte à côte. */
import { CHEVET, drapX } from '../../src/art/chevet';
import { DORTOIR_SPRITES as S, PLAN as P } from '../../src/levels/dortoir.room';
import type { Mat } from '../paint/kit';
import { cloche } from './dortoir.objets';
import { patchwork } from './dortoir.nef';
import { M, Pinceau, clamp01, fbm, noise } from './dortoir.pinceaux';

type Bande = { w: number; h: number; frames: number; ax: number; ay: number };
const bande = (s: Bande, peindre: (d: Pinceau, k: number, x: number, y: number) => void) => { const all = new Pinceau(s.w * s.frames, s.h); for (let k = 0; k < s.frames; k++) { const d = new Pinceau(s.w, s.h); peindre(d, k, s.ax, s.ay); coller(d, all, k * s.w); } return all; };
/** Chaque image se peint seule : rien ne bave sur sa voisine. */
function coller(a: Pinceau, b: Pinceau, x0: number) { for (const c of ['albedo', 'geo', 'mat'] as const) for (let y = 0; y < a.h; y++) b.s[c].data.set(a.s[c].data.subarray(y * a.w * 4, (y + 1) * a.w * 4), (y * b.w + x0) * 4); }

// ───────────── LA PORTE ─────────────
/** Deux vantaux de bronze, larges, bas de la moitié d'un géant : bandes rivées, anneaux, et deux plaques polies là où l'on pousse. */
function vantail(u: number, z: number, L: number, haut: number): { m: Mat; t: number; nx: number; nz: number } {
  const bandes = [6, 30, 58, 84], bord = u < 5 || u >= L - 5 || z > haut - 6, b = bandes.find(q => z >= q && z < q + 7), k = b === undefined ? -1 : z - b, rivet = b !== undefined && k > 1 && k < 5 && u % 8 > 1 && u % 8 < 5;
  if (rivet) { const i = u % 8 - 3, j = k - 3; return { m: M.bronzeNu, t: .56 + j * .14 - i * .1, nx: i * .55, nz: j * .55 }; }
  const vieux = (fbm(u * .07, z * .05, 9, 3) - .5) * .34, coulure = noise(u * .5, z * .03, 4) > .68 ? -.1 : 0;
  if (b !== undefined) return { m: M.patine, t: .5 + vieux * .5 + (k === 6 ? .2 : k === 0 ? -.26 : 0), nx: 0, nz: k === 6 ? .84 : k === 0 ? -.84 : 0 };
  if (bord) { const i = Math.min(u, L - 1 - u); return { m: M.patine, t: .46 + vieux * .5 + (i === 0 ? .1 : i === 4 ? -.2 : 0), nx: i === 4 ? (u < L / 2 ? .62 : -.62) : 0, nz: 0 }; }
  const p = Math.hypot((u - L + 8) / 9, (z - 45) / 27) + (noise(u * .4, z * .13, 6) - .5) * .5; if (p < 1 && noise(u * 3.1, z * 3.7, 2) > p * .9 - .1) return { m: M.bronzeNu, t: .56 - p * .24 + (noise(u * .6, z * .2, 3) - .5) * .16, nx: 0, nz: 0 };
  return { m: M.patine, t: .32 + vieux + coulure + (p < 1.3 ? .08 : 0), nx: 0, nz: 0 };
}
function porte(d: Pinceau, k: number, ax: number, ay: number) {
  const p = P.porte, L = (p.x1 - p.x0) / 2, naiss = p.h - L, a = (k / 12) * 1.33, ca = Math.cos(a), sa = Math.sin(a) * .82;
  for (const s of [-1, 1]) for (let q = 0; q < L * 2; q++) {
    const u = q / 2, x = ax + s * (-L + u * ca) - (s > 0 ? 1 : 0), y = ay - u * sa, haut = Math.floor(naiss + Math.sqrt(Math.max(0, L * L - (L - u) ** 2)));
    for (let z = 1; z <= haut; z++) { const v = vantail(Math.floor(u), z, L, haut); d.put(Math.round(x), Math.round(y) - z, v.m, v.t - (1 - ca) * .16, v.nx * ca * -s - s * Math.sin(a) * .8, v.nz, z); }
    // l'épaisseur du battant, vue dès qu'il pivote
    if (q >= L * 2 - 2 && k > 0) for (let e = 0; e < 4 * Math.sin(a); e++) for (let z = 1; z <= haut; z++) d.put(Math.round(x) - s * -e, Math.round(y) - z, M.bronzeNu, .3 + (z % 17 === 0 ? .1 : 0), s * -.4, 0, z);
  }
  // l'anneau, un par battant, à hauteur d'épaule de géant
  for (const s of [-1, 1]) { const u = L - 9, cx = ax + s * (-L + u * ca), cy = ay - u * sa; for (let w = 0; w < 40; w++) { const g = w / 40 * Math.PI * 2, rx = 4.6 * Math.max(.35, ca), X = Math.round(cx + Math.cos(g) * rx), z = Math.round(66 + Math.sin(g) * 5.4); d.put(X, Math.round(cy) + 1 - z, M.bronzeNu, .5 + Math.sin(g) * .24 - Math.cos(g) * .1, Math.cos(g) * .7, Math.sin(g) * .6, z); } d.put(Math.round(cx), Math.round(cy) + 1 - 72, M.fer, .8, 0, .5, 72); }
  // la fente du milieu et le bas : la braise passe
  if (k === 0) { for (let z = 2; z < p.h - 3; z++) if (noise(z * .3, 1, 2) > .24) d.put(ax, ay - z, { ...M.braise, emit: .55 + .4 * clamp01(1 - z / 70) }, .62 - z / p.h * .34, 0, 0, z); }
  if (k < 3) for (let x = ax - L + 1; x < ax + L - 1; x++) d.put(x, ay - 1, { ...M.braise, emit: .95 }, .7 + (noise(x * .3, 1, 5) - .5) * .3 - Math.abs(x - ax) / L * .14, 0, 0, 1.4);
}

// ───────────── LA CLOCHE DE L'HEURE ─────────────
function bourdon(d: Pinceau, k: number, ax: number, ay: number) {
  const b = P.bourdon, a = (k - 4) / 4 * .3, H = b.z1 - b.z0, D = 90, droite = new Pinceau(D, D), cx = 45, pied = 78; cloche(droite, cx, pied, 0, b.r, H, M.bronzeNu, { t: .42, seed: 5, anneau: false });
  // la gueule noire, et le battant qu'on devine
  for (let i = -b.r + 3; i <= b.r - 3; i++) for (let j = 0; j < 7; j++) if (Math.hypot(i / (b.r - 2), (j - 1) / 8) < 1) droite.put(cx + i, pied + 5 + j, M.nuit, .2 + j * .04, 0, -.7, 1);
  droite.box(cx - 5, cx + 5, pied - 2, pied + 3, H - 1, H + 6, M.bois, { t: .5, seed: 2 });
  const px = cx, py = pied - H - 5, g = droite.s.geo.data, al = droite.s.albedo.data, ma = droite.s.mat.data, ca = Math.cos(a), sa = Math.sin(a);
  for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) {
    const X = x - ax, Y = y - (ay - b.z1 - 5), u = Math.round(px + X * ca + Y * sa), v = Math.round(py - X * sa + Y * ca); if (u < 0 || v < 0 || u >= D || v >= D) continue; const i = (v * D + u) * 4, o = (y * d.w + x) * 4; if (!al[i + 3]) continue;
    for (let c = 0; c < 4; c++) { d.s.albedo.data[o + c] = al[i + c]!; d.s.geo.data[o + c] = g[i + c]!; d.s.mat.data[o + c] = ma[i + c]!; }
    const nx = (g[i]! - 128) / 127, nz = (g[i + 1]! - 128) / 127; d.s.geo.data[o] = 128 + 127 * Math.max(-1, Math.min(1, nx * ca + nz * sa)); d.s.geo.data[o + 1] = 128 + 127 * Math.max(-1, Math.min(1, nz * ca - nx * sa)); d.s.geo.data[o + 2] = Math.max(1, ay - y);
  }
}

// ───────────── LES COUVERTURES ─────────────
/** La petite, faite de bouts de toutes les autres. Tirée jusqu'au menton ; rejetée au pied du lit ; ou à mi-chemin, tirée par quelqu'un : ce qui est couché dessous dépasse encore, et l'ourlet se soulève entre ses doigts. */
function couverture(d: Pinceau, k: number, ax: number, ay: number) {
  const l = P.petitLit, x0 = ax - (l.x1 - l.x0) / 2, y1 = ay, y0 = ay - (l.y1 - l.y0), h = l.h, coudre = (x: number, y: number, z: number) => patchwork(x - x0, (y - y0) * 1.35 + Math.max(0, h + 9 - z) * (y > y0 + 11 ? .9 : 0) - 3);
  const n = CHEVET.drap.n - 1, i = k === 0 ? n : k - 2, haut = Math.round(P.chevet.x + drapX(n) - l.x0), bord = k === 1 ? 0 : Math.round(P.chevet.x + drapX(i) - l.x0), tire = Math.sin(Math.PI * i / n), linge = (u: number) => u < bord + 3;
  const corps = (x: number, y: number) => {
    const u = x - x0; if (u < haut || u > 53 || y < y0 + 1 || y >= y1) return null; const v = (y - (y0 + 10.5)) / 7, q = v * v, dos = u < haut + 3 ? .7 + (u - haut) * .1 : 1 - Math.max(0, u - 30) / 40, rond = q < 1 ? Math.sqrt(1 - q) * dos : 0;
    if (u < bord) return q < .82 ? h + 1 + rond * 6.4 : null; const pli = tire * Math.max(0, 1 - Math.abs(u - bord - 2) / 3.5) * 2.4 + tire * Math.sin((u - bord) * 1.15 + y * .22) * .8 * Math.max(0, 1 - (u - bord) / 20); return h + 2 + rond * 7.6 + (q < 1 ? Math.sin(u * .5) * .4 : 0) + pli;
  };
  const boule = (x: number, y: number) => { const u = x - x0; if (u < 33 || u > 55 || y < y0 || y >= y1 + 1) return null; const q = Math.hypot((u - 44) / 11, (y - y0 - 11) / 10); return q >= 1 ? null : h + 1 + 8.5 * Math.sqrt(1 - q * q) + Math.sin(u * .9 + y * .5) * 1.5 + Math.cos(y * .9 - u * .3) * 1.1; };
  const zf = k === 1 ? boule : corps, nu = (x: number) => k !== 1 && x - x0 < bord; d.bosse(x0, x0 + 58, y0 - 1, y1 + 2, zf, (x, y, z) => (k !== 1 && linge(x - x0) ? M.lin : coudre(x, y, z).m), (x, y, z) => (nu(x) ? .56 : k !== 1 && linge(x - x0) ? .74 : coudre(x, y, z).t) + (z - h - 5) * .03 - (k !== 1 && Math.floor(x - x0) === bord - 1 ? .3 : 0), { pied: h });
  if (k !== 1) for (let x = x0 + bord; x < x0 + 53; x++) for (let z = 8 + Math.round(tire * Math.max(0, 1 - (x - x0 - bord) / 9) * 4); z <= h + 2; z++) { const q = coudre(x, y1, z), lin = linge(x - x0), bas = z < 9; d.put(x, y1 - z, lin ? M.lin : q.m, (lin ? .56 : q.t - .1) - (bas ? .2 : 0), 0, bas ? -.5 : 0, z); }
  else for (let x = x0 + 40; x < x0 + 55; x++) for (let z = 1; z < h + 3; z++) { const v = (h + 3 - z) / (h + 2), w = 7 - v * 3 + Math.sin(z * .5) * .8; if (Math.abs(x - x0 - 47 - v * 2) > w) continue; const q = patchwork(x - x0 - v * 2, 21 + v * 14), pli = Math.sin((x - x0) * .8 + v); d.put(x, y1 + 1 - z, q.m, q.t - .08 + pli * .1 - (z === 1 ? .2 : 0), pli * .5, 0, z); }
}
/** Celle d'un grand lit de l'ouest, bordée serrée sur quelqu'un de trop petit. */
function grande(d: Pinceau, _k: number, ax: number, ay: number) {
  const L = P.lit.l, h = P.lit.h, x0 = ax - L / 2, y1 = ay, y0 = ay - P.lit.p, raie = (u: number) => (u >= 68 && u < 71) || (u >= 74 && u < 76);
  const corps = (x: number, y: number) => { const u = x - x0; if (u < 27 || u >= L - 4 || y < y0 + 1 || y >= y1) return null; const v = (y - y0 - 14) / 8, q = v * v, dos = u < 60 ? 1 : Math.max(0, 1 - (u - 60) / 10); return h + 1 + (q < 1 ? Math.sqrt(1 - q) * 7.4 * dos : 0); };
  d.bosse(x0, x0 + L, y0, y1, corps, (x) => (x - x0 < 37 ? M.lin : raie(Math.floor(x - x0)) ? M.raie : M.laine), (x, y, z, f) => { const u = x - x0; return (u < 37 ? .74 : raie(Math.floor(u)) ? .6 : .44) + (Math.floor(u) === 36 ? -.2 : 0) + (fbm(u * .12, y * .16, 3, 2) - .5) * .16 + (z - h - 4) * .018 - (f ? .1 : 0); }, { pied: h });
  for (let x = x0 + 27; x < x0 + L - 4; x++) for (let z = P.lit.rail + 5; z <= h + 1; z++) { const u = Math.floor(x - x0), bas = z === P.lit.rail + 5; d.put(x, y1 - z, u < 37 ? M.lin : raie(u) ? M.raie : M.laine, (u < 37 ? .6 : raie(u) ? .5 : .34) - (bas ? .2 : 0), u === 27 ? -.5 : u === 36 ? .5 : 0, bas ? -.5 : 0, z); }
}

/** Une gamelle de fer battu : posée, puis renversée. */
function gamelle(d: Pinceau, k: number, ax: number, ay: number) {
  if (k === 0) { d.lathe(ax, ay, 0, [3, 4, 5, 5.6, 6], M.fer, { t: .56, k: .5, open: M.nuit, seed: 2 }); for (let i = -6; i <= 6; i++) { const dy = Math.round(Math.sqrt(1 - (i / 6.6) ** 2) * 3); d.put(ax + i, ay + dy - 6, M.fer, .86 - Math.abs(i) * .02, i / 9, .8, 6); } return; }
  const w = [0, .7, 1.5, 2.3][k]!, cx = ax + [0, 0, 1, 2][k]!, r = 5.6; // de chant : l'ouverture regarde vers nous et tourne
  for (let j = -7; j <= 7; j++) for (let i = -7; i <= 7; i++) { const c = Math.cos(w * .5), q = Math.hypot(i / (r * (.72 + .28 * c)), j / r); if (q > 1.08) continue; const z = 6 - j + (k === 3 ? -2 : 0); if (z < 1) continue; const creux = q < .78, fond = q < .4; d.put(cx + i, ay - z, M.fer, creux ? (fond ? .34 : .2 - i * .02) : .74 - j * .05 - i * .02, creux ? -i / 9 : i / 7, creux ? (fond ? 0 : .3) : -j / 8, z); }
}

export const BANDES: readonly (readonly [string, Pinceau])[] = [
  [S.porte.file, bande(S.porte, porte)], [S.bourdon.file, bande(S.bourdon, bourdon)], [S.couverture.file, bande(S.couverture, couverture)], [S.grande_couverture.file, bande(S.grande_couverture, grande)], [S.gamelle.file, bande(S.gamelle, gamelle)],
];
